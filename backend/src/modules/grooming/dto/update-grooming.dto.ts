import { PartialType } from '@nestjs/swagger';
import { CreateGroomingServiceDto } from './create-grooming.dto';

export class UpdateGroomingServiceDto extends PartialType(CreateGroomingServiceDto) {}
