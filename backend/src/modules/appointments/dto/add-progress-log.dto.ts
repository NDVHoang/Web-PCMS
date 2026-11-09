import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AddProgressLogDto {
  @ApiProperty({ example: 'Tắm' })
  @IsNotEmpty()
  @IsString()
  stepName!: string;

  @ApiPropertyOptional({ example: 'Thú cưng rất hợp tác' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ type: 'array', items: { type: 'string', format: 'binary' } })
  @IsOptional()
  photos?: any[];
}
