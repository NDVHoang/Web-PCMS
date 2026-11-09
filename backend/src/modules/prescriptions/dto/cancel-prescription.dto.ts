import { IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CancelPrescriptionDto {
  @ApiProperty({
    example: 'Bác sĩ phát hiện nhầm thú cưng khi kê đơn.',
    minLength: 10,
    maxLength: 500,
  })
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  cancelReason!: string;
}
