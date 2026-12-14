import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';
import { InvoiceStrategy } from './invoice.strategy';
import {
  Appointment,
  AppointmentStatus,
  AppointmentType,
} from '../../appointments/schemas/appointment.schema';

@Injectable()
export class GroomingInvoiceStrategy implements InvoiceStrategy {
  constructor(
    @InjectModel(Appointment.name) private readonly appointmentModel: Model<Appointment>,
  ) {}

  async calculate(referenceId: string) {
    const appointment =
      (await this.appointmentModel.findById(referenceId).exec()) ||
      (await this.appointmentModel.findOne({ qrCode: referenceId }).exec());
    if (!appointment) {
      throw new NotFoundException('Không tìm thấy lịch hẹn làm đẹp');
    }
    if (appointment.appointmentType !== AppointmentType.GROOMING) {
      throw new BadRequestException('Lịch hẹn này không phải là lịch hẹn làm đẹp');
    }

    const items: any[] = [];
    const groomingApt = appointment as any;
    if (groomingApt.selectedServices) {
      for (const service of groomingApt.selectedServices) {
        items.push({
          description: service.serviceName,
          quantity: 1,
          unitPrice: service.priceSnapshot,
          totalPrice: service.priceSnapshot,
        });
      }
    }

    const subtotal = items.reduce((sum, item) => sum + item.totalPrice, 0);
    const vatAmount = Math.round(subtotal * 0.1);
    const discount = 0;
    const depositPaid = 0;
    const amount = subtotal + vatAmount - discount - depositPaid;

    return {
      items,
      subtotal,
      vatAmount,
      discount,
      depositPaid,
      amount,
      ownerId: appointment.ownerId,
    };
  }

  async onPaymentSuccess(referenceId: string, session: ClientSession): Promise<void> {
    const appointment =
      (await this.appointmentModel.findById(referenceId).session(session).exec()) ||
      (await this.appointmentModel.findOne({ qrCode: referenceId }).session(session).exec());
    if (!appointment) throw new NotFoundException('Không tìm thấy lịch hẹn');

    appointment.status = AppointmentStatus.COMPLETED;
    appointment.checkedOutAt = new Date();
    await appointment.save({ session });
  }
}
