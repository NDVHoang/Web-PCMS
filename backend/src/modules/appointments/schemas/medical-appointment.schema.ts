import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, HydratedDocument } from 'mongoose';
import { Appointment } from './appointment.schema';

@Schema()
export class MedicalAppointment extends Appointment {
  @Prop({ type: String, required: false })
  symptoms?: string;

  @Prop({ type: Types.ObjectId, ref: 'MedicalRecord', required: false, sparse: true })
  examSessionId?: Types.ObjectId; // Trỏ tới hồ sơ bệnh án (M2)

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Prescription' }], default: [] })
  prescriptionIds!: Types.ObjectId[]; // Danh sách đơn thuốc đính kèm

  @Prop({ type: Boolean, default: false, index: true })
  isFollowUp!: boolean;

  @Prop({ type: Types.ObjectId, ref: 'MedicalRecord', required: false, index: true })
  followUpFromRecordId?: Types.ObjectId;
}

export type MedicalAppointmentDocument = HydratedDocument<MedicalAppointment>;
export const MedicalAppointmentSchema = SchemaFactory.createForClass(MedicalAppointment);
