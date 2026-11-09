import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, HydratedDocument } from 'mongoose';

@Schema()
export class WorkingSlot {
  @Prop({ required: true, type: Number, min: 0, max: 6 })
  dayOfWeek!: number; // 0 = Sun, 6 = Sat

  @Prop({ required: true, type: String })
  startTime!: string; // format "HH:mm", e.g. "08:00"

  @Prop({ required: true, type: String })
  endTime!: string; // format "HH:mm", e.g. "17:00"

  @Prop({ type: Boolean, default: false })
  isLeaveDay!: boolean; // Báo ngày nghỉ trực tuần tự
}

export const WorkingSlotSchema = SchemaFactory.createForClass(WorkingSlot);

@Schema({ timestamps: true, collection: 'employeeSchedules' })
export class EmployeeSchedule extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true, index: true })
  employeeId!: Types.ObjectId;

  @Prop({ type: [WorkingSlotSchema], default: [] })
  weeklyHours!: WorkingSlot[];

  @Prop({ type: Date, required: false })
  effectiveFrom?: Date;

  @Prop({ type: Date, required: false })
  effectiveTo?: Date;

  @Prop({ type: Boolean, default: true })
  isActive!: boolean;

  @Prop({ type: Types.ObjectId, ref: 'User', required: false })
  updatedBy?: Types.ObjectId;
}

export type EmployeeScheduleDocument = HydratedDocument<EmployeeSchedule>;
export const EmployeeScheduleSchema = SchemaFactory.createForClass(EmployeeSchedule);
