import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, HydratedDocument, Types } from 'mongoose';

export enum UserRole {
  OWNER = 'OWNER',
  STAFF = 'STAFF',
  DOCTOR = 'DOCTOR',
  ADMIN = 'ADMIN',
}

export enum AccountStatus {
  ACTIVE = 'ACTIVE',
  LOCKED = 'LOCKED',
  DEACTIVATED = 'DEACTIVATED',
}

@Schema({ timestamps: true })
export class User extends Document {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ required: true })
  passwordHash!: string; // KHÔNG BAO GIỜ lưu plaintext

  @Prop({ required: true, trim: true })
  fullName!: string;

  @Prop({ type: String, default: null })
  photoUrl?: string | null;

  @Prop({ type: String, default: null, index: { sparse: true } })
  phone!: string | null;

  @Prop({ type: String, default: null })
  department?: string | null;

  @Prop({ required: true, enum: UserRole })
  role!: UserRole;

  @Prop({ required: true, enum: AccountStatus, default: AccountStatus.ACTIVE })
  status!: AccountStatus;

  @Prop({ type: [String], default: [] })
  permissions!: string[];

  @Prop({ default: false })
  mustChangePassword!: boolean;

  @Prop({ default: 0, min: 0, max: 10 })
  failedAttempts!: number;

  @Prop({ type: Date, default: null, sparse: true })
  lockedUntil!: Date | null;

  @Prop({ type: String, default: null })
  lockedReason!: string | null;

  @Prop({ type: Date, default: null })
  lastLogin!: Date | null;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  createdBy!: Types.ObjectId | null;

  // Declare timestamps
  createdAt!: Date;
  updatedAt!: Date;

  // Virtual field kiểm tra trạng thái khóa
  get isLocked(): boolean {
    return (
      this.status === AccountStatus.LOCKED ||
      (this.lockedUntil !== null && this.lockedUntil > new Date())
    );
  }
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);

// Indexes
UserSchema.index({ status: 1, role: 1 });
UserSchema.index({ role: 1 });
UserSchema.index({ status: 1 });
