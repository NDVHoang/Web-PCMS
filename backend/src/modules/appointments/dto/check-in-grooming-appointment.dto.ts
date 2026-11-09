import { IsString, IsOptional, IsNumber, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class CheckInGroomingAppointmentDto {
  @ApiPropertyOptional({ example: 12.5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  actualWeightKg?: number;

  @ApiPropertyOptional({
    example: 'Bé Kiki đã đến đúng giờ, trạng thái tỉnh táo, lông hơi rối, có mang theo xích.',
  })
  @IsOptional()
  @IsString()
  arrivalNotes?: string;
}
