import { IsString, IsOptional, IsNumber, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class CheckInMedicalAppointmentDto {
  @ApiPropertyOptional({ example: 11.8 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  actualWeightKg?: number;

  @ApiPropertyOptional({ example: 39.2 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  temperatureCelsius?: number;

  @ApiPropertyOptional({
    example: 'Cấp cứu/Khám thường - Bé lờ đờ, có triệu chứng sốt nhẹ, chủ kê khai bỏ ăn 2 ngày.',
  })
  @IsOptional()
  @IsString()
  arrivalNotes?: string;
}
