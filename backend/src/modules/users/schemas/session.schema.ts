import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, HydratedDocument } from 'mongoose';
import { UserRole } from './user.schema';

@Schema({ timestamps: true })
export class Session extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  accessTokenHash!: string; // Lưu SHA-256 của token, không lưu token gốc

  @Prop({ required: true, unique: true })
  refreshToken!: string;

  @Prop({ required: true, enum: UserRole })
  role!: UserRole;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({ type: String, default: 'Unknown Device' })
  deviceInfo!: string;

  @Prop({ type: String, default: 'Unknown IP' })
  ipAddress!: string;

  // TTL Index: Tự động xóa document khi tới hạn
  @Prop({ required: true, type: Date, expires: 0 })
  accessTokenExpireAt!: Date;

  @Prop({ required: true, type: Date })
  refreshTokenExpireAt!: Date;

  createdAt!: Date;
  updatedAt!: Date;
}

export type SessionDocument = HydratedDocument<Session>;
export const SessionSchema = SchemaFactory.createForClass(Session);

SessionSchema.index({ userId: 1 });
SessionSchema.index({ accessTokenHash: 1 });
SessionSchema.index({ isActive: 1 });
