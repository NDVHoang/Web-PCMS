import { ConflictException } from '@nestjs/common';

export class InsufficientStockException extends ConflictException {
  constructor(message?: string) {
    super(message || 'Không đủ hàng tồn kho để hoàn tất đơn thuốc.');
  }
}
