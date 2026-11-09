import { PetSpecies } from '../../pets/schemas/pet.schema';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, HydratedDocument } from 'mongoose';

export enum RoomType {
  STANDARD = 'STANDARD',
  DELUXE = 'DELUXE',
  ROYAL = 'ROYAL',
}



export enum RoomStatus {
  AVAILABLE = 'AVAILABLE',
  RESERVED = 'RESERVED',
  OCCUPIED = 'OCCUPIED',
  DIRTY = 'DIRTY',
}

@Schema({ timestamps: true })
export class Room extends Document {
  @Prop({ required: true, unique: true, trim: true })
  roomNumber!: string;

  @Prop({ required: true, enum: RoomType, index: true })
  type!: RoomType;

  @Prop({ type: [String], enum: PetSpecies, required: true }) // Multikey IDX
  petType!: PetSpecies[];

  @Prop({ required: true, min: 0 })
  pricePerNight!: number;

  @Prop({ required: true, default: 1, min: 1 })
  capacity!: number;

  @Prop({ type: [String] })
  amenities?: string[];

  @Prop({ type: [String] })
  photoUrls?: string[];

  @Prop()
  description?: string;

  @Prop({ required: true, default: true, index: true })
  isActive!: boolean;

  @Prop({ required: true, enum: RoomStatus, default: RoomStatus.AVAILABLE, index: true })
  status!: RoomStatus;

  @Prop({
    type: [
      {
        lockId: { type: String, required: true },
        checkIn: { type: Date, required: true },
        checkOut: { type: Date, required: true },
        expireAt: { type: Date, required: true },
      },
    ],
    default: [],
  })
  activeLocks!: Array<{
    lockId: string;
    checkIn: Date;
    checkOut: Date;
    expireAt: Date;
  }>;
}

export type RoomDocument = HydratedDocument<Room>;
export const RoomSchema = SchemaFactory.createForClass(Room);
