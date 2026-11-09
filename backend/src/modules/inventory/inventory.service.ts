import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { InventoryBatch } from './schemas/inventory-batch.schema';
import { ReceiveInventoryDto, AdjustInventoryDto, UpdateInventoryDto } from './dto';
import { Medication } from '../medications/schemas/medication.schema';
import { DispenseRecord } from './schemas/dispense-record.schema';
import { InsufficientStockException } from './exceptions/insufficient-stock.exception';

@Injectable()
export class InventoryService {
  constructor(
    @InjectModel(InventoryBatch.name) private readonly inventoryBatchModel: Model<InventoryBatch>,
    @InjectModel(Medication.name) private readonly medicationModel: Model<Medication>,
    @InjectModel(DispenseRecord.name) private readonly dispenseRecordModel: Model<DispenseRecord>,
  ) {}

  async receive(receiveInventoryDto: ReceiveInventoryDto): Promise<InventoryBatch> {
    const medication = await this.medicationModel.findById(receiveInventoryDto.medicationId).exec();
    if (!medication) {
      throw new NotFoundException('Medication not found');
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expireDate = new Date(receiveInventoryDto.expireDate);

    if (expireDate <= today) {
      throw new BadRequestException('Expire date must be in the future');
    }

    const existingBatch = await this.inventoryBatchModel
      .findOne({
        medicationId: receiveInventoryDto.medicationId,
        batchNo: receiveInventoryDto.batchNo,
      })
      .exec();

    if (existingBatch) {
      throw new ConflictException('Batch number already exists for this medication');
    }

    const newBatch = new this.inventoryBatchModel({
      ...receiveInventoryDto,
      medicationName: medication.name,
      receivedDate: receiveInventoryDto.receivedDate
        ? new Date(receiveInventoryDto.receivedDate).toISOString()
        : new Date().toISOString(),
    });

    return newBatch.save();
  }

  async adjust(adjustInventoryDto: AdjustInventoryDto): Promise<InventoryBatch> {
    const batch = await this.inventoryBatchModel.findById(adjustInventoryDto.batchId).exec();
    if (!batch) {
      throw new NotFoundException('Inventory batch not found');
    }

    batch.quantity = adjustInventoryDto.newQuantity;
    // In a real system, we'd log the reason to AuditLog here

    return batch.save();
  }

  async update(id: string, updateInventoryDto: UpdateInventoryDto): Promise<InventoryBatch> {
    const batch = await this.inventoryBatchModel.findById(id).exec();
    if (!batch) {
      throw new NotFoundException('Inventory batch not found');
    }

    if (
      updateInventoryDto.medicationId &&
      updateInventoryDto.medicationId !== batch.medicationId.toString()
    ) {
      const medication = await this.medicationModel
        .findById(updateInventoryDto.medicationId)
        .exec();
      if (!medication) {
        throw new NotFoundException('Medication not found');
      }
      batch.medicationName = medication.name;
    }

    if (updateInventoryDto.expireDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const expireDate = new Date(updateInventoryDto.expireDate);
      if (expireDate <= today) {
        throw new BadRequestException('Expire date must be in the future');
      }
    }

    if (updateInventoryDto.batchNo && updateInventoryDto.batchNo !== batch.batchNo) {
      const existingBatch = await this.inventoryBatchModel
        .findOne({
          medicationId: updateInventoryDto.medicationId || batch.medicationId,
          batchNo: updateInventoryDto.batchNo,
        })
        .exec();

      if (existingBatch) {
        throw new ConflictException('Batch number already exists for this medication');
      }
    }

    Object.assign(batch, updateInventoryDto);

    return batch.save();
  }

  async findAll() {
    return this.inventoryBatchModel.find().exec();
  }

  async remove(id: string, reason: string): Promise<InventoryBatch> {
    const batch = await this.inventoryBatchModel.findById(id).exec();
    if (!batch) {
      throw new NotFoundException('Inventory batch not found');
    }
    // Logic: In a real app, reason would be logged to AuditLogs.
    console.log('Xóa vì lí do: ', reason);
    await this.inventoryBatchModel.findByIdAndDelete(id).exec();
    return batch;
  }

  async processDispenseWithSession(
    prescriptionId: string,
    items: { medicationId: string; quantity: number }[],
    userId: string,
    session: any,
  ): Promise<DispenseRecord> {
    let totalFinancialValueDeducted = 0;
    const dispensedItems: any[] = [];

    for (const item of items) {
      const { medicationId, quantity } = item;

      const batches = await this.inventoryBatchModel
        .find({
          medicationId,
          quantity: { $gt: 0 },
          expireDate: { $gt: new Date() },
        })
        .sort({ receivedDate: 1 })
        .session(session)
        .exec();

      const totalAvailable = batches.reduce((sum, b) => sum + b.quantity, 0);
      if (totalAvailable < quantity) {
        throw new InsufficientStockException(`Không đủ hàng tồn kho cho thuốc ID: ${medicationId}`);
      }

      let remaining = quantity;
      let cogsForItem = 0;

      for (const batch of batches) {
        if (remaining <= 0) break;

        let deductedFromBatch = 0;
        if (batch.quantity >= remaining) {
          deductedFromBatch = remaining;
          batch.quantity -= remaining;
          remaining = 0;
        } else {
          deductedFromBatch = batch.quantity;
          remaining -= batch.quantity;
          batch.quantity = 0;
        }

        cogsForItem += deductedFromBatch * (batch.unitCost || 0);
        await batch.save({ session });
      }

      totalFinancialValueDeducted += cogsForItem;
      dispensedItems.push({
        medicationId,
        quantity,
        cogsCalculated: cogsForItem,
      });
    }

    const dispenseRecord = new this.dispenseRecordModel({
      prescriptionId,
      totalFinancialValueDeducted,
      items: dispensedItems,
      dispensedBy: userId,
    });

    const savedRecords = await dispenseRecord.save({ session });
    return Array.isArray(savedRecords) ? savedRecords[0] : savedRecords;
  }
}
