import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Appointment, AppointmentStatus, AppointmentType } from './schemas/appointment.schema';
import {
  MedicalAppointment,
  MedicalAppointmentDocument,
} from './schemas/medical-appointment.schema';
import {
  GroomingAppointment,
  GroomingAppointmentDocument,
} from './schemas/grooming-appointment.schema';
import { AppointmentListQueryDto } from './dto/appointment-list-query.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { MedicalAppointmentListQueryDto } from './dto/medical-appointment-list-query.dto';
import { GroomingAppointmentListQueryDto } from './dto/grooming-appointment-list-query.dto';
import { CreateMedicalAppointmentDto } from './dto/create-medical-appointment.dto';
import { CreateGroomingAppointmentDto } from './dto/create-grooming-appointment.dto';
import { UpdateEmployeeScheduleDto } from './dto/update-employee-schedule.dto';
import { AddProgressLogDto } from './dto/add-progress-log.dto';
import { CheckInGroomingAppointmentDto } from './dto/check-in-grooming-appointment.dto';
import { CheckInMedicalAppointmentDto } from './dto/check-in-medical-appointment.dto';
import { CheckInAppointmentDto } from './dto/check-in-appointment.dto';
import { EmployeeSchedule } from './schemas/employee-schedule.schema';
import { LeaveRequest, LeaveStatus } from '../leave-requests/schemas/leave-request.schema';
import { Pet } from '../pets/schemas/pet.schema';
import { User, UserRole, AccountStatus } from '../users/schemas/user.schema';
import { GroomingService as GroomingServiceModel } from '../grooming/schemas/grooming-service.schema';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  Notification,
  NotificationType,
  NotificationChannel,
  NotificationStatus,
} from '../notifications/schemas/notification.schema';
import { MedicalRecord } from '../medical-records/schemas/medical-record.schema';
import { Payment } from '../payments/schemas/payment.schema';
import { CreateFollowUpAppointmentDto } from './dto/create-follow-up-appointment.dto';
import { NotificationsService } from '../notifications/notifications.service';

function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

@Injectable()
export class AppointmentsService {
  constructor(
    @InjectModel(Appointment.name) private readonly appointmentModel: Model<Appointment>,
    @InjectModel('MEDICAL') private readonly medicalAppointmentModel: Model<MedicalAppointment>,
    @InjectModel('GROOMING') private readonly groomingAppointmentModel: Model<GroomingAppointment>,
    @InjectModel(EmployeeSchedule.name)
    private readonly employeeScheduleModel: Model<EmployeeSchedule>,
    @InjectModel(LeaveRequest.name) private readonly leaveRequestModel: Model<LeaveRequest>,
    @InjectModel(Pet.name) private readonly petModel: Model<Pet>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(GroomingServiceModel.name)
    private readonly groomingServiceModel: Model<GroomingServiceModel>,
    @InjectModel(Notification.name) private readonly notificationModel: Model<Notification>,
    @InjectModel(MedicalRecord.name) private readonly medicalRecordModel: Model<MedicalRecord>,
    @InjectModel(Payment.name) private readonly paymentModel: Model<Payment>,
    private readonly auditLogsService: AuditLogsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async listActiveDoctors() {
    return this.userModel
      .find({
        role: UserRole.DOCTOR,
        status: AccountStatus.ACTIVE,
      })
      .select('_id fullName email phone department')
      .exec();
  }

  async listActiveStaff() {
    return this.userModel
      .find({
        role: UserRole.STAFF,
        status: AccountStatus.ACTIVE,
      })
      .select('_id fullName email phone department')
      .exec();
  }

  async getTodayStats(filter?: string) {
    let queryDate: any = {};
    if (filter === 'tomorrow') {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const start = new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate());
      const end = new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate() + 1);
      queryDate = { $gte: start, $lt: end };
    } else if (filter === 'all') {
      queryDate = null;
    } else {
      const today = new Date();
      const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
      queryDate = { $gte: start, $lt: end };
    }

    const scheduledFilter = queryDate 
      ? { status: AppointmentStatus.SCHEDULED, scheduledDate: queryDate } 
      : { status: AppointmentStatus.SCHEDULED };
    const dateFilter = queryDate ? { scheduledDate: queryDate } : {};

    const [pendingCount, todayCount] = await Promise.all([
      this.appointmentModel.countDocuments(scheduledFilter),
      this.appointmentModel.countDocuments(dateFilter),
    ]);

