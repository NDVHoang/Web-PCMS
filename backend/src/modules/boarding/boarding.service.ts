import {
  Injectable,
  ConflictException,
  BadRequestException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  BoardingBooking,
  BoardingBookingDocument,
  BookingStatus,
} from './schemas/boarding-booking.schema';
import { Room, RoomDocument, RoomStatus } from './schemas/room.schema';
import { DailyCareRecord } from './schemas/daily-care-record.schema';
import { InitiateBookingDto } from './dto/initiate-booking.dto';
import { PetsService } from '../pets/pets.service';
import {
  UpdateBoardingStatusDto,
  CreateDailyLogDto,
  BoardingStatusUpdate,
} from './dto/boarding-action.dto';
import { BoardingListQueryDto } from './dto/boarding-list-query.dto';
import {
  Notification,
  NotificationType,
  NotificationChannel,
  NotificationStatus,
} from '../notifications/schemas/notification.schema';
import { User, UserRole, AccountStatus } from '../users/schemas/user.schema';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class BoardingService {
  constructor(
    @InjectModel(BoardingBooking.name)
    private readonly boardingBookingModel: Model<BoardingBookingDocument>,
    @InjectModel(DailyCareRecord.name)
    private readonly dailyCareRecordModel: Model<DailyCareRecord>,
    @InjectModel(Room.name) private readonly roomModel: Model<RoomDocument>,
    @InjectModel(Notification.name) private readonly notificationModel: Model<Notification>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly petsService: PetsService,
    private readonly notificationsService: NotificationsService,
  ) {}
  async holdRoom(user: any, dto: InitiateBookingDto, idempotencyKey: string) {
    // Validate pet existence and ownership
    await this.petsService.findOne(dto.petId, user);

    // 1. Kiểm tra Idempotency để chống trùng lặp yêu cầu
    const existingByIdempotency = await this.boardingBookingModel
      .findOne({ lockId: idempotencyKey })
      .exec();
    if (existingByIdempotency) {
      return this.formatBookingDraft(existingByIdempotency);
    }

    const checkInDate = new Date(dto.checkIn);
    const checkOutDate = new Date(dto.checkOut);
    const now = new Date();

    if (checkInDate >= checkOutDate) {
      throw new BadRequestException(
        'Ngày nhận phòng (checkIn) phải trước ngày trả phòng (checkOut)',
      );
    }
    if (checkInDate < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
      throw new BadRequestException('Ngày nhận phòng không được ở quá khứ');
    }

    // Fetch Room metadata
    const roomDoc = await this.roomModel.findById(dto.roomId).exec();
    if (!roomDoc) {
      throw new NotFoundException('Không tìm thấy thông tin phòng yêu cầu');
    }

    // Check for overlapping confirmed or checked-in bookings
    const existingConfirmedBooking = await this.boardingBookingModel
      .findOne({
        roomId: roomDoc._id,
        status: { $in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
        checkIn: { $lt: checkOutDate },
        checkOut: { $gt: checkInDate },
      })
      .exec();
    if (existingConfirmedBooking) {
      throw new ConflictException({
        code: 'ROOM_BOOKED',
        message: 'Phòng đã được khách khác đặt hoặc đang sử dụng trong thời gian này',
      });
    }

    // 2. Pessimistic Locking: Atomic check-and-push using updateOne
    const lockExpireAt = new Date(now.getTime() + 15 * 60 * 1000); // 15 mins lock

    const updatedRoomResult = await this.roomModel
      .updateOne(
        {
          _id: roomDoc._id,
          // No active locks should overlap with the checkIn/checkOut requested timeframe
          activeLocks: {
            $not: {
              $elemMatch: {
                checkIn: { $lt: checkOutDate },
                checkOut: { $gt: checkInDate },
                expireAt: { $gt: now },
              },
            },
          },
        },
        {
          $push: {
            activeLocks: {
              lockId: idempotencyKey,
              checkIn: new Date(dto.checkIn),
              checkOut: new Date(dto.checkOut),
              expireAt: lockExpireAt,
            },
          },
        },
      )
      .exec();

    if (updatedRoomResult.modifiedCount === 0) {
      throw new ConflictException({
        code: 'ROOM_CONFLICT',
        message: 'Xung đột tài nguyên (Phòng vừa bị khách khác giữ hoặc đã được đặt trước)',
      });
    }

    // 3. Tính toán hóa đơn nháp (Ví dụ: giá roomDoc.pricePerNight, thuế VAT 10%)
    const msPerDay = 24 * 60 * 60 * 1000;
    const days = Math.max(
      1,
      Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / msPerDay),
    );

    const baseAmount = days * roomDoc.pricePerNight;
    const taxAmount = parseFloat((baseAmount * 0.1).toFixed(2));
    const totalAmount = baseAmount + taxAmount;

    const newBooking = new this.boardingBookingModel({
      roomId: roomDoc._id,
      petId: new Types.ObjectId(dto.petId),
      ownerId: new Types.ObjectId(user.userId),
      roomNumber: roomDoc.roomNumber,
      roomTier: roomDoc.type,
      checkIn: dto.checkIn,
      checkOut: dto.checkOut,
      specialRequests: dto.specialRequests,
      status: BookingStatus.DRAFT,
      priceBreakdown: {
        baseAmount,
        taxAmount,
        discountAmount: 0,
        totalAmount,
      },
      depositAmount: totalAmount * 0.3,
      lockId: idempotencyKey,
      lockExpireAt,
      isLocked: true,
    });

    await newBooking.save();

    return this.formatBookingDraft(newBooking);
  }
  private formatBookingDraft(booking: BoardingBooking) {
    return {
      bookingId: (booking as any)._id.toString(),
      lockId: booking.lockId,
      priceBreakdown: booking.priceBreakdown,
      depositAmount: booking.depositAmount,
    };
  }

  async getExpiringToday(filter?: string) {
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
      ? { status: BookingStatus.CHECKED_IN, checkOut: queryDate } 
      : { status: BookingStatus.CHECKED_IN };

    return this.boardingBookingModel
      .find(findFilter)
      .populate('petId', 'name species breed')
      .populate('ownerId', 'fullName phone')
      .populate('roomId', 'roomNumber type')
      .exec();
  }

  async checkIn(roomId: string, bookingId: string, _staffId: string) {
    const booking = await this.boardingBookingModel.findById(bookingId).exec();
    if (!booking) throw new NotFoundException('Không tìm thấy booking');
    if (booking.status !== BookingStatus.CONFIRMED && booking.status !== BookingStatus.DRAFT) {
      throw new BadRequestException('Booking không ở trạng thái hợp lệ để Check-in');
    }

    const room = await this.roomModel.findById(roomId).exec();
    if (!room) throw new NotFoundException('Không tìm thấy phòng');

    booking.status = BookingStatus.CHECKED_IN;
    booking.roomId = room._id;
    booking.checkedInAt = new Date();

    room.status = RoomStatus.OCCUPIED;
    if (booking.lockId) {
      room.activeLocks = room.activeLocks.filter(l => l.lockId !== booking.lockId);
    }

    await Promise.all([booking.save(), room.save()]);
    return booking;
  }

  async checkOut(roomId: string, _staffId: string, earlyCheckOutReason?: string, refundAmount?: number) {
    const room = await this.roomModel.findById(roomId).exec();
    if (!room) throw new NotFoundException('Không tìm thấy phòng');

    const booking = await this.boardingBookingModel
      .findOne({
        roomId: room._id,
        status: BookingStatus.CHECKED_IN,
      })
      .exec();

    if (!booking) throw new NotFoundException('Không tìm thấy booking đang ở phòng này');

    if (earlyCheckOutReason) {
      booking.earlyCheckOutReason = earlyCheckOutReason;
    }
    if (refundAmount) {
      booking.refundAmount = refundAmount;
    }

    booking.status = BookingStatus.CHECKED_OUT;
    booking.checkedOutAt = new Date();

    room.status = RoomStatus.DIRTY;

    await Promise.all([booking.save(), room.save()]);
    return booking;
  }

  async findAll(query: BoardingListQueryDto) {
    const { page = 1, limit = 20, status, roomId, checkInDate, checkOutDate, activeDate } = query;
    const filter: any = {};

    if (status) filter.status = status;
    if (roomId) filter.roomId = new Types.ObjectId(roomId);
    if (checkInDate) {
      filter.checkIn = { $gte: new Date(checkInDate) };
    }
    if (checkOutDate) {
      filter.checkOut = { $lte: new Date(checkOutDate) };
    }
    if (activeDate) {
      const targetDate = new Date(activeDate);
      filter.checkIn = { $lte: targetDate };
      filter.checkOut = { $gte: targetDate };
    }

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.boardingBookingModel
        .find(filter)
        .populate('petId', 'name species breed weightKg')
        .populate('ownerId', 'fullName email phone')
        .sort({ checkIn: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.boardingBookingModel.countDocuments(filter).exec(),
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

  async getBookingById(id: string) {
    const booking = await this.boardingBookingModel.findById(id).exec();
    if (!booking) {
      throw new NotFoundException('Không tìm thấy thông tin lưu trú');
    }
    return booking;
  }

  async findMyBookings(userId: string) {
    return this.boardingBookingModel
      .find({ ownerId: new Types.ObjectId(userId) })
      .populate('petId', 'name breed species')
      .sort({ createdAt: -1 })
      .exec();
  }

  async payDeposit(id: string, _user: any) {
    const booking = await this.boardingBookingModel.findById(id).exec();
    if (!booking) {
      throw new NotFoundException('Không tìm thấy đơn đặt phòng');
    }
    if (booking.status !== BookingStatus.DRAFT) {
      throw new BadRequestException('Chỉ có thể thanh toán cọc cho đơn ở trạng thái DRAFT');
    }
    if (booking.lockExpireAt && booking.lockExpireAt < new Date()) {
      throw new BadRequestException('Khóa phòng đã hết hạn, vui lòng đặt lại');
    }

    booking.status = BookingStatus.CONFIRMED;
    booking.depositPaidAt = new Date();
    booking.isLocked = false;

    const room = await this.roomModel.findById(booking.roomId).exec();
    if (room) {
      room.status = RoomStatus.RESERVED;
      await room.save();
    }

    await booking.save();
    return booking;
  }

  async updateBookingStatus(id: string, _staffId: string, dto: UpdateBoardingStatusDto) {
    const booking = await this.boardingBookingModel.findById(id).exec();
    if (!booking) {
      throw new NotFoundException('Không tìm thấy phòng lưu trú');
    }

    if (dto.status === BoardingStatusUpdate.OCCUPIED) {
      if (booking.status === BookingStatus.CHECKED_IN) {
        throw new UnprocessableEntityException('Phòng hiện tại đang có pet khác');
      }
      booking.status = BookingStatus.CHECKED_IN;
      if (dto.roomId) {
        booking.roomId = new Types.ObjectId(dto.roomId);
      }
      if (dto.initialHealthStatus) {
        booking.initialHealthStatus = dto.initialHealthStatus;
      }
      booking.checkedInAt = new Date();
      const room = await this.roomModel.findById(booking.roomId).exec();
      if (room) {
        room.status = RoomStatus.OCCUPIED;
        await room.save();
      }
    } else if (dto.status === BoardingStatusUpdate.COMPLETED) {
      const now = new Date();
      const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const checkOutDate = new Date(
        booking.checkOut.getFullYear(),
        booking.checkOut.getMonth(),
        booking.checkOut.getDate(),
      );

      if (todayDate < checkOutDate) {
        if (!dto.earlyCheckOutReason) {
          throw new BadRequestException('Vui lòng cung cấp lý do check-out sớm');
        }
        booking.earlyCheckOutReason = dto.earlyCheckOutReason;
        if (dto.refundAmount) {
          booking.refundAmount = dto.refundAmount;
        }
      }

      booking.status = BookingStatus.CHECKED_OUT;
      booking.checkedOutAt = now;
      const room = await this.roomModel.findById(booking.roomId).exec();
      if (room) {
        room.status = RoomStatus.DIRTY;
        if (booking.lockId) {
          room.activeLocks = room.activeLocks.filter(l => l.lockId !== booking.lockId);
        }
        await room.save();
      }
    }

    await booking.save();

    if (dto.status === BoardingStatusUpdate.COMPLETED) {
      const pet = await this.petsService.findOne(booking.petId.toString(), { role: 'SYSTEM' });
      const petName = pet ? pet.name : 'thú cưng';
      await this.notificationsService.createNotification({
        recipientId: booking.ownerId,
        type: NotificationType.SYSTEM_ALERT,
        channel: NotificationChannel.IN_APP,
        title: 'Lưu trú hoàn thành',
        body: `Dịch vụ lưu trú của thú cưng ${petName} đã hoàn tất. Vui lòng đến đón bé nhé!`,
      });
    }

    return booking;
  }

  async createDailyLog(id: string, staffId: string, dto: CreateDailyLogDto) {
    const booking = await this.boardingBookingModel.findById(id).exec();
    if (!booking) {
      throw new NotFoundException('Không tìm thấy thông tin lưu trú');
    }

    let alertSent = false;
    let alertType: string | undefined;
    if (dto.temperatureCelsius > 39.5) {
      alertSent = true;
      alertType = 'FEVER';
    } else if (dto.activityLevel === 'LETHARGIC') {
      alertSent = true;
      alertType = 'LETHARGIC';
    }

    let targetDoctorId: Types.ObjectId | undefined;

    if (alertSent) {
      // 1. Tìm danh sách bác sĩ hoạt động để gửi thông báo
      const doctors = await this.userModel
        .find({ role: UserRole.DOCTOR, status: AccountStatus.ACTIVE })
        .exec();
      if (doctors.length > 0) {
        targetDoctorId = doctors[0]._id;
      }

      // 2. Tạo thông báo đẩy đến chủ nuôi
      const ownerNotification = new this.notificationModel({
        recipientId: booking.ownerId,
        type: NotificationType.SYSTEM_ALERT,
        channel: NotificationChannel.PUSH,
        title: `Cảnh báo sức khỏe thú cưng - Phòng ${booking.roomNumber}`,
        body: `Thú cưng của bạn tại phòng ${booking.roomNumber} có biểu hiện bất thường: ${
          alertType === 'FEVER' ? `Sốt cao (${dto.temperatureCelsius}°C)` : 'Lờ đờ (LETHARGIC)'
        }. Bác sĩ ca trực đã được thông báo để theo dõi.`,
        status: NotificationStatus.SENT,
        referenceId: booking._id,
        referenceType: 'Booking',
        sentAt: new Date(),
      });
      await ownerNotification.save();

      // 3. Tạo thông báo đẩy đến toàn bộ bác sĩ trực
      for (const doc of doctors) {
        const docNotification = new this.notificationModel({
          recipientId: doc._id,
          type: NotificationType.SYSTEM_ALERT,
          channel: NotificationChannel.PUSH,
          title: `Cảnh báo khẩn cấp: Phòng ${booking.roomNumber}`,
          body: `Thú cưng tại phòng ${booking.roomNumber} phát hiện dấu hiệu y tế bất thường: ${
            alertType === 'FEVER' ? `Sốt cao (${dto.temperatureCelsius}°C)` : 'Lờ đờ (LETHARGIC)'
          }. Yêu cầu kiểm tra sức khỏe lập tức.`,
          status: NotificationStatus.SENT,
          referenceId: booking._id,
          referenceType: 'Booking',
          sentAt: new Date(),
        });
        await docNotification.save();
      }
    }

    const record = new this.dailyCareRecordModel({
      bookingId: booking._id,
      petId: booking.petId,
      staffId: new Types.ObjectId(staffId),
      date: new Date(),
      temperatureCelsius: dto.temperatureCelsius,
      dietStatus: dto.dietStatus,
      activityLevel: dto.activityLevel,
      behavior: dto.behavior,
      internalNotes: dto.internalNotes,
      photos: dto.photos,
      alertSent,
      isFeverDetected: dto.temperatureCelsius > 39.5,
      alertType: alertType || undefined,
      alertSentAt: alertSent ? new Date() : undefined,
      alertSentTo: targetDoctorId || booking.ownerId,
    });

    await record.save();

    // Gửi thông báo cho chủ nuôi về việc cập nhật nhật ký chăm sóc
    const updateNotification = new this.notificationModel({
      recipientId: booking.ownerId,
      type: NotificationType.SYSTEM_ALERT,
      channel: NotificationChannel.PUSH,
      title: 'Cập nhật nhật ký chăm sóc',
      body: `Nhật ký chăm sóc thú cưng của bạn tại phòng ${booking.roomNumber || ''} vừa được cập nhật. Bạn có thể xem chi tiết hình ảnh và tình trạng trong Lịch hẹn.`,
      status: NotificationStatus.SENT,
      referenceId: booking._id,
      referenceType: 'Booking',
      sentAt: new Date(),
    });
    await updateNotification.save();

    return {
      bookingId: id,
      log: record,
      alertSent,
    };
  }

  async getDailyLogs(bookingId: string) {
    const logs = await this.dailyCareRecordModel
      .find({ bookingId: new Types.ObjectId(bookingId) })
      .populate('staffId', 'fullName')
      .sort({ date: 1 })
      .exec();
    return logs;
  }

  async cancelByStaff(id: string, userId: string, cancelReason: string) {
    const booking = await this.boardingBookingModel.findById(id).populate('petId', 'name').exec();
    if (!booking) {
      throw new NotFoundException('Không tìm thấy thông tin lưu trú');
    }

    if (booking.status !== BookingStatus.DRAFT && booking.status !== BookingStatus.CONFIRMED) {
      throw new BadRequestException('Chỉ có thể hủy phòng ở trạng thái DRAFT hoặc CONFIRMED');
    }

    booking.status = BookingStatus.CANCELLED;
    booking.cancelReason = cancelReason;
    booking.cancelledBy = new Types.ObjectId(userId);

    const room = await this.roomModel.findById(booking.roomId).exec();
    if (room) {
      if (booking.lockId) {
        room.activeLocks = room.activeLocks.filter(l => l.lockId !== booking.lockId);
      }
      if (room.status === RoomStatus.RESERVED) {
        room.status = RoomStatus.AVAILABLE;
      }
      await room.save();
    }

    booking.isLocked = false;
    await booking.save();

    const petName = booking.petId ? (booking.petId as any).name : 'thú cưng';
    
    // Notify Owner
    const ownerNotification = new this.notificationModel({
      recipientId: booking.ownerId,
      type: NotificationType.SYSTEM_ALERT,
      channel: NotificationChannel.IN_APP,
      title: 'Đơn lưu trú đã bị hủy',
      body: `Đơn lưu trú cho bé ${petName} đã bị nhân viên hủy với lý do: ${cancelReason}. Vui lòng liên hệ hotline để biết thêm chi tiết.`,
      status: NotificationStatus.PENDING,
      referenceId: booking._id,
      referenceType: 'BoardingBooking',
    });
    await ownerNotification.save();

    // Notify Admins
    const admins = await this.userModel.find({ role: UserRole.ADMIN, status: AccountStatus.ACTIVE }).exec();
    if (admins && admins.length > 0) {
      const adminNotifications = admins.map(admin => ({
        recipientId: admin._id,
        type: NotificationType.SYSTEM_ALERT,
        channel: NotificationChannel.IN_APP,
        title: 'Nhân viên hủy đơn lưu trú',
        body: `Đơn lưu trú cho bé ${petName} vừa bị nhân viên hủy với lý do: ${cancelReason}.`,
        status: NotificationStatus.PENDING,
        referenceId: booking._id,
        referenceType: 'BoardingBooking',
      }));
      await this.notificationModel.insertMany(adminNotifications);
    }

    return {
      bookingId: booking._id,
      status: booking.status,
    };
  }

  async cancelByOwner(id: string, userId: string, cancelReason: string) {
    const booking = await this.boardingBookingModel.findById(id).exec();
    if (!booking) {
      throw new NotFoundException('Không tìm thấy thông tin lưu trú');
    }

    if (booking.ownerId.toString() !== userId) {
      throw new BadRequestException('Không có quyền hủy đơn lưu trú này');
    }

    if (booking.status !== BookingStatus.DRAFT && booking.status !== BookingStatus.CONFIRMED) {
      throw new BadRequestException('Chỉ có thể hủy phòng ở trạng thái DRAFT hoặc CONFIRMED');
    }

    booking.status = BookingStatus.CANCELLED;
    booking.cancelReason = cancelReason;
    booking.cancelledBy = new Types.ObjectId(userId);

    const room = await this.roomModel.findById(booking.roomId).exec();
    if (room) {
      if (booking.lockId) {
        room.activeLocks = room.activeLocks.filter(l => l.lockId !== booking.lockId);
      }
      if (room.status === RoomStatus.RESERVED) {
        // Technically it might be reserved by another booking if they overlap,
        // but for simplicity we free it. A more robust way is to check other active locks.
        // We'll just free it and rely on activeLocks for actual availability checks.
        room.status = RoomStatus.AVAILABLE;
      }
      await room.save();
    }

    booking.isLocked = false;
    await booking.save();

    return {
      bookingId: booking._id,
      status: booking.status,
    };
  }
}
