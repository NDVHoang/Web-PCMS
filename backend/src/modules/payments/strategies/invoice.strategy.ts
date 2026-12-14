import type { ClientSession } from 'mongoose';

export interface InvoiceStrategy {
  calculate(
    referenceId: string,
    payload?: any,
  ): Promise<{
    items: any[];
    subtotal: number;
    vatAmount: number;
    discount: number;
    depositPaid: number;
    amount: number;
    ownerId: any;
  }>;
  onPaymentSuccess(referenceId: string, session: ClientSession): Promise<void>;
}
