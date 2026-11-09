import { Controller, Get, Post, Body, Patch, Delete, UseGuards, Param } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { ReceiveInventoryDto, AdjustInventoryDto, UpdateInventoryDto } from './dto';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';

@ApiTags('M6 - Finance & Inventory - Inventory')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post('receive')
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  @ApiOperation({ summary: 'Nhập lô hàng vào kho' })
  async receive(@Body() receiveInventoryDto: ReceiveInventoryDto) {
    const batch = await this.inventoryService.receive(receiveInventoryDto);
    return {
      success: true,
      message: 'Nhập lô hàng thành công',
      data: batch,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch('adjust')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Điều chỉnh tồn kho thủ công' })
  async adjust(@Body() adjustInventoryDto: AdjustInventoryDto) {
    const batch = await this.inventoryService.adjust(adjustInventoryDto);
    return {
      success: true,
      message: 'Điều chỉnh tồn kho thành công',
      data: batch,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  @ApiOperation({ summary: 'Chỉnh sửa thông tin lô hàng' })
  async update(@Param('id') id: string, @Body() updateInventoryDto: UpdateInventoryDto) {
    const batch = await this.inventoryService.update(id, updateInventoryDto);
    return {
      success: true,
      message: 'Cập nhật lô hàng thành công',
      data: batch,
      timestamp: new Date().toISOString(),
    };
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.STAFF, UserRole.DOCTOR)
  @ApiOperation({ summary: 'Danh sách tồn kho' })
  async findAll() {
    const batches = await this.inventoryService.findAll();
    return {
      success: true,
      data: batches,
      timestamp: new Date().toISOString(),
    };
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Xóa lô hàng' })
  async remove(@Param('id') id: string, @Body('reason') reason: string) {
    const batch = await this.inventoryService.remove(id, reason);
    return {
      success: true,
      message: 'Xóa lô hàng thành công',
      data: batch,
      timestamp: new Date().toISOString(),
    };
  }
}
