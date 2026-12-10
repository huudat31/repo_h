import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { OptionalJwtGuard, SessionRequest, StaffGuard } from '../auth/auth.guards';
import {
  CreateOrderDto, PaymentReferenceDto, RequestOrderDecisionDto, ReturnDecisionDto, StaffOrdersQuery, UpdateOrderStatusDto,
} from './orders.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('quote')
  quote(@Body() dto: CreateOrderDto) {
    return this.ordersService.quote(dto);
  }

  @UseGuards(OptionalJwtGuard)
  @Post()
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
  findByCode(@Param('code') code: string, @Query('phone') phone: string, @Req() req: SessionRequest) {
    return this.ordersService.findByCode(code, phone, req.user);
  }

  @UseGuards(StaffGuard)
  @Patch(':id/status')
  updateStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateOrderStatusDto, @Req() req: SessionRequest) {
    return this.ordersService.updateStatus(id, dto.status, req.user!.id, dto.note);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post(':id/cancel')
  cancel(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RequestOrderDecisionDto, @Req() req: SessionRequest) {
    return this.ordersService.cancel(id, req.user!.id, dto.reason);
  }

  @UseGuards(AuthGuard('jwt'))
  @Post(':id/return')
  createReturn(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RequestOrderDecisionDto, @Req() req: SessionRequest) {
    return this.ordersService.requestReturn(id, req.user!.id, dto.reason);
  }

  @UseGuards(StaffGuard)
  @Patch(':id/return')
  decideReturn(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReturnDecisionDto, @Req() req: SessionRequest) {
    return this.ordersService.decideReturn(id, req.user!.id, dto);
  }

  @UseGuards(StaffGuard)
  @Post(':id/confirm-payment')
  confirmPayment(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PaymentReferenceDto, @Req() req: SessionRequest) {
    return this.ordersService.confirmPayment(id, req.user!.id, dto.reference);
  }

  @UseGuards(StaffGuard)
  @Post(':id/confirm-refund')
  confirmRefund(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PaymentReferenceDto, @Req() req: SessionRequest) {
    return this.ordersService.confirmRefund(id, req.user!.id, dto.reference);
  }
}
