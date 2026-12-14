import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';
import { InvoiceStrategy } from './invoice.strategy';
import { BoardingBooking, BookingStatus } from '../../boarding/schemas/boarding-booking.schema';
import { Room, RoomStatus } from '../../boarding/schemas/room.schema';

@Injectable()
export class BoardingInvoiceStrategy implements InvoiceStrategy {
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

    const diffTime = Math.abs(booking.checkOut.getTime() - booking.checkIn.getTime());
    const nights = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;

    const items = [
      {
        description: `Phòng lưu trú ${booking.roomTier} - Phòng ${booking.roomNumber} (${nights} đêm)`,
        quantity: nights,
        unitPrice: Math.round(booking.priceBreakdown.baseAmount / nights),
        totalPrice: booking.priceBreakdown.baseAmount,
      },
    ];

    let subtotal = booking.priceBreakdown.baseAmount;

    if (booking.refundAmount) {
      items.push({
        description: `Hoàn tiền check-out sớm: ${booking.earlyCheckOutReason || ''}`,
        quantity: 1,
        unitPrice: -booking.refundAmount,
        totalPrice: -booking.refundAmount,
      });
      subtotal -= booking.refundAmount;
    }

    const vatAmount = booking.priceBreakdown.taxAmount;
    const discount = booking.priceBreakdown.discountAmount;
    const depositPaid = booking.depositAmount;
    const amount = Math.max(0, subtotal + vatAmount - discount - depositPaid);

    return {
      items,
      subtotal,
      vatAmount,
      discount,
      depositPaid,
      amount,
      ownerId: booking.ownerId,
    };
  }

  async onPaymentSuccess(referenceId: string, session: ClientSession): Promise<void> {
    const booking =
      (await this.boardingBookingModel.findById(referenceId).session(session).exec()) ||
      (await this.boardingBookingModel.findOne({ qrCode: referenceId }).session(session).exec());
    if (!booking) throw new NotFoundException('Không tìm thấy đơn đặt phòng lưu trú');

    booking.status = BookingStatus.CHECKED_OUT;
    booking.checkedOutAt = new Date();
    await booking.save({ session });

    const room = await this.roomModel.findById(booking.roomId).session(session).exec();
    if (room) {
      room.status = RoomStatus.DIRTY;
      if (booking.lockId) {
        room.activeLocks = room.activeLocks.filter(l => l.lockId !== booking.lockId);
      }
      await room.save({ session });
    }
  }
}
