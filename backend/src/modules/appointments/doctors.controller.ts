import {
  Controller,
  Get,
  Put,
  Body,
  Param,
  UseGuards,
  Request,
  Query,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { AppointmentsService } from './appointments.service';
import { UpdateEmployeeScheduleDto } from './dto/update-employee-schedule.dto';

@ApiTags('M3 - Appointment & Dispatch - Doctors')
@Controller('api/v1/doctors')
export class DoctorsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách bác sĩ đang hoạt động' })
  @ApiResponse({ status: 200, description: 'Danh sách bác sĩ' })
  async listDoctors() {
    const doctors = await this.appointmentsService.listActiveDoctors();
    return {
      success: true,
      data: doctors,
      timestamp: new Date().toISOString(),
    };
  }

  @Get(':doctorId/available-slots')
  @ApiOperation({ summary: 'Lấy danh sách khung giờ trống của bác sĩ' })
  @ApiResponse({ status: 200, description: 'Danh sách khung giờ trống' })
  async getAvailableSlots(
    @Request() req: any,
    @Param('doctorId', ParseObjectIdPipe) doctorId: string,
    @Query('date') date: string,
  ) {
    if (req.user?.role === UserRole.DOCTOR && req.user?.userId !== doctorId) {
      throw new ForbiddenException('Bác sĩ chỉ có thể xem lịch trống của chính mình');
    }
    const slots = await this.appointmentsService.getAvailableSlots('MEDICAL', date, doctorId);
    return {
      success: true,
      data: {
        doctorId,
        date,
        availableSlots: slots,
      },
      timestamp: new Date().toISOString(),
    };
  }

  @Put('me/schedules')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'Bác sĩ thiết lập lịch trực ca' })
  @ApiResponse({ status: 200, description: 'Cập nhật lịch trực thành công' })
  async updateSchedule(@Request() req: any, @Body() updateDto: UpdateEmployeeScheduleDto) {
    await this.appointmentsService.updateEmployeeSchedule(req.user.userId, updateDto);
    return {
      success: true,
      message: 'Cập nhật lịch trực thành công',
      timestamp: new Date().toISOString(),
    };
  }
}