    return {
      pendingApprovals: pendingCount,
      todayAppointments: todayCount,
    };
  }

  async getQueue(filter?: string) {
    let queryDate: any = {};
    if (filter === 'tomorrow') {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const start = new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate());
      const end = new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate() + 1);
      queryDate = { $gte: start, $lt: end };
    } else if (filter === 'all') {
      queryDate = null;
    } else {
      const today = new Date();
      const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
      queryDate = { $gte: start, $lt: end };
    }

    const findFilter = queryDate 
      ? { status: AppointmentStatus.CHECKED_IN, scheduledDate: queryDate } 
      : { status: AppointmentStatus.CHECKED_IN };

    return this.appointmentModel
      .find(findFilter)
      .populate('petId', 'name breed species')
      .populate('ownerId', 'fullName phone')
      .sort({ checkInTime: 1, scheduledTime: 1 })
      .exec();
  }

  async getCalendarHub(startDate: string, endDate: string) {
    const start = new Date(startDate);
    const end = new Date(endDate);

    // Validate dates
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new BadRequestException('Invalid date format');
    }

    const appointments = await this.appointmentModel
      .find({
        scheduledDate: { $gte: start, $lte: end },
      })
      .populate('petId', 'name species photoUrl')
      .populate('ownerId', 'fullName phone')
      .populate('doctorId', 'fullName photoUrl')
      .populate('staffId', 'fullName photoUrl')
      .sort({ scheduledDate: 1, scheduledTime: 1 })
      .exec();

    return appointments.map(apt => {
      let assignee = null;
      if (apt.appointmentType === AppointmentType.MEDICAL && apt.doctorId) {
        assignee = {
          name: (apt.doctorId as any).fullName,
          photoUrl: (apt.doctorId as any).photoUrl,
          roleLabel: 'Bác sĩ',
        };
      } else if (apt.appointmentType === AppointmentType.GROOMING && apt.staffId) {
        assignee = {
          name: (apt.staffId as any).fullName,
          photoUrl: (apt.staffId as any).photoUrl,
          roleLabel: 'Chuyên viên Spa',
        };
      }

      const datePart =
        apt.scheduledDate instanceof Date
          ? new Date(apt.scheduledDate.getTime() - apt.scheduledDate.getTimezoneOffset() * 60000)
              .toISOString()
              .split('T')[0]
          : String(apt.scheduledDate).split('T')[0];

      return {
        id: apt._id,
        scheduledAt: datePart,
        scheduledTime: apt.scheduledTime,
        appointmentType: apt.appointmentType,
        status: apt.status,
        pet: apt.petId
          ? {
              name: (apt.petId as any).name,
              species: (apt.petId as any).species,
              photoUrl: (apt.petId as any).photoUrl,
            }
          : null,
        owner: apt.ownerId
          ? {
              name: (apt.ownerId as any).fullName,
              phone: (apt.ownerId as any).phone,
            }
          : null,
        assignee,
      };
    });
  }

  async findAll(query: AppointmentListQueryDto, user: any) {
    const {
      page = 1,
      limit = 20,
      status,
      appointmentType,
      doctorId,
      staffId,
      ownerId,
      scheduledDate,
    } = query;

    const filter: any = {};

    // RBAC: Khách hàng chỉ xem lịch của chính họ
    if (user.role === 'OWNER') {
      filter.ownerId = new Types.ObjectId(user.userId);
    } else {
      if (ownerId) {
        filter.ownerId = new Types.ObjectId(ownerId);
      }
    }

    if (status) filter.status = status;
    if (appointmentType) filter.appointmentType = appointmentType;
    if (doctorId) filter.doctorId = new Types.ObjectId(doctorId);
    if (staffId) filter.staffId = new Types.ObjectId(staffId);

    if (scheduledDate) {
      const parsedDate = new Date(scheduledDate);
      if (!isNaN(parsedDate.getTime())) {
        const startOfDay = new Date(
          parsedDate.getFullYear(),
          parsedDate.getMonth(),
          parsedDate.getDate(),
        );
        const endOfDay = new Date(
          parsedDate.getFullYear(),
          parsedDate.getMonth(),
          parsedDate.getDate() + 1,
        );
        filter.scheduledDate = { $gte: startOfDay, $lt: endOfDay };
      }
    }

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.appointmentModel
        .find(filter)
        .sort({ scheduledDate: -1, scheduledTime: -1 })
        .skip(skip)
        .limit(limit)
        .populate('petId', 'name breed species weightKg')
        .populate('ownerId', 'fullName phone')
        .populate('doctorId', 'fullName')
        .populate('staffId', 'fullName')
        .exec(),
      this.appointmentModel.countDocuments(filter).exec(),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      items: items.map(apt => {
        const datePart =
          apt.scheduledDate instanceof Date
            ? new Date(apt.scheduledDate.getTime() - apt.scheduledDate.getTimezoneOffset() * 60000)
                .toISOString()
                .split('T')[0]
            : String(apt.scheduledDate).split('T')[0];
        const scheduledAt = `${datePart}T${apt.scheduledTime}:00.000+07:00`;
        return {
          id: apt._id,
          petId: apt.petId,
          ownerId: apt.ownerId,
          doctorId: apt.doctorId,
          staffId: apt.staffId,
          appointmentType: apt.appointmentType,
          scheduledAt,
          scheduledDate: apt.scheduledDate,
          scheduledTime: apt.scheduledTime,
          estimatedDurationMinutes: apt.estimatedDuration,
          status: apt.status,
          qrCode: apt.qrCode,
        };
      }),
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

  async findById(id: string, user: any) {
    const apt = await this.appointmentModel
      .findById(id)
      .populate('petId', 'name breed species weightKg gender ageYears allergies')
      .populate('ownerId', 'fullName phone email')
      .populate('doctorId', 'fullName')
      .populate('staffId', 'fullName')
      .exec();

    if (!apt) {
      throw new NotFoundException('Không tìm thấy cuộc hẹn');
    }

    if (user.role === 'OWNER' && apt.ownerId && apt.ownerId._id.toString() !== user.userId) {
      throw new BadRequestException('Không có quyền xem cuộc hẹn này');
    }

    return {
      _id: apt._id,
      petId: apt.petId,
      ownerId: apt.ownerId,
      doctorId: apt.doctorId,
      staffId: apt.staffId,
      appointmentType: apt.appointmentType,
      scheduledDate: apt.scheduledDate,
      scheduledTime: apt.scheduledTime,
      estimatedDurationMinutes: apt.estimatedDuration,
      status: apt.status,
      qrCode: apt.qrCode,
      reason: (apt as any).symptoms || apt.notes || 'Khám bệnh',
      notes: apt.notes,
      // Grooming & Additional fields
      selectedServices: (apt as any).selectedServices,
      progressLog: (apt as any).progressLog,
      coatType: (apt as any).coatType,
      weightKg: (apt as any).weightKg,
      arrivalTime: apt.arrivalTime,
      checkedOutAt: apt.checkedOutAt,
      arrivalNotes: apt.arrivalNotes,
    };
  }

  async findMedical(query: MedicalAppointmentListQueryDto, user: any) {
    const { page = 1, limit = 20, status, doctorId, ownerId, scheduledDate } = query;

    const filter: any = { appointmentType: AppointmentType.MEDICAL };

    // RBAC: Khách hàng chỉ xem lịch của chính họ
    if (user.role === 'OWNER') {
      filter.ownerId = new Types.ObjectId(user.userId);
    } else {
      if (ownerId) {
        filter.ownerId = new Types.ObjectId(ownerId);
      }
    }

    if (status) filter.status = status;
    if (doctorId) filter.doctorId = new Types.ObjectId(doctorId);

    if (scheduledDate) {
      const parsedDate = new Date(scheduledDate);
      if (!isNaN(parsedDate.getTime())) {
        const startOfDay = new Date(
          parsedDate.getFullYear(),
          parsedDate.getMonth(),
          parsedDate.getDate(),
        );
        const endOfDay = new Date(
          parsedDate.getFullYear(),
          parsedDate.getMonth(),
          parsedDate.getDate() + 1,
        );
        filter.scheduledDate = { $gte: startOfDay, $lt: endOfDay };
      }
    }

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.appointmentModel
        .find(filter)
        .sort({ scheduledDate: -1, scheduledTime: -1 })
        .skip(skip)
        .limit(limit)
        .populate('petId', 'name breed species weightKg')
        .populate('ownerId', 'fullName phone')
        .populate('doctorId', 'fullName')
        .populate('staffId', 'fullName')
        .exec(),
      this.appointmentModel.countDocuments(filter).exec(),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      items: items.map(apt => {
        const datePart =
          apt.scheduledDate instanceof Date
            ? new Date(apt.scheduledDate.getTime() - apt.scheduledDate.getTimezoneOffset() * 60000)
                .toISOString()
                .split('T')[0]
            : String(apt.scheduledDate).split('T')[0];
        const scheduledAt = `${datePart}T${apt.scheduledTime}:00.000+07:00`;
        return {
          id: apt._id,
          petId: apt.petId,
          ownerId: apt.ownerId,
          doctorId: apt.doctorId,
          appointmentType: apt.appointmentType,
          scheduledAt,
          scheduledDate: apt.scheduledDate,
          scheduledTime: apt.scheduledTime,
          estimatedDurationMinutes: apt.estimatedDuration,
          status: apt.status,
          qrCode: apt.qrCode,
          symptoms: (apt as any).symptoms,
          medicalRecordId: (apt as any).examSessionId,
        };
      }),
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

  async findGrooming(query: GroomingAppointmentListQueryDto, user: any) {
    const { page = 1, limit = 20, status, staffId, ownerId, scheduledDate } = query;

    const filter: any = { appointmentType: AppointmentType.GROOMING };

    // RBAC: Khách hàng chỉ xem lịch của chính họ
    if (user.role === 'OWNER') {
      filter.ownerId = new Types.ObjectId(user.userId);
    } else {
      if (ownerId) {
        filter.ownerId = new Types.ObjectId(ownerId);
      }
    }

    if (status) filter.status = status;
    if (staffId) filter.staffId = new Types.ObjectId(staffId);

    if (scheduledDate) {
      const parsedDate = new Date(scheduledDate);
      if (!isNaN(parsedDate.getTime())) {
        filter.scheduledDate = parsedDate;
      }
    }

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.appointmentModel
        .find(filter)
        .sort({ scheduledDate: -1, scheduledTime: -1 })
        .skip(skip)
        .limit(limit)
        .populate('petId', 'name breed species weightKg')
        .populate('ownerId', 'fullName phone')
        .populate('doctorId', 'fullName')
        .populate('staffId', 'fullName')
        .exec(),
      this.appointmentModel.countDocuments(filter).exec(),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      items: items.map(apt => {
        const datePart =
          apt.scheduledDate instanceof Date
            ? new Date(apt.scheduledDate.getTime() - apt.scheduledDate.getTimezoneOffset() * 60000)
                .toISOString()
                .split('T')[0]
            : String(apt.scheduledDate).split('T')[0];
        const scheduledAt = `${datePart}T${apt.scheduledTime}:00.000+07:00`;
        const groomingApt = apt as any;
        return {
          id: apt._id,
          petId: apt.petId,
          ownerId: apt.ownerId,
          staffId: apt.staffId,
          appointmentType: apt.appointmentType,
          scheduledAt,
          scheduledDate: apt.scheduledDate,
          scheduledTime: apt.scheduledTime,
          estimatedDurationMinutes: apt.estimatedDuration,
          status: apt.status,
          qrCode: apt.qrCode,
          coatType: groomingApt.coatType,
          selectedServices: groomingApt.selectedServices,
        };
      }),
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

  async createUnifiedAppointment(dto: CreateAppointmentDto, user: any, idempotencyKey: string) {
    if (dto.type === AppointmentType.MEDICAL) {
      const medicalDto: any = {
        petId: dto.petId,
        doctorId: dto.doctorId,
        appointmentType: dto.type,
        scheduledDate: dto.scheduledDate,
        scheduledTime: dto.scheduledTime,
        symptoms: dto.symptoms,
      };
      return this.createMedical(medicalDto, user, idempotencyKey);
    } else if (dto.type === AppointmentType.GROOMING) {
      const groomingDto: any = {
        petId: dto.petId,
        staffId: dto.assignedTo,
        appointmentType: dto.type,
        scheduledDate: dto.scheduledDate,
        scheduledTime: dto.scheduledTime,
        serviceIds: [dto.serviceId], // createGrooming expects array
        specialRequests: dto.notes,
      };
      return this.createGrooming(groomingDto, user, idempotencyKey);
    }
    throw new BadRequestException('Loại cuộc hẹn không hợp lệ');
  }

  async createMedical(dto: CreateMedicalAppointmentDto, _user: any, idempotencyKey: string) {
    // 1. Idempotency Key check
    if (idempotencyKey) {
      const existingApt = await this.appointmentModel.findOne({ idempotencyKey }).exec();
      if (existingApt) {
        return {
          appointmentId: existingApt._id,
          qrCode: existingApt.qrCode,
          isDuplicate: true,
        };
      }
    }

    // 2. Retrieve pet & verify existence
    const pet = await this.petModel.findById(dto.petId).exec();
    if (!pet) {
      throw new NotFoundException('Không tìm thấy thú cưng');
    }

    // 3. Retrieve doctor & verify existence
    const doctor = await this.userModel
      .findOne({
        _id: new Types.ObjectId(dto.doctorId),
        role: UserRole.DOCTOR,
        status: AccountStatus.ACTIVE,
      })
      .exec();
    if (!doctor) {
      throw new NotFoundException('Không tìm thấy bác sĩ');
    }

    // 4. Doctor schedule / Leave check
    const scheduledDateObj = new Date(dto.scheduledDate);
    const leave = await this.leaveRequestModel
      .findOne({
        employeeId: doctor._id,
        status: LeaveStatus.APPROVED,
        dateFrom: { $lte: scheduledDateObj },
        dateTo: { $gte: scheduledDateObj },
      })
      .exec();
    if (leave) {
      throw new BadRequestException('Bác sĩ đã xin nghỉ phép vào ngày này');
    }

    const schedule = await this.employeeScheduleModel
      .findOne({
        employeeId: doctor._id,
        isActive: true,
      })
      .exec();
    if (!schedule) {
      throw new BadRequestException('Bác sĩ không có lịch trực vào ngày này');
    }

    const [year, month, day] = dto.scheduledDate.split('-').map(Number);
    const localDate = new Date(year, month - 1, day);
    const dayOfWeek = localDate.getDay();
    const slots = schedule.weeklyHours.filter(h => h.dayOfWeek === dayOfWeek && !h.isLeaveDay);

    const scheduledTimeMinutes = timeToMinutes(dto.scheduledTime);
    let isWithinWorkingHours = false;
    for (const slot of slots) {
      const startMin = timeToMinutes(slot.startTime);
      const endMin = timeToMinutes(slot.endTime);
      if (scheduledTimeMinutes >= startMin && scheduledTimeMinutes + 30 <= endMin) {
        isWithinWorkingHours = true;
        break;
      }
    }
    if (!isWithinWorkingHours) {
      throw new BadRequestException('Khung giờ này không nằm trong lịch trực của bác sĩ');
    }

    // 5. Pessimistic Lock check via slotKey
    const slotKey = `${dto.doctorId}:${dto.scheduledDate}:${dto.scheduledTime}`;
    const existing = await this.appointmentModel.findOne({ slotKey }).exec();
    if (existing) {
      throw new ConflictException({
        code: 'SLOT_CONFLICT',
        message: 'Khung giờ vừa bị khách hàng khác đặt',
      });
    }

    // 6. Create appointment
    const appointment = new this.medicalAppointmentModel({
      petId: pet._id,
      ownerId: new Types.ObjectId(pet.ownerId),
      doctorId: doctor._id,
      appointmentType: AppointmentType.MEDICAL,
      scheduledDate: scheduledDateObj,
      scheduledTime: dto.scheduledTime,
      estimatedDuration: 30, // Default 30 mins
      symptoms: dto.symptoms,
      notes: dto.notes,
      status: AppointmentStatus.SCHEDULED,
      slotKey,
      idempotencyKey,
    });
    try {
      await appointment.save();
    } catch (error: any) {
      if (error.code === 11000) {
        throw new ConflictException({
          code: 'SLOT_CONFLICT',
          message: 'Khung giờ vừa bị khách hàng khác đặt (Lỗi dữ liệu đồng thời)',
        });
      }
      throw error;
    }

    return {
      appointmentId: appointment._id,
      qrCode: appointment.qrCode,
    };
  }

  async createGrooming(dto: CreateGroomingAppointmentDto, _user: any, idempotencyKey: string) {
    // 1. Idempotency Key check
    if (idempotencyKey) {
      const existingApt = await this.appointmentModel.findOne({ idempotencyKey }).exec();
      if (existingApt) {
        return {
          appointmentId: existingApt._id,
          qrCode: existingApt.qrCode,
          isDuplicate: true,
        };
      }
    }

    // 2. Retrieve pet & verify existence
    const pet = await this.petModel.findById(dto.petId).exec();
    if (!pet) {
      throw new NotFoundException('Không tìm thấy thú cưng');
    }

    // 3. Determine size tier
    let size: 'SMALL' | 'MEDIUM' | 'LARGE' | 'XLARGE' = 'SMALL';
    const weight = pet.weightKg || 0;
    if (pet.species === 'CAT') {
      if (weight <= 4) size = 'SMALL';
      else if (weight <= 8) size = 'MEDIUM';
      else size = 'LARGE';
    } else {
      if (weight <= 10) size = 'SMALL';
      else if (weight <= 25) size = 'MEDIUM';
      else if (weight <= 45) size = 'LARGE';
      else size = 'XLARGE';
    }

    // 4. Staff allocation logic
    let assignedStaffId: Types.ObjectId;
    const dateStr = dto.scheduledDate;

    if (dto.staffId) {
      const staffUser = await this.userModel
        .findOne({
          _id: new Types.ObjectId(dto.staffId),
          role: { $in: [UserRole.STAFF, UserRole.DOCTOR] },
          status: AccountStatus.ACTIVE,
        })
        .exec();
      if (!staffUser) {
        throw new BadRequestException('Nhân viên không hợp lệ hoặc đã bị khóa');
      }
      const slotKey = `${dto.staffId}:${dateStr}:${dto.scheduledTime}`;
      const conflict = await this.appointmentModel
        .findOne({
          slotKey,
          status: { $ne: AppointmentStatus.CANCELLED },
        })
        .exec();
      if (conflict) {
        throw new ConflictException({
          code: 'SLOT_CONFLICT',
          message: 'Khung giờ của nhân viên này đã được đặt',
        });
      }
      assignedStaffId = staffUser._id;
    } else {
      const allStaff = await this.userModel
        .find({
          role: { $in: [UserRole.STAFF, UserRole.DOCTOR] },
          status: AccountStatus.ACTIVE,
        })
        .exec();
      if (allStaff.length === 0) {
        throw new BadRequestException('Không có nhân viên làm đẹp khả dụng');
      }

      let freeStaff = null;
      for (const staff of allStaff) {
        const slotKey = `${staff._id.toString()}:${dateStr}:${dto.scheduledTime}`;
        const conflict = await this.appointmentModel
          .findOne({
            slotKey,
            status: { $ne: AppointmentStatus.CANCELLED },
          })
          .exec();
        if (!conflict) {
          freeStaff = staff;
          break;
        }
      }
      if (!freeStaff) {
        throw new ConflictException({
          code: 'NO_STAFF_AVAILABLE',
          message: 'Không có nhân viên rảnh vào khung giờ này',
        });
      }
      assignedStaffId = freeStaff._id;
    }

    // 5. Grooming services validation & calculations
    const serviceObjectIds = dto.serviceIds.map(id => new Types.ObjectId(id));
    const services = await this.groomingServiceModel
      .find({
        _id: { $in: serviceObjectIds },
        isActive: true,
      })
      .exec();
    if (services.length !== dto.serviceIds.length) {
      throw new BadRequestException('Một hoặc nhiều dịch vụ làm đẹp không hợp lệ');
    }

    let totalDuration = 0;
    const selectedServices = [];

    for (const svc of services) {
      if (svc.petType && (svc.petType as string) !== (pet.species as string)) {
        throw new BadRequestException(
          `Dịch vụ '${svc.name}' chỉ dành cho loài ${svc.petType}, nhưng thú cưng của bạn là loài ${pet.species}`,
        );
      }
      const tier = svc.sizeTiers.find(t => t.size.toUpperCase() === size);
      if (!tier) {
        throw new BadRequestException(`Dịch vụ ${svc.name} không hỗ trợ kích thước ${size}`);
      }
      totalDuration += svc.duration + (tier.extraMinutes || 0);
      selectedServices.push({
        serviceId: svc._id,
        serviceName: svc.name,
        category: svc.category,
        durationMinutes: svc.duration,
        priceSnapshot: tier.price,
        extraMinutes: tier.extraMinutes || 0,
      });
    }

    // 6. Create grooming appointment
    const slotKey = `${assignedStaffId.toString()}:${dateStr}:${dto.scheduledTime}`;
    const appointment = new this.groomingAppointmentModel({
      petId: pet._id,
      ownerId: new Types.ObjectId(pet.ownerId),
      staffId: assignedStaffId,
      appointmentType: AppointmentType.GROOMING,
      scheduledDate: new Date(dto.scheduledDate),
      scheduledTime: dto.scheduledTime,
      estimatedDuration: totalDuration,
      coatType: dto.coatType,
      notes: dto.specialRequests,
      status: AppointmentStatus.SCHEDULED,
      slotKey,
      idempotencyKey,
      selectedServices,
      progressLog: [],
    });
    try {
      await appointment.save();
    } catch (error: any) {
      if (error.code === 11000) {
        throw new ConflictException({
          code: 'SLOT_CONFLICT',
          message: 'Khung giờ vừa bị khách hàng khác đặt (Lỗi dữ liệu đồng thời)',
        });
      }
      throw error;
    }

    return {
      appointmentId: appointment._id,
      qrCode: appointment.qrCode,
    };
  }

  async createMedicalFollowUp(
    dto: CreateFollowUpAppointmentDto,
    user: any,
    idempotencyKey: string,
  ) {
    const existingByIdempotency = await this.appointmentModel.findOne({ idempotencyKey });
    if (existingByIdempotency) {
      return existingByIdempotency;
    }

    const previousRecord = await this.medicalRecordModel.findById(dto.previousMedicalRecordId);
    if (!previousRecord) {
      throw new NotFoundException('Không tìm thấy bệnh án gốc');
    }

    const petId = previousRecord.petId;
    const pet = await this.petModel.findById(petId);
    if (!pet || pet.status !== 'ACTIVE') {
      throw new BadRequestException('Thú cưng không tồn tại hoặc không còn hoạt động');
    }

    // Check if there's already a follow-up appointment for this record
    const existingFollowUp = await this.appointmentModel.findOne({
      isFollowUp: true,
      followUpFromRecordId: previousRecord._id,
      status: { $nin: [AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW] },
    });

    if (existingFollowUp) {
      throw new ConflictException(
        `Bệnh án này đã có lịch hẹn tái khám vào ngày ${existingFollowUp.scheduledDate.toISOString().split('T')[0]}.`,
      );
    }

    const doctorId = dto.doctorId || previousRecord.doctorId;
    const doctor = await this.userModel.findById(doctorId);
    if (!doctor || doctor.role !== UserRole.DOCTOR || doctor.status !== AccountStatus.ACTIVE) {
      throw new NotFoundException('Bác sĩ không tồn tại hoặc không hoạt động');
    }

    const scheduledDate = new Date(dto.scheduledDate);
    const dayOfWeek = scheduledDate.getDay();
    const schedule = await this.employeeScheduleModel.findOne({
      employeeId: doctor._id,
      isActive: true,
      effectiveFrom: { $lte: scheduledDate },
      $or: [{ effectiveTo: null }, { effectiveTo: { $gte: scheduledDate } }],
    });

    if (!schedule) {
      throw new ConflictException('Bác sĩ chưa có lịch làm việc trong thời gian này');
    }

    const requestedMinutes = timeToMinutes(dto.scheduledTime);
    const daySchedule = schedule.weeklyHours.find(h => h.dayOfWeek === dayOfWeek && !h.isLeaveDay);
    if (!daySchedule) {
      throw new ConflictException('Bác sĩ không làm việc vào ngày này');
    }

    const shiftStart = timeToMinutes(daySchedule.startTime);
    const shiftEnd = timeToMinutes(daySchedule.endTime);
    if (requestedMinutes < shiftStart || requestedMinutes >= shiftEnd) {
      throw new ConflictException(
        `Bác sĩ chỉ làm việc từ ${daySchedule.startTime} đến ${daySchedule.endTime}`,
      );
    }

    // Conflict logic simplified for slot
    const slotKey = `${doctorId}_${dto.scheduledDate}_${dto.scheduledTime}`;
    const existingSlot = await this.appointmentModel.findOne({
      slotKey,
      status: { $nin: [AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW] },
    });
    if (existingSlot) {
      throw new ConflictException('Bác sĩ đã có lịch hẹn khác vào khung giờ này');
    }

    const newAppt = new this.medicalAppointmentModel({
      petId: pet._id,
      ownerId: pet.ownerId,
      doctorId: doctor._id,
      appointmentType: AppointmentType.MEDICAL,
      scheduledDate,
      scheduledTime: dto.scheduledTime,
      estimatedDuration: 30, // 30 phút mặc định cho tái khám
      status: AppointmentStatus.SCHEDULED,
      qrCode: `APP-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
      idempotencyKey,
      slotKey,
      notes: dto.notes,
      symptoms: 'Tái khám',
      isFollowUp: true,
      followUpFromRecordId: previousRecord._id,
    });

    await newAppt.save();

    await this.auditLogsService.createLog({
      performedBy: user.userId,
      action: 'CREATE',
      targetUserId: doctor._id,
      oldValue: null,
      newValue: { appointmentId: newAppt._id, type: 'MEDICAL_FOLLOWUP' },
      reason: 'Đặt lịch tái khám',
      result: 'SUCCESS',
      ipAddress: null,
      userAgent: null,
    });

    return newAppt;
  }

    // Thêm duration vào method
  async getAvailableSlots(type: string, date: string, employeeId?: string, duration?: number) {
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) {
      throw new BadRequestException('Định dạng ngày không hợp lệ. Vui lòng gửi YYYY-MM-DD');
    }

    const [year, month, day] = date.split('-').map(Number);
    const localDate = new Date(year, month - 1, day);
    const dayOfWeek = localDate.getDay();
    const parsedDate = new Date(date);

    const requiredRole = type.toUpperCase() === 'MEDICAL' ? UserRole.DOCTOR : UserRole.STAFF;
    const employeeQuery: any = {
      role: requiredRole,
      status: AccountStatus.ACTIVE,
    };
    if (employeeId) {
      employeeQuery._id = new Types.ObjectId(employeeId);
    }
    
    const activeEmployees = await this.userModel.find(employeeQuery).exec();

    const mergedAvailableSlotsSet = new Set<string>();

    for (const employee of activeEmployees) {
      const leave = await this.leaveRequestModel
        .findOne({
          employeeId: employee._id,
          status: LeaveStatus.APPROVED,
          dateFrom: { $lte: parsedDate },
          dateTo: { $gte: parsedDate },
        })
        .exec();

      if (leave) continue;

      const schedule = await this.employeeScheduleModel
        .findOne({
          employeeId: employee._id,
          isActive: true,
        })
        .exec();

      if (!schedule) continue;

      const slots = schedule.weeklyHours.filter(h => h.dayOfWeek === dayOfWeek && !h.isLeaveDay);

      const employeeAvailableSlotsSet = new Set<string>();

      for (const slot of slots) {
        const startMinutes = timeToMinutes(slot.startTime);
        const endMinutes = timeToMinutes(slot.endTime);

        for (let m = startMinutes; m + 30 <= endMinutes; m += 30) {
          employeeAvailableSlotsSet.add(minutesToTime(m));
        }
      }

      const bookedAppointmentsQuery: any = {
        scheduledDate: parsedDate,
        status: { $ne: AppointmentStatus.CANCELLED },
      };

      if (type.toUpperCase() === 'MEDICAL') {
        bookedAppointmentsQuery.doctorId = employee._id;
      } else {
        bookedAppointmentsQuery.staffId = employee._id;
      }

      const bookedAppointments = await this.appointmentModel.find(bookedAppointmentsQuery).exec();

      // Xóa các khung giờ đã được đặt, bao gồm cả thời gian diễn ra
      for (const apt of bookedAppointments) {
        const startMin = timeToMinutes(apt.scheduledTime);
        const durationMin = apt.estimatedDuration || 30; // Mặc định 30 phút
        const endMin = startMin + durationMin;
        
        for (let m = startMin; m < endMin; m += 30) {
          employeeAvailableSlotsSet.delete(minutesToTime(m));
        }
      }

      // Nếu có yêu cầu duration, lọc các slot đảm bảo đủ thời gian trống liên tục
      if (duration && duration > 30) {
        const slotsArray = Array.from(employeeAvailableSlotsSet).sort();
        for (const slot of slotsArray) {
          const startMin = timeToMinutes(slot);
          let isContinuous = true;
          for (let m = startMin + 30; m < startMin + duration; m += 30) {
            if (!employeeAvailableSlotsSet.has(minutesToTime(m))) {
              isContinuous = false;
              break;
            }
          }
          if (!isContinuous) {
            employeeAvailableSlotsSet.delete(slot);
          }
        }
      }

      for (const availableSlot of employeeAvailableSlotsSet) {
        mergedAvailableSlotsSet.add(availableSlot);
      }
    }

    return Array.from(mergedAvailableSlotsSet).sort();
  }

  async updateEmployeeSchedule(employeeId: string, dto: UpdateEmployeeScheduleDto) {
    let schedule = await this.employeeScheduleModel
      .findOne({
        employeeId: new Types.ObjectId(employeeId),
      })
      .exec();

    if (!schedule) {
      schedule = new this.employeeScheduleModel({
        employeeId: new Types.ObjectId(employeeId),
        weeklyHours: [],
        isActive: true,
      });
    }

    schedule.weeklyHours = dto.schedules.map(s => ({
      dayOfWeek: s.dayOfWeek,
      startTime: s.startTime,
      endTime: s.endTime,
      isLeaveDay: false,
    }));

    return schedule.save();
  }

  async findByIdentifier(identifier: string) {
    if (Types.ObjectId.isValid(identifier)) {
      return this.appointmentModel
        .findOne({
          $or: [{ _id: new Types.ObjectId(identifier) }, { qrCode: identifier }],
        })
        .exec();
    }
    return this.appointmentModel.findOne({ qrCode: identifier }).exec();
  }

  async addProgressLog(identifier: string, dto: AddProgressLogDto, photos: any[], staffId: string) {
    const appointment = await this.findByIdentifier(identifier);
    if (!appointment) {
      throw new NotFoundException('Không tìm thấy lịch hẹn');
    }

    if (appointment.appointmentType !== AppointmentType.GROOMING) {
      throw new BadRequestException(
        'Chỉ có thể cập nhật tiến trình cho lịch hẹn làm đẹp (Spa/Grooming)',
      );
    }

    const photoUrls = photos?.map((p: any) => `/uploads/appointments/${p.filename}`) || [];

    const groomingApt = appointment as unknown as GroomingAppointmentDocument;
    groomingApt.progressLog.push({
      stepName: dto.stepName,
      completedAt: new Date(),
      staffId: new Types.ObjectId(staffId),
      photos: photoUrls,
      notes: dto.notes,
    });

    await appointment.save();

    return {
      appointmentId: appointment._id,
      stepName: dto.stepName,
      photosUploaded: photoUrls.length,
    };
  }

  async checkIn(identifier: string, dto: CheckInAppointmentDto, staffId: string) {
    const appointment = await this.findByIdentifier(identifier);
    if (!appointment) {
      throw new NotFoundException('Không tìm thấy lịch hẹn');
    }
    const appointmentId = appointment._id.toString();
    if (appointment.appointmentType === AppointmentType.MEDICAL) {
      return this.checkInMedical(appointmentId, dto, staffId);
    } else if (appointment.appointmentType === AppointmentType.GROOMING) {
      return this.checkInGrooming(appointmentId, dto, staffId);
    } else {
      throw new BadRequestException('Loại lịch hẹn không được hỗ trợ check-in');
    }
  }

  async checkInGrooming(
    appointmentId: string,
    dto: CheckInGroomingAppointmentDto,
    staffId: string,
  ) {
    const appointment = await this.appointmentModel.findById(appointmentId).exec();
    if (!appointment) {
      throw new NotFoundException('Không tìm thấy lịch hẹn');
    }

    if (appointment.appointmentType !== AppointmentType.GROOMING) {
      throw new BadRequestException('Lịch hẹn không phải loại làm đẹp/grooming');
    }

    if (appointment.status !== AppointmentStatus.SCHEDULED) {
      throw new BadRequestException('Lịch hẹn phải ở trạng thái SCHEDULED mới có thể check-in');
    }

    appointment.status = AppointmentStatus.IN_PROGRESS;
    appointment.arrivalTime = new Date();
    appointment.checkedInBy = new Types.ObjectId(staffId);

    if (dto.arrivalNotes) {
      appointment.arrivalNotes = dto.arrivalNotes;
    }
    if (dto.actualWeightKg !== undefined) {
      (appointment as unknown as GroomingAppointmentDocument).weightKg = dto.actualWeightKg;
    }
    await appointment.save();

    const pet = await this.petModel.findById(appointment.petId).exec();
    if (pet && dto.actualWeightKg !== undefined) {
      pet.weightKg = dto.actualWeightKg;
      pet.weightHistory.push({
        weight: dto.actualWeightKg,
        recordedAt: new Date(),
      });
      await pet.save();
    }

    await this.auditLogsService.createLog({
      performedBy: new Types.ObjectId(staffId),
      action: 'APPOINTMENT_CHECK_IN',
      targetUserId: appointment.ownerId,
      oldValue: AppointmentStatus.SCHEDULED,
      newValue: AppointmentStatus.IN_PROGRESS,
      reason: dto.arrivalNotes || 'Staff check-in grooming',
      result: 'SUCCESS',
      timestamp: new Date(),
    });

    const petName = pet ? pet.name : 'thú cưng';
    const ownerNotification = new this.notificationModel({
      recipientId: appointment.ownerId,
      type: NotificationType.APPOINTMENT_REMINDER,
      channel: NotificationChannel.PUSH,
      title: 'Xác nhận tiếp nhận thú cưng (Check-in)',
      body: `Bé ${petName} đã được tiếp nhận thành công tại quầy và bắt đầu thực hiện dịch vụ.`,
      status: NotificationStatus.SENT,
      referenceId: appointment._id,
      referenceType: 'Appointment',
      sentAt: new Date(),
    });
    await ownerNotification.save();

    return {
      appointmentId: appointment._id,
      status: appointment.status,
      arrivalTime: appointment.arrivalTime,
    };
  }

  async checkInMedical(appointmentId: string, dto: CheckInMedicalAppointmentDto, staffId: string) {
    const appointment = await this.appointmentModel.findById(appointmentId).exec();
    if (!appointment) {
      throw new NotFoundException('Không tìm thấy lịch hẹn');
    }

    if (appointment.appointmentType !== AppointmentType.MEDICAL) {
      throw new BadRequestException('Lịch hẹn không phải loại khám bệnh/medical');
    }

    if (appointment.status !== AppointmentStatus.SCHEDULED) {
      throw new BadRequestException('Lịch hẹn phải ở trạng thái SCHEDULED mới có thể check-in');
    }

    appointment.status = AppointmentStatus.IN_PROGRESS;
    appointment.arrivalTime = new Date();
    appointment.checkedInBy = new Types.ObjectId(staffId);

    if (dto.arrivalNotes) {
      appointment.arrivalNotes = dto.arrivalNotes;
    }
    if (dto.actualWeightKg !== undefined) {
      (appointment as unknown as MedicalAppointmentDocument).weightKg = dto.actualWeightKg;
    }
    await appointment.save();

    const pet = await this.petModel.findById(appointment.petId).exec();
    if (pet && dto.actualWeightKg !== undefined) {
      pet.weightKg = dto.actualWeightKg;
      pet.weightHistory.push({
        weight: dto.actualWeightKg,
        recordedAt: new Date(),
      });
      await pet.save();
    }

    await this.auditLogsService.createLog({
      performedBy: new Types.ObjectId(staffId),
      action: 'APPOINTMENT_CHECK_IN',
      targetUserId: appointment.ownerId,
      oldValue: AppointmentStatus.SCHEDULED,
      newValue: AppointmentStatus.IN_PROGRESS,
      reason: dto.arrivalNotes || 'Staff check-in medical',
      result: 'SUCCESS',
      timestamp: new Date(),
    });

    const petName = pet ? pet.name : 'thú cưng';
    const ownerNotification = new this.notificationModel({
      recipientId: appointment.ownerId,
      type: NotificationType.APPOINTMENT_REMINDER,
      channel: NotificationChannel.PUSH,
      title: 'Xác nhận tiếp nhận thú cưng (Check-in)',
      body: `Bé ${petName} đã được tiếp nhận thành công tại quầy và bắt đầu thực hiện dịch vụ.`,
      status: NotificationStatus.SENT,
      referenceId: appointment._id,
      referenceType: 'Appointment',
      sentAt: new Date(),
    });
    await ownerNotification.save();

    return {
      appointmentId: appointment._id,
      status: appointment.status,
      arrivalTime: appointment.arrivalTime,
    };
  }

  async updateStatus(id: string, status: string, userId: string) {
    const appointment = await this.appointmentModel.findById(id).exec();
    if (!appointment) {
      throw new NotFoundException('Không tìm thấy lịch hẹn');
    }

    const oldStatus = appointment.status;
    appointment.status = status as AppointmentStatus;
    await appointment.save();

    await this.auditLogsService.createLog({
      performedBy: new Types.ObjectId(userId),
      action: 'UPDATE_APPOINTMENT' as any,
      targetUserId: appointment.ownerId,
      oldValue: { status: oldStatus },
      newValue: { status: appointment.status },
      reason: 'Bác sĩ cập nhật trạng thái',
      result: 'SUCCESS',
      timestamp: new Date(),
    });

    if (appointment.status === AppointmentStatus.COMPLETED && oldStatus !== AppointmentStatus.COMPLETED) {
      const pet = await this.petModel.findById(appointment.petId).exec();
      const petName = pet ? pet.name : 'thú cưng';
      await this.notificationsService.createNotification({
        recipientId: appointment.ownerId,
        type: NotificationType.SYSTEM_ALERT,
        channel: NotificationChannel.IN_APP,
        title: 'Dịch vụ đã hoàn thành',
        body: `Dịch vụ ${appointment.appointmentType === 'GROOMING' ? 'Làm đẹp' : 'Khám bệnh'} của thú cưng ${petName} đã hoàn tất. Cảm ơn bạn đã sử dụng dịch vụ!`,
      });
    }

    return {
      appointmentId: appointment._id,
      status: appointment.status,
    };
  }

  async cancelByDoctor(id: string, userId: string, cancelReason: string) {
    const appointment = await this.appointmentModel.findById(id).populate('petId', 'name').exec();
    if (!appointment) {
      throw new NotFoundException('Không tìm thấy lịch hẹn');
    }

    if (appointment.status !== AppointmentStatus.SCHEDULED && appointment.status !== 'PENDING' as any) {
      throw new BadRequestException('Chỉ có thể hủy lịch hẹn đang chờ khám');
    }

    const oldStatus = appointment.status;
    appointment.status = AppointmentStatus.CANCELLED;
    appointment.cancelReason = cancelReason;
    appointment.cancelledBy = new Types.ObjectId(userId);
    
    await appointment.save();

    await this.auditLogsService.createLog({
      performedBy: new Types.ObjectId(userId),
      action: 'UPDATE_APPOINTMENT' as any,
      targetUserId: appointment.ownerId,
      oldValue: { status: oldStatus },
      newValue: { status: AppointmentStatus.CANCELLED, cancelReason },
      reason: 'Bác sĩ hủy lịch hẹn',
      result: 'SUCCESS',
      timestamp: new Date(),
    });

    const petName = appointment.petId ? (appointment.petId as any).name : 'thú cưng';
    
    // Notify Owner
    const ownerNotification = new this.notificationModel({
      recipientId: appointment.ownerId,
      type: NotificationType.APPOINTMENT_REMINDER,
      channel: NotificationChannel.IN_APP,
      title: 'Lịch khám đã bị hủy',
      body: `Lịch khám cho bé ${petName} đã bị bác sĩ hủy với lý do: ${cancelReason}. Vui lòng đặt lịch lại hoặc liên hệ phòng khám.`,
      status: NotificationStatus.PENDING,
      referenceId: appointment._id,
      referenceType: 'Appointment',
    });
    await ownerNotification.save();

    // Notify Admins
    const admins = await this.userModel.find({ role: UserRole.ADMIN, status: AccountStatus.ACTIVE }).exec();
    if (admins && admins.length > 0) {
      const adminNotifications = admins.map(admin => ({
        recipientId: admin._id,
        type: NotificationType.SYSTEM_ALERT,
        channel: NotificationChannel.IN_APP,
        title: 'Bác sĩ hủy lịch hẹn',
        body: `Lịch khám cho bé ${petName} vừa bị bác sĩ hủy với lý do: ${cancelReason}.`,
        status: NotificationStatus.PENDING,
        referenceId: appointment._id,
        referenceType: 'Appointment',
      }));
      await this.notificationModel.insertMany(adminNotifications);
    }

    return {
      appointmentId: appointment._id,
      status: appointment.status,
    };
  }

  async cancelByOwner(id: string, userId: string, cancelReason: string) {
    const appointment = await this.appointmentModel.findById(id).exec();
    if (!appointment) {
      throw new NotFoundException('Không tìm thấy lịch hẹn');
    }

    if (appointment.ownerId.toString() !== userId) {
      throw new BadRequestException('Không có quyền hủy lịch hẹn này');
    }

    if (appointment.status !== AppointmentStatus.SCHEDULED) {
      throw new BadRequestException('Chỉ có thể hủy lịch hẹn đang ở trạng thái chờ (SCHEDULED)');
    }

    appointment.status = AppointmentStatus.CANCELLED;
    appointment.cancelReason = cancelReason;
    appointment.cancelledBy = new Types.ObjectId(userId);
    
    await appointment.save();

    await this.auditLogsService.createLog({
      performedBy: new Types.ObjectId(userId),
      action: 'UPDATE_APPOINTMENT' as any,
      targetUserId: appointment.ownerId,
      oldValue: { status: AppointmentStatus.SCHEDULED },
      newValue: { status: AppointmentStatus.CANCELLED, cancelReason },
      reason: 'Khách hàng tự hủy lịch hẹn',
      result: 'SUCCESS',
      timestamp: new Date(),
    });

    return {
      appointmentId: appointment._id,
      status: appointment.status,
    };
  }

  async cancelByStaff(id: string, userId: string, cancelReason: string) {
    const appointment = await this.appointmentModel.findById(id).populate('petId', 'name').exec();
    if (!appointment) {
      throw new NotFoundException('Không tìm thấy lịch hẹn');
    }

    if (appointment.status !== AppointmentStatus.SCHEDULED && appointment.status !== 'PENDING' as any) {
      throw new BadRequestException('Chỉ có thể hủy lịch hẹn đang chờ xử lý hoặc đã lên lịch');
    }

    const oldStatus = appointment.status;
    appointment.status = AppointmentStatus.CANCELLED;
    appointment.cancelReason = cancelReason;
    appointment.cancelledBy = new Types.ObjectId(userId);
    
    await appointment.save();

    await this.auditLogsService.createLog({
      performedBy: new Types.ObjectId(userId),
      action: 'UPDATE_APPOINTMENT' as any,
      targetUserId: appointment.ownerId,
      oldValue: { status: oldStatus },
      newValue: { status: AppointmentStatus.CANCELLED, cancelReason },
      reason: 'Nhân viên hủy lịch hẹn',
      result: 'SUCCESS',
      timestamp: new Date(),
    });

    const petName = appointment.petId ? (appointment.petId as any).name : 'thú cưng';
    
    // Notify Owner
    const ownerNotification = new this.notificationModel({
      recipientId: appointment.ownerId,
      type: NotificationType.APPOINTMENT_REMINDER,
      channel: NotificationChannel.IN_APP,
      title: 'Lịch hẹn đã bị hủy',
      body: `Lịch hẹn cho bé ${petName} đã bị nhân viên hủy với lý do: ${cancelReason}. Vui lòng đặt lịch lại hoặc liên hệ hotline.`,
      status: NotificationStatus.PENDING,
      referenceId: appointment._id,
      referenceType: 'Appointment',
    });
    await ownerNotification.save();

    // Notify Admins
    const admins = await this.userModel.find({ role: UserRole.ADMIN, status: AccountStatus.ACTIVE }).exec();
    if (admins && admins.length > 0) {
      const adminNotifications = admins.map(admin => ({
        recipientId: admin._id,
        type: NotificationType.SYSTEM_ALERT,
        channel: NotificationChannel.IN_APP,
        title: 'Nhân viên hủy lịch hẹn',
        body: `Lịch hẹn cho bé ${petName} vừa bị nhân viên hủy với lý do: ${cancelReason}.`,
        status: NotificationStatus.PENDING,
        referenceId: appointment._id,
        referenceType: 'Appointment',
      }));
      await this.notificationModel.insertMany(adminNotifications);
    }

    return {
      appointmentId: appointment._id,
      status: appointment.status,
    };
  }

  async getHandoverDocument(appointmentId: string) {
    const appointment = await this.appointmentModel
      .findById(appointmentId)
      .populate('petId')
      .populate('ownerId', 'fullName phone email address')
      .populate('doctorId', 'fullName')
      .populate('staffId', 'fullName')
      .exec();

    if (!appointment) {
      throw new NotFoundException('Không tìm thấy lịch hẹn');
    }

    const payment = await this.paymentModel
      .findOne({ referenceId: appointment._id })
      .exec();

    let medicalRecord = null;
    let groomingAppointment = null;

    if (appointment.appointmentType === 'MEDICAL') {
      medicalRecord = await this.medicalRecordModel
        .findOne({ appointmentId: appointment._id.toString() })
        .exec();
    } else if (appointment.appointmentType === 'GROOMING') {
      groomingAppointment = await this.groomingAppointmentModel
        .findById(appointmentId)
        .exec();
    }
    
    return {
      appointment,
      payment,
      medicalRecord,
      groomingAppointment,
    };
  }
}
