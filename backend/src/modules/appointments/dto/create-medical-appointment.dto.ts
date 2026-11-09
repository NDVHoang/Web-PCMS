import { IsString, IsNotEmpty, IsOptional, Matches, IsDateString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateMedicalAppointmentDto {
  @ApiProperty({ example: '64a8000000000000000000aa', pattern: '^[0-9a-fA-F]{24}$' })
  @IsNotEmpty()
  @IsString()
  @Matches(/^[0-9a-fA-F]{24}$/, { message: 'petId phải là định dạng ObjectId hợp lệ' })
  petId!: string;

  @ApiProperty({ example: '64a8000000000000000000cc', pattern: '^[0-9a-fA-F]{24}$' })
  @IsNotEmpty()
  @IsString()
  @Matches(/^[0-9a-fA-F]{24}$/, { message: 'doctorId phải là định dạng ObjectId hợp lệ' })
  doctorId!: string;

  @ApiProperty({ example: '2026-06-15', description: 'YYYY-MM-DD' })
  @IsNotEmpty()
  @IsDateString()
  scheduledDate!: string;

  @ApiProperty({ example: '08:00', description: 'HH:mm' })
  @IsNotEmpty()
  @IsString()
  @Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'scheduledTime phải đúng định dạng HH:mm',
  })
  scheduledTime!: string;

  @ApiPropertyOptional({ example: 'Nôn mửa, bỏ ăn' })
  @IsOptional()
  @IsString()
  symptoms?: string;

  @ApiPropertyOptional({ example: 'Cần bác sĩ chuyên khoa tiêu hóa' })
  @IsOptional()
  @IsString()
  notes?: string;
}
