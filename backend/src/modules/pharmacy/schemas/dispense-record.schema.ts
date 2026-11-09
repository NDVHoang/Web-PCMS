import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, HydratedDocument, Types } from 'mongoose';

export enum DispenseStatus {
  COMPLETED = 'COMPLETED',
  PARTIAL = 'PARTIAL',
  FAILED = 'FAILED',
}

@Schema({ _id: false })
export class DispensedItem {
  @Prop({ type: Types.ObjectId, ref: 'Medication', required: true })
  medicationId!: Types.ObjectId;

  @Prop({ required: true })
  medicationName!: string;

  @Prop({ required: true, type: Number })
  quantity!: number;

  @Prop({ type: [String], required: true })
  fromBatches!: string[];
}

const DispensedItemSchema = SchemaFactory.createForClass(DispensedItem);

@Schema({ timestamps: { createdAt: false, updatedAt: false } }) // Disable standard timestamps as ERD specifies dispensedAt
export class DispenseRecord extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Prescription', required: true, index: true })
  prescriptionId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Pet', required: true, index: true })
  petId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  dispensedBy!: Types.ObjectId;

  @Prop({ type: [DispensedItemSchema], required: true })
  items!: DispensedItem[];

  @Prop({ required: true, type: Number })
  totalItems!: number;

  @Prop({ required: true, enum: DispenseStatus })
  status!: DispenseStatus;

  @Prop({ required: true, type: Date, default: Date.now, index: true })
  dispensedAt!: Date;

  @Prop()
  notes?: string;
}

export type DispenseRecordDocument = HydratedDocument<DispenseRecord>;
export const DispenseRecordSchema = SchemaFactory.createForClass(DispenseRecord);
