import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, HydratedDocument } from 'mongoose';

export enum AppointmentType {
  MEDICAL = 'MEDICAL',
  GROOMING = 'GROOMING',
  BOARDING = 'BOARDING',
}

export enum AppointmentStatus {
  SCHEDULED = 'SCHEDULED',
  CHECKED_IN = 'CHECKED_IN',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  NO_SHOW = 'NO_SHOW',
}

@Schema({
  timestamps: true,
  optimisticConcurrency: true, // Khóa lạc quan sử dụng Mongoose __v version key làm version
  collection: 'appointments',
  discriminatorKey: 'appointmentType',
})
export class Appointment extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Pet', required: true, index: true })
  petId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  ownerId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: false, index: true })
  doctorId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: false, sparse: true })
  staffId?: Types.ObjectId; // Nhân viên tiếp nhận cuộc hẹn lúc check-in

  @Prop({ type: Number, required: false })
  examinationFee?: number;

  @Prop({ type: Number, required: false })
  labFees?: number;

  @Prop({ type: Number, required: false })
  prescriptionFee?: number;

  @Prop({ type: Number, required: false })
  weightKg?: number; // Cân nặng của thú cưng

  appointmentType!: AppointmentType;

  @Prop({ required: true, type: Date, index: true })
  scheduledDate!: Date; // Chỉ chứa phần ngày YYYY-MM-DD

  @Prop({ required: true, type: String })
  scheduledTime!: string; // Định dạng "HH:mm", ví dụ: "09:00"

  @Prop({ required: true, type: Number, min: 15 })
  estimatedDuration!: number; // Đơn vị phút (chuẩn tối thiểu 15 phút)

  @Prop({ type: String, required: false })
  notes?: string;

  @Prop({
    required: true,
    enum: AppointmentStatus,
    default: AppointmentStatus.SCHEDULED,
    index: true,
  })
  status!: AppointmentStatus;

  @Prop({ type: String, required: false })
  cancelReason?: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: false, sparse: true })
  cancelledBy?: Types.ObjectId;

  @Prop({ type: String, unique: true, sparse: true })
  qrCode?: string; // Tự sinh tự động

  @Prop({ type: String, unique: true, sparse: true })
  idempotencyKey?: string; // Chống trùng lặp yêu cầu tạo lịch hẹn

  @Prop({ required: true, type: String, unique: true })
  slotKey!: string; // Định dạng "doctorId:YYYY-MM-DD:HH:mm" dùng làm Unique Lock

  @Prop({ type: Date, required: false })
  arrivalTime?: Date; // Giờ check-in thực tế

  @Prop({ type: Types.ObjectId, ref: 'User', required: false })
  checkedInBy?: Types.ObjectId; // Nhân viên đón khách check-in

  @Prop({ type: String, required: false })
  arrivalNotes?: string; // Ghi chú lúc đón khách

  @Prop({ type: Date, required: false })
  checkedOutAt?: Date; // Giờ check-out hoàn thành thực tế
}

export type AppointmentDocument = HydratedDocument<Appointment>;
export const AppointmentSchema = SchemaFactory.createForClass(Appointment);
// Pre-save hook tự động tạo qrCode và slotKey nếu chưa được cung cấp
AppointmentSchema.pre('save', function () {
  if (this.isNew && !this.qrCode) {
    this.qrCode = 'PCMS-APT-' + (this._id as any).toString().toUpperCase();
  }

  // Tự động chuẩn hóa slotKey từ doctorId hoặc staffId, scheduledDate, scheduledTime nếu chưa thiết lập
  if (!this.slotKey && this.scheduledDate && this.scheduledTime) {
    const dateStr =
      this.scheduledDate instanceof Date
        ? this.scheduledDate.toISOString().split('T')[0]
        : String(this.scheduledDate).split('T')[0];
    if (this.doctorId) {
      this.slotKey = `${this.doctorId.toString()}:${dateStr}:${this.scheduledTime}`;
    } else if (this.staffId) {
      this.slotKey = `${this.staffId.toString()}:${dateStr}:${this.scheduledTime}`;
    }
  }
});

// Chỉ mục (indexes) từ đặc tả ERD
AppointmentSchema.index({ ownerId: 1, status: 1 });
AppointmentSchema.index({ doctorId: 1, scheduledDate: 1 });
