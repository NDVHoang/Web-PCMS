import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { LabService } from './schemas/lab-service.schema';
import { CreateLabServiceDto } from './dto/create-lab-service.dto';

@Injectable()
export class LabServicesService {
  constructor(@InjectModel(LabService.name) private readonly labServiceModel: Model<LabService>) {}

  async create(createDto: CreateLabServiceDto): Promise<LabService> {
    const existing = await this.labServiceModel.findOne({ testCode: createDto.testCode }).exec();
    if (existing) {
      throw new ConflictException(`Lab service with code ${createDto.testCode} already exists`);
    }
    const newService = new this.labServiceModel(createDto);
    return newService.save();
  }

  async findAll(): Promise<LabService[]> {
    return this.labServiceModel.find().exec();
  }

  async findByCode(testCode: string): Promise<LabService> {
    const service = await this.labServiceModel.findOne({ testCode }).exec();
    if (!service) {
      throw new NotFoundException(`Lab service with code ${testCode} not found`);
    }
    return service;
  }

  async findById(id: string): Promise<LabService> {
    const service = await this.labServiceModel.findById(id).exec();
    if (!service) {
      throw new NotFoundException(`Lab service with id ${id} not found`);
    }
    return service;
  }
}
