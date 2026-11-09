import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, HydratedDocument } from 'mongoose';

export enum PetSpecies {
  DOG = 'DOG',
  CAT = 'CAT',
  BIRD = 'BIRD',
  RABBIT = 'RABBIT',
  HAMSTER = 'HAMSTER',
  FISH = 'FISH',
  REPTILE = 'REPTILE',
  OTHER = 'OTHER',
}

export enum PetGender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
  UNKNOWN = 'UNKNOWN',
}

export enum PetStatus {
  ACTIVE = 'ACTIVE',
  DECEASED = 'DECEASED',
  TRANSFERRED = 'TRANSFERRED',
  DELETED = 'DELETED',
}

export enum AllergySeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

@Schema({ timestamps: true })
export class AllergyRecord {
  @Prop({ required: true })
  substance!: string;

  @Prop({ required: true, enum: AllergySeverity })
  severity!: AllergySeverity;

  @Prop({ type: Date, required: false })
  confirmedDate?: Date;

  @Prop({ required: false })
  notes?: string;
}

export const AllergyRecordSchema = SchemaFactory.createForClass(AllergyRecord);

@Schema({ timestamps: true })
export class VacRecord {
  @Prop({ required: true })
  vaccine!: string;

  @Prop({ type: Date, required: true })
  date!: Date;

  @Prop({ type: Date, required: true })
  nextDueDate!: Date;

  @Prop({ required: false })
  batchNo?: string;

  @Prop({ required: true, default: 1 })
  doseNo!: number;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: false })
  veterinarianId?: string;

  @Prop({ required: false })
  manufacturer?: string;

  @Prop({ required: false })
  notes?: string;
}

export const VacRecordSchema = SchemaFactory.createForClass(VacRecord);

@Schema({ timestamps: true })
export class Pet extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  ownerId!: string;

  @Prop({ required: true })
  name!: string;

  @Prop({ required: true, enum: PetSpecies })
  species!: PetSpecies;

  @Prop({ required: false })
  breed?: string;

  @Prop({ required: false })
  birthDate?: string;

  @Prop({ required: true, enum: PetGender })
  gender!: PetGender;

  @Prop({ required: false })
  weightKg?: number;

  @Prop({ required: false })
  color?: string;

  @Prop({ type: [{ weight: Number, recordedAt: Date }], default: [] })
  weightHistory!: { weight: number; recordedAt: Date }[];

  @Prop({ type: String, unique: true, sparse: true })
  microchipId?: string;

  @Prop({ required: false })
  photoUrl?: string;

  @Prop({ unique: true, sparse: true })
  qrCode!: string;

  @Prop({ required: false })
  dietNotes?: string;

  @Prop({ type: [String], default: [] })
  chronicDiseases!: string[];

  @Prop({ type: [AllergyRecordSchema], default: [] })
  allergyRecords!: AllergyRecord[];

  @Prop({ type: [VacRecordSchema], default: [] })
  vacRecords!: VacRecord[];

  @Prop({ required: true, enum: PetStatus, default: PetStatus.ACTIVE })
  status!: PetStatus;
}

export type PetDocument = HydratedDocument<Pet>;
export const PetSchema = SchemaFactory.createForClass(Pet);

PetSchema.pre('save', function () {
  // Auto-gen QR Code
  if (this.isNew && !this.qrCode) {
    this.qrCode = 'PCMS-PET-' + (this._id as any).toString().toUpperCase();
  }

  // Tránh lỗi duplicate key ở sparse index khi có giá trị null hoặc chuỗi rỗng
  if (this.microchipId === null || this.microchipId === '') {
    this.microchipId = undefined;
  }

  // Validate birthDate
  if (this.birthDate && new Date(this.birthDate) > new Date()) {
    throw new Error('birthDate không được ở tương lai');
  }
  // Validate vacRecords
  if (this.vacRecords && Array.isArray(this.vacRecords)) {
    for (const vac of this.vacRecords) {
      if (vac.nextDueDate && vac.date && new Date(vac.nextDueDate) < new Date(vac.date)) {
        throw new Error('VacRecord.nextDueDate phải >= date');
      }
    }
  }
});

// Indexes
PetSchema.index({ ownerId: 1 });
PetSchema.index({ species: 1 });
PetSchema.index({ name: 'text' });
PetSchema.index({ status: 1 });
PetSchema.index({ 'allergyRecords.severity': 1 });
PetSchema.index({ 'vacRecords.nextDueDate': 1 });
