import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Medication } from './schemas/medication.schema';
import { CreateMedicationDto, UpdateMedicationDto, MedicationListQueryDto } from './dto';

@Injectable()
export class MedicationsService {
  constructor(@InjectModel(Medication.name) private readonly medicationModel: Model<Medication>) {}

  async create(createMedicationDto: CreateMedicationDto): Promise<Medication> {
    const existing = await this.medicationModel.findOne({ name: createMedicationDto.name }).exec();
    if (existing) {
      throw new ConflictException('Medication name already exists');
    }

    const newMedication = new this.medicationModel(createMedicationDto);
    return newMedication.save();
  }

  async findAll(query: MedicationListQueryDto) {
    const { page = 1, limit = 20, search, species, category, requiresPrescription } = query;
    const filter: any = {};

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { genericName: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } },
      ];
    }
    if (species) filter.speciesApproved = species;
    if (category) filter.category = category;
    if (requiresPrescription !== undefined) filter.requiresPrescription = requiresPrescription;

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.medicationModel
        .aggregate([
          { $match: filter },
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: {
              from: 'inventorybatches',
              localField: '_id',
              foreignField: 'medicationId',
              as: 'batches',
            },
          },
          {
            $addFields: {
              stockQuantity: { $sum: '$batches.quantity' },
            },
          },
          {
            $project: { batches: 0 }, // exclude the batches array from final output
          },
        ])
        .exec(),
      this.medicationModel.countDocuments(filter).exec(),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async findOne(id: string): Promise<Medication> {
    const medication = await this.medicationModel.findById(id).exec();
    if (!medication) throw new NotFoundException('Medication not found');
    return medication;
  }

  async update(id: string, updateMedicationDto: UpdateMedicationDto): Promise<Medication> {
    const medication = await this.medicationModel
      .findByIdAndUpdate(id, updateMedicationDto, { returnDocument: 'after' })
      .exec();
    if (!medication) throw new NotFoundException('Medication not found');
    return medication;
  }

  async remove(id: string): Promise<void> {
    const result = await this.medicationModel.findByIdAndDelete(id).exec();
    if (!result) throw new NotFoundException('Medication not found');
  }
}
