import { IsString, IsEnum, IsOptional, MaxLength, MinLength, IsDateString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AllergySeverity } from '../schemas/pet.schema';

export class AddAllergyDto {
  @ApiProperty({ example: 'penicillin', minLength: 1, maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  substance!: string;

  @ApiProperty({ enum: AllergySeverity, example: AllergySeverity.HIGH })
  @IsEnum(AllergySeverity)
  severity!: AllergySeverity;

  @ApiPropertyOptional({ example: '2025-06-15', description: 'YYYY-MM-DD' })
  @IsOptional()
  @IsDateString()
  confirmedDate?: string;

  @ApiPropertyOptional({ example: 'Nổi mề đay toàn thân sau 30 phút', maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
