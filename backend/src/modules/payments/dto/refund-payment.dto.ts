import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId, IsOptional, IsString } from 'class-validator';

export class RefundPaymentDto {
  @ApiProperty({ description: 'ID của giao dịch thanh toán cần hoàn tiền' })
  @IsMongoId()
  paymentId!: string;

  @ApiProperty({ description: 'Lý do hoàn tiền', required: false })
  @IsOptional()
  @IsString()
  refundReason?: string;
}
