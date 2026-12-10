import { Body, Controller, Get, HttpCode, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentProvider } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Response } from 'express';
import { OptionalJwtGuard, SessionRequest } from '../auth/auth.guards';
import { PaymentsService } from './payments.service';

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

@Controller('payments')
export class PaymentsController {
  constructor(private paymentsService: PaymentsService, private config: ConfigService) {}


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
    const order = await this.paymentsService.getVnpayReturn(query);
    const url = new URL('/checkout/success', this.config.get('NEXT_PUBLIC_APP_URL', 'http://localhost:3000'));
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
