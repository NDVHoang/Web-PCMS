import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { MedicationsService } from './medications.service';
import { CreateMedicationDto, UpdateMedicationDto, MedicationListQueryDto } from './dto';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';

@ApiTags('M6 - Finance & Inventory - Medications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/medications')
export class MedicationsController {
  constructor(private readonly medicationsService: MedicationsService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Thêm dược phẩm mới' })
  async create(@Body() createMedicationDto: CreateMedicationDto) {
    const medication = await this.medicationsService.create(createMedicationDto);
    return {
      success: true,
      data: medication,
      timestamp: new Date().toISOString(),
    };
  }

  @Get()
  @ApiOperation({ summary: 'Danh sách dược phẩm' })
  async findAll(@Query() query: MedicationListQueryDto) {
    const result = await this.medicationsService.findAll(query);
    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Chi tiết dược phẩm' })
  async findOne(@Param('id') id: string) {
    const medication = await this.medicationsService.findOne(id);
    return {
      success: true,
      data: medication,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Cập nhật dược phẩm' })
  async update(@Param('id') id: string, @Body() updateMedicationDto: UpdateMedicationDto) {
    const medication = await this.medicationsService.update(id, updateMedicationDto);
    return {
      success: true,
      data: medication,
      timestamp: new Date().toISOString(),
    };
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Xóa dược phẩm' })
  async remove(@Param('id') id: string) {
    await this.medicationsService.remove(id);
    return {
      success: true,
      message: 'Đã xóa dược phẩm',
      timestamp: new Date().toISOString(),
    };
  }
}
