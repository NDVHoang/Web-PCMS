import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  GroomingService as GroomingServiceModel,
  GroomingServiceSchema,
} from './schemas/grooming-service.schema';
import { GroomingController } from './grooming.controller';
import { GroomingService } from './grooming.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: GroomingServiceModel.name, schema: GroomingServiceSchema }]),
  ],
  controllers: [GroomingController],
  providers: [GroomingService],
  exports: [MongooseModule, GroomingService],
})
export class GroomingModule {}
