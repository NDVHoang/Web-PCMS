import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  BadRequestException,
  Query,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import * as fs from 'fs';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiHeader,
  ApiConsumes,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { BoardingService } from './boarding.service';
import { UpdateBoardingStatusDto, CreateDailyLogDto } from './dto/boarding-action.dto';
import { InitiateBookingDto } from './dto/initiate-booking.dto';
import { BoardingListQueryDto } from './dto/boarding-list-query.dto';

@ApiTags('M4 - Boarding Management - Boarding Bookings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/boarding-bookings')
export class BoardingBookingsController {
  constructor(private readonly boardingService: BoardingService) {}

  @Get()
  @Roles(UserRole.STAFF, UserRole.ADMIN, UserRole.DOCTOR)
  @ApiOperation({ summary: 'Lấy danh sách tất cả đơn đặt phòng (Staff/Admin/Doctor)' })
  @ApiResponse({ status: 200, description: 'Lấy danh sách thành công' })
  async findAll(@Query() query: BoardingListQueryDto) {
    const data = await this.boardingService.findAll(query);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Đặt giữ phòng lưu trú (Khóa phòng 15 phút)' })
  @ApiHeader({
    name: 'X-Idempotency-Key',
    description: 'Khóa tránh trùng lặp thao tác đặt phòng',
    required: true,
  })
  async bookRoom(@Request() req: any, @Body() dto: InitiateBookingDto) {
    const idempotencyKey = req.headers['x-idempotency-key'] as string;
    if (!idempotencyKey) {
      throw new BadRequestException('Thiếu X-Idempotency-Key trong header của yêu cầu');
    }

    const result = await this.boardingService.holdRoom(req.user, dto, idempotencyKey);

    return {
      success: true,
      message: 'Giữ phòng thành công, vui lòng thanh toán cọc trong vòng 15 phút',
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('my-bookings')
  @ApiOperation({ summary: 'Lấy danh sách đơn đặt phòng lưu trú của tôi' })
  @ApiResponse({ status: 200, description: 'Lấy thông tin thành công' })
  async getMyBookings(@Request() req: any) {
    const data = await this.boardingService.findMyBookings(req.user.userId);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy thông tin chi tiết đơn đặt phòng lưu trú' })
  @ApiResponse({ status: 200, description: 'Lấy thông tin thành công' })
  async getBooking(@Param('id', ParseObjectIdPipe) id: string) {
    const data = await this.boardingService.getBookingById(id);
    return {
      success: true,
      message: 'Lấy thông tin đơn đặt phòng thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post(':id/pay-deposit')
  @Roles(UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Xác nhận thu tiền cọc tại quầy' })
  @ApiResponse({ status: 200, description: 'Thanh toán cọc thành công' })
  async payDeposit(@Request() req: any, @Param('id', ParseObjectIdPipe) id: string) {
    const data = await this.boardingService.payDeposit(id, req.user);
    return {
      success: true,
      message: 'Thanh toán cọc thành công, phòng đã được giữ',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':id/status')
  @Roles(UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Cập nhật trạng thái Check-in / Check-out phòng lưu trú' })
  @ApiResponse({ status: 200, description: 'Cập nhật trạng thái thành công' })
  async updateStatus(
    @Request() req: any,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateBoardingStatusDto,
  ) {
    const data = await this.boardingService.updateBookingStatus(id, req.user.userId, dto);
    return {
      success: true,
      message: 'Cập nhật trạng thái phòng lưu trú thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get(':id/daily-logs')
  @ApiOperation({ summary: 'Lấy danh sách nhật ký chăm sóc hàng ngày của một đơn lưu trú' })
  @ApiResponse({ status: 200, description: 'Lấy danh sách thành công' })
  async getDailyLogs(@Param('id', ParseObjectIdPipe) id: string) {
    const data = await this.boardingService.getDailyLogs(id);
    return {
      success: true,
      message: 'Lấy danh sách nhật ký thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post(':id/daily-logs')
  @Roles(UserRole.STAFF, UserRole.DOCTOR)
  @ApiOperation({ summary: 'Ghi nhận nhật ký chăm sóc hàng ngày (Daily Log)' })
  @ApiConsumes('multipart/form-data')
  @ApiResponse({ status: 201, description: 'Ghi nhận thành công' })
  @UseInterceptors(
    FilesInterceptor('photos', 5, {
      limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
      storage: diskStorage({
        destination: (_req: any, _file: any, cb: any) => {
          const uploadPath = join(process.cwd(), 'uploads', 'pets');
          if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
          }
          cb(null, uploadPath);
        },
        filename: (_req: any, file: any, cb: any) => {
          const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, `${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  async createDailyLog(
    @Request() req: any,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: CreateDailyLogDto,
    @UploadedFiles() photos: Array<any>,
  ) {
    if (photos && photos.length > 0) {
      dto.photos = photos.map(file => `/uploads/pets/${file.filename}`);
    } else {
      dto.photos = [];
    }

    const data = await this.boardingService.createDailyLog(id, req.user.userId, dto);
    return {
      success: true,
      message: 'Ghi nhận nhật ký chăm sóc thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Chủ nuôi tự hủy đặt phòng lưu chuồng' })
  @ApiResponse({ status: 200, description: 'Hủy phòng thành công' })
  async cancelBooking(
    @Request() req: any,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body('cancelReason') cancelReason: string,
  ) {
    if (!cancelReason) {
      throw new BadRequestException('Vui lòng cung cấp lý do hủy');
    }
    const data = await this.boardingService.cancelByOwner(id, req.user.userId, cancelReason);
    return {
      success: true,
      message: 'Hủy đặt phòng thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':id/cancel-by-staff')
  @Roles(UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Nhân viên hủy đơn lưu trú' })
  @ApiResponse({ status: 200, description: 'Hủy đơn thành công' })
  async cancelByStaff(
    @Request() req: any,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body('cancelReason') cancelReason: string,
  ) {
    if (!cancelReason) {
      throw new BadRequestException('Vui lòng cung cấp lý do hủy');
    }
    const data = await this.boardingService.cancelByStaff(id, req.user.userId, cancelReason);
    return {
      success: true,
      message: 'Hủy đơn lưu trú thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }
}
