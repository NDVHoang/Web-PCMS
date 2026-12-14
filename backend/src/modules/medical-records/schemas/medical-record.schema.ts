import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, HydratedDocument } from 'mongoose';

export enum MedicalRecordStatus {
  DRAFT = 'DRAFT',
  LAB_PENDING = 'LAB_PENDING',
  LAB_RECEIVED = 'LAB_RECEIVED',
  FINALIZED = 'FINALIZED',
}

export enum LabOrderPriority {
  ROUTINE = 'ROUTINE',
  URGENT = 'URGENT',
  STAT = 'STAT',
}

@Schema()
export class LabOrder {
  @Prop({ required: true })
  testName!: string;

  @Prop({ required: true })
  testCode!: string;

  @Prop({ required: true, enum: LabOrderPriority })
  urgency!: LabOrderPriority;

  @Prop({ required: false })
  instructions?: string;

  @Prop({ type: Date, required: true, default: Date.now })
  orderedAt!: Date;

  @Prop({ type: Date, required: false })
  completedAt?: Date;

  @Prop({ required: false })
  resultUrl?: string;

  @Prop({
    required: true,
    enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
    default: 'PENDING',
  })
  status!: string;

  @Prop({ type: Number, required: true, default: 0 })
  unitPrice!: number;

  @Prop({ type: Number, required: true, default: 0 })
  totalPrice!: number;
}

export const LabOrderSchema = SchemaFactory.createForClass(LabOrder);

@Schema()
export class Addendum {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  addedBy!: string;

  @Prop({ required: true })
  content!: string;

  @Prop({ type: Date, required: true, default: Date.now })
  addedAt!: Date;
}

export const AddendumSchema = SchemaFactory.createForClass(Addendum);

@Schema()
export class TreatmentPlan {
  @Prop({ type: [String], default: [] })
  medications!: string[];

  @Prop({ type: [String], default: [] })
  procedures!: string[];

  @Prop({ required: false })
  dietaryRestrictions?: string;

  @Prop({ required: false })
  activityRestrictions?: string;

  @Prop({ required: false })
  homeCareInstructions?: string;

  @Prop({ required: false })
  notes?: string;
}

export const TreatmentPlanSchema = SchemaFactory.createForClass(TreatmentPlan);

@Schema({ timestamps: true })
export class MedicalRecord extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Pet', required: true })
  petId!: string;

  @Prop({ required: true })
  petName!: string;

  @Prop({ required: false })
  appointmentId?: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  doctorId!: string;

  @Prop({ required: true })
  doctorName!: string;

  @Prop({ type: Date, required: true, default: Date.now })
  visitDate!: Date;

  @Prop({ required: false, min: 0 })
  weightKg?: number;

  @Prop({ required: false, min: 30, max: 45 })
  temperatureCelsius?: number;

  @Prop({ required: false, min: 1, max: 9 })
  bodyConditionScore?: number;

  @Prop({ required: false, min: 0 })
  heartRateBpm?: number;

  @Prop({ required: false, min: 0 })
  respiratoryRateBpm?: number;

  @Prop({ type: [String], default: [] })
  symptoms!: string[];

  @Prop({ required: false })
  physicalExamNotes?: string;

  @Prop({ type: [String], default: [] })
  primaryDiagnosis!: string[];

  @Prop({ type: [String], default: [] })
  differentialDiagnoses!: string[];

  @Prop({ required: false })
  prognosis?: string;

  @Prop({ type: TreatmentPlanSchema, required: false })
  treatmentPlan?: TreatmentPlan;

  @Prop({ type: Date, required: false })
  followUpDate?: Date;

  @Prop({ type: [LabOrderSchema], default: [] })
  labOrders!: LabOrder[];

  @Prop({ type: MongooseSchema.Types.Mixed, required: false })
  labResults?: any;

  @Prop({ type: [{ type: MongooseSchema.Types.ObjectId, ref: 'Prescription' }], default: [] })
  prescriptionIds!: string[];

  @Prop({ type: [AddendumSchema], default: [] })
  addenda!: Addendum[];

  @Prop({ required: true, enum: MedicalRecordStatus, default: MedicalRecordStatus.DRAFT })
  status!: MedicalRecordStatus;

  @Prop({ required: false })
  doctorSignatureHash?: string;

  @Prop({ type: Date, required: false })
  finalizedAt?: Date;

  @Prop()
  finalizedBy?: string;
}

export type MedicalRecordDocument = HydratedDocument<MedicalRecord>;
export const MedicalRecordSchema = SchemaFactory.createForClass(MedicalRecord);

// Mongoose Pre-save Guard - medicalRecords
MedicalRecordSchema.pre('save', function () {
  if (!this.isNew && this.status === MedicalRecordStatus.FINALIZED && !this.isModified('status')) {
    const modified = this.modifiedPaths();
    const allowed = ['addenda', 'updatedAt'];
    const forbidden = modified.filter(p => !allowed.some(a => p.startsWith(a)));
    if (forbidden.length > 0) {
      throw new Error('Không thể sửa bệnh án FINALIZED. Dùng addendum.');
    }
  }
  if (this.status === MedicalRecordStatus.FINALIZED) {
    if (!this.primaryDiagnosis || this.primaryDiagnosis.length === 0) {
      throw new Error('Phải có ít nhất 1 chẩn đoán chính');
    }
    if (!this.finalizedBy && !this.doctorSignatureHash) {
      throw new Error('Thiếu thông tin bác sĩ xác nhận bệnh án');
    }
    if (!this.finalizedAt) {
      this.finalizedAt = new Date();
    }
  }
});

// Indexes
MedicalRecordSchema.index({ petId: 1 });
MedicalRecordSchema.index({ doctorId: 1 });
MedicalRecordSchema.index({ status: 1 });
MedicalRecordSchema.index({ primaryDiagnosis: 'text' });
MedicalRecordSchema.index({ followUpDate: 1 }, { sparse: true });
MedicalRecordSchema.index({ createdAt: -1 });
