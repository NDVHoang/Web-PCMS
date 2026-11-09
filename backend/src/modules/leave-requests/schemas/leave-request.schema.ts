import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, HydratedDocument } from 'mongoose';

export enum LeaveStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  WITHDRAWN = 'WITHDRAWN',
}

export enum ResolutionType {
  REASSIGN = 'REASSIGN',
  RESCHEDULE = 'RESCHEDULE',
  CANCEL = 'CANCEL',
}

@Schema({ timestamps: true, collection: 'leaveRequests' })
export class LeaveRequest extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  employeeId!: Types.ObjectId;

  @Prop({ required: true, type: Date, index: true })
  dateFrom!: Date;

  @Prop({ required: true, type: Date })
  dateTo!: Date;

  @Prop({ required: true })
  reason!: string;

  @Prop({ required: true, enum: LeaveStatus, default: LeaveStatus.PENDING, index: true })
  status!: LeaveStatus;

  @Prop({ required: false, enum: ResolutionType })
  resolutionType?: ResolutionType;

  @Prop({ type: Number, required: true, default: 0 })
  affectedCount!: number; // Số lượng lịch hẹn bị ảnh hưởng

  @Prop({ type: Types.ObjectId, ref: 'User', required: false, sparse: true })
  reviewedBy?: Types.ObjectId; // Người phê duyệt (Admin/Manager)

  @Prop({ type: Date, required: false })
  reviewedAt?: Date; // Thời điểm phê duyệt

  @Prop({ type: String, required: false })
  reviewNote?: string; // Ghi chú phản hồi duyệt đơn

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Appointment' }], default: [] })
  affectedAppointments!: Types.ObjectId[]; // Danh sách các lịch hẹn bị ảnh hưởng
}

export type LeaveRequestDocument = HydratedDocument<LeaveRequest>;
export const LeaveRequestSchema = SchemaFactory.createForClass(LeaveRequest);
