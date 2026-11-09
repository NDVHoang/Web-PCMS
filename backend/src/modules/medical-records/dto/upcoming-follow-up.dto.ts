import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min, IsOptional, IsString, IsBoolean } from 'class-validator';

export class UpcomingFollowUpQueryDto {
  @ApiPropertyOptional({ description: 'Trang hiện tại', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Số bản ghi trên mỗi trang', default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 10;

  @ApiPropertyOptional({
    description: 'Số ngày tới (Ví dụ: 7 là lấy các lịch hẹn trong 7 ngày tới)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  daysUpcoming?: number;

  @ApiPropertyOptional({ description: 'Từ ngày (ISO Date)' })
  @IsOptional()
  @IsString()
  fromDate?: string;

  @ApiPropertyOptional({ description: 'Đến ngày (ISO Date)' })
  @IsOptional()
  @IsString()
  toDate?: string;

  @ApiPropertyOptional({ description: 'Lọc các bệnh án đã được đặt lịch hay chưa' })
  @IsOptional()
  @IsBoolean()
  isBooked?: boolean;
}
