import {
  Controller,
  Get,
  Query,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';
import { ParseObjectIdPipe } from '../../common/pipes/parse-object-id.pipe';
import { ReviewsService } from './reviews.service'; // Import ReviewsService
import { CreateReviewDto, UpdateReviewStatusDto } from './dto/review.dto';

@ApiTags('M7 - System Utilities & Analytics - Reviews')
@Controller('api/v1/reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get('public')
  @ApiOperation({ summary: 'Lấy đánh giá công khai (Landing Page)' })
  @ApiResponse({ status: 200, description: 'Lấy thành công' })
  async getPublicReviews() {
    const data = await this.reviewsService.findPublicReviews();
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Lấy danh sách đánh giá' })
  @ApiQuery({
    name: 'status',
    required: false,
    type: String,
    description: 'Lọc theo trạng thái review',
  })
  @ApiResponse({ status: 200, description: 'Lấy danh sách thành công' })
  async getReviews(@Request() req: any, @Query('status') status?: string) {
    const isOwner = req.user.role === UserRole.OWNER;
    const ownerId = isOwner ? req.user.userId : undefined;
    const data = await this.reviewsService.findAll({ status, ownerId });
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER)
  @ApiOperation({ summary: 'Chủ nuôi gửi đánh giá dịch vụ' })
  @ApiResponse({ status: 201, description: 'Đánh giá thành công' })
  async createReview(@Request() req: any, @Body() dto: CreateReviewDto) {
    const data = await this.reviewsService.create(req.user.userId, dto);
    return {
      success: true,
      message: 'Gửi đánh giá thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':id/status')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Admin kiểm duyệt đánh giá' })
  @ApiResponse({ status: 200, description: 'Kiểm duyệt hoàn tất' })
  async updateStatus(
    @Request() req: any,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateReviewStatusDto,
  ) {
    const data = await this.reviewsService.updateStatus(id, req.user.userId, dto);
    return {
      success: true,
      message: 'Kiểm duyệt đánh giá thành công',
      data,
      timestamp: new Date().toISOString(),
    };
  }
}
