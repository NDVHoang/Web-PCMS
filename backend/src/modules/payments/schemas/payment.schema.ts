import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, HydratedDocument, Types } from 'mongoose';

export enum PaymentReferenceType {
  APPOINTMENT = 'APPOINTMENT',
  BOARDING = 'BOARDING',
  GROOMING = 'GROOMING',
}

export enum PaymentServiceType {
  MEDICAL = 'MEDICAL',
  BOARDING = 'BOARDING',
  BOARDING_DEPOSIT = 'BOARDING_DEPOSIT',
  GROOMING = 'GROOMING',
  PHARMACY = 'PHARMACY',
}

export enum PaymentMethod {
  CASH = 'CASH',
  CARD = 'CARD',
  VNPAY = 'VNPAY',
  MOMO = 'MOMO',
  TRANSFER = 'TRANSFER',
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
  PARTIALLY_REFUNDED = 'PARTIALLY_REFUNDED',
}

@Schema({ _id: false })
export class InvoiceItem {
  @Prop({ required: true })
  description!: string;

  @Prop({ required: true, type: Number, min: 1 })
  quantity!: number;

  @Prop({ required: true, type: Number })
  unitPrice!: number; // BigDecimal or Number

  @Prop({ required: true, type: Number })
  totalPrice!: number; // quantity * unitPrice

  @Prop()
  serviceCode?: string;
}

const InvoiceItemSchema = SchemaFactory.createForClass(InvoiceItem);

@Schema({ timestamps: true })
export class Payment extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  ownerId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  referenceId!: Types.ObjectId;

  @Prop({ required: true, enum: PaymentReferenceType })
  referenceType!: PaymentReferenceType;

  @Prop({ required: true, enum: PaymentServiceType, index: true })
  serviceType!: PaymentServiceType;

  @Prop({ type: [InvoiceItemSchema], required: true })
  items!: InvoiceItem[];

  @Prop({ required: true, type: Number })
  subtotal!: number;

  @Prop({ required: true, type: Number })
  vatAmount!: number;

  @Prop({ required: true, type: Number, default: 0 })
  discount!: number;

  @Prop({ required: true, type: Number, default: 0 })
  depositPaid!: number;

  @Prop({ required: true, type: Number })
  amount!: number; // subtotal + vatAmount - discount - depositPaid

  @Prop({ required: true, enum: PaymentMethod, index: true })
  method!: PaymentMethod;

  @Prop({ required: true, enum: PaymentStatus, default: PaymentStatus.PENDING, index: true })
  status!: PaymentStatus;

  @Prop({ sparse: true, unique: true })
  txId?: string;

  @Prop({ unique: true, sparse: true }) // Using sparse to allow it to be created pre-save if needed, or required if always present
  invoiceId?: string;

  @Prop()
  gatewayCode?: string;

  @Prop({ type: Date })
  checkoutExpiresAt?: Date;

  @Prop({ type: Object })
  webhookPayload?: any;

  @Prop()
  refundId?: string;

  @Prop()
  refundAmount?: number;

  @Prop()
  rejectionReason?: string;

  @Prop({ type: Date })
  refundedAt?: Date;

  @Prop({ type: Date, index: true })
  paidAt?: Date;
}

export type PaymentDocument = HydratedDocument<Payment>;
export const PaymentSchema = SchemaFactory.createForClass(Payment);

// Auto-generate invoiceId before save
PaymentSchema.pre('save', function () {
  if (this.isNew && !this.invoiceId) {
    const date = new Date();
    const yyyymm = `${date.getFullYear()}${(date.getMonth() + 1).toString().padStart(2, '0')}`;
    this.invoiceId = `INV-${yyyymm}-${this._id.toString().slice(-6).toUpperCase()}`;
  }
});
