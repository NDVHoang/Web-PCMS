import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

/**
 * Base Schema Template - Sử dụng cho tất cả các schemas
 * Tự động thêm timestamps (createdAt, updatedAt)
 */
@Schema({ timestamps: true })
export class BaseSchema {
  @Prop({
    type: String,
    default: () => new Date().toISOString(),
  })
  createdAt?: Date;

  @Prop({
    type: String,
    default: () => new Date().toISOString(),
  })
  updatedAt?: Date;

  @Prop({ type: Boolean, default: false })
  isDeleted?: boolean;

  @Prop({ type: Date, default: null })
  deletedAt?: Date;
}

// Ví dụ: Users Schema
@Schema({ timestamps: true })
export class User extends BaseSchema {
  @Prop({
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  })
  email!: string;

  @Prop({ required: true })
  password!: string;

  @Prop({ required: true })
  fullName!: string;

  @Prop({ type: String, default: 'user' })
  role!: 'user' | 'admin' | 'veterinarian';

  @Prop({ type: Boolean, default: true })
  isActive!: boolean;

  @Prop({ type: Date, default: null })
  lastLoginAt?: Date;
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
