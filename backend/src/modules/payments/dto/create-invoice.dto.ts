import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { PaymentServiceType } from '../schemas/payment.schema';

export class CreateInvoiceDto {
  @ApiProperty({
    description: 'ID tham chiếu của dịch vụ (Lịch hẹn khám/làm đẹp hoặc đơn đặt phòng lưu trú)',
  })
  @IsNotEmpty()
  @IsString()
  referenceId!: string;

  @ApiProperty({ enum: PaymentServiceType, description: 'Loại dịch vụ cần lập hóa đơn' })
  @IsNotEmpty()
  @IsEnum(PaymentServiceType)
  serviceType!: PaymentServiceType;

  @ApiProperty({ description: 'Mã giảm giá (nếu có)', required: false })
  @IsOptional()
  @IsString()
  discountCode?: string;

  @ApiProperty({
    description: 'Phí khám bệnh (Chỉ áp dụng khi lập hóa đơn cho MEDICAL)',
    example: 150000,
    required: false,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  examinationFee?: number;
}
