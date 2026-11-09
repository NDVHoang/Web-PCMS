import { IsString, IsNotEmpty, Length, IsOptional, IsDateString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LockAccountDto {
  @ApiProperty({
    example: 'Vi phạm điều khoản dịch vụ nhiều lần',
    description: 'Lý do khóa tài khoản',
  })
  @IsString()
  @IsNotEmpty({ message: 'Lý do khóa không được để trống' })
  @Length(10, 500, { message: 'Lý do khóa phải chứa từ 10 đến 500 ký tự' })
  reason!: string;

  @ApiPropertyOptional({
    example: '2026-06-15T00:00:00.000Z',
    description: 'Thời gian mở khóa tự động (nếu khóa tạm thời)',
  })
  @IsOptional()
  @IsDateString({}, { message: 'Định dạng thời gian lockUntil không hợp lệ' })
  lockUntil?: string;
}
