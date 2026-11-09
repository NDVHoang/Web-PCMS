import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { InventoryService } from './inventory.service';
import { InventoryController } from './inventory.controller';
import { InventoryBatch, InventoryBatchSchema } from './schemas/inventory-batch.schema';
import { DispenseRecord, DispenseRecordSchema } from './schemas/dispense-record.schema';
import { MedicationsModule } from '../medications/medications.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: InventoryBatch.name, schema: InventoryBatchSchema },
      { name: DispenseRecord.name, schema: DispenseRecordSchema },
    ]),
    MedicationsModule,
  ],
  controllers: [InventoryController],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule {}
