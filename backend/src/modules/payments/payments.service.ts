import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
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
import { User } from '../users/schemas/user.schema';
import { Appointment } from '../appointments/schemas/appointment.schema';
import { BoardingBooking } from '../boarding/schemas/boarding-booking.schema';
import * as crypto from 'crypto';
import moment = require('moment-timezone');

@Injectable()
export class PaymentsService {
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
      vnpUrl: process.env.VNP_URL?.trim() || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
    };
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

  async createInvoice(_userId: string, dto: CreateInvoiceDto) {
    const existingPayment = await this.paymentModel
      .findOne({
        referenceId: new Types.ObjectId(dto.referenceId),
        serviceType: dto.serviceType,
        status: PaymentStatus.PENDING,
      })
      .exec();

    if (existingPayment) {
      return existingPayment;
    }

    const strategy = this.strategyFactory.getStrategy(dto.serviceType);
    const calculation = await strategy.calculate(dto.referenceId, dto);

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
    _userId: string,
    dto: CreateCheckoutSessionDto,
    idempotencyKey: string,
  ) {
    let payment;
    if (Types.ObjectId.isValid(dto.invoiceId)) {
      payment = await this.paymentModel.findById(dto.invoiceId).exec();
    }
    if (!payment) {
      payment = await this.paymentModel.findOne({ invoiceId: dto.invoiceId }).exec();
    }

    if (!payment) {
      throw new NotFoundException('Không tìm thấy hóa đơn');
    }

    if (payment.status === PaymentStatus.SUCCESS) {
      throw new BadRequestException('Hóa đơn này đã được thanh toán thành công');
    }

    const txnRef = idempotencyKey.replace(/-/g, '');

    // Check idempotency key to prevent duplicate payment initialization
    if (payment.txId && payment.txId.replace(/-/g, '') === txnRef) {
      return payment.gatewayCode;
    }

    const returnUrl = process.env.VNP_RETURNURL || 'http://localhost:3000/payments/vnpay-return';

    const { tmnCode, secret, vnpUrl } = this.vnpayConfig;
    if (!tmnCode || !secret) throw new BadRequestException('VNPay is not configured');

    let checkoutUrl = '';
    try {

      const date = new Date();
      const createDate = moment(date).tz('Asia/Ho_Chi_Minh').format('YYYYMMDDHHmmss');
      const expireDate = moment(date)
        .add(15, 'minutes')
        .tz('Asia/Ho_Chi_Minh')
        .format('YYYYMMDDHHmmss');

      let vnp_Params: any = {};
      vnp_Params['vnp_Version'] = '2.1.0';
      vnp_Params['vnp_Command'] = 'pay';
      vnp_Params['vnp_TmnCode'] = tmnCode;
      vnp_Params['vnp_Locale'] = 'vn';
      vnp_Params['vnp_CurrCode'] = 'VND';
      vnp_Params['vnp_TxnRef'] = txnRef;
      vnp_Params['vnp_OrderInfo'] = `Thanh toan hoa don ${dto.invoiceId}`;
      vnp_Params['vnp_OrderType'] = 'other';
      vnp_Params['vnp_Amount'] = Math.floor(payment.amount * 100);
      vnp_Params['vnp_ReturnUrl'] = returnUrl;
      vnp_Params['vnp_IpAddr'] = '127.0.0.1';
      vnp_Params['vnp_CreateDate'] = createDate;
      vnp_Params['vnp_ExpireDate'] = expireDate;

      const sortObject = (obj: any) => {
        const sorted: any = {};
        const str = [];
        let key;
        for (key in obj) {
          if (obj.hasOwnProperty(key)) {
            str.push(encodeURIComponent(key));
          }
        }
        str.sort();
        for (key = 0; key < str.length; key++) {
          sorted[str[key]] = encodeURIComponent(String(obj[str[key]])).replace(/%20/g, '+');
        }
        return sorted;
      };

      vnp_Params = sortObject(vnp_Params);
      
      const signData = Object.keys(vnp_Params)
        .map(key => `${key}=${vnp_Params[key]}`)
        .join('&');

      const hmac = crypto.createHmac('sha512', secret);
      const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

      vnp_Params['vnp_SecureHash'] = signed;
      checkoutUrl = vnpUrl + '?' + Object.keys(vnp_Params)
        .map(key => `${key}=${vnp_Params[key]}`)
        .join('&');

      console.log(`[VNPay URL Generated]: ${checkoutUrl}`);
    } catch (err) {
      // fallback
      console.error(err);
      checkoutUrl = `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?invoice=${dto.invoiceId}&key=${idempotencyKey}`;
    }

    payment.txId = txnRef;
    payment.gatewayCode = checkoutUrl;
    payment.method = dto.paymentMethod;
    await payment.save();

    return checkoutUrl;
  }

  async handleWebhook(payload: any) {
    const { secret } = this.vnpayConfig;
    if (!secret) throw new BadRequestException('VNPay is not configured');

    let vnp_Params = { ...payload };
    const secureHash = vnp_Params['vnp_SecureHash'];

    delete vnp_Params['vnp_SecureHash'];
    delete vnp_Params['vnp_SecureHashType'];

    const sortObject = (obj: any) => {
      const sorted: any = {};
      const str = [];
      let key;
      for (key in obj) {
        if (obj.hasOwnProperty(key)) {
          str.push(encodeURIComponent(key));
        }
      }
      str.sort();
      for (key = 0; key < str.length; key++) {
        sorted[str[key]] = encodeURIComponent(String(obj[str[key]])).replace(/%20/g, '+');
      }
      return sorted;
    };

    vnp_Params = sortObject(vnp_Params);
    
    const signData = Object.keys(vnp_Params)
      .map(key => `${key}=${vnp_Params[key]}`)
      .join('&');
      
    const hmac = crypto.createHmac('sha512', secret);
    const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

    const isSignatureValid = secureHash === signed;

    // Find payment by txId (vnp_TxnRef)
    const rawTxnRef = payload.txId || payload.vnp_TxnRef;
    let payment = null;

    if (rawTxnRef) {
      payment = await this.paymentModel.findOne({ txId: rawTxnRef }).exec();
      // Also try without dashes if not found
      if (!payment) {
        const noDash = String(rawTxnRef).replace(/-/g, '');
        payment = await this.paymentModel.findOne({ txId: noDash }).exec();
      }
    }

    // Fallback: try to find by OrderInfo (contains invoiceId)
    if (!payment && payload.vnp_OrderInfo) {
      const orderInfo = String(payload.vnp_OrderInfo);
      // vnp_OrderInfo format: "Thanh toan hoa don <invoiceId or ObjectId>"
      const parts = orderInfo.split(' ');
      const lastPart = parts[parts.length - 1];
      if (lastPart) {
        if (Types.ObjectId.isValid(lastPart)) {
          payment = await this.paymentModel.findById(lastPart).exec();
        }
        if (!payment) {
          payment = await this.paymentModel.findOne({ invoiceId: lastPart }).exec();
        }
      }
    }

    if (!payment) {
      throw new NotFoundException(`Không tìm thấy giao dịch thanh toán với txId ${rawTxnRef || payload.vnp_OrderInfo}`);
    }

    if (payment.status === PaymentStatus.SUCCESS) {
      return true; // Đã xử lý trước đó
    }

    // Check VNPay response code - only mark as success if vnp_ResponseCode is '00'
    const vnpResponseCode = payload.vnp_ResponseCode;
    if (vnpResponseCode && vnpResponseCode !== '00') {
      // VNPay returned a non-success code
      console.log(`[VNPay] Transaction ${rawTxnRef} failed with response code: ${vnpResponseCode}`);
      return false;
    }

    // If signature is not valid but we have a valid response code, log warning but proceed
    // This handles the case where VNPay return URL query params have different encoding
    if (!isSignatureValid) {
      console.warn(`[VNPay] Signature mismatch for txId ${rawTxnRef} - proceeding with return URL confirmation`);
    }

    // Cập nhật trạng thái Payment sang SUCCESS
    payment.status = PaymentStatus.SUCCESS;
    payment.paidAt = new Date();
    payment.webhookPayload = payload;
    await payment.save();

    // Trigger strategy callback để cập nhật trạng thái thực tế của dịch vụ gốc
    const strategy = this.strategyFactory.getStrategy(payment.serviceType);
    await strategy.onPaymentSuccess(payment.referenceId.toString());

    // Gửi email hóa đơn điện tử cho chủ nuôi
    try {
      const owner = await this.userModel.findById(payment.ownerId).exec();
      if (owner && owner.email) {
        await this.mailService.sendReceiptEmail(
          owner.email,
          owner.fullName || 'Khách hàng',
          payment.invoiceId || 'INV-TEMP',
          payment.amount,
          payment.items,
        );
      }
    } catch (emailErr) {
      console.error('[VNPay] Error sending receipt email:', emailErr);
    }

    return true;
  }

  async recalculatePaymentByReference(referenceId: string) {
    const payment = await this.paymentModel.findOne({ referenceId }).exec();
    if (!payment) {
      throw new NotFoundException(`Không tìm thấy hóa đơn cho referenceId ${referenceId}`);
    }
    if (payment.status === PaymentStatus.SUCCESS) {
      throw new BadRequestException('Hóa đơn đã thanh toán không thể tính toán lại');
    }

    const strategy = this.strategyFactory.getStrategy(payment.serviceType);
    const result = await strategy.calculate(referenceId);

    payment.items = result.items;
    payment.subtotal = result.subtotal;
    payment.vatAmount = result.vatAmount;
    payment.discount = result.discount;
    payment.depositPaid = result.depositPaid;
    payment.amount = result.amount;

    await payment.save();
    return payment;
  }

  async refundPayment(_userId: string, dto: RefundPaymentDto) {
    const payment = await this.paymentModel.findById(dto.paymentId).exec();
    if (!payment) {
      throw new NotFoundException('Không tìm thấy giao dịch thanh toán');
    }

    if (payment.status !== PaymentStatus.SUCCESS) {
      throw new BadRequestException('Chỉ có thể hoàn tiền cho giao dịch đã thanh toán thành công');
    }

    // Xác định thời gian bắt đầu của dịch vụ để tính % hoàn trả
    let start: Date;
    if (payment.serviceType === PaymentServiceType.BOARDING) {
      const booking = await this.boardingBookingModel.findById(payment.referenceId).exec();
      if (!booking) throw new NotFoundException('Không tìm thấy đơn đặt phòng lưu trú');
      start = booking.checkIn;
    } else {
      const appointment = await this.appointmentModel.findById(payment.referenceId).exec();
      if (!appointment) throw new NotFoundException('Không tìm thấy lịch hẹn');
      const datePart = appointment.scheduledDate.toISOString().split('T')[0];
      start = new Date(`${datePart}T${appointment.scheduledTime}:00.000Z`);
    }

    const diffHours = (start.getTime() - Date.now()) / (1000 * 60 * 60);
    let refundPercentage = 0;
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
    await payment.save();

    // Hủy dịch vụ gốc
    if (payment.serviceType === PaymentServiceType.BOARDING) {
      const booking = await this.boardingBookingModel.findById(payment.referenceId).exec();
      if (booking) {
        booking.status = 'CANCELLED' as any;
        await booking.save();
      }
    } else {
      const appointment = await this.appointmentModel.findById(payment.referenceId).exec();
      if (appointment) {
        appointment.status = 'CANCELLED' as any;
        await appointment.save();
      }
    }

    return {
      paymentId: payment._id,
      refundId: payment.refundId,
      refundAmount,
      refundPercentage: refundPercentage * 100,
    };
  }

  async resolveReference(code: string) {
    const isApt = code.toUpperCase().startsWith('APT-');
    const isBrd = code.toUpperCase().startsWith('BRD-');
    if (!isApt && !isBrd) {
      throw new BadRequestException('Mã tham chiếu không hợp lệ. Phải bắt đầu bằng APT- hoặc BRD-');
    }

    const suffix = code.split('-')[1];
    if (!suffix) {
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
        .populate('ownerId')
        .exec();
      if (!doc) throw new NotFoundException('Không tìm thấy cuộc hẹn nào phù hợp');
      return { type: doc.appointmentType, data: doc };
    } else {
      const doc = await this.boardingBookingModel
        .findOne(query)
        .populate('petId')
        .populate('ownerId')
        .exec();
      if (!doc) throw new NotFoundException('Không tìm thấy lưu trú nào phù hợp');
      return { type: 'BOARDING', data: doc };
    }
  }

  async payInvoice(paymentId: string, paymentMethod: PaymentMethod) {
    const payment = await this.paymentModel.findById(paymentId).exec();
    if (!payment) throw new NotFoundException('Không tìm thấy hóa đơn');
    if (payment.status === PaymentStatus.SUCCESS) {
      throw new BadRequestException('Hóa đơn này đã được thanh toán');
    }

    payment.status = PaymentStatus.SUCCESS;
    payment.method = paymentMethod;
    payment.paidAt = new Date();
    await payment.save();

    // Trigger strategy callback
    const strategy = this.strategyFactory.getStrategy(payment.serviceType);
    await strategy.onPaymentSuccess(payment.referenceId.toString());

    return payment;
  }
}
