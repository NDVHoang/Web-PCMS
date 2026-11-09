import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, HydratedDocument } from 'mongoose';
import { Appointment } from './appointment.schema';

@Schema()
export class SelectedService {
  @Prop({ type: Types.ObjectId, ref: 'GroomingService', required: true })
  serviceId!: Types.ObjectId;

  @Prop({ required: true })
  serviceName!: string;

  @Prop({ required: true })
  category!: string;

  @Prop({ required: true, type: Number })
  durationMinutes!: number;

  @Prop({ required: true, type: Number })
  priceSnapshot!: number;

  @Prop({ required: true, type: Number, default: 0 })
  extraMinutes!: number;
}
export const SelectedServiceSchema = SchemaFactory.createForClass(SelectedService);

@Schema()
export class ProgressEntry {
  @Prop({ required: true })
  stepName!: string;

  @Prop({ required: true, type: Date })
  completedAt!: Date;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  staffId!: Types.ObjectId;

  @Prop({ type: [String], default: [] })
  photos!: string[];

  @Prop({ type: String, required: false })
  notes?: string;
}
export const ProgressEntrySchema = SchemaFactory.createForClass(ProgressEntry);

@Schema()
export class GroomingAppointment extends Appointment {
  @Prop({ type: String, required: false })
  coatType?: string; // Sử dụng bổ sung nếu là cuộc hẹn GROOMING

  @Prop({ type: Number, required: false })
  weightKg?: number; // Cân nặng của thú cưng ghi nhận lúc tiếp nhận

  @Prop({ type: [SelectedServiceSchema], default: [] })
  selectedServices!: SelectedService[];

  @Prop({ type: [ProgressEntrySchema], default: [] })
  progressLog!: ProgressEntry[];
}

export type GroomingAppointmentDocument = HydratedDocument<GroomingAppointment>;
export const GroomingAppointmentSchema = SchemaFactory.createForClass(GroomingAppointment);
