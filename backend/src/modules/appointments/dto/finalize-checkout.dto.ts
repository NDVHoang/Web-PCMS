import { IsString, IsNotEmpty, IsNumber, IsOptional, IsEnum, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentMethod } from '../../payments/schemas/payment.schema';

export class FinalizeCheckoutDto {
  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.CASH })
  @IsNotEmpty()
  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @ApiProperty({ example: 297000 })
  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  amountPaid!: number;

  @ApiPropertyOptional({
    example: 'Khách hàng thanh toán tiền mặt tại quầy, hài lòng với dịch vụ.',
  })
  @IsOptional()
  @IsString()
  notes?: string;
}
