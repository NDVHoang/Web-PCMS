import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SignPrescriptionDto {
  @ApiProperty({ example: 'sha256:b4g3h2i1j0...' })
  @IsString()
  doctorSignatureHash!: string;
}
