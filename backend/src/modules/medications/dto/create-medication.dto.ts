import {
  IsString,
  IsArray,
  IsBoolean,
  IsOptional,
  MaxLength,
  MinLength,
  IsObject,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PetSpecies } from '../../pets/schemas/pet.schema';

export class CreateMedicationDto {
  @ApiProperty({ example: 'Amoxicillin 250mg Capsule' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ example: 'AMX-250' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({ example: 'Amoxicillin' })
  @IsOptional()
  @IsString()
  genericName?: string;

  @ApiPropertyOptional({ example: 'Capsule' })
  @IsOptional()
  @IsString()
  dosageForm?: string;

  @ApiPropertyOptional({ example: '250mg' })
  @IsOptional()
  @IsString()
  strength?: string;

  @ApiPropertyOptional({ example: 'Vỉ' })
  @IsOptional()
  @IsString()
  baseUnit?: string;

  @ApiPropertyOptional({ example: 'Pfizer' })
  @IsOptional()
  @IsString()
  manufacturer?: string;

  @ApiPropertyOptional({ example: 'Kháng sinh phổ rộng' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'ANTIBIOTIC' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({
    type: [String],
    enum: PetSpecies,
    example: [PetSpecies.DOG, PetSpecies.CAT],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  speciesApproved?: PetSpecies[];

  @ApiPropertyOptional({ type: [String], example: ['amoxicillin'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  activeComponents?: string[];

  @ApiPropertyOptional({ type: [String], example: ['lactose'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  excipients?: string[];

  @ApiPropertyOptional({ type: [String], example: ['Suy thận nặng'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  contraindications?: string[];

  @ApiPropertyOptional({ example: { DOG: { min: 10, max: 20, unit: 'mg/kg', freq: 'BID' } } })
  @IsOptional()
  @IsObject()
  dosageGuidelines?: Record<string, any>;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  requiresPrescription?: boolean;
}
