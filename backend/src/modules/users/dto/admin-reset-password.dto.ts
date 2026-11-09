import { IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AdminResetPasswordDto {
  @ApiProperty({
    example: 'Yêu cầu từ nhân viên do quên mật khẩu',
    description: 'Lý do đặt lại mật khẩu',
  })
  @IsString()
  @MinLength(5, { message: 'Lý do đặt lại mật khẩu phải có ít nhất 5 ký tự' })
  reason!: string;
}
