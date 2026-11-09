import {
  Controller,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Request,
  Get,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { LeaveRequestsService } from './leave-requests.service';
import { CreateLeaveRequestDto, UpdateLeaveRequestStatusDto } from './dto/leave-request.dto';
import { LeaveRequestListQueryDto } from './dto/leave-request-list-query.dto';

@ApiTags('M3 - Appointment & Dispatch - Leave Requests')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/leave-requests')
export class LeaveRequestsController {
  constructor(private readonly leaveRequestsService: LeaveRequestsService) {}

  @Post()
  @Roles(UserRole.DOCTOR, UserRole.STAFF)
  @ApiOperation({ summary: 'Nộp đơn xin nghỉ phép' })
  @ApiResponse({ status: 201, description: 'Đơn nghỉ phép ở trạng thái PENDING' })
  async create(@Request() req: any, @Body() createDto: CreateLeaveRequestDto) {
    const data = await this.leaveRequestsService.create(req.user.userId, createDto);
    return {
      success: true,
      message: 'Nộp đơn xin nghỉ phép thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('me')
  @Roles(UserRole.DOCTOR, UserRole.STAFF)
  @ApiOperation({ summary: 'Lấy danh sách đơn xin nghỉ phép của bản thân' })
  @ApiResponse({ status: 200, description: 'Danh sách đơn xin nghỉ phép' })
  async findMyLeaves(@Request() req: any) {
    const data = await this.leaveRequestsService.findByEmployee(req.user.userId);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Admin lấy danh sách đơn xin nghỉ phép (Có bộ lọc)' })
  @ApiResponse({ status: 200, description: 'Danh sách đơn xin nghỉ phép' })
  async findAll(@Query() query: LeaveRequestListQueryDto) {
    const data = await this.leaveRequestsService.findAll(query);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Admin duyệt đơn xin nghỉ phép (Giải quyết xung đột lịch)' })
  @ApiResponse({ status: 200, description: 'Cập nhật trạng thái thành công' })
  async updateStatus(
    @Request() req: any,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() updateDto: UpdateLeaveRequestStatusDto,
  ) {
    const data = await this.leaveRequestsService.updateStatus(id, req.user.userId, updateDto);
    return {
      success: true,
      message: 'Cập nhật đơn xin nghỉ phép thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }
}
