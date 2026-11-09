import { IsDateString, IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum GroupByTime {
  DAY = 'day',
  WEEK = 'week',
  MONTH = 'month',
}

export class DateRangeDto {
  @ApiProperty({ description: 'Start Date in ISO format', example: '2026-06-01T00:00:00.000Z' })
  @IsDateString()
  startDate!: string;

  @ApiProperty({ description: 'End Date in ISO format', example: '2026-06-30T23:59:59.999Z' })
  @IsDateString()
  endDate!: string;
}

export class PetRegistrationReportDto extends DateRangeDto {
  @ApiPropertyOptional({ enum: GroupByTime, default: GroupByTime.DAY })
  @IsOptional()
  @IsEnum(GroupByTime)
  groupBy?: GroupByTime = GroupByTime.DAY;
}

export class RevenueReportDto extends DateRangeDto {
  @ApiPropertyOptional({ enum: ['day', 'month'], default: 'month' })
  @IsOptional()
  @IsEnum(['day', 'month'])
  groupBy?: 'day' | 'month' = 'month';
}

export class ServiceUsageReportDto extends DateRangeDto {
  @ApiPropertyOptional({ default: 5 })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  limit?: number = 5;
}

export class HealthTrendsReportDto extends DateRangeDto {
  @ApiPropertyOptional({ description: 'Species like DOG, CAT' })
  @IsOptional()
  @IsString()
  species?: string;
}

export class KpiSummaryReportDto extends DateRangeDto {}
