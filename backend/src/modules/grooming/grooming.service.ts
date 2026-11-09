import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GroomingService as GroomingServiceModel } from './schemas/grooming-service.schema';
import { CreateGroomingServiceDto } from './dto/create-grooming.dto';
import { UpdateGroomingServiceDto } from './dto/update-grooming.dto';

@Injectable()
export class GroomingService {
  constructor(
    @InjectModel(GroomingServiceModel.name)
    private readonly groomingServiceModel: Model<GroomingServiceModel>,
  ) {}

  async getGroomingServices(query: {
    page: number;
    limit: number;
    petType?: string;
    size?: string;
  }) {
    const { page = 1, limit = 20, petType, size } = query;
    const filter: any = {};
    if (petType) filter.petType = petType;
    if (size) filter['sizeTiers.size'] = size;

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.groomingServiceModel.find(filter).skip(skip).limit(limit).exec(),
      this.groomingServiceModel.countDocuments(filter).exec(),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      items: items.map(i => {
        let displayPrice: string | number = i.price;
        if (size) {
          const tier = i.sizeTiers.find(t => t.size.toUpperCase() === size.toUpperCase());
          if (tier) {
            displayPrice = tier.price;
          }
        } else if (i.sizeTiers && i.sizeTiers.length > 0) {
          const prices = i.sizeTiers.map(t => t.price);
          const minPrice = Math.min(...prices);
          const maxPrice = Math.max(...prices);
          if (minPrice === maxPrice) {
            displayPrice = minPrice;
          } else {
            displayPrice = `${minPrice} - ${maxPrice}`;
          }
        }
        return {
          id: i._id,
          name: i.name,
          price: i.price,
          displayPrice: displayPrice,
          description: i.description,
          petType: i.petType,
          duration: i.duration,
          category: i.category,
          isActive: i.isActive,
          sizeTiers: i.sizeTiers,
        };
      }),
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages,
      },
    };
  }

  async create(createDto: CreateGroomingServiceDto) {
    const createdService = new this.groomingServiceModel(createDto);
    return await createdService.save();
  }

  async update(id: string, updateDto: UpdateGroomingServiceDto) {
    const updatedService = await this.groomingServiceModel.findByIdAndUpdate(
      id,
      updateDto,
      { returnDocument: 'after' }
    ).exec();

    if (!updatedService) {
      throw new NotFoundException(`Grooming service with ID ${id} not found`);
    }
    return updatedService;
  }

  async remove(id: string) {
    const removedService = await this.groomingServiceModel.findByIdAndUpdate(
      id,
      { isActive: false },
      { returnDocument: 'after' }
    ).exec();
    
    if (!removedService) {
      throw new NotFoundException(`Grooming service with ID ${id} not found`);
    }
    return removedService;
  }
}
