import { Controller, Get, Post, Patch, Body, Param, UseGuards, Request, HttpCode } from '@nestjs/common';
import { AiAllergyCheckService } from './ai-allergy-check.service';
import { AiAllergyCheckDto } from './dto/ai-allergy-check.dto';
import { PrescriptionsService } from './prescriptions.service';
import { CreatePrescriptionDto } from './dto';
import { UpdatePrescriptionStatusDto } from './dto/update-prescription-status.dto';
import { PrescriptionStatus } from './schemas/prescription.schema';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';

@ApiTags('M2 - Pet Core & Medical - Prescriptions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/prescriptions')
export class PrescriptionsController {
  constructor(
    private readonly prescriptionsService: PrescriptionsService,
    private readonly aiAllergyCheck: AiAllergyCheckService,
  ) {}

  @Post('ai-allergy-check')
  @HttpCode(200)
  @Roles(UserRole.DOCTOR)
  async checkAllergy(@Request() req: { user: { userId: string } }, @Body() dto: AiAllergyCheckDto) {
    return { success: true, data: await this.aiAllergyCheck.check(req.user.userId, dto) };
  }

  @Post()
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'UC005 - Kê đơn thuốc (DRAFT, có CDSS validate)' })
  async create(@Request() req: any, @Body() createDto: CreatePrescriptionDto) {
    const doctorName = req.user.email;
    const prescription = await this.prescriptionsService.create(
      req.user.userId,
      doctorName,
      createDto,
    );
    return {
      success: true,
      message: 'Tạo đơn thuốc thành công',
      data: prescription,
      timestamp: new Date().toISOString(),
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'UC005 - Chi tiết đơn thuốc' })
  async findOne(@Param('id') id: string) {
    const prescription = await this.prescriptionsService.findOne(id);
    return {
      success: true,
      data: prescription,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Xác nhận hoặc hủy đơn thuốc' })
  @ApiResponse({ status: 200, description: 'Cập nhật trạng thái thành công' })
  async updateStatus(
    @Request() req: any,
    @Param('id') id: string,
    @Body() dto: UpdatePrescriptionStatusDto,
  ) {
    const user = req.user;
    const prescription = await this.prescriptionsService.updateStatus(
      id,
      dto,
      user.userId,
      user.role,
    );
    return {
      success: true,
      message:
        dto.status === PrescriptionStatus.SIGNED_READ_ONLY
          ? 'Đã xác nhận đơn thuốc'
          : 'Hủy đơn thuốc thành công',
      data: prescription,
      timestamp: new Date().toISOString(),
    };
  }
}
