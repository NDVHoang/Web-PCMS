import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  UseGuards,
  Request,
  BadRequestException,
  Query,
  Param,
  Ip,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiHeader,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/schemas/user.schema';
import { PaymentsService } from './payments.service';
import { CreateCheckoutSessionDto } from './dto/create-checkout.dto';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { RefundPaymentDto } from './dto/refund-payment.dto';

@ApiTags('M6 - Finance & Inventory - Payments')
@Controller('api/v1/payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Lấy danh sách hóa đơn của tôi (Staff/Admin thấy tất cả)' })
  @ApiResponse({ status: 200, description: 'Lấy danh sách thành công' })
  async getMyPayments(@Request() req: any) {
    // Nếu là STAFF hoặc ADMIN thì lấy tất cả, nếu là OWNER thì lấy của tôi
    const data = await this.paymentsService.findAllMyPayments(req.user.userId, req.user.role);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('invoices')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Lập hóa đơn thanh toán cho dịch vụ' })
  @ApiResponse({ status: 201, description: 'Lập hóa đơn thành công' })
  async createInvoice(@Request() req: any, @Body() dto: CreateInvoiceDto) {
    const payment = await this.paymentsService.createInvoice(req.user, dto);
    return {
      success: true,
      data: payment,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('checkout-sessions')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Khởi tạo phiên thanh toán trực tuyến' })
  @ApiHeader({ name: 'X-Idempotency-Key', required: true })
  @ApiResponse({ status: 201, description: 'Trả về checkoutUrl' })
  async createCheckoutSession(@Request() req: any, @Body() dto: CreateCheckoutSessionDto, @Ip() ipAddress: string) {
    const idempotencyKey = req.headers['x-idempotency-key'] as string;
    if (!idempotencyKey) {
      throw new BadRequestException('Thiếu X-Idempotency-Key trong header');
    }
    const checkoutUrl = await this.paymentsService.createCheckoutSession(
      req.user,
      dto,
      idempotencyKey,
      ipAddress,
    );
    return {
      success: true,
      data: { checkoutUrl },
      timestamp: new Date().toISOString(),
    };
  }

  @Get('vnpay/ipn/:token')
  @ApiOperation({ summary: 'Nhận thông báo IPN từ VNPay sandbox' })
  async handleVNPayIpn(@Param('token') token: string, @Query() query: Record<string, unknown>) {
    let code = '99';
    try {
      code = await this.paymentsService.handleWebhook(token, query);
    } catch {
      // VNPay retries the callback for transient errors.
    }
    const messages: Record<string, string> = {
      '00': 'Confirm Success', '01': 'Order not found', '02': 'Order already confirmed',
      '04': 'Invalid amount', '97': 'Invalid signature', '99': 'Unknown error',
    };
    return { RspCode: code, Message: messages[code] };
  }

  @Get('checkout-sessions/:txId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER, UserRole.STAFF, UserRole.ADMIN)
  async getCheckoutStatus(@Request() req: any, @Param('txId') txId: string) {
    return { success: true, data: await this.paymentsService.getCheckoutStatus(txId, req.user) };
  }

  @Post('refund')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Ghi nhận hoàn tiền nội bộ cho dịch vụ hủy' })
  @ApiResponse({ status: 200, description: 'Hoàn tiền thành công' })
  async refundPayment(@Request() req: any, @Body() dto: RefundPaymentDto) {
    const result = await this.paymentsService.refundPayment(req.user, dto);
    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch('recalculate/:referenceId')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Cập nhật lại hóa đơn (Thường dùng sau khi check-out sớm có hoàn tiền)' })
  @ApiResponse({ status: 200, description: 'Cập nhật thành công' })
  async recalculatePayment(@Param('referenceId') referenceId: string) {
    const result = await this.paymentsService.recalculatePaymentByReference(referenceId);
    return {
      success: true,
      data: result,
      message: 'Cập nhật hóa đơn thành công',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('resolve-reference')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Tìm kiếm dịch vụ gốc qua mã tham chiếu ngắn (APT-..., BRD-...)' })
  @ApiQuery({ name: 'code', required: true, description: 'Ví dụ: APT-8A2F' })
  @ApiResponse({ status: 200, description: 'Tìm thấy thông tin dịch vụ' })
  async resolveReference(@Query('code') code: string) {
    if (!code) throw new BadRequestException('Vui lòng cung cấp mã code');
    const result = await this.paymentsService.resolveReference(code);
    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch(':id/pay')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Xác nhận thu tiền mặt / chuyển khoản tại quầy' })
  @ApiBody({ schema: { properties: { paymentMethod: { type: 'string', example: 'CASH' } } } })
  @ApiResponse({ status: 200, description: 'Thanh toán thành công' })
  async payInvoice(@Request() req: any, @Param('id') id: string, @Body('paymentMethod') paymentMethod: any) {
    if (!paymentMethod) throw new BadRequestException('Thiếu paymentMethod');
    const result = await this.paymentsService.payInvoice(req.user, id, paymentMethod);
    return {
      success: true,
      data: result,
      message: 'Thanh toán thành công',
      timestamp: new Date().toISOString(),
    };
  }
}
