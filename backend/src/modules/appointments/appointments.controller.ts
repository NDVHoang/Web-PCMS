import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Headers,
  Query,
  UseGuards,
  Request,
  Param,
  UseInterceptors,
  UploadedFiles,
  BadRequestException,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import * as fs from 'fs';
import { AppointmentsService } from './appointments.service';
import { AppointmentListQueryDto } from './dto/appointment-list-query.dto';
import { MedicalAppointmentListQueryDto } from './dto/medical-appointment-list-query.dto';
import { GroomingAppointmentListQueryDto } from './dto/grooming-appointment-list-query.dto';
import { CreateMedicalAppointmentDto } from './dto/create-medical-appointment.dto';
import { CreateGroomingAppointmentDto } from './dto/create-grooming-appointment.dto';
import { CreateFollowUpAppointmentDto } from './dto/create-follow-up-appointment.dto';
import { AddProgressLogDto } from './dto/add-progress-log.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { CheckInAppointmentDto } from './dto/check-in-appointment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiConsumes } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';

@ApiTags('M3 - Appointment & Dispatch - Appointments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}
  @Get('appointments/stats/today')
  @Roles(UserRole.STAFF, UserRole.ADMIN, UserRole.DOCTOR)
  @ApiOperation({ summary: 'Thống kê lịch hẹn hôm nay' })
  @ApiResponse({ status: 200, description: 'Lấy thống kê thành công' })
  async getTodayStats(@Query('filter') filter: string) {
    const data = await this.appointmentsService.getTodayStats(filter);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('appointments/calendar-hub')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Lấy dữ liệu Lịch hẹn dạng Calendar Hub cho tháng' })
  @ApiResponse({ status: 200, description: 'Dữ liệu Lịch hẹn' })
  async getCalendarHub(@Query('startDate') startDate: string, @Query('endDate') endDate: string) {
    if (!startDate || !endDate) {
      throw new BadRequestException('Thiếu startDate hoặc endDate');
    }
    const data = await this.appointmentsService.getCalendarHub(startDate, endDate);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('appointments/queue')
  @Roles(UserRole.STAFF, UserRole.ADMIN, UserRole.DOCTOR)
  @ApiOperation({ summary: 'Lấy danh sách hàng đợi hôm nay' })
  @ApiResponse({ status: 200, description: 'Danh sách hàng đợi' })
  async getQueue(@Query('filter') filter: string) {
    const data = await this.appointmentsService.getQueue(filter);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('appointments')
  @ApiOperation({ summary: 'Lấy danh sách lịch hẹn (Phân trang và lọc)' })
  @ApiResponse({ status: 200, description: 'Danh sách lịch hẹn' })
  async findAll(@Request() req: any, @Query() query: AppointmentListQueryDto) {
    const result = await this.appointmentsService.findAll(query, req.user);
    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('appointments/available-slots')
  @ApiOperation({ summary: 'Lấy danh sách khung giờ trống theo loại dịch vụ' })
  @ApiResponse({ status: 200, description: 'Danh sách khung giờ trống' })
  async getAvailableSlots(@Query('type') type: string, @Query('date') date: string, @Query('doctorId') doctorId?: string, @Query('staffId') staffId?: string, @Query('duration') duration?: string) {
    if (!type || !date) {
      throw new BadRequestException(
        'Vui lòng truyền cả type (MEDICAL|GROOMING) và date (YYYY-MM-DD)',
      );
    }
    const parsedDuration = duration ? parseInt(duration, 10) : undefined;
    const slots = await this.appointmentsService.getAvailableSlots(type, date, doctorId || staffId, parsedDuration);
    return {
      success: true,
      data: {
        type,
        date,
        availableSlots: slots,
      },
      timestamp: new Date().toISOString(),
    };
  }

  @Get('appointments/:id')
  @ApiOperation({ summary: 'Lấy chi tiết lịch hẹn theo ID' })
  @ApiResponse({ status: 200, description: 'Chi tiết lịch hẹn' })
  async findById(@Request() req: any, @Param('id') id: string) {
    const result = await this.appointmentsService.findById(id, req.user);
    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('medical-appointments')
  @ApiOperation({ summary: 'Lấy danh sách lịch hẹn khám bệnh (Phân trang và lọc)' })
  @ApiResponse({ status: 200, description: 'Danh sách lịch hẹn khám bệnh' })
  async findMedical(@Request() req: any, @Query() query: MedicalAppointmentListQueryDto) {
    const result = await this.appointmentsService.findMedical(query, req.user);
    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('staff')
  @ApiOperation({ summary: 'Lấy danh sách nhân viên Spa/Grooming đang hoạt động' })
  @ApiResponse({ status: 200, description: 'Danh sách nhân viên' })
  async listStaff() {
    const staff = await this.appointmentsService.listActiveStaff();
    return {
      success: true,
      data: staff,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('grooming-appointments')
  @ApiOperation({ summary: 'Lấy danh sách lịch hẹn làm đẹp (Phân trang và lọc)' })
  @ApiResponse({ status: 200, description: 'Danh sách lịch hẹn làm đẹp' })
  async findGrooming(@Request() req: any, @Query() query: GroomingAppointmentListQueryDto) {
    const result = await this.appointmentsService.findGrooming(query, req.user);
    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('appointments')
  @ApiOperation({ summary: 'Đặt lịch hẹn chung (Medical hoặc Grooming)' })
  @ApiResponse({ status: 201, description: 'Đặt lịch thành công' })
  async createUnifiedAppointment(
    @Request() req: any,
    @Headers('x-idempotency-key') idempotencyKey: string,
    @Body() dto: CreateAppointmentDto,
  ) {
    if (!idempotencyKey) {
      throw new BadRequestException('Thiếu X-Idempotency-Key trong header');
    }
    const result = await this.appointmentsService.createUnifiedAppointment(
      dto,
      req.user,
      idempotencyKey,
    );
    return {
      success: true,
      message: 'Đặt lịch thành công',
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('medical-appointments')
  @ApiOperation({ summary: 'Đặt lịch hẹn khám bệnh' })
  @ApiResponse({ status: 201, description: 'Đặt lịch khám bệnh thành công' })
  async createMedical(
    @Request() req: any,
    @Headers('x-idempotency-key') idempotencyKey: string,
    @Body() dto: CreateMedicalAppointmentDto,
  ) {
    if (!idempotencyKey) {
      throw new BadRequestException('Thiếu X-Idempotency-Key trong header');
    }
    const result = await this.appointmentsService.createMedical(dto, req.user, idempotencyKey);
    return {
      success: true,
      message: 'Đặt lịch khám bệnh thành công',
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('medical-appointments/follow-up')
  @ApiOperation({ summary: 'Đặt lịch hẹn tái khám' })
  @ApiResponse({ status: 201, description: 'Đặt lịch tái khám thành công' })
  async createMedicalFollowUp(
    @Request() req: any,
    @Headers('x-idempotency-key') idempotencyKey: string,
    @Body() dto: CreateFollowUpAppointmentDto,
  ) {
    if (!idempotencyKey) {
      throw new BadRequestException('Thiếu X-Idempotency-Key trong header');
    }
    const result = await this.appointmentsService.createMedicalFollowUp(
      dto,
      req.user,
      idempotencyKey,
    );
    return {
      success: true,
      message: 'Đặt lịch tái khám thành công',
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('grooming-appointments')
  @ApiOperation({ summary: 'Đặt lịch làm đẹp / Spa' })
  @ApiResponse({ status: 201, description: 'Đặt lịch làm đẹp thành công' })
  async createGrooming(
    @Request() req: any,
    @Headers('x-idempotency-key') idempotencyKey: string,
    @Body() dto: CreateGroomingAppointmentDto,
  ) {
    if (!idempotencyKey) {
      throw new BadRequestException('Thiếu X-Idempotency-Key trong header');
    }
    const result = await this.appointmentsService.createGrooming(dto, req.user, idempotencyKey);
    return {
      success: true,
      message: 'Đặt lịch làm đẹp thành công',
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('appointments/:id/progress-logs')
  @Roles(UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Cập nhật tiến độ dịch vụ Spa (Kèm ảnh thực tế)' })
  @ApiConsumes('multipart/form-data')
  @ApiResponse({
    status: 201,
    description: 'Nhật ký tiến độ được lưu và tự động đẩy Push Notification',
  })
  @UseInterceptors(
    FilesInterceptor('photos', 5, {
      limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
      storage: diskStorage({
        destination: (_req: any, _file: any, cb: any) => {
          const uploadPath = join(process.cwd(), 'uploads', 'appointments');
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
  async addProgressLog(
    @Request() req: any,
    @Param('id') id: string,
    @Body() dto: AddProgressLogDto,
    @UploadedFiles() photos: Array<any>,
  ) {
    const result = await this.appointmentsService.addProgressLog(id, dto, photos, req.user.userId);
    return {
      success: true,
      message: 'Cập nhật tiến độ thành công',
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch('appointments/:identifier/check-in')
  @Roles(UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Check-in lịch hẹn (Quét mã QR hoặc ID)' })
  @ApiResponse({ status: 200, description: 'Check-in thành công' })
  async checkIn(
    @Request() req: any,
    @Param('identifier') identifier: string,
    @Body() dto: CheckInAppointmentDto,
  ) {
    const result = await this.appointmentsService.checkIn(identifier, dto, req.user.userId);
    return {
      success: true,
      message: 'Check-in thành công',
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch('appointments/:id/status')
  @Roles(UserRole.DOCTOR, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Cập nhật trạng thái lịch hẹn' })
  @ApiResponse({ status: 200, description: 'Cập nhật trạng thái thành công' })
  async updateStatus(@Request() req: any, @Param('id') id: string, @Body('status') status: string) {
    if (!status) {
      throw new BadRequestException('Vui lòng cung cấp status mới');
    }
    const result = await this.appointmentsService.updateStatus(id, status, req.user.userId);
    return {
      success: true,
      message: 'Cập nhật trạng thái thành công',
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch('appointments/:id/cancel')
  @ApiOperation({ summary: 'Chủ nuôi tự hủy lịch hẹn' })
  @ApiResponse({ status: 200, description: 'Hủy lịch thành công' })
  async cancelAppointment(
    @Request() req: any,
    @Param('id') id: string,
    @Body('cancelReason') cancelReason: string,
  ) {
    if (!cancelReason) {
      throw new BadRequestException('Vui lòng cung cấp lý do hủy');
    }
    const result = await this.appointmentsService.cancelByOwner(id, req.user.userId, cancelReason);
    return {
      success: true,
      message: 'Hủy lịch thành công',
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch('appointments/:id/cancel-by-doctor')
  @Roles(UserRole.DOCTOR, UserRole.ADMIN)
  @ApiOperation({ summary: 'Bác sĩ hủy lịch hẹn' })
  @ApiResponse({ status: 200, description: 'Hủy lịch thành công' })
  async cancelByDoctor(
    @Request() req: any,
    @Param('id') id: string,
    @Body('cancelReason') cancelReason: string,
  ) {
    if (!cancelReason) {
      throw new BadRequestException('Vui lòng cung cấp lý do hủy');
    }
    const result = await this.appointmentsService.cancelByDoctor(id, req.user.userId, cancelReason);
    return {
      success: true,
      message: 'Hủy lịch thành công',
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch('appointments/:id/cancel-by-staff')
  @Roles(UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Nhân viên hủy lịch hẹn' })
  @ApiResponse({ status: 200, description: 'Hủy lịch thành công' })
  async cancelByStaff(
    @Request() req: any,
    @Param('id') id: string,
    @Body('cancelReason') cancelReason: string,
  ) {
    if (!cancelReason) {
      throw new BadRequestException('Vui lòng cung cấp lý do hủy');
    }
    const result = await this.appointmentsService.cancelByStaff(id, req.user.userId, cancelReason);
    return {
      success: true,
      message: 'Hủy lịch thành công',
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('appointments/:id/handover-document')
  @Roles(UserRole.STAFF, UserRole.ADMIN, UserRole.DOCTOR)
  @ApiOperation({ summary: 'Lấy dữ liệu bàn giao (Handover Document)' })
  @ApiResponse({ status: 200, description: 'Lấy dữ liệu bàn giao thành công' })
  async getHandoverDocument(@Param('id') id: string) {
    const data = await this.appointmentsService.getHandoverDocument(id);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }
}
