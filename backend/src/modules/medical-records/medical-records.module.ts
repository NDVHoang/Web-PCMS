import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MedicalRecordsService } from './medical-records.service';
import { MedicalRecordsController } from './medical-records.controller';
import { MedicalRecord, MedicalRecordSchema } from './schemas/medical-record.schema';

import { Pet, PetSchema } from '../pets/schemas/pet.schema';
import { Appointment, AppointmentSchema } from '../appointments/schemas/appointment.schema';
import { Payment, PaymentSchema } from '../payments/schemas/payment.schema';
import { Prescription, PrescriptionSchema } from '../prescriptions/schemas/prescription.schema';
import { LabServicesModule } from '../lab-services/lab-services.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { FollowUpCronService } from './follow-up-cron.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: MedicalRecord.name, schema: MedicalRecordSchema },
      { name: Pet.name, schema: PetSchema },
      { name: Appointment.name, schema: AppointmentSchema },
      { name: Payment.name, schema: PaymentSchema },
      { name: Prescription.name, schema: PrescriptionSchema },
    ]),
    LabServicesModule,
    NotificationsModule,
  ],
  controllers: [MedicalRecordsController],
  providers: [MedicalRecordsService, FollowUpCronService],
  exports: [MedicalRecordsService, MongooseModule],
})
export class MedicalRecordsModule {}
