import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

// Import Schemas
import { Pet, PetSchema } from '../pets/schemas/pet.schema';
import { Payment, PaymentSchema } from '../payments/schemas/payment.schema';
import { Appointment, AppointmentSchema } from '../appointments/schemas/appointment.schema';
import {
  MedicalRecord,
  MedicalRecordSchema,
} from '../medical-records/schemas/medical-record.schema';
import { Room, RoomSchema } from '../boarding/schemas/room.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Pet.name, schema: PetSchema },
      { name: Payment.name, schema: PaymentSchema },
      { name: Appointment.name, schema: AppointmentSchema },
      { name: MedicalRecord.name, schema: MedicalRecordSchema },
      { name: Room.name, schema: RoomSchema },
    ]),
  ],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [MongooseModule, ReportsService],
})
export class ReportsModule {}
