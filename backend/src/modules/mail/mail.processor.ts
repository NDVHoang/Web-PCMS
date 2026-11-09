import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { MailerService } from '@nestjs-modules/mailer';
import { Logger } from '@nestjs/common';

export const MAIL_QUEUE = 'mail-queue';

export enum MailJobType {
  WELCOME_STAFF = 'welcome-staff',
  FORGOT_PASSWORD = 'forgot-password',
  PAYMENT_RECEIPT = 'payment-receipt',
  GENERAL_NOTIFICATION = 'general-notification',
  TEMP_PASSWORD = 'temp-password',
  LOCK_ACCOUNT = 'lock-account',
  UNLOCK_ACCOUNT = 'unlock-account',
  APPOINTMENT_REASSIGNED = 'appointment-reassigned',
}

@Processor(MAIL_QUEUE)
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);

  constructor(private readonly mailerService: MailerService) {
    super();
  }

  async process(job: Job<any>): Promise<void> {
    this.logger.log(`[MailQueue] Processing job: ${job.name} (id=${job.id})`);

    try {
      switch (job.name) {
        case MailJobType.WELCOME_STAFF:
          await this.handleWelcomeStaff(job.data);
          break;
        case MailJobType.FORGOT_PASSWORD:
          await this.handleForgotPassword(job.data);
          break;
        case MailJobType.PAYMENT_RECEIPT:
          await this.handlePaymentReceipt(job.data);
          break;
        case MailJobType.GENERAL_NOTIFICATION:
          await this.handleGeneralNotification(job.data);
          break;
        case MailJobType.TEMP_PASSWORD:
          await this.handleTempPassword(job.data);
          break;
        case MailJobType.LOCK_ACCOUNT:
          await this.handleLockAccount(job.data);
          break;
        case MailJobType.UNLOCK_ACCOUNT:
          await this.handleUnlockAccount(job.data);
          break;
        case MailJobType.APPOINTMENT_REASSIGNED:
          await this.handleAppointmentReassigned(job.data);
          break;
        default:
          this.logger.warn(`[MailQueue] Unknown job type: ${job.name}`);
      }
      this.logger.log(`[MailQueue] Job ${job.name} completed successfully.`);
    } catch (error: any) {
      this.logger.error(`[MailQueue] Job ${job.name} FAILED: ${error.message}`, error.stack);
      throw error; // Re-throw để BullMQ retry
    }
  }

  private async handleWelcomeStaff(data: {
    to: string;
    fullName: string;
    email: string;
    role: string;
    tempPassword: string;
    loginUrl: string;
  }) {
    await this.mailerService.sendMail({
      to: data.to,
      subject: `🐾 [PCMS] Tài khoản nhân viên của bạn đã được tạo`,
      template: 'welcome-staff',
      context: {
        fullName: data.fullName,
        email: data.email,
        role: data.role,
        tempPassword: data.tempPassword,
        loginUrl: data.loginUrl,
      },
    });
  }

  private async handleTempPassword(data: {
    to: string;
    fullName: string;
    email: string;
    tempPassword: string;
  }) {
    await this.mailerService.sendMail({
      to: data.to,
      subject: `🔑 [PCMS] Mật khẩu tạm thời mới của bạn`,
      template: 'welcome-staff',
      context: {
        fullName: data.fullName,
        email: data.email,
        role: 'STAFF',
        tempPassword: data.tempPassword,
        loginUrl: process.env.FRONTEND_URL
          ? `${process.env.FRONTEND_URL}/auth/login`
          : 'http://localhost:3000/auth/login',
      },
    });
  }

  private async handleForgotPassword(data: {
    to: string;
    fullName: string;
    resetLink: string;
    expiresIn: string;
  }) {
    await this.mailerService.sendMail({
      to: data.to,
      subject: `🔐 [PCMS] Yêu cầu đặt lại mật khẩu`,
      template: 'forgot-password',
      context: {
        fullName: data.fullName,
        resetLink: data.resetLink,
        expiresIn: data.expiresIn,
      },
    });
  }

  private async handlePaymentReceipt(data: {
    to: string;
    customerName: string;
    invoiceId: string;
    paymentDate: string;
    totalAmount: string;
    paymentMethod: string;
    invoiceItems: Array<{
      itemName: string;
      quantity: number;
      unitPrice: string;
      subtotal: string;
    }>;
  }) {
    await this.mailerService.sendMail({
      to: data.to,
      subject: `🧾 [PCMS] Biên lai thanh toán #${data.invoiceId}`,
      template: 'payment-receipt',
      context: {
        customerName: data.customerName,
        invoiceId: data.invoiceId,
        paymentDate: data.paymentDate,
        totalAmount: data.totalAmount,
        paymentMethod: data.paymentMethod,
        invoiceItems: data.invoiceItems,
      },
    });
  }

  private async handleGeneralNotification(data: {
    to: string;
    customerName: string;
    title: string;
    message: string;
    actionUrl?: string;
  }) {
    await this.mailerService.sendMail({
      to: data.to,
      subject: `🔔 [PCMS] ${data.title}`,
      template: 'general-notification',
      context: {
        customerName: data.customerName,
        title: data.title,
        message: data.message,
        actionUrl: data.actionUrl || null,
      },
    });
  }

  private async handleLockAccount(data: {
    to: string;
    fullName: string;
    reason: string;
    lockedUntil: string | null;
  }) {
    const timeStr = data.lockedUntil
      ? new Date(data.lockedUntil).toLocaleString('vi-VN')
      : 'vĩnh viễn';
    await this.mailerService.sendMail({
      to: data.to,
      subject: `⚠️ [PCMS] Tài khoản của bạn đã bị khóa`,
      template: 'general-notification',
      context: {
        customerName: data.fullName,
        title: '⚠️ Tài khoản bị khóa',
        message: `Tài khoản của bạn đã bị khóa với lý do: <strong>${data.reason}</strong>.\nThời gian khóa đến: ${timeStr}.\nVui lòng liên hệ quản trị viên để biết thêm chi tiết.`,
        actionUrl: null,
      },
    });
  }

  private async handleUnlockAccount(data: { to: string; fullName: string }) {
    await this.mailerService.sendMail({
      to: data.to,
      subject: `✅ [PCMS] Tài khoản của bạn đã được mở khóa`,
      template: 'general-notification',
      context: {
        customerName: data.fullName,
        title: '✅ Tài khoản đã được mở khóa',
        message: `Tài khoản của bạn đã được Quản trị viên mở khóa thành công. Chào mừng bạn quay trở lại hệ thống PCMS!`,
        actionUrl: process.env.FRONTEND_URL
          ? `${process.env.FRONTEND_URL}/auth/login`
          : 'http://localhost:3000/auth/login',
      },
    });
  }

  private async handleAppointmentReassigned(data: {
    to: string;
    fullName: string;
    role: 'DOCTOR' | 'OWNER';
    petName: string;
    date: string;
    time: string;
    doctorName: string;
  }) {
    const isDoctor = data.role === 'DOCTOR';
    const title = isDoctor
      ? '📋 Bạn được phân công lịch hẹn mới'
      : `🔄 Thay đổi bác sĩ phụ trách lịch hẹn của ${data.petName}`;
    const message = isDoctor
      ? `Hệ thống đã tự động phân công bạn phụ trách lịch hẹn mới.\n<strong>Thú cưng:</strong> ${data.petName}\n<strong>Ngày hẹn:</strong> ${data.date} lúc ${data.time}\nVui lòng kiểm tra lịch làm việc trên ứng dụng.`
      : `Bác sĩ phụ trách lịch hẹn của bé <strong>${data.petName}</strong> vào ngày ${data.date} lúc ${data.time} đã được thay đổi.\nBác sĩ mới: <strong>Bác sĩ ${data.doctorName}</strong>. Thời gian và địa điểm không thay đổi.`;

    await this.mailerService.sendMail({
      to: data.to,
      subject: `[PCMS] ${title}`,
      template: 'general-notification',
      context: {
        customerName: data.fullName,
        title,
        message,
        actionUrl: null,
      },
    });
  }
}
