import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, HydratedDocument } from 'mongoose';

export enum AuditAction {
  LOGIN_SUCCESS = 'LOGIN_SUCCESS',
  LOGIN_FAILED = 'LOGIN_FAILED',
  LOGOUT = 'LOGOUT',
  LOGOUT_ALL = 'LOGOUT_ALL',
  REGISTER = 'REGISTER',
  CREATE_USER = 'CREATE_USER',
  UPDATE_USER = 'UPDATE_USER',
  CHANGE_ROLE = 'CHANGE_ROLE',
  UPDATE_PERMISSIONS = 'UPDATE_PERMISSIONS',
  LOCK_ACCOUNT = 'LOCK_ACCOUNT',
  UNLOCK_ACCOUNT = 'UNLOCK_ACCOUNT',
  DEACTIVATE_ACCOUNT = 'DEACTIVATE_ACCOUNT',
  RESET_PASSWORD = 'RESET_PASSWORD',
  CHANGE_PASSWORD = 'CHANGE_PASSWORD',
  KILL_SESSION = 'KILL_SESSION',
  KILL_ALL_SESSIONS = 'KILL_ALL_SESSIONS',
  APPOINTMENT_CHECK_IN = 'APPOINTMENT_CHECK_IN',
  UPDATE_APPOINTMENT = 'UPDATE_APPOINTMENT',
}

@Schema({ timestamps: { createdAt: 'timestamp', updatedAt: false } })
export class AuditLog extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  performedBy!: Types.ObjectId;

  @Prop({ required: true, enum: AuditAction })
  action!: AuditAction;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  targetUserId!: Types.ObjectId | null;

  @Prop({ type: Object, default: null })
  oldValue!: Record<string, any> | null;

  @Prop({ type: Object, default: null })
  newValue!: Record<string, any> | null;

  @Prop({ type: String, default: null })
  reason!: string | null;

  @Prop({ required: true, enum: ['SUCCESS', 'FAILED'] })
  result!: 'SUCCESS' | 'FAILED';

  @Prop({ type: String, default: null })
  ipAddress!: string | null;

  @Prop({ type: String, default: null })
  userAgent!: string | null;

  // timestamps generates 'timestamp' as createdAt
  timestamp!: Date;
}

export type AuditLogDocument = HydratedDocument<AuditLog>;
export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);

// Bảo vệ Append-Only bằng Mongoose pre-hooks
AuditLogSchema.pre('updateOne', () => {
  throw new Error('auditLogs is append-only');
});
AuditLogSchema.pre('findOneAndUpdate', () => {
  throw new Error('auditLogs is append-only');
});
AuditLogSchema.pre('deleteOne', () => {
  throw new Error('auditLogs is append-only');
});
AuditLogSchema.pre('deleteMany', () => {
  throw new Error('auditLogs is append-only');
});
AuditLogSchema.pre('updateMany', () => {
  throw new Error('auditLogs is append-only');
});

// Indexes
AuditLogSchema.index({ performedBy: 1, action: 1 });
AuditLogSchema.index({ targetUserId: 1 }, { sparse: true });
AuditLogSchema.index({ timestamp: -1 });
AuditLogSchema.index({ reason: 'text' });
