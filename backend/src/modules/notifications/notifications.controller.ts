import { Controller, Get, Patch, Param, Query, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { NotificationsService } from './notifications.service';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';

@ApiTags('M7 - System Utilities & Analytics - Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách thông báo của người dùng' })
  @ApiResponse({ status: 200, description: 'Danh sách thông báo' })
  async findAll(
    @Request() req: any,
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '20',
  ) {
    const data = await this.notificationsService.findAllForUser(
      req.user.userId,
      parseInt(page, 10),
      parseInt(limit, 10),
    );
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Đánh dấu thông báo đã đọc' })
  @ApiResponse({ status: 200, description: 'Thông báo đã được đánh dấu' })
  async markAsRead(@Request() req: any, @Param('id', ParseObjectIdPipe) id: string) {
    const data = await this.notificationsService.markAsRead(id, req.user.userId);
    return {
      success: true,
      message: 'Đã đánh dấu đọc',
      data,
      timestamp: new Date().toISOString(),
    };
  }
}
