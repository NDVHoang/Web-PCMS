import { IsString, IsNotEmpty, IsDateString, IsOptional, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InitiateBookingDto {
  @ApiProperty({
    example: '64a8000000000000000000bb',
    description: 'ID của phòng/chuồng dạng MongoDB ObjectId',
    pattern: '^[0-9a-fA-F]{24}$',
  })
  @IsString()
  @IsNotEmpty({ message: 'roomId không được để trống' })
  @Matches(/^[0-9a-fA-F]{24}$/, { message: 'roomId phải là valid MongoDB ObjectId (24 ký tự hex)' })
  roomId!: string;

  @ApiProperty({
    example: '64a8000000000000000000aa',
    description: 'ID thú cưng dạng MongoDB ObjectId',
    pattern: '^[0-9a-fA-F]{24}$',
  })
  @IsString()
  @IsNotEmpty({ message: 'petId không được để trống' })
  @Matches(/^[0-9a-fA-F]{24}$/, { message: 'petId phải là valid MongoDB ObjectId (24 ký tự hex)' })
  petId!: string;

  @ApiProperty({ example: '2026-06-01', description: 'Ngày nhận phòng' })
  @IsDateString({}, { message: 'checkIn phải là định dạng ngày hợp lệ' })
  @IsNotEmpty({ message: 'checkIn không được để trống' })
  checkIn!: string;

  @ApiProperty({ example: '2026-06-10', description: 'Ngày trả phòng' })
  @IsDateString({}, { message: 'checkOut phải là định dạng ngày hợp lệ' })
  @IsNotEmpty({ message: 'checkOut không được để trống' })
  checkOut!: string;

  @ApiPropertyOptional({ example: 'Cho ăn hạt hạt dinh dưỡng 2 lần/ngày' })
  @IsOptional()
  @IsString()
  specialRequests?: string;
}
