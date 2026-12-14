import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
  UseGuards,
  Request,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import * as fs from 'fs';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { ApiResponse } from '@nestjs/swagger';
import { MedicalRecordsService } from './medical-records.service';
import {
  CreateMedicalRecordDto,
  UpdateMedicalRecordDto,
  AddLabOrderDto,
  RecordLabResultDto,
  UpdateMedicalRecordStatusDto,
  AddAddendumDto,
  MedicalRecordListQueryDto,
} from './dto';
import { UpcomingFollowUpQueryDto } from './dto/upcoming-follow-up.dto';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';

@ApiTags('M2 - Pet Core & Medical - Medical Records')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/medical-records')
export class MedicalRecordsController {
  constructor(private readonly medicalRecordsService: MedicalRecordsService) {}

  @Post()
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'UC004 - Tạo bệnh án mới' })
  async create(@Request() req: any, @Body() createDto: CreateMedicalRecordDto) {
    // Ideally user name is in JWT or fetched from DB
    const doctorName = req.user.email;
    const record = await this.medicalRecordsService.create(req.user.userId, doctorName, createDto);
    return {
      success: true,
      data: record,
      timestamp: new Date().toISOString(),
    };
  }

  @Get()
  @Roles(UserRole.DOCTOR, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Lấy danh sách tất cả bệnh án (hỗ trợ filter status)' })
  async findAll(@Query() query: MedicalRecordListQueryDto) {
    const result = await this.medicalRecordsService.findAll(query);
    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('follow-ups/upcoming')
  @Roles(UserRole.DOCTOR, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Lấy danh sách các bệnh án có ngày hẹn tái khám sắp tới' })
  async getUpcomingFollowUps(@Query() query: UpcomingFollowUpQueryDto) {
    const result = await this.medicalRecordsService.getUpcomingFollowUps(query);
    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'UC004 - Xem chi tiết bệnh án' })
  async findOne(@Param('id') id: string) {
    const record = await this.medicalRecordsService.findOne(id);
    return {
      success: true,
      data: record,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':id')
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'UC004 - Cập nhật bệnh án (trước khi finalize)' })
  async update(
    @Request() req: any,
    @Param('id') id: string,
    @Body() updateDto: UpdateMedicalRecordDto,
  ) {
    const record = await this.medicalRecordsService.update(id, updateDto, req.user.userId);
    return {
      success: true,
      data: record,
      timestamp: new Date().toISOString(),
    };
  }

  @Post(':id/lab-orders')
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'UC004 - Thêm phiếu xét nghiệm' })
  async addLabOrder(@Param('id') id: string, @Body() addLabOrderDto: AddLabOrderDto) {
    const record = await this.medicalRecordsService.addLabOrder(id, addLabOrderDto);
    return {
      success: true,
      data: record,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':id/lab-results')
  @Roles(UserRole.DOCTOR, UserRole.STAFF)
  @ApiOperation({ summary: 'UC004 - Ghi kết quả xét nghiệm' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, file, cb) => {
          let folder = './uploads/lab-results/picture';
          if (file.mimetype === 'application/pdf') {
            folder = './uploads/lab-results/pdf';
          }
          if (!fs.existsSync(folder)) {
            fs.mkdirSync(folder, { recursive: true });
          }
          cb(null, folder);
        },
        filename: (_req, file, cb) => {
          const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, uniqueSuffix + extname(file.originalname));
        },
      }),
    }),
  )
  async recordLabResult(
    @Param('id') id: string,
    @Body() recordLabResultDto: RecordLabResultDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (file) {
      const folder = file.mimetype === 'application/pdf' ? 'pdf' : 'picture';
      recordLabResultDto.fileUrl = `/uploads/lab-results/${folder}/${file.filename}`;
    }

    const record = await this.medicalRecordsService.recordLabResult(id, recordLabResultDto);
    return {
      success: true,
      data: record,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':id/status')
  @Roles(UserRole.DOCTOR)
  @ApiOperation({
    summary: 'Xác nhận và cập nhật trạng thái bệnh án',
  })
  @ApiResponse({ status: 200, description: 'Trạng thái bệnh án đã được cập nhật thành công' })
  @ApiResponse({
    status: 422,
    description: 'Lỗi nghiệp vụ - Chuyển đổi trạng thái không hợp lệ hoặc thiếu thông tin',
  })
  async updateStatus(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() updateStatusDto: UpdateMedicalRecordStatusDto,
    @Request() req: any,
  ) {
    const record = await this.medicalRecordsService.updateStatus(id, updateStatusDto, req.user.userId);
    return {
      success: true,
      data: record,
      timestamp: new Date().toISOString(),
    };
  }

  @Post(':id/addenda')
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'UC004 - Thêm bổ sung (Addendum) sau khi finalize' })
  async addAddendum(
    @Request() req: any,
    @Param('id') id: string,
    @Body() addendumDto: AddAddendumDto,
  ) {
    const doctorName = req.user.email;
    const record = await this.medicalRecordsService.addAddendum(
      id,
      req.user.userId,
      doctorName,
      addendumDto,
    );
    return {
      success: true,
      data: record,
      timestamp: new Date().toISOString(),
    };
  }
}
