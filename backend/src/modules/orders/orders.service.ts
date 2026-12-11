import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { OrderStatus, PaymentProvider, PaymentStatus, Prisma, ReturnStatus, Role, StockMovementKind } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { isUUID } from 'class-validator';
import { SessionUser } from '../auth/auth.guards';
import { MailService } from '../notifications/mail.service';
import { PaymentsService } from '../payments/payments.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto, OrderLineDto, ReturnDecisionDto, StaffOrdersQuery } from './orders.dto';
import { normalizePhone } from './phone';

const orderDetails = {
  items: true,
  statusEvents: { orderBy: { createdAt: 'asc' } },
  returnRequest: true,
} as const satisfies Prisma.OrderInclude;

const transitions: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPING', 'CANCELLED'],
  SHIPPING: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};
const SHIPPING_FEE = 30_000;
const incompleteStatuses: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING'];
const payableCodStatuses: OrderStatus[] = ['SHIPPING', 'COMPLETED'];

type StockLine = { productId: string | null; variantId: string | null; quantity: number; flashSaleId?: string | null };

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private prisma: PrismaService,
    private mailService: MailService,
    private payments: PaymentsService,
  ) {}

  quote(dto: CreateOrderDto) {
    this.payments.assertAvailable(dto.paymentProvider);
    return this.inTransaction((tx) => this.calculateOrder(tx, dto, false));
  }

  async createOrder(dto: CreateOrderDto, user?: SessionUser, headerKey?: string) {
    const phone = normalizePhone(dto.recipientPhone);
    if (phone.length < 9 || phone.length > 15) throw new BadRequestException('Số điện thoại không hợp lệ');
    if (headerKey && !isUUID(headerKey)) throw new BadRequestException('Mã gửi lại đơn không hợp lệ');
    if (headerKey && dto.idempotencyKey && headerKey !== dto.idempotencyKey) {
      throw new BadRequestException('Hai mã gửi lại đơn không khớp');
    }
    const requestKey = headerKey || dto.idempotencyKey;
    const idempotencyKey = requestKey
      ? createHash('sha256').update(`${user?.id || phone}:${requestKey}`).digest('hex')
      : undefined;

    try {
      const result = await this.inTransaction(async (tx) => {
        if (idempotencyKey) {
          const prior = await tx.order.findUnique({ where: { idempotencyKey }, include: orderDetails });
          if (prior) return { order: prior, created: false };
        }

        this.payments.assertAvailable(dto.paymentProvider);
        const { items, ...totals } = await this.calculateOrder(tx, dto, true);
        if (dto.expectedFinalAmount != null && totals.finalAmount !== dto.expectedFinalAmount) {
          throw new ConflictException('Tổng tiền đã thay đổi. Vui lòng kiểm tra lại đơn');
        }
        const order = await tx.order.create({
          data: {
            ...totals,
            orderCode: `ORD-${randomBytes(8).toString('hex').toUpperCase()}`,
            idempotencyKey,
            inventoryAllocated: true,
            userId: user?.id,
            recipientName: dto.recipientName,
            recipientPhone: phone,
            shippingAddress: {
              ...dto.shippingAddress,
              provinceId: dto.shippingAddress.provinceId ?? 0,
              districtId: dto.shippingAddress.districtId ?? 0,
              districtName: dto.shippingAddress.districtName ?? '',
              wardCode: dto.shippingAddress.wardCode ?? '',
            },
            paymentProvider: dto.paymentProvider,
            shippingCarrier: dto.shippingCarrier,
            notes: dto.notes,
            items: { create: items },
            statusEvents: { create: { status: OrderStatus.PENDING, actorId: user?.id } },
          },
          include: orderDetails,
        });
        await tx.stockMovement.createMany({ data: items.map((item) => ({
          orderId: order.id,
          actorId: user?.id,
          productId: item.productId,
          variantId: item.variantId,
          quantity: -item.quantity,
          kind: StockMovementKind.SALE,
        })) });
        return { order, created: true };
      });
      if (result.created && user?.email) {
        void this.mailService.sendOrderConfirmationEmail(result.order, user.email).catch(() => {
          this.logger.warn(`Không gửi được email xác nhận đơn ${result.order.orderCode}`);
        });
      }
      return this.redact(result.order);
    } catch (error) {
      if (idempotencyKey && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const prior = await this.prisma.order.findUnique({ where: { idempotencyKey }, include: orderDetails });
        if (prior) return this.redact(prior);
      }
      throw error;
    }
  }

  async findByCode(code: string, phone: string, user?: SessionUser) {
    if (typeof code !== 'string' || !/^ORD-[A-Z0-9-]{3,40}$/i.test(code.trim())) {
      throw new NotFoundException('Không tìm thấy đơn hàng');
    }
    const order = await this.prisma.order.findUnique({
      where: { orderCode: code.trim().toUpperCase() },
      include: orderDetails,
    });
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
    if (user && (order.userId === user.id || user.role === Role.ADMIN || user.role === Role.STAFF)) {
      return this.redact(order);
    }
    const normalized = normalizePhone(phone);
    if (order.userId || normalized.length < 9 || normalized !== normalizePhone(order.recipientPhone)) {
      throw new NotFoundException('Không tìm thấy đơn hàng');
    }
    return {
      id: order.id,
      orderCode: order.orderCode,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentProvider: order.paymentProvider,
      shippingCarrier: order.shippingCarrier,
      shippingTrackingCode: order.shippingTrackingCode,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      totalAmount: order.totalAmount,
      shippingFee: order.shippingFee,
      discountAmount: order.discountAmount,
      addonAmount: order.addonAmount,
      finalAmount: order.finalAmount,
      items: order.items.map(({ productName, sku, price, quantity }) => ({ productName, sku, price, quantity })),
      statusEvents: order.statusEvents.map(({ status, createdAt }) => ({ status, createdAt })),
    };
  }

  async findByUser(userId: string, requestUser?: SessionUser) {
    if (requestUser && userId !== requestUser.id && requestUser.role !== Role.ADMIN && requestUser.role !== Role.STAFF) {
      throw new ForbiddenException('Bạn không có quyền xem đơn của tài khoản này');
    }
    const orders = await this.prisma.order.findMany({
      where: { userId },
      include: orderDetails,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return orders.map((order) => this.redact(order));
  }

  async list({ status, page, pageSize }: StaffOrdersQuery) {
    const where = { status };
    const [total, orders] = await this.prisma.$transaction([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({ where, include: orderDetails, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    return { items: orders.map((order) => this.redact(order)), total, page, pageSize };
  }

  updateStatus(orderId: string, status: OrderStatus, actorId: string, note?: string) {
    return this.changeStatus(orderId, status, actorId, note, false);
  }

  cancel(orderId: string, userId: string, reason: string) {
    return this.changeStatus(orderId, OrderStatus.CANCELLED, userId, reason, true);
  }

  requestReturn(orderId: string, userId: string, reason: string) {
    return this.inTransaction(async (tx) => {
      const order = await tx.order.findFirst({ where: { id: orderId, userId }, include: { returnRequest: true } });
      if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
      if (order.status !== OrderStatus.COMPLETED) throw new ConflictException('Chỉ đơn đã giao mới có thể yêu cầu đổi trả');
      if (order.returnRequest) return order.returnRequest;
      return tx.orderReturn.upsert({ where: { orderId }, create: { orderId, reason }, update: {} });
    });
  }

  decideReturn(orderId: string, actorId: string, dto: ReturnDecisionDto) {
    return this.inTransaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId }, include: orderDetails });
      if (!order?.returnRequest) throw new NotFoundException('Không tìm thấy yêu cầu đổi trả');
      if (order.returnRequest.status === dto.status) return order.returnRequest;
      if (order.returnRequest.status !== ReturnStatus.REQUESTED) throw new ConflictException('Yêu cầu đã được xử lý');
      if (dto.status === ReturnStatus.APPROVED && dto.restock && order.inventoryAllocated) {
        await this.restock(tx, order.id, order.items, actorId, 'Đổi trả đã kiểm tra', false);
      }
      return tx.orderReturn.update({
        where: { orderId },
        data: { status: dto.status, decisionNote: dto.note },
      });
    });
  }

  confirmPayment(orderId: string, actorId: string, reference?: string) {
    return this.recordManualPayment(orderId, actorId, PaymentStatus.SUCCESS, reference);
  }

  confirmRefund(orderId: string, actorId: string, reference?: string) {
    if (!reference) throw new BadRequestException('Cần mã hoặc nội dung xác nhận hoàn tiền');
    return this.recordManualPayment(orderId, actorId, PaymentStatus.REFUNDED, reference);
  }

  private recordManualPayment(orderId: string, actorId: string, target: PaymentStatus, reference?: string) {
    return this.inTransaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId }, include: orderDetails });
      if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
      if (order.paymentStatus === target) return this.redact(order);
      if (target === PaymentStatus.SUCCESS) {
        if (order.status === OrderStatus.CANCELLED || order.paymentStatus === PaymentStatus.REFUNDED) {
          throw new ConflictException('Đơn này không thể xác nhận thu tiền');
        }
        if (order.paymentProvider === PaymentProvider.COD) {
          if (!payableCodStatuses.includes(order.status)) throw new ConflictException('Đơn COD chưa đến bước thu tiền');
        } else if (order.paymentProvider === PaymentProvider.BANK_TRANSFER) {
          if (!reference) throw new BadRequestException('Cần mã đối soát chuyển khoản');
          const previousReference = await tx.paymentTransaction.findFirst({ where: {
            provider: PaymentProvider.BANK_TRANSFER, status: PaymentStatus.SUCCESS, transactionNo: reference,
          } });
          if (previousReference) throw new ConflictException('Mã đối soát đã dùng cho một đơn hàng');
        } else {
          throw new ConflictException('Đợi xác nhận từ cổng thanh toán');
        }
      } else if (order.paymentStatus !== PaymentStatus.SUCCESS || (
        order.returnRequest?.status !== ReturnStatus.APPROVED &&
        !incompleteStatuses.includes(order.status) && order.status !== OrderStatus.CANCELLED
      )) {
        throw new ConflictException('Đơn hàng chưa đủ điều kiện hoàn tiền');
      }
      await tx.paymentTransaction.create({ data: {
        orderId, provider: order.paymentProvider, status: target, amount: order.finalAmount,
        transactionNo: reference, payload: { actorId, method: 'manual-reconciliation' },
      } });
      return this.redact(await tx.order.update({ where: { id: orderId }, data: { paymentStatus: target }, include: orderDetails }));
    });
  }

  private changeStatus(orderId: string, status: OrderStatus, actorId: string, note: string, ownOnly: boolean) {
    return this.inTransaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId }, include: orderDetails });
      if (!order || (ownOnly && order.userId !== actorId)) throw new NotFoundException('Không tìm thấy đơn hàng');
      if (order.status === status) return this.redact(order);
      if (!transitions[order.status].includes(status) || (ownOnly && order.status !== OrderStatus.PENDING)) {
        throw new ConflictException('Không thể thực hiện thao tác ở trạng thái đơn hiện tại');
      }
      if (status === OrderStatus.CANCELLED) {
        if (order.paymentStatus === PaymentStatus.SUCCESS) throw new ConflictException('Cần xác nhận hoàn tiền trước khi hủy');
        if (order.inventoryAllocated) {
          await this.restock(tx, order.id, order.items, actorId, 'Hủy đơn hàng', true);
          if (order.voucherCode) await tx.voucher.updateMany({ where: { code: order.voucherCode, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
        }
      } else if (order.paymentStatus === PaymentStatus.REFUNDED || (
        order.paymentProvider !== PaymentProvider.COD && order.paymentStatus !== PaymentStatus.SUCCESS
      )) {
        throw new ConflictException('Đơn chưa xác nhận thanh toán hoặc đã hoàn tiền');
      }
      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          status,
          inventoryAllocated: status === OrderStatus.CANCELLED ? false : undefined,
          completedAt: status === OrderStatus.COMPLETED ? new Date() : undefined,
          statusEvents: { create: { status, actorId, note } },
        },
        include: orderDetails,
      });
      return this.redact(updated);
    });
  }

  private async restock(tx: Prisma.TransactionClient, orderId: string, lines: StockLine[], actorId: string, reason: string, releaseSale: boolean) {
    for (const line of lines) {
      if (releaseSale && line.flashSaleId) await tx.flashSale.updateMany({
        where: { id: line.flashSaleId, soldCount: { gte: line.quantity } },
        data: { soldCount: { decrement: line.quantity } },
      });
      if (!line.productId) continue;
      const increment = { stock: { increment: line.quantity } };
      const changed = line.variantId
        ? await tx.productVariant.updateMany({ where: { id: line.variantId, productId: line.productId }, data: increment })
        : await tx.product.updateMany({ where: { id: line.productId }, data: increment });
      if (changed.count) await tx.stockMovement.create({ data: {
        orderId, actorId, productId: line.productId, variantId: line.variantId,
        quantity: line.quantity, kind: StockMovementKind.RESTOCK, reason,
      } });
    }
  }

  private async calculateOrder(tx: Prisma.TransactionClient, dto: CreateOrderDto, allocate: boolean) {
    const now = new Date();
    const grouped = new Map<string, OrderLineDto>();
    for (const line of dto.items) {
      const key = `${line.productId}:${line.variantId || ''}`;
      const count = line.quantity + (grouped.get(key)?.quantity ?? 0);
      if (count > 100) throw new BadRequestException('Số lượng một mặt hàng không được vượt quá 100');
      grouped.set(key, { ...line, quantity: count });
    }
    const products = await tx.product.findMany({
      where: { id: { in: Array.from(grouped.values(), (item) => item.productId) }, isPublished: true },
      include: { variants: true },
    });
    const catalog = new Map(products.map((product) => [product.id, product]));
    const sales = await tx.flashSale.findMany({
      where: { productId: { in: products.map(({ id }) => id) }, isActive: true, startsAt: { lte: now }, endsAt: { gt: now } },
      orderBy: [{ salePrice: 'asc' }, { id: 'asc' }],
    });
    const items = [];
    for (const key of Array.from(grouped.keys()).sort()) {
      const line = grouped.get(key)!;
      const product = catalog.get(line.productId);
      if (!product) throw new NotFoundException('Một sản phẩm không còn được bán');
      const variant = line.variantId ? product.variants.find(({ id }) => id === line.variantId) : undefined;
      if (line.variantId && !variant) throw new BadRequestException('Phiên bản sản phẩm không hợp lệ');
      if (product.variants.length && !variant) throw new BadRequestException(`Chọn phiên bản cho ${product.name}`);
      const stock = variant ?? product;
      if (stock.stock < line.quantity) throw new ConflictException(`${product.name} không còn đủ hàng`);
      const sale = sales.find((entry) => entry.productId === product.id &&
        entry.salePrice < stock.price && (entry.quantityLimit == null || entry.soldCount + line.quantity <= entry.quantityLimit));
      if (allocate) {
        const data = { stock: { decrement: line.quantity } };
        const changed = variant
          ? await tx.productVariant.updateMany({ where: { id: variant.id, productId: product.id, stock: { gte: line.quantity } }, data })
          : await tx.product.updateMany({ where: { id: product.id, isPublished: true, stock: { gte: line.quantity } }, data });
        if (!changed.count) throw new ConflictException(`${product.name} không còn đủ hàng`);
        if (sale) await tx.flashSale.update({ where: { id: sale.id }, data: { soldCount: { increment: line.quantity } } });
      }
      if (sale) sale.soldCount += line.quantity;
      items.push({
        productId: product.id,
        productName: variant ? `${product.name} · ${variant.name}` : product.name,
        variantId: variant?.id,
        flashSaleId: sale?.id,
        quantity: line.quantity,
        sku: stock.sku,
        price: Math.round(sale?.salePrice ?? stock.price),
        warrantyMonths: product.warrantyMonths,
        specs: (variant?.specs ?? product.specs ?? {}) as Prisma.InputJsonValue,
      });
    }
    const totalAmount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const voucherCode = dto.voucherCode?.toUpperCase() || null;
    let discountAmount = 0;
    if (voucherCode) {
      if (items.some((item) => item.flashSaleId)) throw new BadRequestException('Mã giảm giá không áp dụng cùng Flash sale');
      const voucher = await tx.voucher.findUnique({ where: { code: voucherCode } });
      if (!voucher?.isActive || voucher.validFrom > now || voucher.validTo < now || voucher.usedCount >= voucher.usageLimit) {
        throw new BadRequestException('Mã giảm giá không hợp lệ, đã hết hạn hoặc hết lượt');
      }
      if (totalAmount < voucher.minOrderValue) throw new BadRequestException('Giá trị đơn hàng chưa đủ để dùng mã giảm giá');
      const discount = voucher.discountType === 'PERCENT' ? totalAmount * voucher.discountValue / 100 : voucher.discountValue;
      discountAmount = Math.max(0, Math.round(Math.min(discount, voucher.maxDiscount ?? Infinity, totalAmount)));
      if (allocate) await tx.voucher.update({ where: { id: voucher.id }, data: { usedCount: { increment: 1 } } });
    }
    const codes = [...new Set(dto.addonCodes?.map((code) => code.trim().toUpperCase()) ?? [])];
    const addons = await tx.serviceAddon.findMany({ where: { isActive: true, code: { in: codes } } });
    if (addons.length !== codes.length) throw new BadRequestException('Một dịch vụ đi kèm không còn khả dụng');
    const selectedAddons = addons.map(({ name, code, price }) => ({ name, code, price: Math.round(price) }));
    const addonAmount = selectedAddons.reduce((sum, addon) => sum + addon.price, 0);
    return { items, totalAmount, shippingFee: SHIPPING_FEE, discountAmount, addonAmount, selectedAddons, voucherCode,
      finalAmount: totalAmount + SHIPPING_FEE + addonAmount - discountAmount };
  }

  private async inTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.prisma.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2034') throw error;
        if (attempt >= 2) throw new ConflictException('Đơn hàng vừa thay đổi. Vui lòng thử lại');
      }
    }
  }

  private redact<T extends { idempotencyKey: string | null; inventoryAllocated: boolean }>(order: T) {
    const { idempotencyKey, inventoryAllocated, ...result } = order;
    return result;
  }
}
