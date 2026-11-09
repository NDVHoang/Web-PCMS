import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class LabService extends Document {
  @Prop({ required: true })
  testCode!: string;

  @Prop({ required: true })
  testName!: string;

  @Prop({ required: true, type: Number, min: 0 })
  price!: number;

  @Prop({ required: false })
  description?: string;
}

export type LabServiceDocument = HydratedDocument<LabService>;
export const LabServiceSchema = SchemaFactory.createForClass(LabService);

// Define unique index explicitly to avoid mongoose duplicate index warning
LabServiceSchema.index({ testCode: 1 }, { unique: true });
