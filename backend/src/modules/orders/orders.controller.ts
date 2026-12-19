import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags } from '@nestjs/swagger';
import { OptionalJwtGuard, SessionRequest, StaffGuard } from '../auth/auth.guards';
import {
  CreateOrderDto, GuestCancelOrderDto, PaymentReferenceDto, RequestOrderDecisionDto, ReturnDecisionDto, StaffOrdersQuery, UpdateOrderStatusDto,
} from './orders.dto';
import { OrdersService } from './orders.service';
import { normalizePhone } from './phone';
import { RateLimit } from '../security/rate-limit';

@ApiTags('orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @UseGuards(OptionalJwtGuard)
  @Post('quote')
  @RateLimit({ name: 'checkout-quote', addressLimit: 360, subject: (request) => normalizePhone(request.body?.recipientPhone), subjectLimit: 60, windowMs: 60_000 })
  quote(@Body() dto: CreateOrderDto, @Req() req: SessionRequest) {
    return this.ordersService.quote(dto, req.user);
  }

  @UseGuards(OptionalJwtGuard)
  @Post()
  @RateLimit({ name: 'checkout-create', addressLimit: 180, subject: (request) => normalizePhone(request.body?.recipientPhone), subjectLimit: 12, windowMs: 60_000 })
  create(@Body() dto: CreateOrderDto, @Req() req: SessionRequest, @Headers('idempotency-key') key?: string) {
    return this.ordersService.createOrder(dto, req.user, key);
  }

  @UseGuards(StaffGuard)
  @Get()
  list(@Query() query: StaffOrdersQuery) {
    return this.ordersService.list(query);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('mine')
  mine(@Req() req: SessionRequest) {
    return this.ordersService.findByUser(req.user!.id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('user/:userId')
  findByUser(@Param('userId', ParseUUIDPipe) userId: string, @Req() req: SessionRequest) {
    return this.ordersService.findByUser(userId, req.user);
  }

  @UseGuards(OptionalJwtGuard)
  @Get(':code')
  @RateLimit({ name: 'order-lookup', addressLimit: 180, subject: (request) => request.params.code, subjectLimit: 10, windowMs: 60_000 })
  findByCode(@Param('code') code: string, @Query('phone') phone: string, @Req() req: SessionRequest) {
    return this.ordersService.findByCode(code, phone, req.user);
  }

  @UseGuards(StaffGuard)
  @Patch(':id/status')
  async updateStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateOrderStatusDto, @Req() req: SessionRequest) {
    const result = await this.ordersService.updateStatus(id, dto.status, req.user!.id, dto.note);
    await this.audit(
      req,
      'STATUS',
      id,
      `Đổi trạng thái đơn ${result.orderCode} → ${dto.status}${dto.note ? ` (${dto.note})` : ''}`,
      { orderCode: result.orderCode, status: dto.status, note: dto.note ?? null },
    );
    return result;
  }

  @UseGuards(AuthGuard('jwt'))
  @Post(':id/cancel')
  cancel(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RequestOrderDecisionDto, @Req() req: SessionRequest) {
    return this.ordersService.cancel(id, req.user!.id, dto.reason);
  }

  @Post(':code/cancel-guest')
  @RateLimit({ name: 'guest-order-cancel', addressLimit: 30, subject: (request) => request.params.code, subjectLimit: 5, windowMs: 60_000 })
  cancelGuest(@Param('code') code: string, @Body() dto: GuestCancelOrderDto) {
    return this.ordersService.cancelGuest(code, dto.phone, dto.reason);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post(':id/return')
  createReturn(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RequestOrderDecisionDto, @Req() req: SessionRequest) {
    return this.ordersService.requestReturn(id, req.user!.id, dto.reason);
  }

  @UseGuards(StaffGuard)
  @Patch(':id/return')
  async decideReturn(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReturnDecisionDto, @Req() req: SessionRequest) {
    const result = await this.ordersService.decideReturn(id, req.user!.id, dto);
    const verb = dto.status === 'APPROVED' ? 'Duyệt' : 'Từ chối';
    const restockLabel = dto.status === 'APPROVED' && dto.restock ? ' (hoàn tồn kho)' : '';
    const orderRef = (result as { orderCode?: string }).orderCode ?? id;
    await this.audit(
      req,
      'RETURN',
      id,
      `${verb} đổi trả đơn ${orderRef}${restockLabel}${dto.note ? ` — ${dto.note}` : ''}`,
      { orderCode: (result as { orderCode?: string }).orderCode ?? null, status: dto.status, restock: Boolean(dto.restock), note: dto.note ?? null },
    );
    return result;
  }

  @UseGuards(StaffGuard)
  @Post(':id/confirm-payment')
  async confirmPayment(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PaymentReferenceDto, @Req() req: SessionRequest) {
    const result = await this.ordersService.confirmPayment(id, req.user!.id, dto.reference);
    await this.audit(
      req,
      'CONFIRM_PAYMENT',
      id,
      `Xác nhận thanh toán đơn ${result.orderCode} (${result.paymentProvider})${dto.reference ? ` · Mã: ${dto.reference}` : ''}`,
      { orderCode: result.orderCode, paymentProvider: result.paymentProvider, reference: dto.reference ?? null },
    );
    return result;
  }

  @UseGuards(StaffGuard)
  @Post(':id/confirm-refund')
  async confirmRefund(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PaymentReferenceDto, @Req() req: SessionRequest) {
    const result = await this.ordersService.confirmRefund(id, req.user!.id, dto.reference);
    await this.audit(
      req,
      'CONFIRM_REFUND',
      id,
      `Xác nhận hoàn tiền đơn ${result.orderCode}${dto.reference ? ` · Mã: ${dto.reference}` : ''}`,
      { orderCode: result.orderCode, reference: dto.reference ?? null },
    );
    return result;
  }

  private async audit(
    req: SessionRequest,
    action: string,
    resourceId: string,
    summary: string,
    metadata?: Record<string, unknown>,
  ) {
    if (!req.user) return;
    await this.ordersService.logAudit(
      { id: req.user.id, email: req.user.email },
      { action, resourceId, summary, metadata, ip: req.ip },
    );
  }
}
