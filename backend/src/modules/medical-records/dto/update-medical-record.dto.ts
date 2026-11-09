import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateMedicalRecordDto } from './create-medical-record.dto';
import { IsOptional, IsArray, IsString, IsObject, IsDateString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateMedicalRecordDto extends PartialType(
  OmitType(CreateMedicalRecordDto, ['petId', 'appointmentId', 'visitDate'] as const),
) {
  @ApiPropertyOptional({ type: [String], example: ['Gastritis', 'Hepatomegaly'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  primaryDiagnosis?: string[];

  @ApiPropertyOptional({ type: [String], example: ['Pancreatitis', "Addison's Disease"] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  differentialDiagnoses?: string[];

  @ApiPropertyOptional({ example: 'Tiên lượng tốt nếu điều trị đúng phác đồ' })
  @IsOptional()
  @IsString()
  prognosis?: string;

  @ApiPropertyOptional({
    example: { medications: ['Amoxicillin 250mg'], procedures: ['Vệ sinh vết thương'] },
  })
  @IsOptional()
  @IsObject()
  treatmentPlan?: Record<string, any>;

  @ApiPropertyOptional({ example: '2026-01-01', description: 'YYYY-MM-DD' })
  @IsOptional()
  @IsDateString()
  followUpDate?: string;
}
