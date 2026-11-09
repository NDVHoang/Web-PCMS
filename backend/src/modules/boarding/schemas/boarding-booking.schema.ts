import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, HydratedDocument, Types } from 'mongoose';
import { RoomType } from './room.schema';

export enum BookingStatus {
  DRAFT = 'DRAFT',
  CONFIRMED = 'CONFIRMED',
  CHECKED_IN = 'CHECKED_IN',
  CHECKED_OUT = 'CHECKED_OUT',
  CANCELLED = 'CANCELLED',
}

@Schema({ _id: false })
export class PriceBreakdown {
  @Prop({ required: true, type: Number })
  baseAmount!: number;

  @Prop({ required: true, type: Number })
  taxAmount!: number;

  @Prop({ required: true, type: Number, default: 0 })
  discountAmount!: number;

  @Prop({ required: true, type: Number })
  totalAmount!: number;
}

const PriceBreakdownSchema = SchemaFactory.createForClass(PriceBreakdown);

@Schema({ timestamps: true })
export class BoardingBooking extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Pet', required: true, index: true })
  petId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  ownerId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Room', required: true, index: true })
  roomId!: Types.ObjectId;

  @Prop({ required: true })
  roomNumber!: string;

  @Prop({ required: true, enum: RoomType })
  roomTier!: RoomType;

  @Prop({ required: true, type: Date, index: true })
  checkIn!: Date;

  @Prop({ required: true, type: Date, index: true })
  checkOut!: Date;

  // Virtual property
  get nights(): number {
    const diffTime = Math.abs(this.checkOut.getTime() - this.checkIn.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  @Prop({ type: PriceBreakdownSchema, required: true })
  priceBreakdown!: PriceBreakdown;

  @Prop({ required: true, type: Number })
  depositAmount!: number;

  @Prop({ type: Date })
  depositPaidAt?: Date;

  @Prop({ required: true, enum: BookingStatus, default: BookingStatus.DRAFT, index: true })
  status!: BookingStatus;

  @Prop()
  txId?: string;

  @Prop()
  lockId?: string;

  @Prop({ type: Date, index: true, sparse: true })
  lockExpireAt?: Date;

  @Prop({ type: Boolean, default: false, index: true })
  isLocked!: boolean;

  @Prop()
  specialRequests?: string;

  @Prop()
  initialHealthStatus?: string;

  @Prop()
  earlyCheckOutReason?: string;

  @Prop()
  cancelReason?: string;

  @Prop({ type: Types.ObjectId, ref: 'User', sparse: true })
  cancelledBy?: Types.ObjectId;

  @Prop({ type: Number })
  refundAmount?: number;

  @Prop({ unique: true, sparse: true })
  qrCode?: string;

  @Prop({ type: Date })
  checkedInAt?: Date;

  @Prop({ type: Date })
  checkedOutAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'Payment', sparse: true })
  paymentId?: Types.ObjectId;
}

export type BoardingBookingDocument = HydratedDocument<BoardingBooking>;
export const BoardingBookingSchema = SchemaFactory.createForClass(BoardingBooking);

BoardingBookingSchema.index({ isLocked: 1, lockExpireAt: 1 });

// Add pre-save hook for qrCode generation if needed
BoardingBookingSchema.pre('save', function () {
  if (this.isNew && !this.qrCode) {
    this.qrCode = 'PCMS-BOARD-' + this._id.toString().slice(-8).toUpperCase();
  }
});

// Configure toJSON and toObject to include virtuals
BoardingBookingSchema.set('toJSON', { virtuals: true });
BoardingBookingSchema.set('toObject', { virtuals: true });
