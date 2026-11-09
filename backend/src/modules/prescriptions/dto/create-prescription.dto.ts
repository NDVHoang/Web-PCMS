import {
  IsString,
  IsArray,
  ArrayMinSize,
  IsOptional,
  MaxLength,
  IsNumber,
  Min,
  Matches,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PrescribedMedicationInputDto {
  @ApiProperty({ example: '64a8000000000000000000f1' })
  @IsString()
  @Matches(/^[a-f0-9]{24}$/, { message: 'medicationId must be a valid MongoDB ObjectId' })
  medicationId!: string;

  @ApiProperty({ example: 250, minimum: 0 })
  @IsNumber()
  @Min(0)
  dosageAmount!: number;

  @ApiProperty({ example: 'mg' })
  @IsString()
  dosageUnit!: string;

  @ApiProperty({ example: 'BID' })
  @IsString()
  frequency!: string;

  @ApiProperty({ example: 7, minimum: 1 })
  @IsNumber()
  @Min(1)
  durationDays!: number;

  @ApiPropertyOptional({ example: 'Uống sau bữa ăn' })
  @IsOptional()
  @IsString()
  instructions?: string;

  @ApiPropertyOptional({ example: 'Lợi ích lâm sàng vượt trội.' })
  @IsOptional()
  @IsString()
  overrideReason?: string;
}

export class CreatePrescriptionDto {
  @ApiProperty({ example: '64a8000000000000000000aa' })
  @IsString()
  @Matches(/^[a-f0-9]{24}$/, { message: 'petId must be a valid MongoDB ObjectId' })
  petId!: string;

  @ApiPropertyOptional({ example: '64a9000000000000000000aa' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-f0-9]{24}$/, { message: 'medicalRecordId must be a valid MongoDB ObjectId' })
  medicalRecordId?: string;

  @ApiPropertyOptional({ example: '64a7f3c2e1b2c3d4e5f60003' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-f0-9]{24}$/, { message: 'appointmentId must be a valid MongoDB ObjectId' })
  appointmentId?: string;

  @ApiPropertyOptional({ example: 'Uống đủ nước.', maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiProperty({ type: [PrescribedMedicationInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PrescribedMedicationInputDto)
  medications!: PrescribedMedicationInputDto[];
}
