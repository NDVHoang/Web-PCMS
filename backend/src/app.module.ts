import { Module } from '@nestjs/common';
import { setServers } from 'node:dns';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bullmq';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';

import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { PcmsRedisModule } from './modules/redis/redis.module';
import { AuditLogsModule } from './modules/audit-logs/audit-logs.module';
import { MailModule } from './modules/mail/mail.module';
import { PetsModule } from './modules/pets/pets.module';
import { MedicationsModule } from './modules/medications/medications.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { MedicalRecordsModule } from './modules/medical-records/medical-records.module';
import { PrescriptionsModule } from './modules/prescriptions/prescriptions.module';
import { BoardingModule } from './modules/boarding/boarding.module';
import { AppointmentsModule } from './modules/appointments/appointments.module';
import { GroomingModule } from './modules/grooming/grooming.module';
import { LeaveRequestsModule } from './modules/leave-requests/leave-requests.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { SearchModule } from './modules/search/search.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { ReportsModule } from './modules/reports/reports.module';
import { LabServicesModule } from './modules/lab-services/lab-services.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { AuditLogInterceptor } from './common/interceptors/audit-log.interceptor';

import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    // ✓ Cấu hình environment variables
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),

    // ✓ Cấu hình ScheduleModule cho Cronjob
    ScheduleModule.forRoot(),

    // ✓ Cấu hình MongoDB
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const dnsServers = configService.get<string>('DNS_SERVERS');
        if (dnsServers) {
          setServers(dnsServers.split(',').map((server) => server.trim()).filter(Boolean));
        }
        return {
          uri: configService.getOrThrow<string>('MONGODB_URI'),
          retryAttempts: 5,
          retryDelay: 5000,
        };
      },
    }),

    // ✓ Cấu hình BullMQ Global Redis Connection (dùng chung cho mail-queue)
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('REDIS_HOST') || 'localhost',
          port: parseInt(config.get<string>('REDIS_PORT') || '6379', 10),
          password: config.get<string>('REDIS_PASSWORD') || undefined,
        },
      }),
    }),

    AuthModule,
    UsersModule,
    PcmsRedisModule,
    AuditLogsModule,
    MailModule,
    PetsModule,
    MedicationsModule,
    InventoryModule,
    MedicalRecordsModule,
    PrescriptionsModule,
    BoardingModule,
    AppointmentsModule,
    GroomingModule,
    LeaveRequestsModule,
    NotificationsModule,
    SearchModule,
    PaymentsModule,
    ReviewsModule,
    ReportsModule,
    LabServicesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // ✓ Đăng ký Global Exception Filter
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    // ✓ Đăng ký Global Audit Log Interceptor
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditLogInterceptor,
    },
  ],
})
export class AppModule {}
