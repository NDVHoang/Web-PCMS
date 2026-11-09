import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, HydratedDocument, Types } from 'mongoose';

export enum DietStatus {
  FULL = 'FULL',
  HALF = 'HALF',
  POOR = 'POOR',
  REFUSED = 'REFUSED',
}

export enum ActivityLevel {
  ACTIVE = 'ACTIVE',
  NORMAL = 'NORMAL',
  LETHARGIC = 'LETHARGIC',
}

export enum AlertType {
  FEVER = 'FEVER',
  DIET_REFUSED_2DAYS = 'DIET_REFUSED_2DAYS',
  LETHARGIC = 'LETHARGIC',
}

@Schema({ timestamps: true })
export class DailyCareRecord extends Document {
  @Prop({ type: Types.ObjectId, ref: 'BoardingBooking', required: true, index: true })
  bookingId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Pet', required: true, index: true })
  petId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  staffId!: Types.ObjectId;

  @Prop({ required: true, type: Date, index: true })
  date!: Date;

  @Prop({ required: true, type: Number, min: 30, max: 45 })
  temperatureCelsius!: number;

  @Prop({ required: true, enum: DietStatus })
  dietStatus!: DietStatus;

  @Prop({ required: true, enum: ActivityLevel })
  activityLevel!: ActivityLevel;

  @Prop({ type: [String], required: true }) // Mảng S3 URL bằng chứng; yêu cầu >= 2 ảnh
  photos!: string[];

  @Prop()
  behavior?: string;

  @Prop()
  internalNotes?: string;

  // HealthAlertEngine
  @Prop({ required: true, default: false })
  isFeverDetected!: boolean;

  @Prop({ required: true, default: false })
  alertSent!: boolean;

  @Prop({ enum: AlertType })
  alertType?: AlertType;

  @Prop({ type: Types.ObjectId, ref: 'User', sparse: true })
  alertSentTo?: Types.ObjectId;

  @Prop({ type: Date })
  alertSentAt?: Date;
}

export type DailyCareRecordDocument = HydratedDocument<DailyCareRecord>;
export const DailyCareRecordSchema = SchemaFactory.createForClass(DailyCareRecord);

// Unique constraint for bookingId + date
DailyCareRecordSchema.index({ bookingId: 1, date: 1 }, { unique: true });

// Pre-save hook for HealthAlertEngine basic logic
DailyCareRecordSchema.pre('save', function () {
  if (this.temperatureCelsius > 39.5) {
    this.isFeverDetected = true;
  } else {
    this.isFeverDetected = false;
  }
});
