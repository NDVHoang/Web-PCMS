import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  BoardingBooking,
  BoardingBookingDocument,
  BookingStatus,
} from './schemas/boarding-booking.schema';
import { Room, RoomDocument } from './schemas/room.schema';

@Injectable()
export class BoardingCronService {
  private readonly logger = new Logger(BoardingCronService.name);

  constructor(
    @InjectModel(BoardingBooking.name)
    private readonly boardingBookingModel: Model<BoardingBookingDocument>,
    @InjectModel(Room.name) private readonly roomModel: Model<RoomDocument>,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async handleStaleLocks() {
    const now = new Date();

    const expiredBookings = await this.boardingBookingModel
      .find({
        isLocked: true,
        lockExpireAt: { $lt: now },
      })
      .exec();

    if (expiredBookings.length === 0) {
      return;
    }

    this.logger.log(`Chạy Cronjob dọn dẹp khóa phòng quá hạn (Pessimistic Locks)...`);
    this.logger.log(
      `Phát hiện ${expiredBookings.length} đơn đặt phòng (DRAFT) quá hạn thanh toán. Đang hủy...`,
    );

    for (const booking of expiredBookings) {
      booking.status = BookingStatus.CANCELLED;
      booking.isLocked = false;
      await booking.save();

      if (booking.lockId) {
        await this.roomModel.updateOne(
          { _id: booking.roomId },
          { $pull: { activeLocks: { lockId: booking.lockId } } },
        );
        this.logger.log(`Đã tự động hủy khóa phòng ${booking.lockId} cho Booking ${booking._id}`);
      }
    }
  }
}
