import { IsEmail, IsNotEmpty, IsString, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'owner@example.com', description: 'Địa chỉ email của người dùng' })
  @IsEmail({}, { message: 'email phải là địa chỉ email hợp lệ' })
  @IsNotEmpty({ message: 'Email không được để trống' })
  email!: string;

  @ApiProperty({ example: 'Password123!', description: 'Mật khẩu truy cập' })
  @IsString()
  @IsNotEmpty({ message: 'Mật khẩu không được để trống' })
  password!: string;

  @ApiPropertyOptional({
    example: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
    description: 'Thông tin thiết bị đăng nhập',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  deviceInfo?: string;
}
