import { IsString, IsOptional, IsNumber, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class CheckInAppointmentDto {
  @ApiPropertyOptional({ example: 12.5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  actualWeightKg?: number;

  @ApiPropertyOptional({ example: 38.5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  temperatureCelsius?: number;

  @ApiPropertyOptional({
    example: 'Bé Kiki đã đến quầy, trạng thái tỉnh táo, lông hơi rối, có mang theo xích',
  })
  @IsOptional()
  @IsString()
  arrivalNotes?: string;
}
