import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PetSpecies } from '../schemas/pet.schema';

export class PetProfileDto {
  @ApiProperty({ example: '64a8000000000000000000aa', pattern: '^[0-9a-fA-F]{24}$' })
  id!: string;

  @ApiProperty({ example: 'Buddy' })
  name!: string;

  @ApiProperty({ enum: PetSpecies, example: PetSpecies.DOG })
  species!: PetSpecies;

  @ApiPropertyOptional({ example: 'Golden Retriever' })
  breed?: string;

  @ApiPropertyOptional({ example: 28.5 })
  weightKg?: number;

  @ApiPropertyOptional({ example: 'https://example.com/buddy.jpg' })
  photoUrl?: string;

  @ApiProperty({ example: 'PCMS-PET-ABC12345' })
  qrCode!: string;

  @ApiPropertyOptional({ type: [Object] })
  allergyRecords?: any[];

  @ApiPropertyOptional({ type: [Object] })
  vacRecords?: any[];
}
