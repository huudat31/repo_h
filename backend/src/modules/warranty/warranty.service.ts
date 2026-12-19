import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma, ReturnStatus, WarrantyRequestStatus } from '@prisma/client';
import { isUUID } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';

const DAY_MS = 24 * 60 * 60 * 1000;

export function warrantyEndDate(start: Date, months: number) {
  const expiry = new Date(start);
  const day = expiry.getUTCDate();
  expiry.setUTCDate(1);
  expiry.setUTCMonth(expiry.getUTCMonth() + months);
  const endOfMonth = new Date(expiry);
  endOfMonth.setUTCMonth(endOfMonth.getUTCMonth() + 1, 0);
  expiry.setUTCDate(Math.min(day, endOfMonth.getUTCDate()));
  return expiry;
}

@Injectable()
export class WarrantyService {
  constructor(private prisma: PrismaService) {}

  async lookup(keyword: string) {
    if (typeof keyword !== 'string' || keyword.trim().length < 5 || keyword.length > 100) {
      throw new NotFoundException('Vui lòng cung cấp Số điện thoại hoặc Mã Serial sản phẩm');
    }

    const clean = keyword.trim();

    // Query either by customerPhone or by serialNumber
    const records = await this.prisma.warrantyRecord.findMany({
      where: {
        OR: [
          { customerPhone: clean },
          { serialNumber: { equals: clean, mode: 'insensitive' } },
        ],
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            images: true,
            warrantyMonths: true,
            specs: true,
          },
        },
      },
      orderBy: { startDate: 'desc' },
      take: 25,
    });

    if (!records || records.length === 0) {
      throw new NotFoundException('Không tìm thấy hồ sơ bảo hành điện tử');
    }

    const now = Date.now();
    return records.map((record) => {
      const isExpired = now >= record.endDate.getTime() || record.status === 'EXPIRED';
      const isPending = now < record.startDate.getTime();
      const daysRemaining = Math.max(
        0,
        isExpired ? 0 : Math.ceil((record.endDate.getTime() - now) / DAY_MS),
      );

      return {
        id: record.id,
        serialNumber: record.customerPhone === clean && record.serialNumber.toLowerCase() !== clean.toLowerCase()
          ? `••••${record.serialNumber.slice(-4)}` : record.serialNumber,
        startDate: record.startDate,
        endDate: record.endDate,
        status: record.status,
        product: record.product,
        isExpired,
        daysRemaining,
        statusText: isExpired ? 'ĐÃ HẾT HẠN' : isPending ? 'CHƯA BẮT ĐẦU' : 'CÒN HIỆU LỰC',
      };
    });
  }

  async requests(userId?: string) {
    const result = await this.prisma.warrantyRequest.findMany({
      where: userId ? { userId } : {},
      include: { orderItem: { select: { productName: true, order: { select: { orderCode: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return result.map(({ orderItem, ...row }) => ({
      ...row,
      productName: orderItem.productName,
      orderCode: orderItem.order.orderCode,
    }));
  }

  async createRequest(userId: string, body: { orderItemId?: string; message?: string }) {
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!isUUID(body.orderItemId) || message.length < 5 || message.length > 2000) {
      throw new BadRequestException('Chọn sản phẩm và mô tả vấn đề từ 5 đến 2.000 ký tự');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const item = await tx.orderItem.findFirst({
          where: {
            id: body.orderItemId,
            order: { userId, status: OrderStatus.COMPLETED, NOT: { returnRequest: { is: { status: ReturnStatus.APPROVED } } } },
          },
          select: {
            id: true, orderId: true, productId: true, productName: true, warrantyMonths: true,
            product: { select: { warrantyMonths: true } },
            order: { select: { completedAt: true } },
          },
        });
        if (!item) throw new NotFoundException('Không tìm thấy sản phẩm đã giao trong đơn của bạn');

        const now = new Date();
        const records = item.productId ? await tx.warrantyRecord.findMany({
          where: { orderId: item.orderId, productId: item.productId },
          select: { startDate: true, endDate: true, status: true },
        }) : [];
        const months = item.warrantyMonths ?? item.product?.warrantyMonths ?? 0;
        const start = item.order.completedAt;
        const covered = records.length > 0
          ? records.some((record) => record.status !== 'EXPIRED' && record.startDate <= now && now < record.endDate)
          : start && start <= now && months > 0 && now < warrantyEndDate(start, months);
        if (!covered) throw new ConflictException('Sản phẩm không còn trong thời hạn bảo hành');

        const request = await tx.warrantyRequest.create({ data: { userId, orderItemId: item.id, message } });
        return { ...request, productName: item.productName };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Sản phẩm này đã có yêu cầu bảo hành');
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Đơn hàng vừa thay đổi, vui lòng thử lại');
      }
      throw error;
    }
  }

  async respond(id: string, body: { status?: string; response?: string }, actor?: { id: string; email?: string; ip?: string }) {
    const response = typeof body.response === 'string' ? body.response.trim() : '';
    const status = body.status;
    if ((!response || response.length > 2000) ||
        (status !== WarrantyRequestStatus.IN_PROGRESS && status !== WarrantyRequestStatus.RESOLVED)) {
      throw new BadRequestException('Chọn trạng thái và nhập phản hồi từ 1 đến 2.000 ký tự');
    }
    const existing = await this.prisma.warrantyRequest.findUnique({
      where: { id },
      select: {
        id: true,
        orderItem: { select: { productName: true, order: { select: { orderCode: true } } } },
      },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy yêu cầu bảo hành');
    await this.prisma.warrantyRequest.update({ where: { id }, data: { status, response } });
    if (actor) {
      const orderCode = existing.orderItem?.order?.orderCode ?? id;
      const productName = existing.orderItem?.productName ?? '';
      await this.prisma.adminAuditLog.create({
        data: {
          actorId: actor.id,
          actorEmail: actor.email ?? actor.id,
          action: 'RESPOND',
          resource: 'warranty',
          resourceId: id,
          summary: `Phản hồi bảo hành đơn ${orderCode}${productName ? ` (${productName})` : ''} → ${status}`.slice(0, 300),
          metadata: { orderCode, productName, status } as Prisma.InputJsonValue,
          ip: actor.ip?.slice(0, 64) ?? null,
        },
      }).catch(() => undefined);
    }
    return { saved: true };
  }

  async listRecords(search?: string) {
    const clean = typeof search === 'string' ? search.trim().slice(0, 100) : '';
    return this.prisma.warrantyRecord.findMany({
      where: clean
        ? {
            OR: [
              { serialNumber: { contains: clean, mode: 'insensitive' } },
              { customerPhone: { contains: clean } },
              { customerName: { contains: clean, mode: 'insensitive' } },
              { product: { name: { contains: clean, mode: 'insensitive' } } },
            ],
          }
        : undefined,
      include: { product: { select: { id: true, name: true, sku: true, warrantyMonths: true } } },
      orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
      take: 100,
    });
  }

  async createRecord(
    body: {
      serialNumber?: string;
      productId?: string;
      customerName?: string;
      customerPhone?: string;
      orderId?: string | null;
      startDate?: string;
      endDate?: string;
      warrantyMonths?: number;
      status?: string;
    },
    actor?: { id: string; email?: string; ip?: string },
  ) {
    const serialNumber = typeof body.serialNumber === 'string' ? body.serialNumber.trim().toUpperCase() : '';
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
    const status = body.status && ['ACTIVE', 'REPAIRING', 'EXPIRED'].includes(body.status) ? body.status : 'ACTIVE';
    if (!serialNumber || serialNumber.length < 4 || serialNumber.length > 64) {
      throw new BadRequestException('Mã serial phải từ 4 đến 64 ký tự');
    }
    if (!isUUID(body.productId)) {
      throw new BadRequestException('Chọn sản phẩm hợp lệ cho phiếu bảo hành');
    }
    if (customerName.length < 2 || customerPhone.length < 8) {
      throw new BadRequestException('Nhập tên và số điện thoại khách hàng hợp lệ');
    }
    const product = await this.prisma.product.findUnique({
      where: { id: body.productId },
      select: { id: true, name: true, warrantyMonths: true },
    });
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm');

    const startDate = body.startDate ? new Date(body.startDate) : new Date();
    if (Number.isNaN(startDate.getTime())) throw new BadRequestException('Ngày bắt đầu không hợp lệ');
    const months = Number.isInteger(body.warrantyMonths) && body.warrantyMonths! > 0
      ? body.warrantyMonths!
      : Math.max(1, product.warrantyMonths || 12);
    const endDate = body.endDate ? new Date(body.endDate) : warrantyEndDate(startDate, months);
    if (Number.isNaN(endDate.getTime()) || endDate <= startDate) {
      throw new BadRequestException('Ngày hết hạn bảo hành phải sau ngày bắt đầu');
    }

    try {
      const created = await this.prisma.warrantyRecord.create({
        data: {
          serialNumber,
          productId: product.id,
          orderId: body.orderId && isUUID(body.orderId) ? body.orderId : null,
          customerName,
          customerPhone,
          startDate,
          endDate,
          status,
        },
        include: { product: { select: { id: true, name: true, sku: true, warrantyMonths: true } } },
      });
      if (actor) {
        await this.prisma.adminAuditLog.create({
          data: {
            actorId: actor.id,
            actorEmail: actor.email ?? actor.id,
            action: 'CREATE',
            resource: 'warranty',
            resourceId: created.id,
            summary: `Cấp phiếu bảo hành ${created.serialNumber} cho ${product.name} (${customerName})`.slice(0, 300),
            ip: actor.ip?.slice(0, 64) ?? null,
          },
        }).catch(() => undefined);
      }
      return created;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Mã serial bảo hành này đã tồn tại');
      }
      throw error;
    }
  }

  async updateRecord(
    id: string,
    body: {
      serialNumber?: string;
      customerName?: string;
      customerPhone?: string;
      endDate?: string;
      status?: string;
    },
    actor?: { id: string; email?: string; ip?: string },
  ) {
    const existing = await this.prisma.warrantyRecord.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy phiếu bảo hành');

    const serialNumber = typeof body.serialNumber === 'string' && body.serialNumber.trim()
      ? body.serialNumber.trim().toUpperCase()
      : existing.serialNumber;
    const customerName = typeof body.customerName === 'string' && body.customerName.trim()
      ? body.customerName.trim()
      : existing.customerName;
    const customerPhone = typeof body.customerPhone === 'string' && body.customerPhone.trim()
      ? body.customerPhone.trim()
      : existing.customerPhone;
    const status = body.status && ['ACTIVE', 'REPAIRING', 'EXPIRED'].includes(body.status)
      ? body.status
      : existing.status;
    const endDate = body.endDate ? new Date(body.endDate) : existing.endDate;
    if (Number.isNaN(endDate.getTime()) || endDate <= existing.startDate) {
      throw new BadRequestException('Ngày hết hạn bảo hành phải sau ngày bắt đầu');
    }

    try {
      const updated = await this.prisma.warrantyRecord.update({
        where: { id },
        data: { serialNumber, customerName, customerPhone, endDate, status },
        include: { product: { select: { id: true, name: true, sku: true, warrantyMonths: true } } },
      });
      if (actor) {
        await this.prisma.adminAuditLog.create({
          data: {
            actorId: actor.id,
            actorEmail: actor.email ?? actor.id,
            action: 'UPDATE',
            resource: 'warranty',
            resourceId: id,
            summary: `Cập nhật phiếu bảo hành ${updated.serialNumber} → ${updated.status}`.slice(0, 300),
            ip: actor.ip?.slice(0, 64) ?? null,
          },
        }).catch(() => undefined);
      }
      return updated;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Mã serial bảo hành này đã tồn tại');
      }
      throw error;
    }
  }
}
