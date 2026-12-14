import {
  Injectable,
  NotFoundException,
  BadRequestException,
  UnprocessableEntityException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel, InjectConnection } from '@nestjs/mongoose';
import { Model, Connection } from 'mongoose';
import { Prescription, PrescriptionStatus } from './schemas/prescription.schema';
import { CreatePrescriptionDto } from './dto';
import { UpdatePrescriptionStatusDto } from './dto/update-prescription-status.dto';
import { Pet } from '../pets/schemas/pet.schema';
import { Medication } from '../medications/schemas/medication.schema';
import { CdssService } from './cdss.service';
import { InventoryService } from '../inventory/inventory.service';
import { UserRole } from '../users/schemas/user.schema';
import { MedicalRecord } from '../medical-records/schemas/medical-record.schema';

export function parseFrequencyMultiplier(frequency: string): number {
  if (!frequency) return 1;
  const normalized = frequency.trim().toUpperCase();

  // 1. Standard Latin abbreviations
  if (normalized === 'QD' || normalized === 'SID' || normalized === 'PRN' || normalized === 'QHS') {
    return 1;
  }
  if (normalized === 'BID') {
    return 2;
  }
  if (normalized === 'TID') {
    return 3;
  }
  if (normalized === 'QID') {
    return 4;
  }

  // 2. Specific Vietnamese phrases / numeric patterns
  const patterns = [
    { regex: /2\s*lần/i, value: 2 },
    { regex: /3\s*lần/i, value: 3 },
    { regex: /4\s*lần/i, value: 4 },
    { regex: /1\s*lần/i, value: 1 },
    { regex: /mỗi\s*12\s*(giờ|tiếng|h)/i, value: 2 },
    { regex: /12\s*(giờ|tiếng|h)\s*một\s*lần/i, value: 2 },
    { regex: /mỗi\s*8\s*(giờ|tiếng|h)/i, value: 3 },
    { regex: /8\s*(giờ|tiếng|h)\s*một\s*lần/i, value: 3 },
    { regex: /mỗi\s*6\s*(giờ|tiếng|h)/i, value: 4 },
    { regex: /6\s*(giờ|tiếng|h)\s*một\s*lần/i, value: 4 },
    { regex: /mỗi\s*24\s*(giờ|tiếng|h)/i, value: 1 },
    { regex: /24\s*(giờ|tiếng|h)\s*một\s*lần/i, value: 1 },
  ];

  for (const pattern of patterns) {
    if (pattern.regex.test(normalized)) {
      return pattern.value;
    }
  }

  // 3. Fallback: try to find any starting number in Vietnamese or raw number
  const match = normalized.match(/^(\d+)/);
  if (match) {
    const val = parseInt(match[1], 10);
    if (normalized.includes('GIỜ') || normalized.includes('TIẾNG') || normalized.includes('H')) {
      if (val === 12) return 2;
      if (val === 8) return 3;
      if (val === 6) return 4;
      if (val === 24) return 1;
    }
    return val || 1;
  }

  return 1;
}

