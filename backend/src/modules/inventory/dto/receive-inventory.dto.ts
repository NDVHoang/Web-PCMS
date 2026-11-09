import {
  IsString,
  IsOptional,
  MaxLength,
  MinLength,
  IsDateString,
  IsInt,
  Min,
  Matches,
  IsNumber,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ReceiveInventoryDto {
  @ApiProperty({ example: '64a8000000000000000000f1' })
  @IsString()
  @Matches(/^[a-f0-9]{24}$/, { message: 'medicationId must be a valid MongoDB ObjectId' })
  medicationId!: string;

  @ApiProperty({ example: 'AMX-2025-LOT-0042', minLength: 1, maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  batchNo!: string;

  @ApiProperty({ example: 200, minimum: 1 })
  @IsInt()
  @Min(1)
  quantity!: number;

  @ApiPropertyOptional({ example: 20, minimum: 1, default: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  minQuantity?: number = 10;

  @ApiProperty({ example: '2026-06-30', description: 'YYYY-MM-DD' })
  @IsDateString()
  expireDate!: string;

  @ApiPropertyOptional({ example: '2026-06-20', description: 'YYYY-MM-DD' })
  @IsOptional()
  @IsDateString()
  receivedDate?: string;

  @ApiPropertyOptional({ example: 'Công ty TNHH Dược phẩm An Bình', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  supplier?: string;

  @ApiPropertyOptional({ example: 4500, minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  unitCost?: number;
}
