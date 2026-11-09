import { IsNotEmpty, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { RoomStatus } from '../schemas/room.schema';

export class UpdateRoomStatusDto {
  @ApiProperty({
    enum: RoomStatus,
    example: RoomStatus.AVAILABLE,
    description: 'Trạng thái phòng lưu trú',
  })
  @IsNotEmpty({ message: 'status không được để trống' })
  @IsEnum(RoomStatus, { message: 'Trạng thái phòng không hợp lệ' })
  status!: RoomStatus;
}
