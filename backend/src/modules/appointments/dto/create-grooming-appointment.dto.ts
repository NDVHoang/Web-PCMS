import { IsString, IsNotEmpty, IsOptional, Matches, IsDateString, IsArray } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateGroomingAppointmentDto {
  @ApiProperty({ example: '64a8000000000000000000aa', pattern: '^[0-9a-fA-F]{24}$' })
  @IsNotEmpty()
  @IsString()
  @Matches(/^[0-9a-fA-F]{24}$/, { message: 'petId phải là định dạng ObjectId hợp lệ' })
  petId!: string;

  @ApiPropertyOptional({ example: '64a8000000000000000000bb', pattern: '^[0-9a-fA-F]{24}$' })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9a-fA-F]{24}$/, { message: 'staffId phải là định dạng ObjectId hợp lệ' })
  staffId?: string;

  @ApiProperty({ example: '2026-06-15', description: 'YYYY-MM-DD' })
  @IsNotEmpty()
  @IsDateString()
  scheduledDate!: string;

  @ApiProperty({ example: '14:00', description: 'HH:mm' })
  @IsNotEmpty()
  @IsString()
  @Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'scheduledTime phải đúng định dạng HH:mm',
  })
  scheduledTime!: string;

  @ApiProperty({
    type: [String],
    example: ['64a800000000000000000001', '64a800000000000000000002'],
  })
  @IsNotEmpty()
  @IsArray()
  @IsString({ each: true })
  @Matches(/^[0-9a-fA-F]{24}$/, {
    each: true,
    message: 'mỗi serviceId phải là định dạng ObjectId hợp lệ',
  })
  serviceIds!: string[];

  @ApiPropertyOptional({ example: 'Lông xù kép' })
  @IsOptional()
  @IsString()
  coatType?: string;

  @ApiPropertyOptional({ example: 'Không dùng tông đơ' })
  @IsOptional()
  @IsString()
  specialRequests?: string;
}
