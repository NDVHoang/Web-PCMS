import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { MAIL_QUEUE, MailJobType } from './mail.processor';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly frontendUrl: string;

  constructor(@InjectQueue(MAIL_QUEUE) private readonly mailQueue: Queue) {
    this.frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  }

  // ============================================================
  // Enqueue: Welcome/New Staff Account
  // Gọi từ: UsersService.createUserByAdmin()
  // ============================================================
  async sendWelcomeEmail(
    email: string,
    fullName: string,
    role: string,
    tempPassword: string,
  ): Promise<void> {
    await this.mailQueue.add(
      MailJobType.WELCOME_STAFF,
      {
        to: email,
        fullName,
        email,
        role,
        tempPassword,
        loginUrl: `${this.frontendUrl}/auth/login`,
      },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 50 },
      },
    );
    this.logger.log(`[MailQueue] Enqueued ${MailJobType.WELCOME_STAFF} for ${email}`);
  }

  // ============================================================
  // Enqueue: Temporary Password (Admin Reset Password)
  // Gọi từ: UsersService.adminResetPassword()
  // ============================================================
  async sendTemporaryPasswordEmail(
    email: string,
    fullName: string,
    tempPass: string,
  ): Promise<void> {
    await this.mailQueue.add(
      MailJobType.TEMP_PASSWORD,
      { to: email, fullName, email, tempPassword: tempPass },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { count: 100 },
      },
    );
    this.logger.log(`[MailQueue] Enqueued ${MailJobType.TEMP_PASSWORD} for ${email}`);
  }

  // ============================================================
  // Enqueue: Password Reset Link
  // Gọi từ: AuthService.processForgotPassword()
  // ============================================================
  async sendResetPasswordEmail(email: string, fullName: string, token: string): Promise<void> {
    const resetLink = `${this.frontendUrl}/auth/reset-password?token=${token}`;
    await this.mailQueue.add(
      MailJobType.FORGOT_PASSWORD,
      {
        to: email,
        fullName,
        resetLink,
        expiresIn: '15 phút',
      },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { count: 100 },
      },
    );
    this.logger.log(`[MailQueue] Enqueued ${MailJobType.FORGOT_PASSWORD} for ${email}`);
  }

  // ============================================================
  // Enqueue: Payment Receipt
  // Gọi từ: PaymentsController.handleWebhookIpn() (sau khi HMAC thành công)
  // ============================================================
  async sendReceiptEmail(
    email: string,
    fullName: string,
    invoiceId: string,
    totalAmount: number,
    items: Array<{
      description: string;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
    }>,
    paymentMethod?: string,
  ): Promise<void> {
    const formatVND = (amount: number) =>
      amount.toLocaleString('vi-VN', { style: 'currency', currency: 'VND' });

    const invoiceItems = items.map(item => ({
      itemName: item.description,
      quantity: item.quantity,
      unitPrice: formatVND(item.unitPrice),
      subtotal: formatVND(item.totalPrice),
    }));

    await this.mailQueue.add(
      MailJobType.PAYMENT_RECEIPT,
      {
        to: email,
        customerName: fullName,
        invoiceId,
        paymentDate: new Date().toLocaleString('vi-VN', {
          timeZone: 'Asia/Ho_Chi_Minh',
        }),
        totalAmount: formatVND(totalAmount),
        paymentMethod: paymentMethod || 'VNPay',
        invoiceItems,
      },
      {
        attempts: 5,
        backoff: { type: 'exponential', delay: 3000 },
        removeOnComplete: { count: 200 },
        priority: 1, // Ưu tiên cao cho email biên lai
      },
    );
    this.logger.log(
      `[MailQueue] Enqueued ${MailJobType.PAYMENT_RECEIPT} for ${email} (Invoice: ${invoiceId})`,
    );
  }

  // ============================================================
  // Enqueue: General Notification (Cronjob)
  // Gọi từ: NotificationsService.processAndSend()
  // ============================================================
  async sendNotificationEmail(
    email: string,
    fullName: string,
    title: string,
    message: string,
    actionUrl?: string,
  ): Promise<void> {
    await this.mailQueue.add(
      MailJobType.GENERAL_NOTIFICATION,
      {
        to: email,
        customerName: fullName,
        title,
        message,
        actionUrl: actionUrl || null,
      },
      {
        attempts: 3,
        backoff: { type: 'fixed', delay: 10000 },
        removeOnComplete: { count: 500 },
        removeOnFail: { count: 100 },
      },
    );
    this.logger.log(`[MailQueue] Enqueued ${MailJobType.GENERAL_NOTIFICATION} for ${email}`);
  }

  // ============================================================
  // Enqueue: Account Locked Notification
  // Gọi từ: UsersService.updateStatus() -> LOCKED
  // ============================================================
  async sendLockAccountEmail(
    email: string,
    fullName: string,
    reason: string,
    lockedUntil: Date | null,
  ): Promise<void> {
    await this.mailQueue.add(
      MailJobType.LOCK_ACCOUNT,
      {
        to: email,
        fullName,
        reason,
        lockedUntil: lockedUntil ? lockedUntil.toISOString() : null,
      },
      { attempts: 3, backoff: { type: 'fixed', delay: 5000 } },
    );
    this.logger.log(`[MailQueue] Enqueued ${MailJobType.LOCK_ACCOUNT} for ${email}`);
  }

  // ============================================================
  // Enqueue: Account Unlocked Notification
  // Gọi từ: UsersService.updateStatus() -> ACTIVE
  // ============================================================
  async sendUnlockAccountEmail(email: string, fullName: string): Promise<void> {
    await this.mailQueue.add(
      MailJobType.UNLOCK_ACCOUNT,
      { to: email, fullName },
      { attempts: 3, backoff: { type: 'fixed', delay: 5000 } },
    );
    this.logger.log(`[MailQueue] Enqueued ${MailJobType.UNLOCK_ACCOUNT} for ${email}`);
  }

  // ============================================================
  // Enqueue: Appointment Reassigned
  // Gọi từ: AppointmentsService (khi leave-request được approve)
  // ============================================================
  async sendAppointmentReassignedEmail(
    email: string,
    fullName: string,
    role: 'DOCTOR' | 'OWNER',
    appointmentDetails: {
      petName: string;
      date: string;
      time: string;
      doctorName: string;
    },
  ): Promise<void> {
    await this.mailQueue.add(
      MailJobType.APPOINTMENT_REASSIGNED,
      {
        to: email,
        fullName,
        role,
        ...appointmentDetails,
      },
      { attempts: 3, backoff: { type: 'fixed', delay: 5000 } },
    );
    this.logger.log(
      `[MailQueue] Enqueued ${MailJobType.APPOINTMENT_REASSIGNED} for ${email} (role=${role})`,
    );
  }
}
