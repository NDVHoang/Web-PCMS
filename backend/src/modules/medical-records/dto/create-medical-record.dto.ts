import {
  IsString,
  IsOptional,
  IsDateString,
  IsNumber,
  IsArray,
  Matches,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class VitalSignsDto {
  @IsOptional() @IsNumber() weightKg?: number;
  @IsOptional() @IsNumber() heartRateBpm?: number;
  @IsOptional() @IsNumber() temperatureCelsius?: number;
  @IsOptional() @IsNumber() respiratoryRate?: number;
}

class LabOrderDto {
  @IsString() testId!: string;
  @IsString() testName!: string;
  @IsOptional() @IsString() note?: string;
  @IsOptional() @IsString() status?: string;
}

class PrescriptionDto {
  @IsString() medicineId!: string;
  @IsString() medicineName!: string;
  @IsString() dosage!: string;
  @IsNumber() durationDays!: number;
  @IsOptional() @IsString() note?: string;
}

export class CreateMedicalRecordDto {
  @ApiPropertyOptional({ example: '64a8000000000000000000aa' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-f0-9]{24}$/, { message: 'petId must be a valid MongoDB ObjectId' })
  petId?: string;

  @ApiProperty({ example: '64a7f3c2e1b2c3d4e5f60003' })
  @IsString()
  @Matches(/^[a-f0-9]{24}$/, { message: 'appointmentId must be a valid MongoDB ObjectId' })
  appointmentId!: string;

  @ApiPropertyOptional({ example: '2025-12-25T09:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  visitDate?: string;

  @IsOptional() @IsString() diagnosis?: string;
  @IsOptional() @IsString() symptoms?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsDateString() followUpDate?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => VitalSignsDto)
  vitalSigns?: VitalSignsDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LabOrderDto)
  labOrders?: LabOrderDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PrescriptionDto)
  prescriptions?: PrescriptionDto[];
}
