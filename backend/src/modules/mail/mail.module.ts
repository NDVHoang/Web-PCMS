import { Module, Global } from '@nestjs/common';
import { MailerModule } from '@nestjs-modules/mailer';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { join } from 'path';
import { MailService } from './mail.service';
import { MailProcessor, MAIL_QUEUE } from './mail.processor';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { HandlebarsAdapter } = require('@nestjs-modules/mailer/adapters/handlebars.adapter');

@Global()
@Module({
  imports: [
    // ✓ Cấu hình Nodemailer Transport (SMTP)
    MailerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        transport: {
          host: config.get<string>('MAIL_HOST') || 'smtp.gmail.com',
          port: config.get<number>('MAIL_PORT') || 587,
          secure: false, // STARTTLS
          auth: {
            user: config.get<string>('MAIL_USER'),
            pass: config.get<string>('MAIL_PASS'),
          },
        },
        defaults: {
          from: `"PCMS - Pet Care System" <${config.get<string>('MAIL_USER') || 'noreply@pcms.com'}>`,
        },
        template: {
          // Trỏ thẳng vào src/ để tránh bị xóa bởi deleteOutDir
          dir: join(process.cwd(), 'src', 'modules', 'mail', 'templates'),
          adapter: new HandlebarsAdapter(),
          options: {
            strict: false,
          },
        },
      }),
    }),

    // ✓ Đăng ký BullMQ Queue cho mail
    BullModule.registerQueueAsync({
      name: MAIL_QUEUE,
      useFactory: () => ({
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 5000,
          },
          removeOnComplete: { count: 200 },
          removeOnFail: { count: 100 },
        },
      }),
    }),
  ],
  providers: [MailService, MailProcessor],
  exports: [MailService],
})
export class MailModule {}
