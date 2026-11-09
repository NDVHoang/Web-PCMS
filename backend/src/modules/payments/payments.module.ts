import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationsModule } from '../notifications/notifications.module';
import { Payment, PaymentSchema } from './schemas/payment.schema';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { User, UserSchema } from '../users/schemas/user.schema';
import { Appointment, AppointmentSchema } from '../appointments/schemas/appointment.schema';
import {
  MedicalRecord,
  MedicalRecordSchema,
} from '../medical-records/schemas/medical-record.schema';
import { Prescription, PrescriptionSchema } from '../prescriptions/schemas/prescription.schema';
import { InventoryBatch, InventoryBatchSchema } from '../inventory/schemas/inventory-batch.schema';
import { Pet, PetSchema } from '../pets/schemas/pet.schema';
import {
  BoardingBooking,
  BoardingBookingSchema,
} from '../boarding/schemas/boarding-booking.schema';
import { Room, RoomSchema } from '../boarding/schemas/room.schema';
import { MedicalInvoiceStrategy } from './strategies/medical-invoice.strategy';
import { GroomingInvoiceStrategy } from './strategies/grooming-invoice.strategy';
import { BoardingInvoiceStrategy } from './strategies/boarding-invoice.strategy';
import { BoardingDepositStrategy } from './strategies/boarding-deposit.strategy';
import { InvoiceStrategyFactory } from './strategies/invoice-strategy.factory';

@Module({
  imports: [
    NotificationsModule,
    MongooseModule.forFeature([
      { name: Payment.name, schema: PaymentSchema },
      { name: User.name, schema: UserSchema },
      { name: Appointment.name, schema: AppointmentSchema },
      { name: MedicalRecord.name, schema: MedicalRecordSchema },
      { name: Prescription.name, schema: PrescriptionSchema },
      { name: InventoryBatch.name, schema: InventoryBatchSchema },
      { name: Pet.name, schema: PetSchema },
      { name: BoardingBooking.name, schema: BoardingBookingSchema },
      { name: Room.name, schema: RoomSchema },
    ]),
  ],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    MedicalInvoiceStrategy,
    GroomingInvoiceStrategy,
    BoardingInvoiceStrategy,
    BoardingDepositStrategy,
    InvoiceStrategyFactory,
  ],
  exports: [MongooseModule, PaymentsService],
})
export class PaymentsModule {}
