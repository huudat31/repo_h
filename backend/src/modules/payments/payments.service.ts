import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OrderStatus, PaymentProvider, PaymentStatus, Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import { SessionUser } from '../auth/auth.guards';
import { normalizePhone } from '../orders/phone';
import { PrismaService } from '../prisma/prisma.service';
import { MomoService } from './momo.service';
import { VnpayService } from './vnpay.service';

const BANK_CODES: [RegExp, string][] = [
  [/vietcombank|\bvcb\b/i, 'VCB'],
  [/techcombank|\btcb\b/i, 'TCB'],
  [/vietinbank|\bicb\b/i, 'ICB'],
  [/\bbidv\b/i, 'BIDV'],
  [/\bmb\b|mbbank|quân đội/i, 'MB'],
  [/\bacb\b/i, 'ACB'],
  [/vpbank|\bvpb\b/i, 'VPB'],
  [/tpbank|\btpb\b/i, 'TPB'],
  [/sacombank|\bstb\b/i, 'STB'],
  [/agribank|\bvba\b/i, 'VBA'],
  [/vib\b/i, 'VIB'],
  [/hdbank|\bhdb\b/i, 'HDB'],
  [/ocb\b/i, 'OCB'],
  [/msb\b/i, 'MSB'],
  [/shb\b/i, 'SHB'],
];

function resolveBankCode(bankName: string, explicitCode?: string): string {
  const clean = explicitCode?.trim().toUpperCase();
  if (clean && /^[A-Z0-9]{2,12}$/.test(clean)) return clean;
  for (const [pattern, code] of BANK_CODES) {
    if (pattern.test(bankName)) return code;
  }
  return 'VCB';
}

@Injectable()
export class PaymentsService {
  constructor(
    private prisma: PrismaService,
    private vnpayService: VnpayService,
    private momoService: MomoService,
    private config: ConfigService,
  ) {}

  private configuredBank() {
    const bankName = this.config.get<string>('BANK_TRANSFER_BANK_NAME')?.trim();
    const accountNumber = this.config.get<string>('BANK_TRANSFER_ACCOUNT_NUMBER')?.trim();
    const accountName = this.config.get<string>('BANK_TRANSFER_ACCOUNT_NAME')?.trim();
    const bankCode = bankName ? resolveBankCode(bankName, this.config.get<string>('BANK_TRANSFER_BANK_CODE')) : '';
    const paymentTimeoutMinutes = Math.max(5, Number(this.config.get<string>('ORDER_PAYMENT_TIMEOUT_MINUTES')) || 30);
    return bankName && accountNumber && accountName
      ? { bankName, bankCode, accountNumber, accountName, paymentTimeoutMinutes }
      : null;
  }

  methods() {
    return { methods: [
      { provider: PaymentProvider.COD, available: true },
      { provider: PaymentProvider.BANK_TRANSFER, available: Boolean(this.configuredBank()) },
      { provider: PaymentProvider.MOMO, available: this.momoService.isConfigured() },
      { provider: PaymentProvider.VNPAY, available: this.vnpayService.isConfigured() },
    ] };
  }

  assertAvailable(provider: PaymentProvider) {
    if (!this.methods().methods.some((method) => method.provider === provider && method.available)) {
      throw new BadRequestException('Phương thức thanh toán này hiện chưa sẵn sàng');
    }
  }

  bankDetails() {
    const bank = this.configuredBank();
    if (!bank) throw new ServiceUnavailableException('Kênh chuyển khoản chưa sẵn sàng');
    return bank;
  }

  async createPaymentUrl(orderId: string, provider: PaymentProvider, ipAddr: string, user?: SessionUser, phone?: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    const authorized = order && ((user && order.userId === user.id) || (
      !order.userId && normalizePhone(phone).length >= 9 && normalizePhone(phone) === normalizePhone(order.recipientPhone)
    ));
    if (!authorized) throw new NotFoundException('Không tìm thấy đơn hàng');
    if (order.paymentProvider !== provider || order.status === OrderStatus.CANCELLED ||
        order.paymentStatus === PaymentStatus.SUCCESS || order.paymentStatus === PaymentStatus.REFUNDED) {
      throw new ConflictException('Phương thức hoặc trạng thái đơn không cho phép thanh toán');
    }
    if (provider === PaymentProvider.BANK_TRANSFER) return { ...this.bankDetails(), orderId, orderCode: order.orderCode, provider };
    const orderInfo = `Thanh toan don hang ${order.orderCode} tai TechStore`;
    const params = { orderId, orderInfo, orderCode: order.orderCode, amount: order.finalAmount };
    let paymentUrl: string;
    if (provider === PaymentProvider.VNPAY) {
      paymentUrl = this.vnpayService.createPaymentUrl({ ...params, ipAddr });
    } else if (provider === PaymentProvider.MOMO) {
      paymentUrl = await this.momoService.createPaymentUrl(params);
    } else {
      throw new BadRequestException('Phương thức này không có liên kết thanh toán');
    }
    return { orderId, orderCode: order.orderCode, provider, paymentUrl };
  }

