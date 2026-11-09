import { IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class RecordLabResultDto {
  @ApiProperty({
    example: 'CBC-001',
    description: 'Mã xét nghiệm (testCode) tương ứng với chỉ định',
  })
  @IsString()
  testCode!: string;

  @ApiProperty({
    example: {
      whiteBloodCell: '14.2 x10^3/uL (Cao)',
      redBloodCell: 'Bình thường',
      notes: 'Bạch cầu tăng nhẹ, nghi ngờ nhiễm trùng nhẹ',
    },
    description: 'Kết quả chi tiết dạng Key-Value',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      try {
        return JSON.parse(value);
      } catch (e) {
        return value;
      }
    }
    return value;
  })
  resultData?: Record<string, any>;

  @ApiPropertyOptional({
    example: 'https://cdn.pcms.vn/lab/cbc-result-001.pdf',
    description: 'Đường dẫn tệp kết quả (PDF/Ảnh)',
  })
  @IsOptional()
  @IsString()
  fileUrl?: string;
}
