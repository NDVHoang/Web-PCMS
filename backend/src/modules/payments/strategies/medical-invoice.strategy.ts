import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';
import { InvoiceStrategy } from './invoice.strategy';
import {
  Appointment,
  AppointmentStatus,
  AppointmentType,
} from '../../appointments/schemas/appointment.schema';
import { MedicalRecord } from '../../medical-records/schemas/medical-record.schema';
import { Prescription } from '../../prescriptions/schemas/prescription.schema';

@Injectable()
export class MedicalInvoiceStrategy implements InvoiceStrategy {
  constructor(
    @InjectModel(Appointment.name) private readonly appointmentModel: Model<Appointment>,
    @InjectModel(MedicalRecord.name) private readonly medicalRecordModel: Model<MedicalRecord>,
    @InjectModel(Prescription.name) private readonly prescriptionModel: Model<Prescription>,
  ) {}

  async calculate(referenceId: string, payload?: any) {
    const appointment =
      (await this.appointmentModel.findById(referenceId).exec()) ||
      (await this.appointmentModel.findOne({ qrCode: referenceId }).exec());
    if (!appointment) {
      throw new NotFoundException('Không tìm thấy lịch hẹn khám bệnh');
    }
    if (appointment.appointmentType !== AppointmentType.MEDICAL) {
      throw new BadRequestException('Lịch hẹn này không phải là lịch hẹn khám bệnh');
    }

    const items: any[] = [];

    // 1. Phí khám bệnh lâm sàng
    const examFee = payload?.examinationFee || 0;
    if (examFee > 0) {
      items.push({
        description: 'Phí khám bệnh (Khám lâm sàng)',
        quantity: 1,
        unitPrice: examFee,
        totalPrice: examFee,
        serviceCode: 'EXAM_FEE',
      });
    }

    // 2. Phí xét nghiệm từ bệnh án liên kết
    const medicalRecord = await this.medicalRecordModel
      .findOne({
        $or: [
          { appointmentId: appointment._id.toString() },
          { _id: (appointment as any).examSessionId },
        ],
      })
      .exec();

    if (medicalRecord && medicalRecord.labOrders && medicalRecord.labOrders.length > 0) {
      for (const order of medicalRecord.labOrders) {
        const unitPrice = order.unitPrice || 0;
        const totalPrice = order.totalPrice || 0;
        if (totalPrice >= 0) {
          items.push({
            description: `Xét nghiệm: ${order.testName} (${order.testCode})`,
            quantity: 1,
            unitPrice,
            totalPrice,
            serviceCode: order.testCode,
          });
        }
      }
    }

    // 3. Tiền thuốc từ đơn thuốc liên kết
    const prescriptions = await this.prescriptionModel
      .find({
        $or: [
          { appointmentId: appointment._id.toString() },
          { medicalRecordId: medicalRecord?._id?.toString() },
        ],
      })
      .exec();

    for (const prescription of prescriptions) {
      for (const m of prescription.medications) {
        const unitPrice = m.unitPrice || 0;
        const totalPrice = m.totalPrice || 0;
        if (totalPrice >= 0) {
          const quantityStr = `${m.dosageAmount} ${m.dosageUnit} x ${m.durationDays} ngày`;
          items.push({
            description: `Thuốc: ${m.medicationName} (${quantityStr})`,
            quantity: 1,
            unitPrice,
            totalPrice,
            serviceCode: `RX_${m.medicationId.toString()}`,
          });
        }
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
