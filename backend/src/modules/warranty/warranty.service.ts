import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma, ReturnStatus, WarrantyRequestStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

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
    });

    if (!records || records.length === 0) {
      throw new NotFoundException('Không tìm thấy hồ sơ bảo hành điện tử');
    }

    return records.map((record) => {
      const isExpired = new Date() > record.endDate;
      const daysRemaining = Math.max(
        0,
        Math.ceil((record.endDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)),
      );

      return {
        id: record.id,
        serialNumber: record.serialNumber,
        startDate: record.startDate,
        endDate: record.endDate,
        status: record.status,
        product: record.product,
        isExpired,
        daysRemaining,
        statusText: isExpired ? 'ĐÃ HẾT HẠN' : 'CÒN HIỆU LỰC',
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
    if (typeof body.orderItemId !== 'string' || message.length < 5 || message.length > 2000) {
      throw new BadRequestException('Chọn sản phẩm và mô tả vấn đề từ 5 đến 2.000 ký tự');
    }

    const item = await this.prisma.orderItem.findFirst({
      where: {
        id: body.orderItemId,
        order: { userId, status: OrderStatus.COMPLETED, NOT: { returnRequest: { is: { status: ReturnStatus.APPROVED } } } },
      },
      select: { id: true, productName: true },
    });
    if (!item) throw new NotFoundException('Không tìm thấy sản phẩm đã giao trong đơn của bạn');

    try {
      const request = await this.prisma.warrantyRequest.create({ data: { userId, orderItemId: item.id, message } });
      return { ...request, productName: item.productName };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Sản phẩm này đã có yêu cầu bảo hành');
      }
      throw error;
    }
  }

  async respond(id: string, body: { status?: string; response?: string }) {
    const response = typeof body.response === 'string' ? body.response.trim() : '';
    const status = body.status;
    if ((!response || response.length > 2000) ||
        (status !== WarrantyRequestStatus.IN_PROGRESS && status !== WarrantyRequestStatus.RESOLVED)) {
      throw new BadRequestException('Chọn trạng thái và nhập phản hồi từ 1 đến 2.000 ký tự');
    }
    const updated = await this.prisma.warrantyRequest.updateMany({ where: { id }, data: { status, response } });
    if (!updated.count) throw new NotFoundException('Không tìm thấy yêu cầu bảo hành');
    return { saved: true };
  }
}
