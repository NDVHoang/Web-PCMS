import { IsEnum, IsString, IsOptional, IsInt, Min, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { AccountStatus } from '../schemas/user.schema';

export class UpdateUserStatusDto {
  @ApiProperty({ enum: AccountStatus, example: AccountStatus.LOCKED })
  @IsEnum(AccountStatus)
  status!: AccountStatus;

  @ApiProperty({
    example: 'Vi phạm điều khoản hệ thống: spam đặt lịch',
    minLength: 5,
    maxLength: 500,
  })
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  reason!: string;

  @ApiProperty({
    example: 7,
    required: false,
    description: 'Số ngày khóa tài khoản (chỉ áp dụng khi status = LOCKED)',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  lockDurationDays?: number;
}
