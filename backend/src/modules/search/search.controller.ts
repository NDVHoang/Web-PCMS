import { Controller, Get, Query, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SearchService } from './search.service';

@ApiTags('M7 - System Utilities & Analytics - Global Search')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  @ApiOperation({ summary: 'Tìm kiếm toàn cục (Global Search)' })
  @ApiResponse({ status: 200, description: 'Kết quả tìm kiếm' })
  async search(@Request() req: any, @Query('q') query: string) {
    const data = await this.searchService.globalSearch(query || '', req.user);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }
}
