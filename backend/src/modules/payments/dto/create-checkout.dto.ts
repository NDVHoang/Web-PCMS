import { IsString, IsNotEmpty, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum PaymentMethod {
  VNPAY = 'VNPAY',
  MOMO = 'MOMO',
}

export class CreateCheckoutSessionDto {
  @ApiProperty({ example: 'INV-2026-10293' })
  @IsNotEmpty()
  @IsString()
  invoiceId!: string;

  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.VNPAY })
  @IsNotEmpty()
  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;
}
