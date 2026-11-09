import {
  IsEmail,
  IsNotEmpty,
  IsString,
  IsEnum,
  Length,
  Matches,
  IsOptional,
  IsArray,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '../../users/schemas/user.schema';

export class CreateUserByAdminDto {
  @ApiProperty({ example: 'staff@pcms.com', description: 'Địa chỉ email người dùng mới' })
  @IsEmail({}, { message: 'email phải là địa chỉ email hợp lệ' })
  @IsNotEmpty({ message: 'Email không được để trống' })
  email!: string;

  @ApiProperty({ example: 'Tran Van Staff', description: 'Họ và tên đầy đủ' })
  @IsString()
  @IsNotEmpty({ message: 'Họ và tên không được để trống' })
  @Length(2, 100, { message: 'Họ và tên phải từ 2 đến 100 ký tự' })
  fullName!: string;

  @ApiProperty({
    example: '+84988888888',
    description: 'Số điện thoại liên hệ từ 9 đến 15 chữ số',
  })
  @IsNotEmpty({ message: 'Số điện thoại không được để trống' })
  @IsString()
  @Matches(/^\+?[0-9]{9,15}$/, {
    message: 'Số điện thoại phải từ 9 đến 15 chữ số, có thể bắt đầu bằng dấu +',
  })
  phone!: string;

  @ApiProperty({
    enum: UserRole,
    example: UserRole.STAFF,
    description: 'Vai trò trong hệ thống (STAFF, DOCTOR, ADMIN)',
  })
  @IsEnum([UserRole.STAFF, UserRole.DOCTOR, UserRole.ADMIN], {
    message: 'Vai trò phải là STAFF, DOCTOR hoặc ADMIN',
  })
  @IsNotEmpty({ message: 'Vai trò không được để trống' })
  role!: UserRole;

  @ApiPropertyOptional({
    type: [String],
    example: ['pets:read', 'pets:create'],
    description: 'Danh sách các quyền cụ thể',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  permissions?: string[];

  @ApiPropertyOptional({ example: 'Grooming', description: 'Phòng ban làm việc' })
  @IsOptional()
  @IsString()
  department?: string;
}
