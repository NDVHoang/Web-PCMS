import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class HandleWebhookDto {
  @ApiPropertyOptional({
    example: 'tx-grooming-flow-1781165201224',
    description: 'Mã giao dịch nội bộ',
  })
  @IsOptional()
  @IsString()
  txId?: string;

  @ApiPropertyOptional({
    example: 'tx-grooming-flow-1781165201224',
    description: 'Mã tham chiếu giao dịch VNPay',
  })
  @IsOptional()
  @IsString()
  vnp_TxnRef?: string;

  @ApiPropertyOptional({ example: '00', description: 'Mã phản hồi từ VNPay (00 là thành công)' })
  @IsOptional()
  @IsString()
  vnp_ResponseCode?: string;

  @ApiPropertyOptional({ example: 'a1b2c3d4...', description: 'Mã checksum Hash VNPay' })
  @IsOptional()
  @IsString()
  vnp_SecureHash?: string;
}
