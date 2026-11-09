import { IsString, IsEnum, IsNumber, IsOptional, IsBoolean, ValidateNested, IsArray, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {  GroomingCategory } from '../schemas/grooming-service.schema';
import { PetSpecies } from '../../pets/schemas/pet.schema';

export class SizeTierDto {
  @ApiProperty({ enum: ['SMALL', 'MEDIUM', 'LARGE', 'XLARGE'] })
  @IsString()
  @IsEnum(['SMALL', 'MEDIUM', 'LARGE', 'XLARGE'])
  size!: string;

  @ApiProperty({ description: 'Giá phụ thu (VND)' })
  @IsNumber()
  @Min(0)
  price!: number;

  @ApiPropertyOptional({ description: 'Thời gian phụ thu (phút)' })
  @IsNumber()
  @Min(0)
  @IsOptional()
  extraMinutes?: number;
}

export class CreateGroomingServiceDto {
  @ApiProperty({ description: 'Tên dịch vụ' })
  @IsString()
  name!: string;

  @ApiProperty({ enum: PetSpecies, description: 'Loại thú cưng áp dụng' })
  @IsEnum(PetSpecies)
  petType!: PetSpecies;

  @ApiProperty({ enum: GroomingCategory, description: 'Nhóm dịch vụ' })
  @IsEnum(GroomingCategory)
  category!: GroomingCategory;

  @ApiProperty({ description: 'Giá trị cơ bản (VND)' })
  @IsNumber()
  @Min(0)
  price!: number;

  @ApiProperty({ description: 'Thời gian thực hiện (phút)' })
  @IsNumber()
  @Min(0)
  duration!: number;

  @ApiPropertyOptional({ description: 'Mô tả dịch vụ' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ description: 'Trạng thái hoạt động', default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional({ type: [SizeTierDto], description: 'Cấu hình giá theo kích thước' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SizeTierDto)
  @IsOptional()
  sizeTiers?: SizeTierDto[];
}
