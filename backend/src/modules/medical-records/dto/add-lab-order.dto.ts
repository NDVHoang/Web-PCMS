import { IsString, IsEnum, IsOptional, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LabOrderPriority } from '../schemas/medical-record.schema';

export class AddLabOrderDto {
  @ApiProperty({ example: 'Complete Blood Count (CBC)', minLength: 1, maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  testName!: string;

  @ApiProperty({ example: 'CBC-001' })
  @IsString()
  testCode!: string;

  @ApiProperty({ enum: LabOrderPriority, example: LabOrderPriority.ROUTINE })
  @IsEnum(LabOrderPriority)
  urgency!: LabOrderPriority;

  @ApiPropertyOptional({ example: 'Nhịn ăn 8 giờ trước khi lấy máu', maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  instructions?: string;
}
