import { PartialType } from '@nestjs/swagger';
import { ReceiveInventoryDto } from './receive-inventory.dto';

export class UpdateInventoryDto extends PartialType(ReceiveInventoryDto) {}
