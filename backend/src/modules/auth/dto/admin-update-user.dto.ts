import { IsString, IsEnum, Length, Matches, IsOptional, IsArray, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '../../users/schemas/user.schema';

export class AdminUpdateUserDto {
  @ApiPropertyOptional({ example: 'Tran Van Staff Updated', description: 'Họ và tên mới' })
  @IsOptional()
  @IsString()
  @Length(2, 100, { message: 'Họ và tên phải từ 2 đến 100 ký tự' })
  fullName?: string;

  @ApiPropertyOptional({ example: '+84988888889', description: 'Số điện thoại mới' })
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9]{9,15}$/, {
    message: 'Số điện thoại phải từ 9 đến 15 chữ số, có thể bắt đầu bằng dấu +',
  })
  phone?: string;

  @ApiPropertyOptional({ enum: UserRole, example: UserRole.DOCTOR, description: 'Vai trò mới' })
  @IsOptional()
  @IsEnum([UserRole.STAFF, UserRole.DOCTOR, UserRole.ADMIN], {
    message: 'Vai trò phải là STAFF, DOCTOR hoặc ADMIN',
  })
  role?: UserRole;

  @ApiPropertyOptional({
    type: [String],
    example: ['pets:read', 'pets:write'],
    description: 'Danh sách quyền mới',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  permissions?: string[];

  @ApiPropertyOptional({
    example: 'Thăng chức lên Bác sĩ và cập nhật quyền',
    description: 'Lý do cập nhật thông tin',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Lý do cập nhật tối đa 500 ký tự' })
  reason?: string;
}
