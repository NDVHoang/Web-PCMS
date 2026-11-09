import { Controller, Get, Query, UseGuards, ValidationPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';
import { ReportsService } from './reports.service';
import {
  PetRegistrationReportDto,
  RevenueReportDto,
  ServiceUsageReportDto,
  HealthTrendsReportDto,
  KpiSummaryReportDto,
} from './dto/report.dto';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('kpi-summary')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Lấy các chỉ số KPI tổng quan' })
  async getKpiSummary(
    @Query(new ValidationPipe({ transform: true })) query: KpiSummaryReportDto,
  ) {
    const data = await this.reportsService.getKpiSummary(query);
    return { success: true, data };
  }

  @Get('pet-registrations')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Thống kê số lượng thú cưng đăng ký' })
  async getPetRegistrations(
    @Query(new ValidationPipe({ transform: true })) query: PetRegistrationReportDto,
  ) {
    const data = await this.reportsService.getPetRegistrations(query);
    return { success: true, data };
  }

  @Get('revenue')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Báo cáo doanh thu chi tiết' })
  async getRevenue(
    @Query(new ValidationPipe({ transform: true })) query: RevenueReportDto,
  ) {
    const data = await this.reportsService.getRevenue(query);
    return { success: true, data };
  }

  @Get('service-usage')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Thống kê Top dịch vụ sử dụng nhiều nhất' })
  async getServiceUsage(
    @Query(new ValidationPipe({ transform: true })) query: ServiceUsageReportDto,
  ) {
    const data = await this.reportsService.getServiceUsage(query);
    return { success: true, data };
  }

  @Get('health-trends')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Phân tích xu hướng dịch bệnh' })
  async getHealthTrends(
    @Query(new ValidationPipe({ transform: true })) query: HealthTrendsReportDto,
  ) {
    const data = await this.reportsService.getHealthTrends(query);
    return { success: true, data };
  }
}
