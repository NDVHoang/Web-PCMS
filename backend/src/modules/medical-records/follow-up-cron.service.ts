import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { MedicalRecord, MedicalRecordStatus } from './schemas/medical-record.schema';
import { Appointment, AppointmentStatus } from '../appointments/schemas/appointment.schema';
import { NotificationsService } from '../notifications/notifications.service';
import {
  NotificationType,
  NotificationChannel,
} from '../notifications/schemas/notification.schema';
import { PetStatus } from '../pets/schemas/pet.schema';

@Injectable()
export class FollowUpCronService {
  private readonly logger = new Logger(FollowUpCronService.name);

  constructor(
    @InjectModel(MedicalRecord.name) private readonly medicalRecordModel: Model<MedicalRecord>,
    @InjectModel(Appointment.name) private readonly appointmentModel: Model<Appointment>,
    private readonly notificationService: NotificationsService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async sendFollowUpRemindersDaily() {
    this.logger.log('Starting daily follow-up reminder job...');
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Tính toán mốc 1 ngày và 3 ngày tới
    const in1Day = new Date(today);
    in1Day.setDate(today.getDate() + 1);

    const in3Days = new Date(today);
    in3Days.setDate(today.getDate() + 3);

    const pendingFollowUps = await this.medicalRecordModel
      .find({
        status: MedicalRecordStatus.FINALIZED,
        followUpDate: { $in: [in1Day, in3Days] },
      })
      .populate('petId');

    for (const record of pendingFollowUps) {
      try {
        const pet: any = record.petId;
        if (!pet || pet.status !== PetStatus.ACTIVE) continue;
        if (!record.followUpDate) continue;

        const existingAppt = await this.appointmentModel.findOne({
          isFollowUp: true,
          followUpFromRecordId: record._id,
          status: { $nin: [AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW] },
        });

        if (existingAppt) {
          continue; // Đã đặt lịch
        }

        const isOneDay = record.followUpDate.getTime() === in1Day.getTime();
        const reminderType = isOneDay ? '1_DAY' : '3_DAYS';
        const appLink = `pcmsapp://appointments/book-follow-up?refRecordId=${record._id}`;

        const notificationBody =
          `Xin chào, bé ${pet.name} có lịch tái khám vào ngày ${record.followUpDate.toISOString().split('T')[0]}. ` +
          `Hãy đặt lịch hẹn ngay để bác sĩ kiểm tra tiến triển sức khỏe của bé nhé!`;

        await this.notificationService.createNotification({
          recipientId: pet.ownerId.toString(),
          type: NotificationType.APPOINTMENT_REMINDER,
          channel: NotificationChannel.PUSH,
          title: isOneDay ? '⏰ Ngày mai bé có lịch tái khám!' : '📅 Nhắc nhở tái khám sắp tới',
          body: notificationBody,
          referenceId: record._id.toString(),
          referenceType: 'MedicalRecord',
          metadata: {
            reminderType,
            deepLink: appLink,
            petId: pet._id.toString(),
          },
        });
      } catch (error: any) {
        this.logger.error(
          `Error processing follow-up reminder for record ${record._id}: ${error.message}`,
        );
      }
    }

    this.logger.log('Finished daily follow-up reminder job.');
  }
}
