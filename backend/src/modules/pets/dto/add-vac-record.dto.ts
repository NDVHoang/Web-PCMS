import {
  IsString,
  IsOptional,
  MaxLength,
  MinLength,
  IsDateString,
  IsInt,
  Min,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AddVacRecordDto {
  @ApiProperty({ example: 'Rabies', minLength: 1, maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  vaccine!: string;

  @ApiProperty({ example: '2025-12-01', description: 'YYYY-MM-DD, <= today' })
  @IsDateString()
  date!: string;

  @ApiProperty({ example: '2026-12-01', description: 'YYYY-MM-DD, >= date' })
  @IsDateString()
  nextDueDate!: string;

  @ApiPropertyOptional({ example: 'RB2025-LOT-0082' })
  @IsOptional()
  @IsString()
  batchNo?: string;

  @ApiPropertyOptional({ example: 1, minimum: 1, default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  doseNo?: number;

  @ApiPropertyOptional({ example: '64a7f3c2e1b2c3d4e5f60002' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-f0-9]{24}$/, { message: 'veterinarianId must be a valid MongoDB ObjectId' })
  veterinarianId?: string;

  @ApiPropertyOptional({ example: 'Nobivac' })
  @IsOptional()
  @IsString()
  manufacturer?: string;
}
