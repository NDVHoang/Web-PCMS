import { IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AddAddendumDto {
  @ApiProperty({
    example: 'Kết quả PCR sau 48h: âm tính. Tiếp tục phác đồ.',
    minLength: 10,
    maxLength: 5000,
  })
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  content!: string;
}
