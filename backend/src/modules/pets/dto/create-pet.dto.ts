import {
  IsString,
  IsEnum,
  IsOptional,
  IsNumber,
  IsArray,
  MaxLength,
  MinLength,
  IsDateString,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PetSpecies, PetGender } from '../schemas/pet.schema';

export class CreatePetDto {
  @ApiProperty({ example: 'Buddy', minLength: 1, maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @ApiProperty({ enum: PetSpecies, example: PetSpecies.DOG })
  @IsEnum(PetSpecies)
  species!: PetSpecies;

  @ApiPropertyOptional({ example: 'Golden Retriever', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  breed?: string;

  @ApiPropertyOptional({ example: '2022-03-15', description: 'YYYY-MM-DD' })
  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @ApiProperty({ enum: PetGender, example: PetGender.MALE })
  @IsEnum(PetGender)
  gender!: PetGender;

  @ApiPropertyOptional({ example: 28.5, minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  weightKg?: number;

  @ApiPropertyOptional({ example: 'Dị ứng gluten. Thức ăn grain-free.', maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  dietNotes?: string;

  @ApiPropertyOptional({ type: [String], example: ['Hypothyroidism'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  chronicDiseases?: string[];

  @ApiPropertyOptional({ example: '64a7f3c2e1b2c3d4e5f60001' })
  @IsOptional()
  @IsString()
  ownerId?: string;
}
