import {
  Controller,
  Get,
  Query,
  UseGuards,
  BadRequestException,
  Patch,
  Param,
  Body,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { RoomsService } from './rooms.service';

import { UpdateRoomStatusDto } from './dto/update-room-status.dto';
import { PetSpecies } from '../pets/schemas/pet.schema';

@ApiTags('M4 - Boarding Management - Rooms')
@Controller('api/v1/rooms')
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}
  @Get('visual-map')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STAFF, UserRole.ADMIN, UserRole.DOCTOR)
  @ApiOperation({ summary: 'Lấy sơ đồ phòng lưu trú cùng trạng thái' })
  @ApiResponse({ status: 200, description: 'Sơ đồ phòng' })
  async getVisualMap() {
    const data = await this.roomsService.getVisualMap();
    return {
      success: true,
      message: 'Lấy sơ đồ phòng thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('available')
  @ApiOperation({ summary: 'Tìm kiếm danh sách phòng trống' })
  @ApiQuery({ name: 'checkIn', required: true, example: '2026-06-01' })
  @ApiQuery({ name: 'checkOut', required: true, example: '2026-06-10' })
  @ApiQuery({ name: 'petType', enum: PetSpecies, required: true })
  async getAvailableRooms(
    @Query('checkIn') checkIn: string,
    @Query('checkOut') checkOut: string,
    @Query('petType') petType: PetSpecies,
  ) {
    if (!checkIn || !checkOut || !petType) {
      throw new BadRequestException('Vui lòng cung cấp checkIn, checkOut và petType');
    }

    const data = await this.roomsService.findAvailableRooms(checkIn, checkOut, petType);
    return {
      success: true,
      message: 'Lấy danh sách phòng trống thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':id/status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Cập nhật trạng thái phòng lưu trú (ví dụ: Chuyển phòng bẩn DIRTY về AVAILABLE sau khi dọn dẹp)',
  })
  @ApiResponse({ status: 200, description: 'Cập nhật trạng thái phòng thành công' })
  async updateStatus(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateRoomStatusDto) {
    const data = await this.roomsService.updateRoomStatus(id, dto.status);
    return {
      success: true,
      message: 'Cập nhật trạng thái phòng thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }
}
