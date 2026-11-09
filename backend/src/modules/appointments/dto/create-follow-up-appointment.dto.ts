import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, Matches, IsMongoId } from 'class-validator';

export class CreateFollowUpAppointmentDto {
  @ApiProperty({ description: 'ID của bệnh án cũ cần tái khám', type: String })
  @IsMongoId()
  @IsNotEmpty()
  previousMedicalRecordId!: string;

  @ApiPropertyOptional({
    description: 'ID của Bác sĩ điều trị. Nếu không truyền sẽ ưu tiên bác sĩ cũ',
    type: String,
  })
  @IsMongoId()
  @IsOptional()
  doctorId?: string;

  @ApiProperty({ description: 'Ngày hẹn (YYYY-MM-DD)', example: '2026-06-15' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'scheduledDate must be in YYYY-MM-DD format' })
  scheduledDate!: string;

  @ApiProperty({ description: 'Giờ hẹn (HH:mm)', example: '09:30' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'scheduledTime must be in HH:mm format' })
  scheduledTime!: string;

  @ApiPropertyOptional({ description: 'Ghi chú tình trạng thú cưng hiện tại', maxLength: 1000 })
  @IsString()
  @IsOptional()
  notes?: string;
}
