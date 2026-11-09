import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, HydratedDocument } from 'mongoose';
import { PetSpecies } from '../../pets/schemas/pet.schema';

@Schema()
export class DosageGuideline {
  @Prop({ required: true })
  min!: number;

  @Prop({ required: true })
  max!: number;

  @Prop({ required: true })
  unit!: string;

  @Prop({ required: true })
  freq!: string;
}

export const DosageGuidelineSchema = SchemaFactory.createForClass(DosageGuideline);

@Schema({ timestamps: true })
export class Medication extends Document {
  @Prop({ type: String, unique: true, sparse: true })
  code?: string;

  @Prop({ required: true, unique: true })
  name!: string;

  @Prop({ required: false })
  genericName?: string;

  @Prop({ required: false })
  dosageForm?: string;

  @Prop({ required: false })
  strength?: string;

  @Prop({ required: false })
  baseUnit?: string;

  @Prop({ required: false })
  manufacturer?: string;

  @Prop({ required: false })
  description?: string;

  @Prop({ required: false })
  category?: string;

  @Prop({ type: [String], enum: PetSpecies, default: [] })
  speciesApproved!: PetSpecies[];

  @Prop({ type: [String], default: [] })
  activeComponents!: string[];

  @Prop({ type: [String], default: [] })
  excipients!: string[];

  @Prop({ type: [String], default: [] })
  contraindications!: string[];

  @Prop({ type: MongooseSchema.Types.Map, of: DosageGuidelineSchema, default: {} })
  dosageGuidelines!: Map<string, DosageGuideline>;

  @Prop({ required: true, default: true })
  requiresPrescription!: boolean;

  @Prop({ type: Number, required: true, default: 0 })
  sellingPrice!: number;
}

export type MedicationDocument = HydratedDocument<Medication>;
export const MedicationSchema = SchemaFactory.createForClass(Medication);

// Multikey Indexes
MedicationSchema.index({ speciesApproved: 1 });
MedicationSchema.index({ activeComponents: 1 });
MedicationSchema.index({ name: 'text', genericName: 'text' });
