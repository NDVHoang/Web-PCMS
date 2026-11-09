import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsOptional,
  Matches,
  IsDateString,
  ValidateIf,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AppointmentType } from '../schemas/appointment.schema';

export class CreateAppointmentDto {
  @ApiProperty({ example: '64a8000000000000000000aa', pattern: '^[0-9a-fA-F]{24}$' })
  @IsNotEmpty()
  @IsString()
  @Matches(/^[0-9a-fA-F]{24}$/, { message: 'petId phải là định dạng ObjectId hợp lệ' })
  petId!: string;

  @ApiProperty({ enum: AppointmentType, example: AppointmentType.MEDICAL })
  @IsNotEmpty()
  @IsEnum(AppointmentType)
  type!: AppointmentType;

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

  // --- MEDICAL SPECIFIC ---
  @ApiPropertyOptional({ example: '64a8000000000000000000cc', pattern: '^[0-9a-fA-F]{24}$' })
  @ValidateIf(o => o.type === AppointmentType.MEDICAL)
  @IsNotEmpty()
  @IsString()
  @Matches(/^[0-9a-fA-F]{24}$/, { message: 'doctorId phải là định dạng ObjectId hợp lệ' })
  doctorId?: string;

  @ApiPropertyOptional({ example: 'Nôn mửa, bỏ ăn' })
  @ValidateIf(o => o.type === AppointmentType.MEDICAL)
  @IsNotEmpty({ message: 'Triệu chứng không được bỏ trống khi khám bệnh' })
  @IsString()
  symptoms?: string;

  // --- GROOMING SPECIFIC ---
  @ApiPropertyOptional({ example: '64a8000000000000000000bb', pattern: '^[0-9a-fA-F]{24}$' })
  @ValidateIf(o => o.type === AppointmentType.GROOMING)
  @IsNotEmpty()
  @IsString()
  @Matches(/^[0-9a-fA-F]{24}$/, { message: 'serviceId phải là định dạng ObjectId hợp lệ' })
  serviceId?: string;

  @ApiPropertyOptional({ example: '64a8000000000000000000dd', pattern: '^[0-9a-fA-F]{24}$' })
  @ValidateIf(o => o.type === AppointmentType.GROOMING)
  @IsOptional()
  @IsString()
  @Matches(/^[0-9a-fA-F]{24}$/, { message: 'assignedTo phải là định dạng ObjectId hợp lệ' })
  assignedTo?: string;

  @ApiPropertyOptional({ example: 'Bé nhát nước' })
  @IsOptional()
  @IsString()
  notes?: string;
}
