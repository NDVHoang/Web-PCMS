import { IsEnum, IsString, IsOptional, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { PrescriptionStatus } from '../schemas/prescription.schema';

export class UpdatePrescriptionStatusDto {
  @ApiProperty({ enum: [PrescriptionStatus.SIGNED_READ_ONLY, PrescriptionStatus.CANCELLED] })
  @IsEnum(PrescriptionStatus)
  status!: PrescriptionStatus;

  @ApiProperty({
    required: false,
    description: 'Chữ ký số của bác sĩ (Bắt buộc khi status = SIGNED_READ_ONLY)',
  })
  @IsOptional()
  @IsString()
  doctorSignatureHash?: string;

  @ApiProperty({
    required: false,
    minLength: 5,
    maxLength: 500,
    description: 'Lý do hủy đơn thuốc (Bắt buộc khi status = CANCELLED)',
  })
  @IsOptional()
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  cancelReason?: string;
}
