import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class InventoryBatch extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Medication', required: true })
  medicationId!: string;

  @Prop({ required: true })
  medicationName!: string;

  @Prop({ required: true })
  batchNo!: string;

  @Prop({ required: true, min: 0 })
  quantity!: number;

  @Prop({ required: true, min: 1, default: 10 })
  minQuantity!: number;

  @Prop({ type: Date, required: true })
  expireDate!: Date;

  @Prop({ type: Date, required: true, default: Date.now })
  receivedDate!: Date;

  @Prop({ required: false })
  supplier?: string;

  @Prop({ required: false, min: 0 })
  unitCost?: number;
}

export type InventoryBatchDocument = HydratedDocument<InventoryBatch>;
export const InventoryBatchSchema = SchemaFactory.createForClass(InventoryBatch);

// Pre-save validation
InventoryBatchSchema.pre('save', function () {
  if (
    this.expireDate &&
    this.receivedDate &&
    new Date(this.expireDate) <= new Date(this.receivedDate)
  ) {
    throw new Error('expireDate phải lớn hơn receivedDate');
  }
});

// Virtuals
InventoryBatchSchema.virtual('isLowStock').get(function (this: any) {
  return this.quantity < this.minQuantity;
});

InventoryBatchSchema.virtual('isExpiringSoon').get(function (this: any) {
  const ninetyDaysFromNow = new Date();
  ninetyDaysFromNow.setDate(ninetyDaysFromNow.getDate() + 90);
  return new Date(this.expireDate) < ninetyDaysFromNow;
});

// Ensure virtuals are included in JSON and Object
InventoryBatchSchema.set('toJSON', { virtuals: true });
InventoryBatchSchema.set('toObject', { virtuals: true });

// Indexes
InventoryBatchSchema.index({ medicationId: 1, batchNo: 1 }, { unique: true });
InventoryBatchSchema.index({ medicationId: 1, receivedDate: 1, expireDate: 1, quantity: 1 }); // FIFO deduction query
InventoryBatchSchema.index({ receivedDate: 1 }); // FIFO ordering
