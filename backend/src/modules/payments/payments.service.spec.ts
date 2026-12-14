import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { PaymentsService } from './payments.service';
import { Payment, PaymentStatus, PaymentServiceType, PaymentMethod } from './schemas/payment.schema';
import { User, UserRole } from '../users/schemas/user.schema';
import { Appointment } from '../appointments/schemas/appointment.schema';
import { BoardingBooking } from '../boarding/schemas/boarding-booking.schema';
import { InvoiceStrategyFactory } from './strategies/invoice-strategy.factory';
import { MailService } from '../mail/mail.service';
import { Types } from 'mongoose';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { createHmac } from 'node:crypto';

describe('PaymentsService', () => {
  const ownerId = new Types.ObjectId();
  const owner = { userId: ownerId.toString(), role: UserRole.OWNER };
  const otherOwner = { userId: new Types.ObjectId().toString(), role: UserRole.OWNER };
  const staff = { userId: new Types.ObjectId().toString(), role: UserRole.STAFF };
  const session = {};
  let service: PaymentsService;
  let mockPaymentModel: any;
  let mockStrategyFactory: any;
  let mockStrategy: any;

  beforeEach(async () => {
    mockPaymentModel = {
      findById: jest.fn(),
      findOne: jest.fn(),
      findOneAndUpdate: jest.fn(),
      db: { transaction: (callback: (arg: object) => unknown) => callback(session) },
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
          useValue: { findById: () => ({ exec: async () => null }) },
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

      const result = await serviceWithMockConstructor.createInvoice(staff, {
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

      const result = await service.createInvoice(staff, {
        referenceId: new Types.ObjectId().toString(),
        serviceType: PaymentServiceType.MEDICAL,
      });

      expect(mockPaymentModel.findOne).toHaveBeenCalled();
      expect(result).toBe(mockPayment);
    });
  });

  describe('VNPay and invoice access', () => {
    const env = process.env;
    const ipnToken = 'local-ipn-fixture';
    const secret = 'local-signing-fixture';
    const referenceId = new Types.ObjectId();
    const txId = 'fixture123';

    function signedPayload(overrides: Record<string, string> = {}) {
      const fields: Record<string, string> = {
        vnp_TmnCode: 'TEST', vnp_TxnRef: txId, vnp_Amount: '33000000',
        vnp_ResponseCode: '00', vnp_TransactionStatus: '00', vnp_TransactionNo: '123456',
        vnp_OrderInfo: 'Thanh toan fixture', ...overrides,
      };
      const canonical = new URLSearchParams(Object.entries(fields).sort()).toString();
      return { ...fields, vnp_SecureHash: createHmac('sha512', secret).update(canonical).digest('hex') };
    }

    function invoice() {
      const record = {
        _id: new Types.ObjectId(), ownerId, amount: 330000, referenceId, txId,
        method: PaymentMethod.VNPAY, status: PaymentStatus.PENDING,
        serviceType: PaymentServiceType.MEDICAL, save: jest.fn(),
      };
      const query = { session: jest.fn().mockReturnThis(), exec: jest.fn().mockResolvedValue(record) };
      mockPaymentModel.findById.mockReturnValue(query);
      mockPaymentModel.findOne.mockReturnValue(query);
      return record;
    }

    beforeEach(() => {
      process.env = { ...env, VNP_TMNCODE: 'TEST', VNP_HASHSECRET: secret, VNP_IPN_TOKEN: ipnToken };
    });
    afterEach(() => { process.env = env; });

    it('rejects an invalid signature, duplicate fields and a request missing the IPN credential', async () => {
      const record = invoice();
      await expect(service.handleWebhook(ipnToken, { ...signedPayload(), vnp_SecureHash: 'invalid' })).resolves.toBe('97');
      await expect(service.handleWebhook(ipnToken, { ...signedPayload(), vnp_Amount: ['33000000'] })).resolves.toBe('97');
      await expect(service.handleWebhook('browser-return', signedPayload())).resolves.toBe('97');
      expect(mockPaymentModel.findOne).not.toHaveBeenCalled();
      expect(record.save).not.toHaveBeenCalled();
    });

    it('rejects a wrong amount and missing or inconsistent gateway status', async () => {
      const record = invoice();
      await expect(service.handleWebhook(ipnToken, signedPayload({ vnp_Amount: '33000001' }))).resolves.toBe('04');
      await expect(service.handleWebhook(ipnToken, signedPayload({ vnp_TransactionStatus: '' }))).resolves.toBe('99');
      await expect(service.handleWebhook(ipnToken, signedPayload({ vnp_TransactionStatus: '02' }))).resolves.toBe('99');
      expect(record.status).toBe(PaymentStatus.PENDING);
      expect(record.save).not.toHaveBeenCalled();
    });

    it('never looks up a transaction using the invoice identifier in the order description', async () => {
      const record = invoice();
      mockPaymentModel.findOne.mockReturnValue({ session: jest.fn().mockReturnThis(), exec: async () => null });
      await expect(service.handleWebhook(ipnToken, signedPayload({ vnp_TxnRef: 'unknown' }))).resolves.toBe('01');
      expect(mockPaymentModel.findOne).toHaveBeenCalledWith({ txId: 'unknown', method: PaymentMethod.VNPAY });
      expect(mockPaymentModel.findById).not.toHaveBeenCalled();
      expect(record.save).not.toHaveBeenCalled();
    });

    it('settles a valid IPN once and returns already confirmed on replay', async () => {
      const record = invoice();
      await expect(service.handleWebhook(ipnToken, signedPayload())).resolves.toBe('00');
      await expect(service.handleWebhook(ipnToken, signedPayload())).resolves.toBe('02');
      expect(record.status).toBe(PaymentStatus.SUCCESS);
      expect(record.save).toHaveBeenCalledTimes(1);
      expect(mockStrategy.onPaymentSuccess).toHaveBeenCalledTimes(1);
      expect(mockStrategy.onPaymentSuccess).toHaveBeenCalledWith(referenceId.toString(), session);
    });

    it('records a valid decline without completing the appointment', async () => {
      const record = invoice();
      const payload = signedPayload({ vnp_ResponseCode: '24', vnp_TransactionStatus: '02' });
      await expect(service.handleWebhook(ipnToken, payload)).resolves.toBe('00');
      expect(record.status).toBe(PaymentStatus.FAILED);
      expect(mockStrategy.onPaymentSuccess).not.toHaveBeenCalled();
    });

    it('prevents cross-owner reads, checkout and refund and limits counter payment to staff', async () => {
      const record = invoice();
      const id = record._id.toString();
      await expect(service.getCheckoutStatus(txId, owner)).resolves.toMatchObject({ amount: 330000 });
      await expect(service.getCheckoutStatus(txId, otherOwner)).rejects.toThrow(ForbiddenException);
      await expect(service.createCheckoutSession(
        otherOwner, { invoiceId: id, paymentMethod: 'VNPAY' as any }, 'key', '127.0.0.1',
      )).rejects.toThrow(ForbiddenException);
      await expect(service.refundPayment(otherOwner, { paymentId: id, refundReason: 'test' })).rejects.toThrow(ForbiddenException);
      await expect(service.payInvoice(owner, id, PaymentMethod.CASH)).rejects.toThrow(ForbiddenException);
      await expect(service.payInvoice(staff, id, PaymentMethod.VNPAY)).rejects.toThrow(BadRequestException);
      expect(record.save).not.toHaveBeenCalled();
    });
  });
});
