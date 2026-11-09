import { IsString, Length, Matches, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Nguyen Van B', description: 'Họ và tên mới' })
  @IsOptional()
  @IsString()
  @Length(2, 100, { message: 'Họ và tên phải từ 2 đến 100 ký tự' })
  fullName?: string;

  @ApiPropertyOptional({ example: '+84912345678', description: 'Số điện thoại mới' })
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9]{9,15}$/, {
    message: 'Số điện thoại phải từ 9 đến 15 chữ số, có thể bắt đầu bằng dấu +',
  })
  phone?: string;
}
