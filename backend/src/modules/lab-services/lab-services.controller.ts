import { Controller, Get, Post, Body, UseGuards, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { LabServicesService } from './lab-services.service';
import { CreateLabServiceDto } from './dto/create-lab-service.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';

@ApiTags('M2 - Pet Core & Medical - Lab Services')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/lab-services')
export class LabServicesController {
  constructor(private readonly labServicesService: LabServicesService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Thêm dịch vụ xét nghiệm mới (Chỉ ADMIN)' })
  async create(@Body() createDto: CreateLabServiceDto) {
    const service = await this.labServicesService.create(createDto);
    return {
      success: true,
      data: service,
      timestamp: new Date().toISOString(),
    };
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.DOCTOR, UserRole.STAFF)
  @ApiOperation({ summary: 'Lấy danh sách dịch vụ xét nghiệm' })
  async findAll() {
    const services = await this.labServicesService.findAll();
    return {
      success: true,
      data: services,
      timestamp: new Date().toISOString(),
    };
  }

  @Get(':code')
  @Roles(UserRole.ADMIN, UserRole.DOCTOR, UserRole.STAFF)
  @ApiOperation({ summary: 'Lấy chi tiết dịch vụ xét nghiệm theo mã' })
  async findByCode(@Param('code') code: string) {
    const service = await this.labServicesService.findByCode(code);
    return {
      success: true,
      data: service,
      timestamp: new Date().toISOString(),
    };
  }
}
