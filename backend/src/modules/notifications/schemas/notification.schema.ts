import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, HydratedDocument, Types } from 'mongoose';

export enum NotificationType {
  SYSTEM_ALERT = 'SYSTEM_ALERT',
  BOOKING_REMINDER = 'BOOKING_REMINDER',
  APPOINTMENT_REMINDER = 'APPOINTMENT_REMINDER',
  PAYMENT_SUCCESS = 'PAYMENT_SUCCESS',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  PROMOTION = 'PROMOTION',
  GROOMING_SUMMARY = 'GROOMING_SUMMARY',
}

export enum NotificationChannel {
  EMAIL = 'EMAIL',
  PUSH = 'PUSH',
  SMS = 'SMS',
  IN_APP = 'IN_APP',
}

export enum NotificationStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  FAILED = 'FAILED',
  READ = 'READ',
  SCHEDULED = 'SCHEDULED',
  CANCELLED = 'CANCELLED',
}

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Notification extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  recipientId!: Types.ObjectId;

  @Prop({ required: true, enum: NotificationType, index: true })
  type!: NotificationType;

  @Prop({ required: true, enum: NotificationChannel })
  channel!: NotificationChannel;

  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  body!: string;

  @Prop({ required: true, default: false, index: true })
  isRead!: boolean;

  @Prop({ required: true, enum: NotificationStatus, default: NotificationStatus.PENDING })
  status!: NotificationStatus;

  @Prop({ type: Types.ObjectId, sparse: true })
  referenceId?: Types.ObjectId;

  @Prop()
  referenceType?: string; // e.g., "Pet", "Appointment", "Booking"

  @Prop({ type: Object })
  metadata?: any;

  @Prop({ sparse: true })
  jobId?: string;

  @Prop({ type: Date })
  scheduledAt?: Date;

  @Prop({ type: Date })
  sentAt?: Date;

  @Prop()
  failReason?: string;
}

export type NotificationDocument = HydratedDocument<Notification>;
export const NotificationSchema = SchemaFactory.createForClass(Notification);
