import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

export interface CreateVnpayUrlParams {
  orderId: string;
  amount: number;
  orderInfo: string;
  ipAddr: string;
  bankCode?: string;
}

@Injectable()
export class VnpayService {
  private readonly logger = new Logger(VnpayService.name);

  constructor(private configService: ConfigService) {}

  isConfigured() {
    if (!this.getCredentials()) return false;
    try {
      const endpoint = new URL(this.configService.get('VNPAY_URL') || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html');
      const callback = new URL(this.configService.get('VNPAY_RETURN_URL') || '');
      const storefront = this.storefrontUrl();
      return endpoint.protocol === 'https:' && !endpoint.username && !endpoint.password &&
        /^https?:$/.test(callback.protocol) && !callback.username && !callback.password &&
        (this.configService.get('NODE_ENV') !== 'production' || (callback.protocol === 'https:' && storefront !== null));
    } catch {
      return false;
    }
  }

  storefrontUrl() {
    try {
      const production = this.configService.get('NODE_ENV') === 'production';
      const raw = this.configService.get<string>('NEXT_PUBLIC_APP_URL') || (production ? '' : 'http://localhost:3000');
      const url = new URL(raw);
      return !url.username && !url.password && (url.protocol === 'https:' || (!production && url.protocol === 'http:')) ? url : null;
    } catch {
      return null;
    }
  }

  private sortObject(obj: Record<string, any>) {
    const sorted: Record<string, any> = {};
    const keys = Object.keys(obj).sort();
    for (const key of keys) {
      sorted[key] = encodeURIComponent(obj[key]).replace(/%20/g, '+');
    }
    return sorted;
  }

  createPaymentUrl(params: CreateVnpayUrlParams): string {
    const credentials = this.getCredentials();
    if (!credentials || !this.isConfigured()) throw new ServiceUnavailableException('VNPAY chưa được cấu hình');
    const { tmnCode, secretKey } = credentials;
    const vnpUrl = this.configService.get<string>('VNPAY_URL') || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';
    const returnUrl = this.configService.get<string>('VNPAY_RETURN_URL');
    if (!returnUrl) throw new ServiceUnavailableException('VNPAY chưa được cấu hình');

    const date = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const createDate =
      date.getUTCFullYear().toString() +
      ('0' + (date.getUTCMonth() + 1)).slice(-2) +
      ('0' + date.getUTCDate()).slice(-2) +
      ('0' + date.getUTCHours()).slice(-2) +
      ('0' + date.getUTCMinutes()).slice(-2) +
      ('0' + date.getUTCSeconds()).slice(-2);

    let vnpParams: Record<string, any> = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: tmnCode,
      vnp_Locale: 'vn',
      vnp_CurrCode: 'VND',
      vnp_TxnRef: params.orderId,
      vnp_OrderInfo: params.orderInfo,
      vnp_OrderType: 'other',
      vnp_Amount: params.amount * 100, // VNPAY multiplies amount by 100
      vnp_ReturnUrl: returnUrl,
      vnp_IpAddr: params.ipAddr || '127.0.0.1',
      vnp_CreateDate: createDate,
    };

    if (params.bankCode) {
      vnpParams.vnp_BankCode = params.bankCode;
    }

    vnpParams = this.sortObject(vnpParams);

    const signData = Object.entries(vnpParams)
      .map(([k, v]) => `${k}=${v}`)
      .join('&');
    const hmac = crypto.createHmac('sha512', secretKey);
    const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

    vnpParams['vnp_SecureHash'] = signed;
    const finalUrl = `${vnpUrl}?${Object.entries(vnpParams)
      .map(([k, v]) => `${k}=${v}`)
      .join('&')}`;

    this.logger.log(`Created VNPAY payment URL for order ${params.orderId}`);
    return finalUrl;
  }

  verifyReturnUrl(query: Record<string, unknown>) {
    const credentials = this.getCredentials();
    const secureHash = query.vnp_SecureHash;
    const orderId = typeof query.vnp_TxnRef === 'string' ? query.vnp_TxnRef : '';
    const transactionNo = typeof query.vnp_TransactionNo === 'string' ? query.vnp_TransactionNo : '';
    const amount = Number(query.vnp_Amount) / 100;
    const invalid = { isValidHash: false, isSuccess: false, orderId, amount, transactionNo };
    if (!credentials || !orderId || query.vnp_TmnCode !== credentials.tmnCode ||
        typeof secureHash !== 'string' || !/^[a-fA-F0-9]{128}$/.test(secureHash)) return invalid;

    const filteredParams: Record<string, string> = {};
    for (const [key, value] of Object.entries(query)) {
      if (!key.startsWith('vnp_') || key === 'vnp_SecureHash' || key === 'vnp_SecureHashType') continue;
      if (typeof value !== 'string') return invalid;
      filteredParams[key] = value;
    }
    const signData = Object.entries(this.sortObject(filteredParams)).map(([key, value]) => `${key}=${value}`).join('&');
    const expected = crypto.createHmac('sha512', credentials.secretKey).update(signData).digest();
    const isValidHash = crypto.timingSafeEqual(expected, Buffer.from(secureHash, 'hex'));
    const isSuccess = isValidHash && query.vnp_ResponseCode === '00' && query.vnp_TransactionStatus === '00';
    return { isValidHash, isSuccess, orderId, amount, transactionNo };
  }

  private getCredentials() {
    const tmnCode = this.configService.get<string>('VNPAY_TMN_CODE');
    const secretKey = this.configService.get<string>('VNPAY_HASH_SECRET');
    if (!tmnCode || !secretKey || tmnCode === 'DEMO2026' || secretKey === 'DEMOHASHSECRETKEY2026XYZ') return null;
    return { tmnCode, secretKey };
  }
}
