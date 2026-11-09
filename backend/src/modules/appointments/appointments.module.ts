import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Appointment, AppointmentSchema } from './schemas/appointment.schema';
import { MedicalAppointmentSchema } from './schemas/medical-appointment.schema';
import { GroomingAppointmentSchema } from './schemas/grooming-appointment.schema';
import { EmployeeSchedule, EmployeeScheduleSchema } from './schemas/employee-schedule.schema';
import { AppointmentsController } from './appointments.controller';
import { AppointmentsService } from './appointments.service';
import { DoctorsController } from './doctors.controller';
import { LeaveRequest, LeaveRequestSchema } from '../leave-requests/schemas/leave-request.schema';
import { Pet, PetSchema } from '../pets/schemas/pet.schema';
import {
  MedicalRecord,
  MedicalRecordSchema,
} from '../medical-records/schemas/medical-record.schema';
import { User, UserSchema } from '../users/schemas/user.schema';
import {
  GroomingService,
  GroomingServiceSchema,
} from '../grooming/schemas/grooming-service.schema';
import { Notification, NotificationSchema } from '../notifications/schemas/notification.schema';
import { Prescription, PrescriptionSchema } from '../prescriptions/schemas/prescription.schema';
import { InventoryBatch, InventoryBatchSchema } from '../inventory/schemas/inventory-batch.schema';
import { Payment, PaymentSchema } from '../payments/schemas/payment.schema';
import { MailModule } from '../mail/mail.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Appointment.name,
        schema: AppointmentSchema,
        discriminators: [
          { name: 'MEDICAL', schema: MedicalAppointmentSchema },
          { name: 'GROOMING', schema: GroomingAppointmentSchema },
        ],
      },
      { name: EmployeeSchedule.name, schema: EmployeeScheduleSchema },
      { name: LeaveRequest.name, schema: LeaveRequestSchema },
      { name: Pet.name, schema: PetSchema },
      { name: MedicalRecord.name, schema: MedicalRecordSchema },
      { name: User.name, schema: UserSchema },
      { name: GroomingService.name, schema: GroomingServiceSchema },
      { name: Notification.name, schema: NotificationSchema },
      { name: Prescription.name, schema: PrescriptionSchema },
      { name: InventoryBatch.name, schema: InventoryBatchSchema },
      { name: Payment.name, schema: PaymentSchema },
    ]),
    MailModule,
    NotificationsModule,
  ],
  controllers: [AppointmentsController, DoctorsController],
  providers: [AppointmentsService],
  exports: [MongooseModule, AppointmentsService],
})
export class AppointmentsModule {}
