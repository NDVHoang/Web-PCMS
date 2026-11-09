import { IsOptional, IsString, IsEnum, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { BookingStatus } from '../schemas/boarding-booking.schema';

export class BoardingListQueryDto {
  @ApiPropertyOptional({ example: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ example: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ enum: BookingStatus, example: BookingStatus.CHECKED_IN })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @ApiPropertyOptional({ example: '64a8000000000000000000cc' })
  @IsOptional()
  @IsString()
  roomId?: string;

  @ApiPropertyOptional({ example: '2026-06-01', description: 'YYYY-MM-DD' })
  @IsOptional()
  @IsString()
  checkInDate?: string;

  @ApiPropertyOptional({ example: '2026-06-05', description: 'YYYY-MM-DD' })
  @IsOptional()
  @IsString()
  checkOutDate?: string;

  @ApiPropertyOptional({
    example: '2026-06-01',
    description: 'Ngày bất kì nằm trong khoảng checkIn -> checkOut (YYYY-MM-DD)',
  })
  @IsOptional()
  @IsString()
  activeDate?: string;
}
