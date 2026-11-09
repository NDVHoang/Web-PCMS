import {
  Controller,
  Get,
  Patch,
  Body,
  Req,
  UseGuards,
  Query,
  Param,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole, AccountStatus } from './schemas/user.schema';
import { UpdateProfileDto } from '../auth/dto/update-profile.dto';
import { AdminUpdateUserDto } from '../auth/dto/admin-update-user.dto';
import type { Request } from 'express';
import { Types } from 'mongoose';

@ApiTags('M1 - Identity & Access Management - Users')
@ApiBearerAuth()
@Controller('api/v1/users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  async getMyProfile(@Req() req: Request) {
    const payload = req.user as any;
    const data = await this.usersService.getUserProfileById(payload.userId);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch('me')
  async updateMyProfile(@Req() req: Request, @Body() updateProfileDto: UpdateProfileDto) {
    const payload = req.user as any;
    const data = await this.usersService.updateProfile(
      new Types.ObjectId(payload.userId),
      updateProfileDto,
    );
    return {
      success: true,
      message: 'Cập nhật hồ sơ thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.STAFF, UserRole.DOCTOR)
  async listUsers(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('role') role?: UserRole,
    @Query('status') status?: AccountStatus,
    @Query('search') search?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    const data = await this.usersService.listUsers({
      page,
      limit,
      role,
      status,
      search,
      sortBy,
      sortOrder,
    });

    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get(':userId')
  async getUserById(@Req() req: Request, @Param('userId', ParseObjectIdPipe) userId: string) {
    const payload = req.user as any;

    // Chỉ Admin hoặc chính User đó mới được xem thông tin chi tiết
    if (payload.role !== UserRole.ADMIN && payload.userId !== userId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Bạn không có quyền thực hiện thao tác này',
      });
    }

    const data = await this.usersService.getUserProfileById(userId);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':userId')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  async updateUser(
    @Param('userId', ParseObjectIdPipe) userId: string,
    @Body() updateDto: AdminUpdateUserDto,
    @Req() req: Request,
  ) {
    const payload = req.user as any;
    const ip = req.ip || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];

    const data = await this.usersService.updateUserByAdmin(
      userId,
      updateDto,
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
      message: 'Thông tin người dùng đã được cập nhật',
      data,
      timestamp: new Date().toISOString(),
    };
  }
}
