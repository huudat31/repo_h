import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

export interface GhnCalculateFeeDto {
  fromDistrictId?: number;
  toDistrictId: number;
  toWardCode: string;
  weightInGrams: number;
  insuranceValue?: number;
}

@Injectable()
export class GhnService {
  private readonly logger = new Logger(GhnService.name);

  constructor(private configService: ConfigService) {}

  private getClient() {
    const baseURL = this.configService.get<string>('GHN_API_URL', 'https://dev-online-gateway.ghn.vn/shiip/public-api');
    const token = this.configService.get<string>('GHN_API_TOKEN', 'DEMO_GHN_TOKEN');
    const shopId = this.configService.get<string>('GHN_SHOP_ID', '123456');

    return axios.create({
      baseURL,
      timeout: 5000,
      maxRedirects: 0,
      headers: {
        Token: token,
        ShopId: shopId,
        'Content-Type': 'application/json',
      },
    });
  }

  async calculateFee(dto: GhnCalculateFeeDto): Promise<number> {
    try {
      const client = this.getClient();
      const response = await client.post('/v2/shipping-order/fee', {
        service_type_id: 2, // Chuẩn
        from_district_id: dto.fromDistrictId || 1442, // Default Q1, TP HCM
        to_district_id: dto.toDistrictId,
        to_ward_code: dto.toWardCode,
        height: 10,
        length: 20,
        width: 15,
        weight: dto.weightInGrams || 500,
        insurance_value: dto.insuranceValue || 0,
      });

      if (response.data?.code === 200) {
        return response.data.data.total;
      }
      return 35000; // Fallback standard rate
    } catch {
      this.logger.warn('Đang dùng phí dự kiến cho GHN.');
      return 35000; // Fallback VND
    }
  }

  async createShippingOrder(orderData: any): Promise<{ trackingCode: string; expectedDelivery: Date; fee: number }> {
    const token = this.configService.get<string>('GHN_API_TOKEN');
    if (!token || token === 'DEMO_GHN_TOKEN' || token.startsWith('your_')) {
      throw new ServiceUnavailableException('Chưa cấu hình tài khoản vận chuyển GHN');
    }
    try {
      const client = this.getClient();
      const response = await client.post('/v2/shipping-order/create', {
        payment_type_id: 2, // Người nhận trả phí hoặc Shop trả
        note: orderData.notes || 'Hàng công nghệ giá trị cao, xin nhẹ tay',
        required_note: 'KHONGCHOXEMHANG',
        to_name: orderData.recipientName,
        to_phone: orderData.recipientPhone,
        to_address: orderData.shippingAddress.detailAddress,
        to_ward_code: orderData.shippingAddress.wardCode,
        to_district_id: orderData.shippingAddress.districtId,
        weight: 1000,
        length: 25,
        width: 20,
        height: 10,
        service_type_id: 2,
        items: orderData.items.map((i: any) => ({
          name: i.productName,
          code: i.sku,
          quantity: i.quantity,
          price: i.price,
        })),
      });

      if (response.data?.code === 200) {
        return {
          trackingCode: response.data.data.order_code,
          expectedDelivery: new Date(response.data.data.expected_delivery_time),
          fee: response.data.data.total_fee,
        };
      }
    } catch {
      this.logger.warn('GHN không phản hồi khi tạo vận đơn');
    }
    throw new ServiceUnavailableException('Chưa tạo được vận đơn GHN. Kiểm tra kết quả tại đơn vị vận chuyển trước khi thử lại.');
  }
}