  async getVnpayReturn(query: Record<string, unknown>) {
    const result = this.vnpayService.verifyReturnUrl(query);
    if (!result.isValidHash || !isUUID(result.orderId)) return null;
    const order = await this.prisma.order.findUnique({
      where: { id: result.orderId }, select: { orderCode: true, paymentProvider: true, finalAmount: true, paymentStatus: true },
    });
    if (!order || order.paymentProvider !== PaymentProvider.VNPAY || order.finalAmount !== result.amount) return null;
    return { orderCode: order.orderCode, paymentStatus: order.paymentStatus };
  }

  async handleVnpayIpn(query: Record<string, unknown>) {
    const result = this.vnpayService.verifyReturnUrl(query);
    if (!result.isValidHash) return { RspCode: '97', Message: 'Invalid signature' };
    const accepted = await this.recordGatewayPayment(
      result.orderId, PaymentProvider.VNPAY, result.amount, result.transactionNo, result.isSuccess,
      String(query.vnp_ResponseCode ?? ''),
    );
    if (accepted === 'missing') return { RspCode: '01', Message: 'Order not found' };
    if (accepted === 'amount') return { RspCode: '04', Message: 'Invalid amount' };
    if (accepted === 'recorded') return { RspCode: '02', Message: 'Already confirmed' };
    return { RspCode: '00', Message: 'Confirmed' };
  }

  async handleMomoIpn(body: Record<string, unknown>) {
    if (!this.momoService.verifyIpnSignature(body)) throw new BadRequestException('Chữ ký thanh toán không hợp lệ');
    const code = Number(body.resultCode);
    if ([1000, 7000, 7002, 9000].includes(code)) {
      const order = await this.prisma.order.findUnique({ where: { id: String(body.orderId) } });
      if (!order || order.paymentProvider !== PaymentProvider.MOMO) throw new NotFoundException('Không tìm thấy đơn thanh toán');
      if (order.finalAmount !== Number(body.amount)) throw new BadRequestException('Dữ liệu thanh toán không khớp');
      return;
    }
    const success = code === 0;
    const outcome = await this.recordGatewayPayment(
      String(body.orderId), PaymentProvider.MOMO, Number(body.amount),
      success ? String(body.transId ?? '') : String(body.requestId ?? ''), success, String(body.resultCode),
    );
    if (outcome === 'missing') throw new NotFoundException('Không tìm thấy đơn thanh toán');
    if (outcome === 'amount') throw new BadRequestException('Dữ liệu thanh toán không khớp');
  }

  private async recordGatewayPayment(orderId: string, provider: PaymentProvider, amount: number, transactionNo: string, success: boolean, responseCode: string) {
    if (!isUUID(orderId)) return 'missing';
    if (!Number.isSafeInteger(amount) || amount <= 0 || !transactionNo || transactionNo.length > 150) return 'amount';
    const status = success ? PaymentStatus.SUCCESS : PaymentStatus.FAILED;
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const order = await tx.order.findUnique({ where: { id: orderId } });
          if (!order || order.paymentProvider !== provider) return 'missing';
          if (order.finalAmount !== amount) return 'amount';
          const prior = await tx.paymentTransaction.findFirst({ where: { provider, transactionNo, status } });
          if (prior) return prior.orderId === orderId ? 'recorded' : 'amount';
          if (order.paymentStatus === PaymentStatus.SUCCESS || order.paymentStatus === PaymentStatus.REFUNDED) return 'recorded';
          await tx.paymentTransaction.create({ data: { orderId, provider, transactionNo, amount, status, responseCode } });
          // Auto-confirm pending online orders once gateway capture succeeds; late captures stay visible for reconciliation.
          const shouldAutoConfirm = status === PaymentStatus.SUCCESS && order.status === OrderStatus.PENDING;
          await tx.order.update({
            where: { id: orderId },
            data: {
              paymentStatus: status,
              ...(shouldAutoConfirm
                ? {
                    status: OrderStatus.CONFIRMED,
                    statusEvents: {
                      create: {
                        status: OrderStatus.CONFIRMED,
                        note: `Đã xác nhận thanh toán ${provider} · Mã GD: ${transactionNo}`,
                      },
                    },
                  }
                : {}),
            },
          });
          return 'updated';
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2034' || attempt >= 2) throw error;
      }
    }
  }
}
