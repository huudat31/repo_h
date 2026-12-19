import { Body, Controller, Get, HttpCode, Post, Query, Req, Res, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PaymentProvider } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Response } from 'express';
import { OptionalJwtGuard, SessionRequest } from '../auth/auth.guards';
import { PaymentsService } from './payments.service';
import { VnpayService } from './vnpay.service';

class CreatePaymentUrlDto {

  @IsUUID()
  orderId: string;

  @IsEnum(PaymentProvider)
  provider: PaymentProvider;

  @IsOptional()
  @IsString()
  @MaxLength(24)
  phone?: string;
}

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private paymentsService: PaymentsService, private vnpayService: VnpayService) {}

  @Get('methods')
  methods() {
    return this.paymentsService.methods();
  }

  @Get('bank-details')
  bankDetails() {
    return this.paymentsService.bankDetails();
  }


  @UseGuards(OptionalJwtGuard)

  @Post('create-url')
  createUrl(@Body() dto: CreatePaymentUrlDto, @Req() req: SessionRequest) {
    return this.paymentsService.createPaymentUrl(dto.orderId, dto.provider, req.ip || '127.0.0.1', req.user, dto.phone);
  }


  @Get('vnpay/return')
  async vnpayReturn(@Query() query: Record<string, unknown>, @Res() res: Response) {
    const storefront = this.vnpayService.storefrontUrl();
    if (!storefront) throw new ServiceUnavailableException('Chưa cấu hình đường dẫn trở về cửa hàng');
    const order = await this.paymentsService.getVnpayReturn(query);
    const url = new URL('/checkout/success', storefront);
    if (order) url.searchParams.set('orderCode', order.orderCode);
    url.searchParams.set('status', order?.paymentStatus === 'SUCCESS' ? 'success' : 'pending');
    return res.redirect(url.toString());
  }


  @Get('vnpay/ipn')
  vnpayIpn(@Query() query: Record<string, unknown>) {
    return this.paymentsService.handleVnpayIpn(query);
  }


  @HttpCode(204)

  @Post('momo/ipn')
  momoIpn(@Body() body: Record<string, unknown>) {
    return this.paymentsService.handleMomoIpn(body);
  }
}
