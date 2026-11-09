import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateLabServiceDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  testCode!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  testName!: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  price!: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;
}
