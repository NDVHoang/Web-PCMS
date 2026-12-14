import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { MedicalRecord, MedicalRecordStatus } from './schemas/medical-record.schema';
import {
  CreateMedicalRecordDto,
  UpdateMedicalRecordDto,
  AddLabOrderDto,
  RecordLabResultDto,
  AddAddendumDto,
  MedicalRecordListQueryDto,
} from './dto';
import { UpcomingFollowUpQueryDto } from './dto/upcoming-follow-up.dto';
import { UpdateMedicalRecordStatusDto } from './dto/update-medical-record-status.dto';
import { Pet } from '../pets/schemas/pet.schema';
import { Appointment, AppointmentStatus } from '../appointments/schemas/appointment.schema';
import { LabServicesService } from '../lab-services/lab-services.service';

@Injectable()
export class MedicalRecordsService {
  constructor(
    @InjectModel(MedicalRecord.name) private readonly medicalRecordModel: Model<MedicalRecord>,
    @InjectModel(Pet.name) private readonly petModel: Model<Pet>,
    @InjectModel(Appointment.name) private readonly appointmentModel: Model<Appointment>,
    private readonly labServicesService: LabServicesService,
  ) {}

  async create(
    doctorId: string,
    doctorName: string,
    createDto: CreateMedicalRecordDto,
  ): Promise<MedicalRecord> {
    if (!createDto.appointmentId) {
      throw new BadRequestException('appointmentId là bắt buộc khi tạo bệnh án');
    }

    const appointment = await this.appointmentModel.findById(createDto.appointmentId).exec();
    if (!appointment) throw new NotFoundException('Không tìm thấy lịch hẹn');

    if (appointment.doctorId?.toString() !== doctorId) {
      throw new BadRequestException('Bạn không được phép tạo bệnh án cho lịch hẹn của bác sĩ khác');
    }

    if (appointment.status !== 'CHECKED_IN' && appointment.status !== 'IN_PROGRESS') {
      throw new BadRequestException(
        'Chỉ có thể tạo bệnh án cho lịch hẹn đang ở trạng thái CHECKED_IN hoặc IN_PROGRESS',
      );
    }

    const existingRecord = await this.medicalRecordModel
      .findOne({ appointmentId: createDto.appointmentId })
      .exec();
    if (existingRecord) {
      throw new BadRequestException(
        'Bệnh án cho cuộc hẹn này đã tồn tại. Vui lòng cập nhật thay vì tạo mới.',
      );
    }

    const actualPetId = appointment.petId.toString();
    const ownerId = appointment.ownerId.toString();

    const pet = await this.petModel.findById(actualPetId).exec();
    if (!pet) throw new NotFoundException('Pet not found');

    const newRecord = new this.medicalRecordModel({
      ...createDto,
      petId: actualPetId,
      ownerId,
      petName: pet.name,
      doctorId,
      doctorName,
      status: MedicalRecordStatus.DRAFT,
      weightKg: createDto.vitalSigns?.weightKg || pet.weightKg,
      temperatureCelsius: createDto.vitalSigns?.temperatureCelsius,
      heartRateBpm: createDto.vitalSigns?.heartRateBpm,
      respiratoryRateBpm: createDto.vitalSigns?.respiratoryRate,
      physicalExamNotes: createDto.notes,
      followUpDate: createDto.followUpDate ? new Date(createDto.followUpDate) : undefined,
      labOrders: [],
      prescriptionIds: [],
    });

    if (createDto.labOrders && createDto.labOrders.length > 0) {
      const labOrdersData = [];
      for (const lo of createDto.labOrders) {
        const labSvc = await this.labServicesService.findById(lo.testId);
        if (labSvc) {
          let mappedStatus = 'PENDING';
          if (lo.status === 'DONE' || lo.status === 'COMPLETED') mappedStatus = 'COMPLETED';
          if (lo.status === 'PROCESSING' || lo.status === 'IN_PROGRESS')
            mappedStatus = 'IN_PROGRESS';

          labOrdersData.push({
            testCode: labSvc.testCode,
            testName: labSvc.testName,
            status: mappedStatus,
            urgency: 'ROUTINE',
            unitPrice: labSvc.price,
            totalPrice: labSvc.price,
            instructions: lo.note,
          } as any);
        }
      }
      if (labOrdersData.length > 0) {
        newRecord.labOrders = labOrdersData;
      }
    }

    const savedRecord = await newRecord.save();

    (appointment as any).examSessionId = savedRecord._id;
    await appointment.save();

    return savedRecord;
  }

