import { Controller, Post, Body, UseGuards, BadRequestException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { StaffGuard } from '../auth/auth.guards';
import { ShippingService } from './shipping.service';
import { ShippingCarrier } from '@prisma/client';

@ApiTags('shipping')
@Controller('shipping')
export class ShippingController {
  constructor(private shippingService: ShippingService) {}

  @Post('calculate-fee')
  async calculateFee(
    @Body('carrier') carrier: ShippingCarrier,
    @Body('provinceName') provinceName: string,
    @Body('districtName') districtName: string,
    @Body('districtId') districtId?: number,
    @Body('wardCode') wardCode?: string,
    @Body('weightInGrams') weightInGrams?: number,
  ) {
    this.checkCarrier(carrier);
    return this.shippingService.calculateFee({
      carrier,
      provinceName,
      districtName,
      districtId,
      wardCode,
      weightInGrams,
    });
  }

  @Post('create-order')
  @UseGuards(StaffGuard)
  async createShippingOrder(
    @Body('orderId') orderId: string,
    @Body('carrier') carrier: ShippingCarrier,
  ) {
    this.checkCarrier(carrier);
    return this.shippingService.createShippingForOrder(orderId, carrier);
  }

  private checkCarrier(carrier: ShippingCarrier) {
    if (carrier !== ShippingCarrier.GHN && carrier !== ShippingCarrier.GHTK) {
      throw new BadRequestException('Đơn vị vận chuyển không hợp lệ');
    }
  }
}
