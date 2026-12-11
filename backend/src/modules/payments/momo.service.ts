import { BadGatewayException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import axios from 'axios';
import { isUUID } from 'class-validator';

export interface CreateMomoParams {
  orderId: string;
  orderCode: string;
  amount: number;
  orderInfo: string;
}

const ipnFields = [
  'amount', 'extraData', 'message', 'orderId', 'orderInfo', 'orderType', 'partnerCode',
  'payType', 'requestId', 'responseTime', 'resultCode', 'transId',
];

@Injectable()
export class MomoService {
  private readonly logger = new Logger(MomoService.name);

  constructor(private configService: ConfigService) {}

  isConfigured() {
    if (!this.getCredentials()) return false;
    try {
      const endpoint = new URL(this.configService.get('MOMO_ENDPOINT') || 'https://test-payment.momo.vn/v2/gateway/api/create');
      const redirect = new URL(this.configService.get('MOMO_REDIRECT_URL') || '');
      const ipn = new URL(this.configService.get('MOMO_IPN_URL') || '');
      return endpoint.protocol === 'https:' && !endpoint.username && !endpoint.password &&
        /^https?:$/.test(redirect.protocol) && !redirect.username && !redirect.password &&
        (this.configService.get('NODE_ENV') !== 'production' || redirect.protocol === 'https:') &&
        ipn.protocol === 'https:' && !ipn.username && !ipn.password;
    } catch {
      return false;
    }
  }

  async createPaymentUrl(params: CreateMomoParams): Promise<string> {
    const credentials = this.getCredentials();
    const redirect = this.configService.get<string>('MOMO_REDIRECT_URL');
    const ipnUrl = this.configService.get<string>('MOMO_IPN_URL');
    if (!credentials || !redirect || !ipnUrl || !this.isConfigured()) {
      throw new ServiceUnavailableException('Ví điện tử chưa được cấu hình');
    }
    const { partnerCode, accessKey, secretKey } = credentials;
    const redirectUrl = new URL(redirect);
    redirectUrl.searchParams.set('orderCode', params.orderCode);
    const endpoint = this.configService.get<string>('MOMO_ENDPOINT') || 'https://test-payment.momo.vn/v2/gateway/api/create';
    const { orderId, orderInfo, amount } = params;
    const requestId = orderId;
    const requestType = 'captureWallet';
    const extraData = '';
    const rawSignature = `accessKey=${accessKey}&amount=${amount}&extraData=${extraData}&ipnUrl=${ipnUrl}&orderId=${orderId}&orderInfo=${orderInfo}&partnerCode=${partnerCode}&redirectUrl=${redirectUrl.toString()}&requestId=${requestId}&requestType=${requestType}`;
    const signature = createHmac('sha256', secretKey).update(rawSignature).digest('hex');
    try {
      const { data } = await axios.post<{ resultCode: number; payUrl?: string }>(endpoint, {
        partnerCode, requestId, amount, orderId, orderInfo, redirectUrl: redirectUrl.toString(),
        ipnUrl, lang: 'vi', requestType, autoCapture: true, extraData, signature,
      }, { timeout: 30_000, maxRedirects: 0 });
      if (data?.resultCode === 0 && data.payUrl && new URL(data.payUrl).protocol === 'https:') return data.payUrl;
      const code = Number.isInteger(data?.resultCode) ? data.resultCode : 'unknown';
      this.logger.warn(`MoMo không cấp liên kết thanh toán. Mã phản hồi: ${code}`);
    } catch (error) {
      this.logger.warn(`Yêu cầu MoMo thất bại: ${axios.isAxiosError(error) ? error.code : 'invalid-response'}`);
    }
    throw new BadGatewayException('MoMo chưa tạo được liên kết thanh toán. Vui lòng thử lại');
  }

  verifyIpnSignature(body: Record<string, unknown>): boolean {
    const credentials = this.getCredentials();
    if (!credentials || !body || body.partnerCode !== credentials.partnerCode || (typeof body.orderId !== 'string' || !isUUID(body.orderId) || body.orderId !== body.requestId) ||
        typeof body.signature !== 'string' || !/^[a-fA-F0-9]{64}$/.test(body.signature) ||
        !ipnFields.every((key) => typeof body[key] === 'string' || typeof body[key] === 'number') ||
        !/^\d+$/.test(String(body.resultCode))) return false;
    const source = [`accessKey=${credentials.accessKey}`, ...ipnFields.map((key) => `${key}=${body[key]}`)].join('&');
    const expected = createHmac('sha256', credentials.secretKey).update(source).digest();
    return timingSafeEqual(expected, Buffer.from(body.signature, 'hex'));
  }

  private getCredentials() {
    const partnerCode = this.configService.get<string>('MOMO_PARTNER_CODE');
    const accessKey = this.configService.get<string>('MOMO_ACCESS_KEY');
    const secretKey = this.configService.get<string>('MOMO_SECRET_KEY');
    if (!partnerCode || !accessKey || !secretKey || [partnerCode, accessKey, secretKey].some((key) => key.includes('_DEMO'))) return null;
    return { partnerCode, accessKey, secretKey };
  }
}
