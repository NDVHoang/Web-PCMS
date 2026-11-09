import { Controller, Get, Post, Body, UseGuards, Request, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';
import { BoardingService } from './boarding.service';

@ApiTags('M4 - Boarding Management - Boarding')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/boarding')
export class BoardingController {
  constructor(private readonly boardingService: BoardingService) {}

  @Get('expiring-today')
  @Roles(UserRole.STAFF, UserRole.ADMIN, UserRole.DOCTOR)
  @ApiOperation({ summary: 'Lấy danh sách các bé lưu trú sẽ check-out' })
  @ApiResponse({ status: 200, description: 'Lấy danh sách thành công' })
  async getExpiringToday(@Query('filter') filter: string) {
    const data = await this.boardingService.getExpiringToday(filter);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('checkin')
  @Roles(UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Xác nhận Check-in lưu chuồng' })
  @ApiResponse({ status: 200, description: 'Check-in thành công' })
  async checkIn(@Request() req: any, @Body() dto: { roomId: string; bookingId: string }) {
    const data = await this.boardingService.checkIn(dto.roomId, dto.bookingId, req.user.userId);
    return {
      success: true,
      message: 'Check-in lưu chuồng thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('checkout')
  @Roles(UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Xác nhận Check-out lưu chuồng' })
  @ApiResponse({ status: 200, description: 'Check-out thành công' })
  async checkOut(@Request() req: any, @Body() dto: { roomId: string; earlyCheckOutReason?: string; refundAmount?: number }) {
    const data = await this.boardingService.checkOut(dto.roomId, req.user.userId, dto.earlyCheckOutReason, dto.refundAmount);
    return {
      success: true,
      message: 'Check-out lưu chuồng thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }
}
