import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsMongoId, IsNotEmpty, IsNumber, Min, ValidateNested } from 'class-validator';

export class DispenseItemDto {
  @ApiProperty()
  @IsMongoId()
  @IsNotEmpty()
  medicationId!: string;

  @ApiProperty()
  @IsNumber()
  @Min(1)
  quantity!: number;
}

export class DispenseDto {
  @ApiProperty()
  @IsMongoId()
  @IsNotEmpty()
  prescriptionId!: string;

  @ApiProperty({ type: [DispenseItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DispenseItemDto)
  items!: DispenseItemDto[];
}
