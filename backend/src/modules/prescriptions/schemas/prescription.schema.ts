import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema, HydratedDocument } from 'mongoose';
import { AllergySeverity } from '../../pets/schemas/pet.schema';

export enum CDSSStatus {
  SAFE = 'SAFE',
  WARNING = 'WARNING',
  CRITICAL_BLOCK = 'CRITICAL_BLOCK',
}

export enum PrescriptionStatus {
  DRAFT = 'DRAFT',
  SIGNED_READ_ONLY = 'SIGNED_READ_ONLY',
  CANCELLED = 'CANCELLED',
}

@Schema()
export class CDSSConflictPair {
  @Prop({ required: true })
  ingredient!: string;

  @Prop({ required: true })
  allergen!: string;

  @Prop({ required: true, enum: AllergySeverity })
  severity!: AllergySeverity;

  @Prop({ required: true, min: 0, max: 100 })
  cdssScore!: number;

  @Prop({ required: false })
  crossReactionBasis?: string;
}

export const CDSSConflictPairSchema = SchemaFactory.createForClass(CDSSConflictPair);

@Schema()
export class PrescribedMedication {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Medication', required: true })
  medicationId!: string;

  @Prop({ required: true })
  medicationName!: string;

  @Prop({ required: true, min: 0 })
  dosageAmount!: number;

  @Prop({ required: true })
  dosageUnit!: string;

  @Prop({ required: true })
  frequency!: string;

  @Prop({ required: true, min: 1 })
  durationDays!: number;

  @Prop({ required: false })
  instructions?: string;

  @Prop({ required: true, enum: CDSSStatus })
  cdssStatus!: CDSSStatus;

  @Prop({ type: [CDSSConflictPairSchema], default: [] })
  cdssConflictPairs!: CDSSConflictPair[];

  @Prop({ required: false })
  overrideReason?: string;

  @Prop({ type: Number, required: false })
  quantity?: number;

  @Prop({ type: Number, required: true, default: 0 })
  unitPrice!: number;

  @Prop({ type: Number, required: true, default: 0 })
  totalPrice!: number;
}

export const PrescribedMedicationSchema = SchemaFactory.createForClass(PrescribedMedication);

@Schema({ timestamps: true })
export class Prescription extends Document {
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

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'MedicalRecord', required: false })
  medicalRecordId?: string;

  @Prop({ required: false })
  notes?: string;

  @Prop({ type: [PrescribedMedicationSchema], required: true })
  medications!: PrescribedMedication[];

  @Prop({ required: true, enum: PrescriptionStatus, default: PrescriptionStatus.DRAFT })
  status!: PrescriptionStatus;

  @Prop({ required: false })
  qrCode?: string;

  @Prop({ required: false })
  doctorSignatureHash?: string;

  @Prop({ type: Date, required: false })
  signedAt?: Date;

  @Prop()
  confirmedBy?: string;

  @Prop({ type: Date, required: false })
  cancelledAt?: Date;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: false })
  cancelledBy?: string;

  @Prop({ required: false })
  cancelReason?: string;
}

export type PrescriptionDocument = HydratedDocument<Prescription>;
export const PrescriptionSchema = SchemaFactory.createForClass(Prescription);

// Mongoose Pre-save Guard - prescriptions
PrescriptionSchema.pre('save', function () {
  // Bảo vệ đơn đã ký
  if (
    !this.isNew &&
    this.status === PrescriptionStatus.SIGNED_READ_ONLY &&
    !this.isModified('status')
  ) {
    const allowed = ['status', 'cancelledAt', 'cancelledBy', 'cancelReason', 'updatedAt'];
    const modified = this.modifiedPaths();
    const forbidden = modified.filter(p => !allowed.includes(p));
    if (forbidden.length > 0) {
      throw new Error('Chỉ ADMIN mới có thể hủy đơn thuốc đã ký');
    }
  }

  // Validate >= 1 thuốc (đã bỏ để cho phép đơn thuốc trống)
  // if (!this.medications || this.medications.length === 0) {
  //   throw new Error('Đơn thuốc phải có ít nhất 1 thuốc');
  // }

  // Validate WARNING phải có override reason
  for (const m of this.medications) {
    if (m.cdssStatus === CDSSStatus.WARNING && !m.overrideReason) {
      const needsOverride = m.cdssConflictPairs.some(cp => {
        const isExcipient = cp.crossReactionBasis?.includes('tá dược');
        if (isExcipient) {
          return cp.severity === AllergySeverity.HIGH || cp.severity === AllergySeverity.CRITICAL;
        }
        return true;
      });
      if (needsOverride) {
        throw new Error(`${m.medicationName}: phải ghi lý do bỏ qua cảnh báo CDSS`);
      }
    }
  }

  // Auto-set khi ký
  if (this.status === PrescriptionStatus.SIGNED_READ_ONLY) {
    if (!this.confirmedBy && !this.doctorSignatureHash) {
      throw new Error('Thiếu thông tin bác sĩ xác nhận đơn thuốc');
    }
    if (!this.signedAt) {
      this.signedAt = new Date();
    }
    if (!this.qrCode) {
      this.qrCode = 'PCMS-RX-' + (this._id as any).toString().slice(-8).toUpperCase();
    }
  }
});

// Indexes
PrescriptionSchema.index({ petId: 1 });
PrescriptionSchema.index({ doctorId: 1 });
PrescriptionSchema.index({ appointmentId: 1 }, { sparse: true });
PrescriptionSchema.index({ medicalRecordId: 1 }, { sparse: true });
PrescriptionSchema.index({ status: 1 });
PrescriptionSchema.index({ qrCode: 1 }, { sparse: true, unique: true });
