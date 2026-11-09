import { IsString, IsNotEmpty, IsDateString, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { LeaveStatus } from '../schemas/leave-request.schema';

export class CreateLeaveRequestDto {
  @ApiProperty({ example: '2026-07-01' })
  @IsNotEmpty()
  @IsDateString()
  dateFrom!: string;

  @ApiProperty({ example: '2026-07-03' })
  @IsNotEmpty()
  @IsDateString()
  dateTo!: string;

  @ApiProperty({ example: 'Vấn đề sức khỏe cá nhân' })
  @IsNotEmpty()
  @IsString()
  reason!: string;
}

export class UpdateLeaveRequestStatusDto {
  @ApiProperty({
    enum: [LeaveStatus.APPROVED, LeaveStatus.REJECTED],
    example: LeaveStatus.APPROVED,
  })
  @IsNotEmpty()
  @IsEnum(LeaveStatus)
  status!: LeaveStatus;

}
