import { IsString, IsNotEmpty, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UnlockAccountDto {
  @ApiProperty({
    example: 'Đã hoàn thành xác minh danh tính và mở khóa',
    description: 'Lý do mở khóa tài khoản',
  })
  @IsString()
  @IsNotEmpty({ message: 'Lý do mở khóa không được để trống' })
  @Length(5, 500, { message: 'Lý do mở khóa phải chứa từ 5 đến 500 ký tự' })
  reason!: string;
}
