import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, HydratedDocument, Types } from 'mongoose';

export enum ReviewTargetType {
  DOCTOR = 'DOCTOR',
  SERVICE = 'SERVICE',
  CENTER = 'CENTER',
}

export enum ReviewStatus {
  PENDING_MODERATION = 'PENDING_MODERATION',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  AUTO_REJECTED = 'AUTO_REJECTED',
}

export enum ReviewReferenceType {
  APPOINTMENT = 'APPOINTMENT',
  BOARDING_BOOKING = 'BOARDING_BOOKING',
}

@Schema({ timestamps: true })
export class Review extends Document {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  referenceId!: Types.ObjectId;

  @Prop({ required: true, enum: ReviewReferenceType, index: true })
  referenceType!: ReviewReferenceType;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  ownerId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, index: true }) // Can ref User or Service
  targetId!: Types.ObjectId;

  @Prop({ required: true, enum: ReviewTargetType, index: true })
  targetType!: ReviewTargetType;

  @Prop({ required: true, type: Number, min: 1, max: 5 })
  rating!: number;

  @Prop({ required: true, minlength: 10, maxlength: 500 })
  comment!: string;

  @Prop({ type: [String] })
  imageUrls?: string[];

  @Prop({ unique: true, sparse: true })
  reviewToken?: string;

  @Prop({ type: Date })
  tokenExpireAt?: Date;

  @Prop({
    required: true,
    enum: ReviewStatus,
    default: ReviewStatus.PENDING_MODERATION,
    index: true,
  })
  status!: ReviewStatus;

  @Prop()
  rejectionReason?: string;

  @Prop({ type: [String] })
  bannedWords?: string[];

  @Prop({ type: Types.ObjectId, ref: 'User', sparse: true })
  moderatedBy?: Types.ObjectId;

  @Prop({ type: Date })
  moderatedAt?: Date;
}

export type ReviewDocument = HydratedDocument<Review>;
export const ReviewSchema = SchemaFactory.createForClass(Review);

// Ensure one review per reference (Appointment/Boarding)
ReviewSchema.index({ referenceId: 1, referenceType: 1 }, { unique: true });
