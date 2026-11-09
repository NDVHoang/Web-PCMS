import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { LeaveRequestsService } from './modules/leave-requests/leave-requests.service';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const leaveRequestsService = app.get(LeaveRequestsService);
  
  // employeeId of the staff: 6a3a10a9e389b25b65b3f6b0
  const userId = '6a3a10a9e389b25b65b3f6b0';
  
  const dto = {
    dateFrom: '2026-06-28',
    dateTo: '2026-06-28',
    reason: 'Test logic affectedCount'
  };
  
  const result = await leaveRequestsService.create(userId, dto);
  console.log('Affected Count for ' + dto.dateFrom + ' is:', result.affectedCount);
  
  await app.close();
  process.exit(0);
}
bootstrap();
