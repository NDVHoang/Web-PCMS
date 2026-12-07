import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { PaymentsService } from './payments.service';
import { Payment, PaymentStatus, PaymentServiceType } from './schemas/payment.schema';
import { User } from '../users/schemas/user.schema';
import { Appointment } from '../appointments/schemas/appointment.schema';
import { BoardingBooking } from '../boarding/schemas/boarding-booking.schema';
import { InvoiceStrategyFactory } from './strategies/invoice-strategy.factory';
import { MailService } from '../mail/mail.service';
import { Types } from 'mongoose';
import { BadRequestException } from '@nestjs/common';

describe('PaymentsService', () => {
  let service: PaymentsService;
  let mockPaymentModel: any;
  let mockStrategyFactory: any;
  let mockStrategy: any;

  beforeEach(async () => {
    mockPaymentModel = {
      findById: jest.fn(),
      findOne: jest.fn(),
      exec: jest.fn(),
    };

    mockPaymentModel.findById.mockReturnValue({
      exec: jest.fn(),
    });

    mockPaymentModel.findOne.mockReturnValue({
      exec: jest.fn(),
    });

    // Strategy mock to return a calculation snapshot
    mockStrategy = {
      calculate: jest.fn().mockResolvedValue({
        ownerId: new Types.ObjectId(),
        items: [
          { name: 'Service 1', unitPrice: 150000, quantity: 2, total: 300000 },
        ],
        subtotal: 300000,
        vatAmount: 30000,
        discount: 0,
        depositPaid: 0,
        amount: 330000,
      }),
      onPaymentSuccess: jest.fn(),
    };

    mockStrategyFactory = {
      getStrategy: jest.fn().mockReturnValue(mockStrategy),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        {
          provide: getModelToken(Payment.name),
          useValue: mockPaymentModel,
        },
        {
          provide: getModelToken(User.name),
          useValue: {},
        },
        {
          provide: getModelToken(Appointment.name),
          useValue: {},
        },
        {
          provide: getModelToken(BoardingBooking.name),
          useValue: {},
        },
        {
          provide: InvoiceStrategyFactory,
          useValue: mockStrategyFactory,
        },
        {
          provide: MailService,
          useValue: {},
        },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
  });

  describe('createInvoice & Snapshot Price', () => {
    it('should calculate total correctly based on original unit price and snapshot it in payment', async () => {
      // Create a mock implementation for constructor
      const saveSpy = jest.fn().mockResolvedValue(true);
      
      const mockPaymentConstructor = jest.fn().mockImplementation((data) => ({
        ...data,
        save: saveSpy,
      }));
      // Overwrite the model to act as a constructor
      Object.assign(mockPaymentConstructor, mockPaymentModel);
      
      const testingModule: TestingModule = await Test.createTestingModule({
        providers: [
          PaymentsService,
          { provide: getModelToken(Payment.name), useValue: mockPaymentConstructor },
          { provide: getModelToken(User.name), useValue: {} },
          { provide: getModelToken(Appointment.name), useValue: {} },
          { provide: getModelToken(BoardingBooking.name), useValue: {} },
          { provide: InvoiceStrategyFactory, useValue: mockStrategyFactory },
          { provide: MailService, useValue: {} },
        ],
      }).compile();

      const serviceWithMockConstructor = testingModule.get<PaymentsService>(PaymentsService);

      const result = await serviceWithMockConstructor.createInvoice('user1', {
        referenceId: new Types.ObjectId().toString(),
        serviceType: PaymentServiceType.MEDICAL,
      });

      expect(mockStrategyFactory.getStrategy).toHaveBeenCalledWith(PaymentServiceType.MEDICAL);
      expect(mockStrategy.calculate).toHaveBeenCalled();
      
      // The saved payment should have the snapshot price details
      expect(result.amount).toBe(330000);
      expect(result.subtotal).toBe(300000);
      expect(result.items).toHaveLength(1);
      expect(result.items[0].unitPrice).toBe(150000); // Snapshot
      expect(saveSpy).toHaveBeenCalledTimes(1);
    });

    it('should return existing payment invoice if a pending one already exists for the same referenceId and serviceType', async () => {
      const mockPayment = {
        _id: new Types.ObjectId(),
        status: PaymentStatus.PENDING,
        amount: 330000,
      };

      mockPaymentModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockPayment),
      });

      const result = await service.createInvoice('user1', {
        referenceId: new Types.ObjectId().toString(),
        serviceType: PaymentServiceType.MEDICAL,
      });

      expect(mockPaymentModel.findOne).toHaveBeenCalled();
      expect(result).toBe(mockPayment);
    });
  });

  describe('createCheckoutSession & Idempotency', () => {
    const originalEnv = process.env;

    beforeEach(() => {
      process.env = { ...originalEnv, VNP_TMNCODE: 'TEST', VNP_HASHSECRET: 'unit-test-signing-key' };
    });

    afterEach(() => {
      process.env = originalEnv;
    });
    it('should return the existing gatewayCode when idempotency key (txId) matches', async () => {
      const mockPayment = {
        _id: new Types.ObjectId(),
        status: PaymentStatus.PENDING,
        txId: 'idempotent-key-123',
        gatewayCode: 'https://vnpay.mock/checkoutUrl123',
        amount: 330000,
        save: jest.fn(),
      };

      mockPaymentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockPayment),
      });

      const result = await service.createCheckoutSession(
        'user1',
        { invoiceId: mockPayment._id.toString(), paymentMethod: 'VNPAY' as any },
        'idempotent-key-123', // Same key as existing
      );

      // Should return cached URL without calling save
      expect(result).toBe('https://vnpay.mock/checkoutUrl123');
      expect(mockPayment.save).not.toHaveBeenCalled();
    });

    it('should create new session when idempotency key is different', async () => {
      const mockPayment = {
        _id: new Types.ObjectId(),
        status: PaymentStatus.PENDING,
        txId: 'old-key',
        gatewayCode: 'oldUrl',
        amount: 330000,
        save: jest.fn().mockResolvedValue(true),
      };

      mockPaymentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockPayment),
      });

      const result = await service.createCheckoutSession(
        'user1',
        { invoiceId: mockPayment._id.toString(), paymentMethod: 'VNPAY' as any },
        'new-idempotent-key',
      );

      // Should generate new URL and update txId
      expect(result).toContain('sandbox.vnpayment.vn');
      expect(mockPayment.txId).toBe('newidempotentkey');
      expect(mockPayment.save).toHaveBeenCalledTimes(1);
    });

    it('should throw BadRequestException if payment is already SUCCESS', async () => {
      const mockPayment = {
        _id: new Types.ObjectId(),
        status: PaymentStatus.SUCCESS,
        txId: 'key',
        amount: 330000,
      };

      mockPaymentModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockPayment),
      });

      await expect(
        service.createCheckoutSession(
          'user1',
          { invoiceId: mockPayment._id.toString(), paymentMethod: 'VNPAY' as any },
          'new-key',
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
