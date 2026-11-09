
import { PetSpecies } from '../../pets/schemas/pet.schema';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, HydratedDocument } from 'mongoose';



export enum GroomingCategory {
  BATH = 'BATH',
  TRIM = 'TRIM',
  SPA = 'SPA',
  NAIL = 'NAIL',
  FULL_PACKAGE = 'FULL_PACKAGE',
  SPECIALTY = 'SPECIALTY',
}

@Schema()
export class SizeTier {
  @Prop({ required: true, enum: ['SMALL', 'MEDIUM', 'LARGE', 'XLARGE'] })
  size!: string;

  @Prop({ required: true, type: Number })
  price!: number; // VND

  @Prop({ type: Number, default: 0 })
  extraMinutes!: number; // Thời gian cộng thêm do pet size lớn
}

export const SizeTierSchema = SchemaFactory.createForClass(SizeTier);

@Schema({ timestamps: true, collection: 'groomingServices' })
export class GroomingService extends Document {
  @Prop({ required: true, unique: true, index: true, trim: true })
  name!: string;

  @Prop({ required: true, enum: PetSpecies, index: true })
  petType!: PetSpecies;

  @Prop({ required: true, enum: GroomingCategory, index: true })
  category!: GroomingCategory;

  @Prop({ type: [SizeTierSchema], default: [] })
  sizeTiers!: SizeTier[];

  @Prop({ required: true, type: Number })
  duration!: number; // Thời gian thực hiện dịch vụ chuẩn (phút)

  @Prop({ required: true, type: Number })
  price!: number; // Giá trị cơ bản dịch vụ

  @Prop({ type: String, required: false })
  description?: string;

  @Prop({ required: true, type: Boolean, default: true, index: true })
  isActive!: boolean;
}

export type GroomingServiceDocument = HydratedDocument<GroomingService>;
export const GroomingServiceSchema = SchemaFactory.createForClass(GroomingService);
