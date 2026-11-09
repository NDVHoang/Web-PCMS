import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Pet, AllergySeverity, PetSpecies, PetStatus } from './schemas/pet.schema';
import { MedicalRecord } from '../medical-records/schemas/medical-record.schema';
import { Payment } from '../payments/schemas/payment.schema';
import { BoardingBooking } from '../boarding/schemas/boarding-booking.schema';
import { Appointment } from '../appointments/schemas/appointment.schema';
import {
  CreatePetDto,
  UpdatePetDto,
  AddAllergyDto,
  UpdateAllergyDto,
  AddVacRecordDto,
  PetListQueryDto,
} from './dto';

@Injectable()
export class PetsService {
  constructor(
    @InjectModel(Pet.name) private readonly petModel: Model<Pet>,
    @InjectModel(MedicalRecord.name) private readonly medicalRecordModel: Model<MedicalRecord>,
    @InjectModel(Payment.name) private readonly paymentModel: Model<Payment>,
    @InjectModel(BoardingBooking.name) private readonly boardingBookingModel: Model<BoardingBooking>,
    @InjectModel(Appointment.name) private readonly appointmentModel: Model<Appointment>,
  ) {}

  async create(ownerId: string, createPetDto: CreatePetDto): Promise<Pet> {
    if (createPetDto.birthDate && new Date(createPetDto.birthDate) > new Date()) {
      throw new BadRequestException('Ngày sinh không được ở tương lai');
    }

    const qrCodeSuffix = new Types.ObjectId().toHexString().slice(-8).toUpperCase();
    const qrCode = `PCMS-PET-${qrCodeSuffix}`;

    const newPet = new this.petModel({
      ...createPetDto,
      ownerId,
      qrCode,
    });

    return newPet.save();
  }

