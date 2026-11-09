import { IsString, IsNotEmpty, Length, Matches, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ChangePasswordDto {
  @ApiPropertyOptional({
    example: 'OldPassword123!',
    description: 'Mật khẩu hiện tại (bắt buộc khi tự đổi mật khẩu)',
  })
  @IsOptional()
  @IsString()
  currentPassword?: string;

  @ApiProperty({
    example: 'NewPassword123!',
    description: 'Mật khẩu mới (từ 8-72 ký tự, 1 chữ hoa, 1 số, 1 ký tự đặc biệt)',
  })
  @IsString()
  @IsNotEmpty({ message: 'Mật khẩu mới không được để trống' })
  @Length(8, 72, { message: 'Mật khẩu mới phải từ 8 đến 72 ký tự' })
  @Matches(/^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).*$/, {
    message:
      'Mật khẩu mới phải chứa ít nhất 1 chữ hoa (A-Z), 1 chữ số (0-9), và 1 ký tự đặc biệt (!@#$%^&*)',
  })
  newPassword!: string;

  @ApiProperty({ example: 'NewPassword123!', description: 'Xác nhận lại mật khẩu mới' })
  @IsString()
  @IsNotEmpty({ message: 'Xác nhận mật khẩu mới không được để trống' })
  confirmPassword!: string;
}