  async getUpcomingFollowUps(query: UpcomingFollowUpQueryDto) {
    const { page = 1, limit = 10, daysUpcoming, fromDate, toDate, isBooked } = query;
    const filter: any = { status: MedicalRecordStatus.FINALIZED };

    // Add date filtering for followUpDate
    if (daysUpcoming !== undefined) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const futureDate = new Date(today);
      futureDate.setDate(today.getDate() + daysUpcoming);

      filter.followUpDate = {
        $gte: today,
        $lte: futureDate,
      };
    } else if (fromDate || toDate) {
      filter.followUpDate = {};
      if (fromDate) filter.followUpDate.$gte = new Date(fromDate);
      if (toDate) filter.followUpDate.$lte = new Date(toDate);
    } else {
      filter.followUpDate = { $exists: true, $ne: null };
    }

    const skip = (page - 1) * limit;

    const records = await this.medicalRecordModel
      .find(filter)
      .populate('petId', 'name ownerId')
      .populate('doctorId', 'fullName')
      .sort({ followUpDate: 1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const totalItems = await this.medicalRecordModel.countDocuments(filter);

    // Map through and check if booked
    const resultItems = [];
    for (const record of records) {
      // petId is populated, so it's an object.
      const petObj: any = record.petId;
      // doctorId is populated
      const docObj: any = record.doctorId;

      const existingAppt = await this.appointmentModel
        .findOne({
          isFollowUp: true,
          followUpFromRecordId: record._id,
          status: { $nin: [AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW] },
        })
        .lean();

      const itemBookedStatus = !!existingAppt;

      // Filter by isBooked if requested
      if (isBooked !== undefined && itemBookedStatus !== isBooked) {
        continue;
      }

      resultItems.push({
        _id: record._id,
        petId: petObj?._id,
        petName: petObj?.name,
        ownerId: petObj?.ownerId,
        visitDate: record.visitDate,
        followUpDate: record.followUpDate,
        primaryDiagnosis: record.primaryDiagnosis,
        doctorId: docObj?._id,
        doctorName: docObj?.fullName,
        hasBookedFollowUp: itemBookedStatus,
      });
    }

    // Since we filtered conditionally in TS array, we might break exact pagination,
    // but typically isBooked should be an aggregation. For simplicity, we just return resultItems.

    return {
      items: resultItems,
      meta: {
        totalItems,
        itemCount: resultItems.length,
        itemsPerPage: limit,
        totalPages: Math.ceil(totalItems / limit),
        currentPage: page,
      },
    };
  }

  async findAll(query: MedicalRecordListQueryDto) {
    const { page = 1, limit = 20, status, petId } = query;
    const filter: any = {};
    if (status) {
      filter.status = status;
    }
    if (petId) {
      filter.petId = petId;
    }
    if (query.appointmentId) {
      filter.appointmentId = query.appointmentId;
    }

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.medicalRecordModel
        .find(filter)
        .populate({
          path: 'petId',
          select: 'name species breed weightKg ownerId',
          populate: { path: 'ownerId', select: 'fullName phone email' },
        })
        .populate('doctorId', 'fullName')
        .populate('prescriptionIds')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.medicalRecordModel.countDocuments(filter).exec(),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: skip + items.length < total,
        hasPrev: page > 1,
      },
    };
  }

  async findOne(id: string): Promise<MedicalRecord> {
    const record = await this.medicalRecordModel
      .findById(id)
      .populate({
        path: 'petId',
        select: 'name species breed weightKg ownerId',
        populate: { path: 'ownerId', select: 'fullName phone email' },
      })
      .populate('doctorId', 'fullName')
      .populate('prescriptionIds')
      .exec();
    if (!record) throw new NotFoundException('Medical record not found');
    return record;
  }

  async update(
    id: string,
    updateDto: UpdateMedicalRecordDto,
    doctorId?: string,
  ): Promise<MedicalRecord> {
    const record = await this.findOne(id);

    if (record.status === MedicalRecordStatus.FINALIZED) {
      throw new BadRequestException(
        'Cannot update a finalized medical record. Use addendum instead.',
      );
    }

    if (record.appointmentId) {
      const appointment = await this.appointmentModel.findById(record.appointmentId).exec();
      if (appointment) {
        if (doctorId && appointment.doctorId?.toString() !== doctorId) {
          throw new BadRequestException(
            'Bạn không được phép sửa bệnh án cho lịch hẹn của bác sĩ khác',
          );
        }
        if (appointment.status !== 'CHECKED_IN' && appointment.status !== 'IN_PROGRESS') {
          throw new BadRequestException(
            'Chỉ có thể sửa bệnh án cho lịch hẹn đang ở trạng thái CHECKED_IN hoặc IN_PROGRESS',
          );
        }
      }
    }

    if (updateDto.vitalSigns) {
      if (updateDto.vitalSigns.weightKg !== undefined) record.weightKg = updateDto.vitalSigns.weightKg;
      if (updateDto.vitalSigns.temperatureCelsius !== undefined) record.temperatureCelsius = updateDto.vitalSigns.temperatureCelsius;
      if (updateDto.vitalSigns.heartRateBpm !== undefined) record.heartRateBpm = updateDto.vitalSigns.heartRateBpm;
      if (updateDto.vitalSigns.respiratoryRate !== undefined) record.respiratoryRateBpm = updateDto.vitalSigns.respiratoryRate;
      delete updateDto.vitalSigns;
    }

    Object.assign(record, updateDto);
    return record.save();
  }

  async addLabOrder(id: string, addLabOrderDto: AddLabOrderDto): Promise<MedicalRecord> {
    const record = await this.findOne(id);
    if (record.status === MedicalRecordStatus.FINALIZED) {
      throw new BadRequestException('Cannot add lab order to finalized record');
    }

    const labService = await this.labServicesService.findByCode(addLabOrderDto.testCode);

    const labOrderData = {
      ...addLabOrderDto,
      unitPrice: labService.price,
      totalPrice: labService.price, // Quantity is 1 for a lab test usually
    };

    record.labOrders.push(labOrderData as any);
    record.status = MedicalRecordStatus.LAB_PENDING;
    return record.save();
  }

  async recordLabResult(
    id: string,
    recordLabResultDto: RecordLabResultDto,
  ): Promise<MedicalRecord> {
    const record = await this.findOne(id);
    if (record.status === MedicalRecordStatus.FINALIZED) {
      throw new BadRequestException('Cannot record lab result to finalized record');
    }

    // 1. Tìm chỉ định xét nghiệm khớp với testCode
    const labOrder = record.labOrders.find(order => order.testCode === recordLabResultDto.testCode);
    if (!labOrder) {
      throw new NotFoundException(
        `Không tìm thấy chỉ định xét nghiệm phù hợp với mã testCode: ${recordLabResultDto.testCode}`,
      );
    }

    // 2. Cập nhật trạng thái chỉ định xét nghiệm
    labOrder.status = 'COMPLETED';
    labOrder.completedAt = new Date();
    if (recordLabResultDto.fileUrl) {
      labOrder.resultUrl = recordLabResultDto.fileUrl;
    }
    record.markModified('labOrders');

    // 3. Ghi nhận kết quả chi tiết dưới dạng cấu trúc
    if (!record.labResults) {
      record.labResults = {};
    }

    if (record.labResults instanceof Map) {
      record.labResults.set(recordLabResultDto.testCode, {
        resultData: recordLabResultDto.resultData,
        fileUrl: recordLabResultDto.fileUrl || null,
        recordedAt: new Date(),
      });
    } else {
      record.labResults[recordLabResultDto.testCode] = {
        resultData: recordLabResultDto.resultData,
        fileUrl: recordLabResultDto.fileUrl || null,
        recordedAt: new Date(),
      };
      record.markModified('labResults');
    }

    record.status = MedicalRecordStatus.LAB_RECEIVED;
    return record.save();
  }

  async updateStatus(id: string, dto: UpdateMedicalRecordStatusDto, doctorId: string): Promise<MedicalRecord> {
    const record = await this.medicalRecordModel.findById(id).exec();
    if (!record) throw new NotFoundException('Không tìm thấy bệnh án');
    if (record.doctorId.toString() !== doctorId) {
      throw new ForbiddenException('Chỉ bác sĩ phụ trách được xác nhận bệnh án');
    }
    const currentStatus = record.status;
    const targetStatus = dto.status;

    if (currentStatus === targetStatus) {
      if (targetStatus === MedicalRecordStatus.FINALIZED) return record;
      throw new UnprocessableEntityException(`Bệnh án đã ở trạng thái ${targetStatus}`);
    }

    if (currentStatus === MedicalRecordStatus.FINALIZED) {
      throw new UnprocessableEntityException(
        'Không thể thay đổi trạng thái của bệnh án đã chốt (FINALIZED)',
      );
    }

    if (targetStatus === MedicalRecordStatus.FINALIZED) {
      const primaryDiagnosis = dto.primaryDiagnosis || record.primaryDiagnosis;
      if (!primaryDiagnosis || primaryDiagnosis.length === 0) {
        throw new UnprocessableEntityException(
          'Ca khám chưa đủ điều kiện niêm phong (thiếu chẩn đoán chính)',
        );
      }

      record.finalizedBy = doctorId;
      record.status = MedicalRecordStatus.FINALIZED;
      record.finalizedAt = new Date();

      if (dto.primaryDiagnosis) record.primaryDiagnosis = dto.primaryDiagnosis;
      if (dto.prognosis) record.prognosis = dto.prognosis;
      if (dto.followUpDate) record.followUpDate = new Date(dto.followUpDate);
    } else if (targetStatus === MedicalRecordStatus.LAB_PENDING) {
      if (currentStatus !== MedicalRecordStatus.DRAFT) {
        throw new UnprocessableEntityException('Chỉ có thể chuyển sang LAB_PENDING từ DRAFT');
      }
      record.status = MedicalRecordStatus.LAB_PENDING;
    } else if (targetStatus === MedicalRecordStatus.LAB_RECEIVED) {
      if (currentStatus !== MedicalRecordStatus.LAB_PENDING) {
        throw new UnprocessableEntityException(
          'Chỉ có thể chuyển sang LAB_RECEIVED từ LAB_PENDING',
        );
      }
      record.status = MedicalRecordStatus.LAB_RECEIVED;
    } else if (targetStatus === MedicalRecordStatus.DRAFT) {
      record.status = MedicalRecordStatus.DRAFT;
    } else {
      throw new UnprocessableEntityException('Trạng thái chuyển đổi không hợp lệ');
    }

    return record.save();
  }

  async addAddendum(
    id: string,
    authorId: string,
    _authorName: string,
    addendumDto: AddAddendumDto,
  ): Promise<MedicalRecord> {
    const record = await this.findOne(id);
    if (record.status !== MedicalRecordStatus.FINALIZED) {
      throw new BadRequestException('Can only add addendum to finalized records');
    }

    record.addenda.push({
      addedBy: authorId,
      content: addendumDto.content,
      addedAt: new Date(),
    });

    return record.save();
  }
}
