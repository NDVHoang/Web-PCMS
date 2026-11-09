import { Injectable, BadRequestException } from '@nestjs/common';
import { PaymentServiceType } from '../schemas/payment.schema';
import { InvoiceStrategy } from './invoice.strategy';
import { MedicalInvoiceStrategy } from './medical-invoice.strategy';
import { GroomingInvoiceStrategy } from './grooming-invoice.strategy';
import { BoardingInvoiceStrategy } from './boarding-invoice.strategy';
import { BoardingDepositStrategy } from './boarding-deposit.strategy';

@Injectable()
export class InvoiceStrategyFactory {
  constructor(
    private readonly medicalStrategy: MedicalInvoiceStrategy,
    private readonly groomingStrategy: GroomingInvoiceStrategy,
    private readonly boardingStrategy: BoardingInvoiceStrategy,
    private readonly boardingDepositStrategy: BoardingDepositStrategy,
  ) {}

  getStrategy(serviceType: PaymentServiceType): InvoiceStrategy {
    switch (serviceType) {
      case PaymentServiceType.MEDICAL:
        return this.medicalStrategy;
      case PaymentServiceType.GROOMING:
        return this.groomingStrategy;
      case PaymentServiceType.BOARDING:
        return this.boardingStrategy;
      case PaymentServiceType.BOARDING_DEPOSIT:
        return this.boardingDepositStrategy;
      default:
        throw new BadRequestException(`Loại dịch vụ thanh toán không được hỗ trợ: ${serviceType}`);
    }
  }
}
