import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class LeaveRequestListQueryDto {
  @ApiPropertyOptional({
    example: 'DOCTOR',
    description: 'Lọc theo vai trò của người xin nghỉ (DOCTOR hoặc STAFF)',
  })
  @IsOptional()
  @IsString()
  role?: string;

  @ApiPropertyOptional({
    example: 'PENDING',
    description:
      'Trạng thái (PENDING, APPROVED, REJECTED, WITHDRAWN) - Có thể truyền nhiều cách nhau bằng dấu phẩy, ví dụ: PENDING,APPROVED',
  })
  @IsOptional()
  @IsString()
  status?: string;
}
