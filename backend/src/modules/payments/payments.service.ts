import { Injectable, NotFoundException, BadRequestException, ForbiddenException, ConflictException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  Payment,
  PaymentStatus,
  PaymentMethod,
  PaymentReferenceType,
  PaymentServiceType,
} from './schemas/payment.schema';
import { CreateCheckoutSessionDto } from './dto/create-checkout.dto';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { RefundPaymentDto } from './dto/refund-payment.dto';
import { InvoiceStrategyFactory } from './strategies/invoice-strategy.factory';
import { MailService } from '../mail/mail.service';
import { User, UserRole } from '../users/schemas/user.schema';
import { Appointment } from '../appointments/schemas/appointment.schema';
import { BoardingBooking } from '../boarding/schemas/boarding-booking.schema';
import * as crypto from 'crypto';
import moment = require('moment-timezone');

interface PaymentActor {
  userId: string;
  role: UserRole;
}

function encodeVNPay(params: Record<string, string>) {
  return Object.keys(params).sort()
    .map((key) => encodeURIComponent(key) + '=' + encodeURIComponent(params[key]).replace(/%20/g, '+'))
    .join('&');
}

function matchesSecret(received: string, expected: string) {
  const actual = Buffer.from(received);
  const wanted = Buffer.from(expected);
  return actual.length === wanted.length && crypto.timingSafeEqual(actual, wanted);
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  constructor(
    @InjectModel(Payment.name) private readonly paymentModel: Model<Payment>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Appointment.name) private readonly appointmentModel: Model<Appointment>,
    @InjectModel(BoardingBooking.name)
    private readonly boardingBookingModel: Model<BoardingBooking>,
    private readonly strategyFactory: InvoiceStrategyFactory,
    private readonly mailService: MailService,
  ) {}

  private get vnpayConfig() {
    return {
      tmnCode: process.env.VNP_TMNCODE?.trim(),
      secret: process.env.VNP_HASHSECRET?.trim(),
      ipnToken: process.env.VNP_IPN_TOKEN?.trim(),
    };
  }

  private assertInvoiceAccess(ownerId: Types.ObjectId, actor: PaymentActor) {
    const staff = actor.role === UserRole.STAFF || actor.role === UserRole.ADMIN;
    if (!staff && !(actor.role === UserRole.OWNER && ownerId.equals(actor.userId))) {
      throw new ForbiddenException('Bạn không có quyền truy cập hóa đơn này');
    }
  }

  async getCheckoutStatus(txId: string, actor: PaymentActor) {
    if (!/^[A-Za-z0-9-]{1,100}$/.test(txId)) throw new BadRequestException('Mã giao dịch không hợp lệ');
    const payment = await this.paymentModel.findOne({ txId }).exec();
    if (!payment) throw new NotFoundException('Không tìm thấy giao dịch');
    this.assertInvoiceAccess(payment.ownerId, actor);
    return { invoiceId: payment.invoiceId, amount: payment.amount, status: payment.status };
  }

  async findAllMyPayments(userId: string, role?: string) {
    let filter: any = {};
    if (role === 'STAFF' || role === 'ADMIN') {
      // Allow STAFF and ADMIN to see all payments
      filter = {};
    } else {
      filter = { ownerId: new Types.ObjectId(userId) };
    }

    return this.paymentModel
      .find(filter)
      .populate('ownerId', 'fullName phone email')
      .sort({ createdAt: -1 })
      .exec();
  }

  async createInvoice(actor: PaymentActor, dto: CreateInvoiceDto) {
    if (!Types.ObjectId.isValid(dto.referenceId)) throw new BadRequestException('Mã dịch vụ không hợp lệ');
    if (actor.role === UserRole.OWNER && dto.serviceType !== PaymentServiceType.BOARDING_DEPOSIT) {
      throw new ForbiddenException('Nhân viên lập hóa đơn cho dịch vụ này');
    }
    const existingPayment = await this.paymentModel
      .findOne({
        referenceId: new Types.ObjectId(dto.referenceId),
        serviceType: dto.serviceType,
        status: { $in: [PaymentStatus.PENDING, PaymentStatus.SUCCESS, PaymentStatus.FAILED] },
      })
      .exec();

    if (existingPayment) {
      this.assertInvoiceAccess(existingPayment.ownerId, actor);
      return existingPayment;
    }

    const strategy = this.strategyFactory.getStrategy(dto.serviceType);
    const calculation = await strategy.calculate(dto.referenceId, dto);
    this.assertInvoiceAccess(calculation.ownerId, actor);

    const payment = new this.paymentModel({
      ownerId: calculation.ownerId,
      referenceId: new Types.ObjectId(dto.referenceId),
      referenceType:
        dto.serviceType === PaymentServiceType.BOARDING ||
        dto.serviceType === PaymentServiceType.BOARDING_DEPOSIT
          ? PaymentReferenceType.BOARDING
          : PaymentReferenceType.APPOINTMENT,
      serviceType: dto.serviceType,
      items: calculation.items,
      subtotal: calculation.subtotal,
      vatAmount: calculation.vatAmount,
      discount: calculation.discount,
      depositPaid: calculation.depositPaid,
      amount: calculation.amount,
      method: PaymentMethod.VNPAY, // Mặc định VNPAY
      status: PaymentStatus.PENDING,
    });

    await payment.save();
    return payment;
  }

  async createCheckoutSession(
    actor: PaymentActor, dto: CreateCheckoutSessionDto, idempotencyKey: string, ipAddress: string,
  ) {
    const { tmnCode, secret, ipnToken } = this.vnpayConfig;
    if (!tmnCode || !secret || !ipnToken) throw new BadRequestException('VNPay sandbox chưa được cấu hình');
    if (dto.paymentMethod !== 'VNPAY' || !/^[A-Za-z0-9-]{1,100}$/.test(idempotencyKey)) {
      throw new BadRequestException('Phương thức hoặc khóa thanh toán không hợp lệ');
    }
    const payment = (Types.ObjectId.isValid(dto.invoiceId) &&
      await this.paymentModel.findById(dto.invoiceId).exec()) ||
      await this.paymentModel.findOne({ invoiceId: dto.invoiceId }).exec();
    if (!payment) throw new NotFoundException('Không tìm thấy hóa đơn');
    this.assertInvoiceAccess(payment.ownerId, actor);
    if (![PaymentStatus.PENDING, PaymentStatus.FAILED].includes(payment.status) || payment.amount <= 0) {
      throw new BadRequestException('Hóa đơn không thể thanh toán trực tuyến');
    }
    if (payment.status === PaymentStatus.PENDING && payment.txId) {
      if (payment.method === PaymentMethod.VNPAY && payment.gatewayCode &&
          payment.checkoutExpiresAt && payment.checkoutExpiresAt > new Date()) {
        return payment.gatewayCode;
      }
      throw new ConflictException('Phiên VNPay đang chờ đối soát');
    }
    if (payment.serviceType === PaymentServiceType.BOARDING_DEPOSIT) {
      await this.strategyFactory.getStrategy(payment.serviceType).calculate(payment.referenceId.toString());
    }

    const now = moment().tz('Asia/Ho_Chi_Minh');
    const expiration = now.clone().add(15, 'minutes');
    const txnRef = crypto.randomUUID().replace(/-/g, '');
    const signData = encodeVNPay({
      vnp_Version: '2.1.0', vnp_Command: 'pay', vnp_TmnCode: tmnCode,
      vnp_Locale: 'vn', vnp_CurrCode: 'VND', vnp_TxnRef: txnRef,
      vnp_OrderInfo: 'Thanh toan hoa don ' + (payment.invoiceId || payment.id),
      vnp_OrderType: 'other', vnp_Amount: String(Math.round(payment.amount * 100)),
      vnp_ReturnUrl: process.env.VNP_RETURNURL || 'http://localhost:3000/payments/vnpay-return',
      vnp_IpAddr: ipAddress.replace(/^::ffff:/, ''),
      vnp_CreateDate: now.format('YYYYMMDDHHmmss'),
      vnp_ExpireDate: expiration.format('YYYYMMDDHHmmss'),
    });
    const signature = crypto.createHmac('sha512', secret).update(signData).digest('hex');
    const checkoutUrl = 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?' + signData + '&vnp_SecureHash=' + signature;
    const updated = await this.paymentModel.findOneAndUpdate(
      { _id: payment._id, status: payment.status, txId: payment.txId ?? null, amount: payment.amount },
      {
        $set: {
          status: PaymentStatus.PENDING, txId: txnRef, method: PaymentMethod.VNPAY,
          gatewayCode: checkoutUrl, checkoutExpiresAt: expiration.toDate(),
        },
        $unset: { webhookPayload: 1 },
      },
    ).exec();
    if (!updated) throw new ConflictException('Hóa đơn vừa thay đổi. Vui lòng tải lại.');
    return checkoutUrl;
  }

  async handleWebhook(token: string, payload: Record<string, unknown>) {
    const { tmnCode, secret, ipnToken } = this.vnpayConfig;
    if (!tmnCode || !secret || !ipnToken || !matchesSecret(token, ipnToken)) return '97';

    const params: Record<string, string> = {};
    for (const [key, value] of Object.entries(payload)) {
      if (!/^vnp_[A-Za-z0-9]+$/.test(key) || typeof value !== 'string') return '97';
      if (key !== 'vnp_SecureHash' && key !== 'vnp_SecureHashType') params[key] = value;
    }
    const signature = payload.vnp_SecureHash;
    const signed = crypto.createHmac('sha512', secret).update(encodeVNPay(params)).digest('hex');
    if (typeof signature !== 'string' || !matchesSecret(signature.toLowerCase(), signed)) return '97';

    const { vnp_TmnCode, vnp_TxnRef, vnp_Amount, vnp_ResponseCode, vnp_TransactionStatus,
      vnp_TransactionNo } = params;
    if (vnp_TmnCode !== tmnCode || !/^[A-Za-z0-9-]{1,100}$/.test(vnp_TxnRef || '') ||
        !/^[0-9]{2}$/.test(vnp_ResponseCode || '') || !/^[0-9]{2}$/.test(vnp_TransactionStatus || '') ||
        !/^[0-9]{1,15}$/.test(vnp_Amount || '')) return '99';
    const success = vnp_ResponseCode === '00' && vnp_TransactionStatus === '00';
    if ((vnp_ResponseCode === '00') !== (vnp_TransactionStatus === '00') ||
        (success && !/^[1-9][0-9]*$/.test(vnp_TransactionNo || ''))) return '99';

    const result = await this.paymentModel.db.transaction(async (session) => {
      const payment = await this.paymentModel.findOne({
        txId: vnp_TxnRef, method: PaymentMethod.VNPAY,
      }).session(session).exec();
      if (!payment) return { code: '01' };
      if (Number(vnp_Amount) !== Math.round(payment.amount * 100)) return { code: '04' };
      if (payment.status !== PaymentStatus.PENDING) return { code: '02' };

      payment.status = success ? PaymentStatus.SUCCESS : PaymentStatus.FAILED;
      payment.webhookPayload = params;
      if (success) payment.paidAt = new Date();
      await payment.save({ session });
      if (success) {
        const strategy = this.strategyFactory.getStrategy(payment.serviceType);
        await strategy.onPaymentSuccess(payment.referenceId.toString(), session);
      }
      return { code: '00', paid: success ? payment : undefined };
    });

    if (result.paid) {
      try {
        const payment = result.paid;
        const owner = await this.userModel.findById(payment.ownerId).exec();
        if (owner?.email && !owner.email.endsWith('.invalid')) {
          await this.mailService.sendReceiptEmail(
            owner.email, owner.fullName || 'Khách hàng', payment.invoiceId || payment.id,
            payment.amount, payment.items,
          );
        }
      } catch {
        this.logger.warn('Không thể xếp hàng gửi email hóa đơn');
      }
    }
    return result.code;
  }

  async recalculatePaymentByReference(referenceId: string) {
    const payment = await this.paymentModel.findOne({ referenceId }).exec();
    if (!payment) {
      throw new NotFoundException(`Không tìm thấy hóa đơn cho referenceId ${referenceId}`);
    }
    if (payment.status !== PaymentStatus.PENDING || payment.txId) {
      throw new BadRequestException('Hóa đơn không còn ở trạng thái cho phép tính lại');
    }

    const strategy = this.strategyFactory.getStrategy(payment.serviceType);
    const result = await strategy.calculate(referenceId);

    const { items, subtotal, vatAmount, discount, depositPaid, amount } = result;
    const updated = await this.paymentModel.findOneAndUpdate(
      { _id: payment._id, status: PaymentStatus.PENDING, txId: null },
      { $set: { items, subtotal, vatAmount, discount, depositPaid, amount } },
      { returnDocument: 'after' },
    ).exec();
    if (!updated) throw new ConflictException('Hóa đơn vừa thay đổi. Vui lòng tải lại.');
    return updated;
  }

  async refundPayment(actor: PaymentActor, dto: RefundPaymentDto) {
    return this.paymentModel.db.transaction(async (session) => {
      const payment = await this.paymentModel.findById(dto.paymentId).session(session).exec();
      if (!payment) {
        throw new NotFoundException('Không tìm thấy giao dịch thanh toán');
      }

      this.assertInvoiceAccess(payment.ownerId, actor);
      if (payment.status !== PaymentStatus.SUCCESS) {
        throw new BadRequestException('Chỉ có thể hoàn tiền cho giao dịch đã thanh toán thành công');
      }

      // Xác định thời gian bắt đầu của dịch vụ để tính % hoàn trả
      let start: Date;
      if (payment.referenceType === PaymentReferenceType.BOARDING) {
        const booking = await this.boardingBookingModel.findById(payment.referenceId).session(session).exec();
        if (!booking) throw new NotFoundException('Không tìm thấy đơn đặt phòng lưu trú');
        start = booking.checkIn;
      } else {
        const appointment = await this.appointmentModel.findById(payment.referenceId).session(session).exec();
        if (!appointment) throw new NotFoundException('Không tìm thấy lịch hẹn');
        const datePart = appointment.scheduledDate.toISOString().split('T')[0];
        start = new Date(`${datePart}T${appointment.scheduledTime}:00.000+07:00`);
      }

      const diffHours = (start.getTime() - Date.now()) / (1000 * 60 * 60);
      let refundPercentage = 0;
      if (!Number.isFinite(diffHours)) throw new BadRequestException('Giờ hẹn không hợp lệ');
      if (diffHours >= 24) {
        refundPercentage = 1.0;
      } else if (diffHours >= 12) {
        refundPercentage = 0.5;
      } else {
        throw new BadRequestException(
          'Không thể hoàn tiền do thời gian hủy dịch vụ ít hơn 12 tiếng trước giờ hẹn',
        );
      }

      const refundAmount = Math.round(payment.amount * refundPercentage);
      payment.status = PaymentStatus.REFUNDED;
      payment.refundAmount = refundAmount;
      payment.refundId = `REF-${new Types.ObjectId().toHexString().slice(-8).toUpperCase()}`;
      payment.refundedAt = new Date();
      payment.rejectionReason = dto.refundReason;
      await payment.save({ session });

      // Hủy dịch vụ gốc
      if (payment.referenceType === PaymentReferenceType.BOARDING) {
        const booking = await this.boardingBookingModel.findById(payment.referenceId).session(session).exec();
        if (booking) {
          booking.status = 'CANCELLED' as any;
          await booking.save({ session });
        }
      } else {
        const appointment = await this.appointmentModel.findById(payment.referenceId).session(session).exec();
        if (appointment) {
          appointment.status = 'CANCELLED' as any;
          await appointment.save({ session });
        }
      }

      return {
        paymentId: payment._id,
        refundId: payment.refundId,
        refundAmount,
        refundPercentage: refundPercentage * 100,
      };
    });
  }

  async resolveReference(code: string) {
    const isApt = code.toUpperCase().startsWith('APT-');
    const isBrd = code.toUpperCase().startsWith('BRD-');
    if (!isApt && !isBrd) {
      throw new BadRequestException('Mã tham chiếu không hợp lệ. Phải bắt đầu bằng APT- hoặc BRD-');
    }

    const suffix = code.split('-')[1];
    if (!/^(APT|BRD)-[0-9A-F]{4,24}$/i.test(code)) {
      throw new BadRequestException('Mã tham chiếu không hợp lệ');
    }

    const query = {
      $expr: {
        $regexMatch: {
          input: { $toString: '$_id' },
          regex: `${suffix.toLowerCase()}$`,
          options: 'i',
        },
      },
    };

    if (isApt) {
      const doc = await this.appointmentModel
        .findOne(query)
        .populate('petId')
        .populate('ownerId', 'fullName phone email')
        .exec();
      if (!doc) throw new NotFoundException('Không tìm thấy cuộc hẹn nào phù hợp');
      return { type: doc.appointmentType, data: doc };
    } else {
      const doc = await this.boardingBookingModel
        .findOne(query)
        .populate('petId')
        .populate('ownerId', 'fullName phone email')
        .exec();
      if (!doc) throw new NotFoundException('Không tìm thấy lưu trú nào phù hợp');
      return { type: 'BOARDING', data: doc };
    }
  }

  async payInvoice(actor: PaymentActor, paymentId: string, paymentMethod: PaymentMethod) {
    if (actor.role !== UserRole.STAFF && actor.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Chỉ nhân viên được xác nhận thu tại quầy');
    }
    if (![PaymentMethod.CASH, PaymentMethod.CARD, PaymentMethod.TRANSFER].includes(paymentMethod)) {
      throw new BadRequestException('Phương thức thu tại quầy không hợp lệ');
    }
    if (!Types.ObjectId.isValid(paymentId)) throw new BadRequestException('Mã hóa đơn không hợp lệ');

    return this.paymentModel.db.transaction(async (session) => {
      const payment = await this.paymentModel.findById(paymentId).session(session).exec();
      if (!payment) throw new NotFoundException('Không tìm thấy hóa đơn');
      if (payment.status === PaymentStatus.SUCCESS && payment.method === paymentMethod) return payment;
      if (![PaymentStatus.PENDING, PaymentStatus.FAILED].includes(payment.status)) {
        throw new BadRequestException('Hóa đơn không còn chờ thanh toán');
      }
      if (payment.status === PaymentStatus.PENDING && payment.txId) {
        throw new ConflictException('Phiên VNPay đang chờ đối soát');
      }

      payment.status = PaymentStatus.SUCCESS;
      payment.method = paymentMethod;
      payment.paidAt = new Date();
      await payment.save({ session });
      const strategy = this.strategyFactory.getStrategy(payment.serviceType);
      await strategy.onPaymentSuccess(payment.referenceId.toString(), session);
      return payment;
    });
  }
}