@Injectable()
export class PrescriptionsService {
  constructor(
    @InjectModel(Prescription.name) private readonly prescriptionModel: Model<Prescription>,
    @InjectModel(Pet.name) private readonly petModel: Model<Pet>,
    @InjectModel(Medication.name) private readonly medicationModel: Model<Medication>,
    @InjectModel(MedicalRecord.name) private readonly medicalRecordModel: Model<MedicalRecord>,
    @InjectModel('Appointment') private readonly appointmentModel: Model<any>,
    private readonly cdssService: CdssService,
    private readonly inventoryService: InventoryService,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  private calculateConvertedQuantity(medInput: any, medication: Medication): number {
    let quantity =
      medInput.dosageAmount * parseFrequencyMultiplier(medInput.frequency) * medInput.durationDays;
    const dosageUnit = medInput.dosageUnit?.trim().toLowerCase();
    const strengthStr = medication.strength?.trim().toLowerCase();

    if (dosageUnit === 'mg' && strengthStr) {
      if (strengthStr.includes('/ml')) {
        // Siro/Dung dịch: Ví dụ "150mg/ml"
        const match = strengthStr.match(/^(\d+(?:\.\d+)?)\s*mg\s*\/\s*ml$/);
        if (match) {
          const concentrationValue = parseFloat(match[1]);
          if (concentrationValue > 0) {
            const volumePerDose = medInput.dosageAmount / concentrationValue;
            quantity =
              volumePerDose * parseFrequencyMultiplier(medInput.frequency) * medInput.durationDays;
            quantity = Math.round(quantity * 100) / 100; // Làm tròn 2 chữ số thập phân
          }
        }
      } else {
        // Viên nén: Ví dụ "250mg"
        const match = strengthStr.match(/^(\d+(?:\.\d+)?)\s*mg$/);
        if (match) {
          const strengthValue = parseFloat(match[1]);
          if (strengthValue > 0) {
            const tabletsPerDose = medInput.dosageAmount / strengthValue;
            quantity =
              tabletsPerDose * parseFrequencyMultiplier(medInput.frequency) * medInput.durationDays;
            quantity = Math.round(quantity * 100) / 100; // Làm tròn 2 chữ số thập phân
          }
        }
      }
    }
    return quantity;
  }

  async create(
    doctorId: string,
    doctorName: string,
    createDto: CreatePrescriptionDto,
  ): Promise<Prescription> {
    const pet = await this.petModel.findById(createDto.petId).exec();
    if (!pet) throw new NotFoundException('Pet not found');

    if (createDto.medicalRecordId) {
      const medicalRecord = await this.medicalRecordModel
        .findById(createDto.medicalRecordId)
        .exec();
      if (!medicalRecord) {
        throw new NotFoundException('Medical record not found');
      }
      if (medicalRecord.petId.toString() !== createDto.petId) {
        throw new BadRequestException('Đơn thuốc và bệnh án phải thuộc cùng một thú cưng');
      }
    }

    const prescribedMeds: any[] = [];

    for (const medInput of createDto.medications) {
      const medication = await this.medicationModel.findById(medInput.medicationId).exec();
      if (!medication) throw new NotFoundException(`Medication ${medInput.medicationId} not found`);

      const cdssResult = this.cdssService.validateMedicationForPet(pet, medication);

      if (!cdssResult.canPrescribe) {
        throw new BadRequestException(
          `CDSS Block: Không thể kê đơn thuốc ${medication.name} do dị ứng nghiêm trọng.`,
        );
      }

      if (cdssResult.requiresOverrideReason && !medInput.overrideReason) {
        throw new BadRequestException(
          `CDSS Warning: Cần cung cấp overrideReason cho thuốc ${medication.name}.`,
        );
      }

      const quantity = this.calculateConvertedQuantity(medInput, medication);
      const unitPrice = (medication as any).sellingPrice || 0;
      const totalPrice = quantity * unitPrice;

      prescribedMeds.push({
        medicationId: medication._id,
        medicationName: medication.name,
        dosageAmount: medInput.dosageAmount,
        dosageUnit: medInput.dosageUnit,
        frequency: medInput.frequency,
        durationDays: medInput.durationDays,
        instructions: medInput.instructions,
        cdssStatus: cdssResult.cdssStatus,
        cdssConflictPairs: cdssResult.conflictPairs,
        overrideReason: medInput.overrideReason,
        quantity,
        unitPrice,
        totalPrice,
      });
    }

    const newPrescription = new this.prescriptionModel({
      ...createDto,
      petName: pet.name,
      doctorId,
      doctorName,
      medications: prescribedMeds,
      status: PrescriptionStatus.DRAFT,
    });

    const savedPrescription = await newPrescription.save();

    // Update Appointment if appointmentId exists
    const apptIdToUpdate =
      createDto.appointmentId ||
      (createDto.medicalRecordId
        ? (await this.medicalRecordModel.findById(createDto.medicalRecordId).exec())?.appointmentId
        : null);

    if (apptIdToUpdate) {
      await this.appointmentModel
        .findByIdAndUpdate(apptIdToUpdate, { $push: { prescriptionIds: savedPrescription._id } })
        .exec();
    }

    if (createDto.medicalRecordId) {
      await this.medicalRecordModel
        .findByIdAndUpdate(createDto.medicalRecordId, { $push: { prescriptionIds: savedPrescription._id } })
        .exec();
    }

    return savedPrescription;
  }

  async findOne(id: string): Promise<Prescription> {
    const prescription = await this.prescriptionModel.findById(id).exec();
    if (!prescription) throw new NotFoundException('Prescription not found');
    return prescription;
  }

  async updateStatus(
    id: string,
    dto: UpdatePrescriptionStatusDto,
    userId: string,
    role: string,
  ): Promise<Prescription> {
    const prescription = await this.findOne(id);
    const currentStatus = prescription.status;
    const targetStatus = dto.status;

    if (targetStatus === PrescriptionStatus.SIGNED_READ_ONLY) {
      if (role !== UserRole.DOCTOR || prescription.doctorId.toString() !== userId) {
        throw new ForbiddenException('Chỉ bác sĩ kê đơn mới có quyền xác nhận đơn thuốc');
      }
      if (currentStatus === PrescriptionStatus.SIGNED_READ_ONLY) return prescription;
      if (currentStatus !== PrescriptionStatus.DRAFT) {
        throw new UnprocessableEntityException('Chỉ có thể xác nhận đơn thuốc ở trạng thái DRAFT');
      }

      // Prepare items for DispenseRecord and FIFO deduct
      const dispenseItems: any[] = [];
      let isPrescriptionModified = false;

      for (const m of prescription.medications) {
        let quantity = m.quantity;
        if (quantity === undefined || quantity === null || quantity <= 0) {
          const medication = await this.medicationModel.findById(m.medicationId).exec();
          if (medication) {
            quantity = this.calculateConvertedQuantity(m, medication);
          } else {
            const freqMultiplier = parseFrequencyMultiplier(m.frequency);
            quantity = m.dosageAmount * freqMultiplier * m.durationDays;
          }
          m.quantity = quantity;
          isPrescriptionModified = true;
        }
        dispenseItems.push({ medicationId: m.medicationId.toString(), quantity });
      }

      if (isPrescriptionModified) {
        prescription.markModified('medications');
      }

      return this.connection.transaction(async (session) => {
        const current = await this.prescriptionModel.findById(id).session(session).exec();
        if (!current) throw new NotFoundException('Không tìm thấy đơn thuốc');
        if (current.status === PrescriptionStatus.SIGNED_READ_ONLY) return current;
        if (current.status !== PrescriptionStatus.DRAFT) {
          throw new UnprocessableEntityException('Đơn thuốc không còn ở trạng thái nháp');
        }

        if (isPrescriptionModified) {
          current.medications = prescription.medications;
        }
        if (dispenseItems.length > 0) {
          await this.inventoryService.processDispenseWithSession(id, dispenseItems, userId, session);
        }
        current.status = PrescriptionStatus.SIGNED_READ_ONLY;
        current.confirmedBy = userId;
        current.signedAt = new Date();
        await current.save({ session });
        return current;
      });
    } else if (targetStatus === PrescriptionStatus.CANCELLED) {
      if (role !== UserRole.ADMIN) {
        throw new ForbiddenException('Chỉ quản trị viên mới có quyền hủy đơn thuốc');
      }
      if (currentStatus !== PrescriptionStatus.SIGNED_READ_ONLY) {
        throw new UnprocessableEntityException('Chỉ có thể hủy đơn thuốc đã ký (SIGNED_READ_ONLY)');
      }
      if (!dto.cancelReason) {
        throw new BadRequestException('Thiếu lý do hủy đơn thuốc');
      }

      prescription.status = PrescriptionStatus.CANCELLED;
      prescription.cancelledBy = userId;
      prescription.cancelReason = dto.cancelReason;
      prescription.cancelledAt = new Date();
    } else {
      throw new UnprocessableEntityException('Trạng thái không hợp lệ');
    }

    return prescription.save();
  }
}
