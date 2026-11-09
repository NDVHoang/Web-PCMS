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
  Request,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import * as fs from 'fs';
import { PetsService } from './pets.service';
import {
  CreatePetDto,
  UpdatePetDto,
  AddAllergyDto,
  UpdateAllergyDto,
  AddVacRecordDto,
  PetListQueryDto,
  PetProfileDto,
} from './dto';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';

@ApiTags('M2 - Pet Core & Medical - Pets')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/pets')
export class PetsController {
  constructor(private readonly petsService: PetsService) {}

  @Post()
  @ApiOperation({ summary: 'Đăng ký hồ sơ thú cưng mới' })
  @ApiResponse({ status: 201, type: PetProfileDto })
  async create(@Request() req: any, @Body() createPetDto: CreatePetDto) {
    let ownerId = req.user.userId;
    if (
      req.user.role === UserRole.STAFF ||
      req.user.role === UserRole.ADMIN ||
      req.user.role === UserRole.DOCTOR
    ) {
      if (!createPetDto.ownerId) {
        throw new BadRequestException('Vui lòng cung cấp ID chủ nuôi (ownerId) cho thú cưng');
      }
      ownerId = createPetDto.ownerId;
    }
    const pet = await this.petsService.create(ownerId, createPetDto);
    const profile: PetProfileDto = {
      id: pet._id.toString(),
      name: pet.name,
      species: pet.species,
      breed: pet.breed,
      weightKg: pet.weightKg,
      photoUrl: pet.photoUrl,
      qrCode: pet.qrCode,
    };
    return {
      success: true,
      message: `Đăng ký thú cưng thành công. QR Code: ${pet.qrCode}`,
      data: profile,
      timestamp: new Date().toISOString(),
    };
  }

  @Get()
  @ApiOperation({ summary: 'UC001 - Danh sách thú cưng' })
  async findAll(@Request() req: any, @Query() query: PetListQueryDto) {
    const result = await this.petsService.findAll(query, req.user);
    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('qr/:qrCode')
  @ApiOperation({ summary: 'UC001 - Tra cứu thú cưng bằng QR Code' })
  async getByQR(@Request() req: any, @Param('qrCode') qrCode: string) {
    const pet = await this.petsService.findByQR(qrCode, req.user);
    return {
      success: true,
      data: pet,
      timestamp: new Date().toISOString(),
    };
  }

  @Get(':petId')
  @ApiOperation({ summary: 'UC001 - Xem chi tiết thú cưng' })
  async findOne(@Request() req: any, @Param('petId', ParseObjectIdPipe) id: string) {
    const pet = await this.petsService.findOne(id, req.user);
    return {
      success: true,
      data: pet,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':petId')
  @ApiOperation({ summary: 'UC001 - Cập nhật thông tin thú cưng' })
  async update(
    @Request() req: any,
    @Param('petId', ParseObjectIdPipe) id: string,
    @Body() updatePetDto: UpdatePetDto,
  ) {
    const pet = await this.petsService.update(id, updatePetDto, req.user);
    return {
      success: true,
      data: pet,
      message: 'Cập nhật thành công',
      timestamp: new Date().toISOString(),
    };
  }

  @Post(':petId/avatar')
  @ApiOperation({ summary: 'Cập nhật ảnh đại diện thú cưng' })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
      fileFilter: (_req: any, file: any, cb: any) => {
        if (!file.mimetype.match(/\/(jpg|jpeg|png)$/)) {
          return cb(new BadRequestException('Chỉ chấp nhận file ảnh (jpg, jpeg, png)'), false);
        }
        cb(null, true);
      },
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
  async uploadAvatar(
    @Request() req: any,
    @Param('petId', ParseObjectIdPipe) id: string,
    @UploadedFile() file: any,
  ) {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn ảnh');
    }
    const photoUrl = `/uploads/pets/${file.filename}`;
    const pet = await this.petsService.updateAvatar(id, photoUrl, req.user);
    return {
      success: true,
      data: pet,
      message: 'Cập nhật ảnh đại diện thành công',
      timestamp: new Date().toISOString(),
    };
  }

  @Delete(':petId')
  @ApiOperation({ summary: 'Xóa hồ sơ thú cưng' })
  async remove(@Request() req: any, @Param('petId', ParseObjectIdPipe) id: string) {
    await this.petsService.remove(id, req.user);
    return {
      success: true,
      message: 'Xóa hồ sơ thú cưng thành công',
      timestamp: new Date().toISOString(),
    };
  }

  // ALLERGY (UC001 / CDSS)

  @Post(':petId/allergies')
  @Roles(UserRole.DOCTOR, UserRole.OWNER)
  @ApiOperation({ summary: 'UC001 - Thêm bản ghi dị ứng' })
  async addAllergy(
    @Param('petId', ParseObjectIdPipe) petId: string,
    @Body() addAllergyDto: AddAllergyDto,
  ) {
    const record = await this.petsService.addAllergy(petId, addAllergyDto);
    return {
      success: true,
      message: `Đã ghi nhận dị ứng ${record.substance}.`,
      data: record,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':petId/allergies/:allergyId')
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'UC001 - Cập nhật bản ghi dị ứng' })
  async updateAllergy(
    @Param('petId', ParseObjectIdPipe) petId: string,
    @Param('allergyId', ParseObjectIdPipe) allergyId: string,
    @Body() updateAllergyDto: UpdateAllergyDto,
  ) {
    const record = await this.petsService.updateAllergy(petId, allergyId, updateAllergyDto);
    return {
      success: true,
      data: record,
      timestamp: new Date().toISOString(),
    };
  }

  @Delete(':petId/allergies/:allergyId')
  @Roles(UserRole.DOCTOR, UserRole.OWNER)
  @ApiOperation({ summary: 'UC001 - Xóa bản ghi dị ứng' })
  async removeAllergy(
    @Param('petId', ParseObjectIdPipe) petId: string,
    @Param('allergyId', ParseObjectIdPipe) allergyId: string,
  ) {
    await this.petsService.removeAllergy(petId, allergyId);
    return {
      success: true,
      message: 'Đã xóa bản ghi dị ứng',
      timestamp: new Date().toISOString(),
    };
  }

  // VACCINATION (UC012)

  @Get(':petId/vaccinations')
  @ApiOperation({ summary: 'UC012 - Lịch sử tiêm chủng của thú cưng' })
  async getVaccinations(@Request() req: any, @Param('petId', ParseObjectIdPipe) petId: string) {
    const history = await this.petsService.getVaccinationHistory(petId, req.user);
    return {
      success: true,
      data: history,
      timestamp: new Date().toISOString(),
    };
  }

  @Post(':petId/vaccinations')
  @Roles(UserRole.DOCTOR)
  @ApiOperation({ summary: 'UC012 - Ghi nhận tiêm chủng' })
  async addVaccination(
    @Param('petId', ParseObjectIdPipe) petId: string,
    @Body() addVacRecordDto: AddVacRecordDto,
  ) {
    const record = await this.petsService.addVaccination(petId, addVacRecordDto);
    return {
      success: true,
      message: `Đã ghi nhận tiêm ${record.vaccine}. Nhắc lịch tiêm nhắc: ${record.nextDueDate}.`,
      data: record,
      timestamp: new Date().toISOString(),
    };
  }
}
