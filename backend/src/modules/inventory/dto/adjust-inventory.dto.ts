import { IsString, MaxLength, MinLength, IsInt, Min, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AdjustInventoryDto {
  @ApiProperty({ example: '64aB000000000000000000aa' })
  @IsString()
  @Matches(/^[a-f0-9]{24}$/, { message: 'batchId must be a valid MongoDB ObjectId' })
  batchId!: string;

  @ApiProperty({ example: 145, minimum: 0 })
  @IsInt()
  @Min(0)
  newQuantity!: number;

  @ApiProperty({
    example: 'Kiểm kê định kỳ tháng 12/2025: phát hiện 5 viên bị vỡ',
    minLength: 5,
    maxLength: 500,
  })
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  reason!: string;
}
