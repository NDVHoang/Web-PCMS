import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { LabServicesService } from './lab-services.service';
import { LabServicesController } from './lab-services.controller';
import { LabService, LabServiceSchema } from './schemas/lab-service.schema';

@Module({
  imports: [MongooseModule.forFeature([{ name: LabService.name, schema: LabServiceSchema }])],
  controllers: [LabServicesController],
  providers: [LabServicesService],
  exports: [LabServicesService],
})
export class LabServicesModule {}
