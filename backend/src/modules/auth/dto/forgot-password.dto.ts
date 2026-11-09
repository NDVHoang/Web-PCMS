import { IsEmail, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ForgotPasswordDto {
  @ApiProperty({
    example: 'owner@example.com',
    description: 'Địa chỉ email cần khôi phục mật khẩu',
  })
  @IsEmail({}, { message: 'email phải là địa chỉ email hợp lệ' })
  @IsNotEmpty({ message: 'Email không được để trống' })
  email!: string;
}
