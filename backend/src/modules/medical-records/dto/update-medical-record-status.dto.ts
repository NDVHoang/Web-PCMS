import { IsEnum, IsString, IsOptional, IsArray, IsDateString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { MedicalRecordStatus } from '../schemas/medical-record.schema';

export class UpdateMedicalRecordStatusDto {
  @ApiProperty({ enum: MedicalRecordStatus, example: MedicalRecordStatus.FINALIZED })
  @IsEnum(MedicalRecordStatus)
  status!: MedicalRecordStatus;

  @ApiProperty({
    required: false,
    description: 'Chữ ký số của bác sĩ (Bắt buộc khi status = FINALIZED)',
  })
  @IsOptional()
  @IsString()
  doctorSignatureHash?: string;

  @ApiProperty({ type: [String], required: false, description: 'Chẩn đoán chính' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  primaryDiagnosis?: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  prognosis?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  followUpDate?: string;
}
