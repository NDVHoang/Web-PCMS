import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';
import { InvoiceStrategy } from './invoice.strategy';
import { BoardingBooking, BookingStatus } from '../../boarding/schemas/boarding-booking.schema';
import { Room, RoomStatus } from '../../boarding/schemas/room.schema';

@Injectable()
export class BoardingDepositStrategy implements InvoiceStrategy {
  constructor(
    @InjectModel(BoardingBooking.name)
    private readonly boardingBookingModel: Model<BoardingBooking>,
    @InjectModel(Room.name) private readonly roomModel: Model<Room>,
  ) {}

  async calculate(referenceId: string) {
    const booking =
      (await this.boardingBookingModel.findById(referenceId).exec()) ||
      (await this.boardingBookingModel.findOne({ qrCode: referenceId }).exec());
    if (!booking) {
      throw new NotFoundException('Không tìm thấy đơn đặt phòng lưu trú');
    }

    if (booking.status !== BookingStatus.DRAFT) {
      throw new BadRequestException('Phòng đã được xác nhận hoặc đã thanh toán cọc');
    }

    if (booking.lockExpireAt && booking.lockExpireAt < new Date()) {
      throw new BadRequestException('Khóa phòng đã hết hạn, vui lòng đặt lại');
    }

    const amount = booking.depositAmount;

    const items = [
      {
        description: `Tiền cọc phòng lưu trú ${booking.roomTier} - Phòng ${booking.roomNumber}`,
        quantity: 1,
        unitPrice: amount,
        totalPrice: amount,
      },
    ];

    return {
      items,
      subtotal: amount,
      vatAmount: 0,
      discount: 0,
      depositPaid: 0,
      amount,
      ownerId: booking.ownerId,
    };
  }

  async onPaymentSuccess(referenceId: string, session: ClientSession): Promise<void> {
    const booking =
      (await this.boardingBookingModel.findById(referenceId).session(session).exec()) ||
      (await this.boardingBookingModel.findOne({ qrCode: referenceId }).session(session).exec());
    if (!booking) throw new NotFoundException('Không tìm thấy đơn đặt phòng lưu trú');

    if (booking.status !== BookingStatus.DRAFT) {
      throw new BadRequestException('Đơn đặt phòng không còn chờ tiền cọc');
    }

    booking.status = BookingStatus.CONFIRMED;
    booking.depositPaidAt = new Date();
    booking.isLocked = false;
    await booking.save({ session });

    const room = await this.roomModel.findById(booking.roomId).session(session).exec();
    if (room) {
      room.status = RoomStatus.RESERVED;
      await room.save({ session });
    }
  }
}