  async findAll(query: PetListQueryDto, user: any) {
    const {
      page = 1,
      limit = 20,
      ownerId,
      species,
      status,
      search,
      hasCriticalAllergy,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;
    const filter: any = {};

    // RBAC: OWNER can only see their own pets
    if (user.role === 'OWNER') {
      filter.ownerId = user.userId;
    } else if (ownerId) {
      filter.ownerId = ownerId;
    }

    if (species) filter.species = species;
    if (status) {
      filter.status = status;
    } else {
      filter.status = { $ne: PetStatus.DELETED };
    }
    if (search) {
      filter.name = { $regex: search, $options: 'i' };
    }
    if (hasCriticalAllergy) {
      filter['allergyRecords.severity'] = AllergySeverity.CRITICAL;
    }

    const skip = (page - 1) * limit;
    const sortParams: any = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [items, total] = await Promise.all([
      this.petModel.find(filter).populate('ownerId', 'fullName email phone').sort(sortParams).skip(skip).limit(limit).exec(),
      this.petModel.countDocuments(filter).exec(),
    ]);

    const totalPages = Math.ceil(total / limit);
    return {
      items: items.map(pet => ({
        id: pet._id,
        name: pet.name,
        species: pet.species,
        breed: pet.breed,
        gender: pet.gender,
        weightKg: pet.weightKg,
        birthDate: pet.birthDate,
        dietNotes: pet.dietNotes,
        chronicDiseases: pet.chronicDiseases,
        photoUrl: pet.photoUrl,
        qrCode: pet.qrCode,
        status: pet.status,
        allergyCount: pet.allergyRecords.length,
        hasCriticalAllergy: pet.allergyRecords.some(a => a.severity === AllergySeverity.CRITICAL),
        updatedAt: (pet as any).updatedAt,
        ownerId: pet.ownerId,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async findOne(id: string, user: any): Promise<Pet> {
    const pet = await this.petModel.findById(id).populate('ownerId', 'fullName email phone').exec();
    if (!pet || pet.status === PetStatus.DELETED) throw new NotFoundException('Không tìm thấy thú cưng');

    const ownerIdStr = pet.ownerId && typeof pet.ownerId === 'object' ? (pet.ownerId as any)._id.toString() : pet.ownerId?.toString();
    if (user.role === 'OWNER' && ownerIdStr !== user.userId) {
      throw new ForbiddenException('Bạn không có quyền truy cập thú cưng này');
    }

    return pet;
  }

  async update(id: string, updatePetDto: UpdatePetDto, user: any): Promise<Pet> {
    const pet = await this.findOne(id, user);

    if (
      updatePetDto.status &&
      user.role !== 'OWNER' &&
      user.role !== 'DOCTOR' &&
      user.role !== 'STAFF' &&
      user.role !== 'ADMIN'
    ) {
      throw new ForbiddenException('Chỉ OWNER, STAFF, DOCTOR hoặc ADMIN mới được đổi trạng thái');
    }

    if (updatePetDto.status === PetStatus.DELETED) {
      throw new BadRequestException('Không thể chuyển trạng thái thú cưng sang DELETED thủ công');
    }

    Object.assign(pet, updatePetDto);
    return pet.save();
  }

  async remove(id: string, user: any): Promise<void> {
    const pet = await this.findOne(id, user);

    // 1. Kiểm tra lịch sử khám bệnh (MedicalRecord)
    const hasMedicalRecord = await this.medicalRecordModel
      .countDocuments({ petId: pet._id.toString() })
      .exec()
      .then(count => count > 0);

    // 2. Kiểm tra hóa đơn thanh toán (Payment)
    // Lấy danh sách ID lịch hẹn và đặt phòng để kiểm tra hóa đơn tham chiếu
    const appts = await this.appointmentModel.find({ petId: pet._id }).select('_id').exec();
    const apptIds = appts.map(a => a._id);

    const bookings = await this.boardingBookingModel.find({ petId: pet._id }).select('_id').exec();
    const bookingIds = bookings.map(b => b._id);

    const hasPayment = await this.paymentModel
      .countDocuments({
        referenceId: { $in: [...apptIds, ...bookingIds] as any[] },
      })
      .exec()
      .then(count => count > 0);

    // 3. Kiểm tra chu kỳ đặt phòng lưu trú (BoardingBooking) đang hoạt động
    // Đang lưu trú hoặc đã xác nhận đặt phòng sắp tới
    const hasActiveBoarding = await this.boardingBookingModel
      .countDocuments({
        petId: pet._id as any,
        status: { $in: ['CONFIRMED', 'CHECKED_IN'] as any[] },
      })
      .exec()
      .then(count => count > 0);

    if (hasMedicalRecord || hasPayment || hasActiveBoarding) {
      // Soft Delete: Chuyển đổi trạng thái sang DELETED
      pet.status = PetStatus.DELETED;
      await pet.save();
    } else {
      // Hard Delete: Xóa cứng hoàn toàn
      await this.petModel.findByIdAndDelete(pet._id).exec();
    }
  }

  async updateAvatar(id: string, photoUrl: string, user: any): Promise<Pet> {
    const pet = await this.findOne(id, user);
    pet.photoUrl = photoUrl;
    return pet.save();
  }

  async findByQR(qrCode: string, user: any): Promise<Pet> {
    const pet = await this.petModel.findOne({ qrCode, status: { $ne: PetStatus.DELETED } }).populate('ownerId', 'fullName email phone').exec();
    if (!pet) throw new NotFoundException('Không tìm thấy thú cưng với mã QR này hoặc thú cưng đã bị xóa');

    const ownerIdStr = pet.ownerId && typeof pet.ownerId === 'object' ? (pet.ownerId as any)._id.toString() : pet.ownerId?.toString();
    if (user.role === 'OWNER' && ownerIdStr !== user.userId) {
      throw new ForbiddenException('Bạn không có quyền truy cập thú cưng này');
    }

    return pet;
  }

  // ALLERGY (UC001)
  async addAllergy(id: string, addAllergyDto: AddAllergyDto): Promise<any> {
    const pet = await this.petModel
      .findByIdAndUpdate(id, { $push: { allergyRecords: addAllergyDto } }, { returnDocument: 'after' })
      .exec();

    if (!pet) throw new NotFoundException('Không tìm thấy thú cưng');
    return pet.allergyRecords[pet.allergyRecords.length - 1];
  }

  async updateAllergy(
    petId: string,
    allergyId: string,
    updateAllergyDto: UpdateAllergyDto,
  ): Promise<any> {
    const updateQuery: any = {};
    if (updateAllergyDto.severity)
      updateQuery['allergyRecords.$.severity'] = updateAllergyDto.severity;
    if (updateAllergyDto.confirmedDate)
      updateQuery['allergyRecords.$.confirmedDate'] = updateAllergyDto.confirmedDate;
    if (updateAllergyDto.notes) updateQuery['allergyRecords.$.notes'] = updateAllergyDto.notes;

    const pet = await this.petModel
      .findOneAndUpdate(
        { _id: petId, 'allergyRecords._id': allergyId },
        { $set: updateQuery },
        { returnDocument: 'after' },
      )
      .exec();

    if (!pet) throw new NotFoundException('Không tìm thấy thú cưng hoặc bản ghi dị ứng');
    return pet.allergyRecords.find((a: any) => a._id.toString() === allergyId);
  }

  async removeAllergy(petId: string, allergyId: string): Promise<void> {
    const pet = await this.petModel
      .findByIdAndUpdate(petId, { $pull: { allergyRecords: { _id: allergyId } } })
      .exec();

    if (!pet) throw new NotFoundException('Không tìm thấy thú cưng');
  }

  // VACCINATION (UC012)
  async getVaccinationHistory(petId: string, user: any) {
    const pet = await this.findOne(petId, user);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sixtyDaysLater = new Date(today);
    sixtyDaysLater.setDate(sixtyDaysLater.getDate() + 60);

    const pastRecords = pet.vacRecords.filter(r => new Date(r.date) <= today);
    const upcomingReminders = pet.vacRecords.filter(r => {
      const nextDue = new Date(r.nextDueDate);
      return nextDue > today && nextDue <= sixtyDaysLater;
    });
    const overdueReminders = pet.vacRecords.filter(r => new Date(r.nextDueDate) < today);

    const wsavaGuidelines = {
      species: pet.species,
      coreVaccines:
        pet.species === PetSpecies.DOG
          ? [
              { vaccine: 'Distemper', intervalYears: 1 },
              { vaccine: 'Parvovirus', intervalYears: 1 },
              { vaccine: 'Rabies', intervalYears: 3 },
            ]
          : pet.species === PetSpecies.CAT
            ? [
                { vaccine: 'Herpesvirus (FHV-1)', intervalYears: 1 },
                { vaccine: 'Calicivirus', intervalYears: 1 },
                { vaccine: 'Panleukopenia', intervalYears: 1 },
              ]
            : [],
    };

    return {
      pastRecords,
      upcomingReminders,
      overdueReminders,
      wsavaGuidelines,
    };
  }

  async addVaccination(petId: string, addVacRecordDto: AddVacRecordDto): Promise<any> {
    const vacDate = new Date(addVacRecordDto.date);
    const nextDueDate = new Date(addVacRecordDto.nextDueDate);
    const today = new Date();

    if (vacDate > today) {
      throw new BadRequestException('Ngày tiêm không được ở tương lai');
    }
    if (nextDueDate < vacDate) {
      throw new BadRequestException('Ngày tiêm nhắc không hợp lệ');
    }

    const pet = await this.petModel
      .findByIdAndUpdate(petId, { $push: { vacRecords: addVacRecordDto } }, { returnDocument: 'after' })
      .exec();

    if (!pet) throw new NotFoundException('Không tìm thấy thú cưng');
    return pet.vacRecords[pet.vacRecords.length - 1];
  }
}
