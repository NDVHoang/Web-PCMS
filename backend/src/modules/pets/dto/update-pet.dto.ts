import { PartialType, OmitType } from '@nestjs/swagger';
import { CreatePetDto } from './create-pet.dto';
import { PetStatus } from '../schemas/pet.schema';
import { IsEnum, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdatePetDto extends PartialType(OmitType(CreatePetDto, [] as const)) {
  @ApiPropertyOptional({ example: 'Buddy 2', minLength: 1, maxLength: 100 })
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ enum: PetStatus, example: PetStatus.ACTIVE })
  @IsOptional()
  @IsEnum(PetStatus)
  status?: PetStatus;
}
