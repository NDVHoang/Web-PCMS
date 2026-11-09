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
import { HandleWebhookDto } from './dto/handle-webhook.dto';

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
    const payment = await this.paymentsService.createInvoice(req.user.userId, dto);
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
  async createCheckoutSession(@Request() req: any, @Body() dto: CreateCheckoutSessionDto) {
    const idempotencyKey = req.headers['x-idempotency-key'] as string;
    if (!idempotencyKey) {
      throw new BadRequestException('Thiếu X-Idempotency-Key trong header');
    }
    const checkoutUrl = await this.paymentsService.createCheckoutSession(
      req.user.userId,
      dto,
      idempotencyKey,
    );
    return {
      success: true,
      data: { checkoutUrl },
      timestamp: new Date().toISOString(),
    };
  }

  @Post('webhook')
  @ApiOperation({ summary: 'Nhận Webhook từ cổng thanh toán (POST)' })
  @ApiBody({ type: HandleWebhookDto, required: false })
  @ApiResponse({ status: 201, description: 'Xử lý thành công' })
  async handleWebhookPost(@Body() body: any) {
    return this.processWebhook(body);
  }

  @Get('webhook')
  @ApiOperation({ summary: 'Nhận Webhook từ cổng thanh toán (GET cho VNPay IPN)' })
  @ApiQuery({ type: HandleWebhookDto, required: false })
  @ApiResponse({ status: 200, description: 'Xử lý thành công' })
  async handleWebhookGet(@Query() query: any) {
    return this.processWebhook(query);
  }

  private async processWebhook(payload: any) {
    try {
      await this.paymentsService.handleWebhook(payload);
      return { RspCode: '00', Message: 'Confirm Success', success: true };
    } catch (error: any) {
      return { RspCode: '99', Message: 'Unknown error', success: false };
    }
  }

  @Post('refund')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Yêu cầu hoàn trả tiền cho dịch vụ đã hủy' })
  @ApiResponse({ status: 200, description: 'Hoàn tiền thành công' })
  async refundPayment(@Request() req: any, @Body() dto: RefundPaymentDto) {
    const result = await this.paymentsService.refundPayment(req.user.userId, dto);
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
  @Roles(UserRole.OWNER, UserRole.STAFF, UserRole.ADMIN)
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
  @Roles(UserRole.OWNER, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Xác nhận thu tiền mặt / chuyển khoản tại quầy' })
  @ApiBody({ schema: { properties: { paymentMethod: { type: 'string', example: 'CASH' } } } })
  @ApiResponse({ status: 200, description: 'Thanh toán thành công' })
  async payInvoice(@Request() req: any, @Body('paymentMethod') paymentMethod: any) {
    // extract id from request params
    const id = req.params.id;
    if (!paymentMethod) throw new BadRequestException('Thiếu paymentMethod');
    const result = await this.paymentsService.payInvoice(id, paymentMethod);
    return {
      success: true,
      data: result,
      message: 'Thanh toán thành công',
      timestamp: new Date().toISOString(),
    };
  }
}
