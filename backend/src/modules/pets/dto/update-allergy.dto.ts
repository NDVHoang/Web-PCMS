import { IsEnum, IsOptional, MaxLength, IsDateString, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { AllergySeverity } from '../schemas/pet.schema';

export class UpdateAllergyDto {
  @ApiPropertyOptional({ enum: AllergySeverity, example: AllergySeverity.CRITICAL })
  @IsOptional()
  @IsEnum(AllergySeverity)
  severity?: AllergySeverity;

  @ApiPropertyOptional({ example: '2025-06-15', description: 'YYYY-MM-DD' })
  @IsOptional()
  @IsDateString()
  confirmedDate?: string;

  @ApiPropertyOptional({ example: 'Phản ứng nặng hơn dự đoán', maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
