import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { AuditLogsService } from './audit-logs.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';
import type { Request } from 'express';

@ApiTags('M1 - Identity & Access Management - Audit Logs')
@ApiBearerAuth()
@Controller('api/v1/audit-logs')
@UseGuards(JwtAuthGuard)
export class AuditLogsController {
  constructor(private readonly auditLogsService: AuditLogsService) {}

  @Get()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Trang kết quả cần lấy' })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Số lượng bản ghi trên mỗi trang',
  })
  @ApiQuery({
    name: 'performedBy',
    required: false,
    type: String,
    description: 'ID người thực hiện hành động',
  })
  @ApiQuery({
    name: 'targetUserId',
    required: false,
    type: String,
    description: 'ID người dùng chịu tác động',
  })
  @ApiQuery({
    name: 'action',
    required: false,
    type: String,
    description: 'Hành động kiểm toán (Audit Action)',
  })
  @ApiQuery({
    name: 'result',
    required: false,
    enum: ['SUCCESS', 'FAILED'],
    description: 'Kết quả hành động',
  })
  @ApiQuery({
    name: 'from',
    required: false,
    type: String,
    description: 'Thời gian bắt đầu tìm kiếm (ISO Date String)',
  })
  @ApiQuery({
    name: 'to',
    required: false,
    type: String,
    description: 'Thời gian kết thúc tìm kiếm (ISO Date String)',
  })
  async getAuditLogs(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('performedBy') performedBy?: string,
    @Query('targetUserId') targetUserId?: string,
    @Query('action') action?: string,
    @Query('result') result?: 'SUCCESS' | 'FAILED',
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    try {
      const data = await this.auditLogsService.findAll({
        page,
        limit,
        performedBy,
        targetUserId,
        action,
        result,
        from,
        to,
      });

      return {
        success: true,
        data,
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      console.error('AuditLogs Error:', error);
      throw new Error(error.message + '\n' + error.stack);
    }
  }

  @Get('me')
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Trang kết quả cần lấy' })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Số lượng bản ghi trên mỗi trang',
  })
  @ApiQuery({
    name: 'action',
    required: false,
    type: String,
    description: 'Hành động kiểm toán (Audit Action)',
  })
  @ApiQuery({
    name: 'from',
    required: false,
    type: String,
    description: 'Thời gian bắt đầu tìm kiếm (ISO Date String)',
  })
  @ApiQuery({
    name: 'to',
    required: false,
    type: String,
    description: 'Thời gian kết thúc tìm kiếm (ISO Date String)',
  })
  async getMyAuditLogs(
    @Req() req: Request,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('action') action?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const payload = req.user as any;
    const data = await this.auditLogsService.findMyLogs(payload.userId, {
      page,
      limit,
      action,
      from,
      to,
    });

    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }
}
