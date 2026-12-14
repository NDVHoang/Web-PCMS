import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BoardingBookingsController } from './boarding-bookings.controller';
import { BoardingController } from './boarding.controller';
import { BoardingService } from './boarding.service';
import { RoomsController } from './rooms.controller';
import { RoomsService } from './rooms.service';
import { BoardingCronService } from './boarding-cron.service';
import { BoardingBooking, BoardingBookingSchema } from './schemas/boarding-booking.schema';
import { Room, RoomSchema } from './schemas/room.schema';
import { DailyCareRecord, DailyCareRecordSchema } from './schemas/daily-care-record.schema';
import { Notification, NotificationSchema } from '../notifications/schemas/notification.schema';

import { PaymentsModule } from '../payments/payments.module';
import { PetsModule } from '../pets/pets.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: BoardingBooking.name, schema: BoardingBookingSchema },
      { name: Room.name, schema: RoomSchema },
      { name: DailyCareRecord.name, schema: DailyCareRecordSchema },
      { name: Notification.name, schema: NotificationSchema },
    ]),
    PetsModule,
    PaymentsModule,
    NotificationsModule,
  ],
  controllers: [BoardingBookingsController, BoardingController, RoomsController],
  providers: [BoardingService, RoomsService, BoardingCronService],
  exports: [BoardingService],
})
export class BoardingModule {}
