import { IsString, IsNotEmpty, IsNumber, Min, Max, IsEnum, ValidateIf } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum ReviewStatus {
  PENDING_MODERATION = 'PENDING_MODERATION',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export class CreateReviewDto {
  @ApiProperty({ example: '64a8000000000000000000aa' })
  @IsNotEmpty()
  @IsString()
  appointmentId!: string;

  @ApiProperty({ example: 5, description: '1-5' })
  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiProperty({ example: 'Dịch vụ rất tốt!' })
  @IsNotEmpty()
  @IsString()
  comment!: string;
}

export class UpdateReviewStatusDto {
  @ApiProperty({
    enum: [ReviewStatus.APPROVED, ReviewStatus.REJECTED],
    example: ReviewStatus.APPROVED,
  })
  @IsNotEmpty()
  @IsEnum(ReviewStatus)
  status!: ReviewStatus;

  @ApiPropertyOptional({ example: 'Nội dung phản cảm' })
  @ValidateIf(o => o.status === ReviewStatus.REJECTED)
  @IsNotEmpty({ message: 'rejectionReason bắt buộc khi REJECTED' })
  @IsString()
  rejectionReason?: string;
}
