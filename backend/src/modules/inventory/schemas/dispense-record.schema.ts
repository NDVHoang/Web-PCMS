import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, HydratedDocument } from 'mongoose';

@Schema({ _id: false })
export class DispensedItem {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Medication', required: true })
  medicationId!: string;

  @Prop({ required: true, type: Number, min: 1 })
  quantity!: number;

  @Prop({ required: true, type: Number })
  cogsCalculated!: number; // Giá vốn hàng bán (Cost of Goods Sold)
}

export const DispensedItemSchema = SchemaFactory.createForClass(DispensedItem);

@Schema({ timestamps: true })
export class DispenseRecord extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Prescription', required: true, index: true })
  prescriptionId!: string;

  @Prop({ required: true, type: Number })
  totalFinancialValueDeducted!: number;

  @Prop({ type: [DispensedItemSchema], required: true })
  items!: DispensedItem[];

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  dispensedBy!: string;
}

export type DispenseRecordDocument = HydratedDocument<DispenseRecord>;
export const DispenseRecordSchema = SchemaFactory.createForClass(DispenseRecord);
