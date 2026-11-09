import {
  Controller,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from './schemas/user.schema';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { UsersService } from './users.service';
import { CreateUserByAdminDto } from '../auth/dto/create-user-admin.dto';
import { UpdateUserStatusDto, AdminResetPasswordDto } from './dto';
import { Types } from 'mongoose';

@ApiTags('M1 - Identity & Access Management - Admin Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('api/v1/admin/users')
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Tạo tài khoản nhân viên mới' })
  async createUser(@Body() createUserDto: CreateUserByAdminDto, @Req() req: any) {
    const payload = req.user;
    const ip = req.ip || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];

    const data = await this.usersService.createUserByAdmin(
      createUserDto,
      {
        id: new Types.ObjectId(payload.userId),
        email: payload.email,
        fullName: payload.fullName || 'Admin',
      },
      ip,
      ua,
    );

    return {
      success: true,
      message: `Tài khoản đã được tạo. Email thông báo đã gửi đến ${createUserDto.email}`,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':userId/status')
  @ApiOperation({ summary: 'Cập nhật trạng thái tài khoản (Lock, Unlock, Deactivate)' })
  @ApiResponse({ status: 200, description: 'Cập nhật trạng thái thành công' })
  async updateStatus(
    @Param('userId', ParseObjectIdPipe) userId: string,
    @Body() dto: UpdateUserStatusDto,
    @Req() req: any,
  ) {
    const payload = req.user;
    const ip = req.ip || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];

    const result = await this.usersService.updateStatus(
      userId,
      dto,
      {
        id: new Types.ObjectId(payload.userId),
        email: payload.email,
        fullName: payload.fullName || 'Admin',
      },
      ip,
      ua,
    );

    let message = 'Cập nhật trạng thái thành công';
    if (dto.status === 'LOCKED') {
      message = `Tài khoản đã bị khóa. ${result.sessionsRevoked} phiên đăng nhập đã bị thu hồi`;
    } else if (dto.status === 'ACTIVE') {
      message = 'Tài khoản đã được mở khóa thành công';
    } else if (dto.status === 'DEACTIVATED') {
      message = 'Tài khoản đã bị vô hiệu hóa vĩnh viễn';
    }

    return {
      success: true,
      message,
      data: result.user,
      timestamp: new Date().toISOString(),
    };
  }

  @Post(':userId/password-resets')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đặt lại mật khẩu cho tài khoản' })
  async resetPassword(
    @Param('userId', ParseObjectIdPipe) userId: string,
    @Body() dto: AdminResetPasswordDto,
    @Req() req: any,
  ) {
    const payload = req.user;
    const ip = req.ip || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];

    const result = await this.usersService.adminResetPassword(
      userId,
      dto,
      {
        id: new Types.ObjectId(payload.userId),
        email: payload.email,
        fullName: payload.fullName || 'Admin',
      },
      ip,
      ua,
    );

    const user = await this.usersService.findById(new Types.ObjectId(userId));
    const email = user ? user.email : 'người dùng';

    return {
      success: true,
      message: `Mật khẩu tạm thời đã được gửi đến email ${email}`,
      data: {
        sessionsRevoked: result.sessionsRevoked,
      },
      timestamp: new Date().toISOString(),
    };
  }
}
