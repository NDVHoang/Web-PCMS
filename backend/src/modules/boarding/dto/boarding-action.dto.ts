import { IsString, IsNotEmpty, IsEnum, IsOptional, IsNumber } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export enum BoardingStatusUpdate {
  OCCUPIED = 'OCCUPIED',
  COMPLETED = 'COMPLETED',
}

export enum DietStatus {
  FULL = 'FULL',
  HALF = 'HALF',
  POOR = 'POOR',
  REFUSED = 'REFUSED',
}

export enum ActivityLevel {
  ACTIVE = 'ACTIVE',
  NORMAL = 'NORMAL',
  LETHARGIC = 'LETHARGIC',
}

export class UpdateBoardingStatusDto {
  @ApiProperty({ enum: BoardingStatusUpdate, example: BoardingStatusUpdate.OCCUPIED })
  @IsNotEmpty()
  @IsEnum(BoardingStatusUpdate)
  status!: BoardingStatusUpdate;

  @ApiPropertyOptional({ example: '64a8000000000000000000rr' })
  @IsOptional()
  @IsString()
  roomId?: string;

  @ApiPropertyOptional({ example: 'Khỏe mạnh, lanh lợi' })
  @IsOptional()
  @IsString()
  initialHealthStatus?: string;

  @ApiPropertyOptional({ example: 'Khách có việc đột xuất' })
  @IsOptional()
  @IsString()
  earlyCheckOutReason?: string;

  @ApiPropertyOptional({ example: 100000 })
  @IsOptional()
  @IsNumber()
  refundAmount?: number;
}

export class CreateDailyLogDto {
  @ApiProperty({ example: 38.5 })
  @IsNotEmpty()
  @IsNumber()
  @Transform(({ value }) => Number(value))
  temperatureCelsius!: number;

  @ApiProperty({ enum: DietStatus, example: DietStatus.FULL })
  @IsNotEmpty()
  @IsEnum(DietStatus)
  dietStatus!: DietStatus;

  @ApiProperty({ enum: ActivityLevel, example: ActivityLevel.ACTIVE })
  @IsNotEmpty()
  @IsEnum(ActivityLevel)
  activityLevel!: ActivityLevel;

  @ApiPropertyOptional({ type: 'array', items: { type: 'string', format: 'binary' } })
  @IsOptional()
  photos?: any[];

  @ApiPropertyOptional({ example: 'Mimi vui vẻ, quấn quýt nhân viên' })
  @IsOptional()
  @IsString()
  behavior?: string;

  @ApiPropertyOptional({ example: 'Ăn hết pate và hạt' })
  @IsOptional()
  @IsString()
  internalNotes?: string;
}
