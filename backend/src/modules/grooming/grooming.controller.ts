import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { GroomingService } from './grooming.service';
import { CreateGroomingServiceDto } from './dto/create-grooming.dto';
import { UpdateGroomingServiceDto } from './dto/update-grooming.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';
import { PetSpecies } from '../pets/schemas/pet.schema';

@ApiTags('M5 - Grooming & Catalog - Services')
@Controller('api/v1/grooming-services')
export class GroomingController {
  constructor(private readonly groomingService: GroomingService) {}

  @Get()
  @ApiOperation({ summary: 'Lấy danh mục dịch vụ làm đẹp' })
  @ApiResponse({ status: 200, description: 'Danh sách các gói spa phù hợp' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @ApiQuery({ name: 'petType', required: false, enum: PetSpecies   })
  @ApiQuery({ name: 'size', required: false, enum: ['SMALL', 'MEDIUM', 'LARGE', 'XLARGE'] })
  async getGroomingServices(
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 20,
    @Query('petType') petType?: string,
    @Query('size') size?: string,
  ) {
    const data = await this.groomingService.getGroomingServices({ page, limit, petType, size });
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tạo mới dịch vụ làm đẹp (Admin)' })
  @ApiResponse({ status: 201, description: 'Tạo thành công' })
  async create(@Body() createDto: CreateGroomingServiceDto) {
    const data = await this.groomingService.create(createDto);
    return {
      success: true,
      message: 'Grooming service created successfully',
      data,
    };
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cập nhật dịch vụ làm đẹp (Admin)' })
  @ApiResponse({ status: 200, description: 'Cập nhật thành công' })
  async update(@Param('id') id: string, @Body() updateDto: UpdateGroomingServiceDto) {
    const data = await this.groomingService.update(id, updateDto);
    return {
      success: true,
      message: 'Grooming service updated successfully',
      data,
    };
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa/Hủy kích hoạt dịch vụ làm đẹp (Admin)' })
  @ApiResponse({ status: 200, description: 'Xóa thành công (Soft delete)' })
  async remove(@Param('id') id: string) {
    const data = await this.groomingService.remove(id);
    return {
      success: true,
      message: 'Grooming service removed successfully',
      data,
    };
  }
}
