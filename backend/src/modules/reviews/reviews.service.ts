import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma, ReturnStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateReviewDto {
  productId: string;
  rating: number;
  comment: string;
  images?: string[];
}

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async findByProduct(productId: string, hasImagesOnly: boolean) {
    const reviews = await this.prisma.productReview.findMany({
      where: { productId, ...(hasImagesOnly && { images: { isEmpty: false } }) },
      select: {
        id: true, authorName: true, rating: true, comment: true, images: true,
        isVerified: true, staffReply: true, staffReplyAt: true, createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    const total = reviews.length;
    const avgRating = total ? Number((reviews.reduce((sum, row) => sum + row.rating, 0) / total).toFixed(1)) : 0;
    return { reviews, total, avgRating };
  }

  findByUser(userId: string) {
    return this.prisma.productReview.findMany({
      where: { userId },
      select: {
        id: true,
        productId: true,
        rating: true,
        comment: true,
        images: true,
        staffReply: true,
        staffReplyAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async create(userId: string, dto: CreateReviewDto) {
    const comment = typeof dto.comment === 'string' ? dto.comment.trim() : '';
    if (typeof dto.productId !== 'string' || !Number.isInteger(dto.rating) || dto.rating < 1 || dto.rating > 5 ||
        comment.length < 3 || comment.length > 2000) {
      throw new BadRequestException('Chọn từ 1 đến 5 sao và nhập nhận xét từ 3 đến 2.000 ký tự');
    }
    const images = dto.images ?? [];
    if (!Array.isArray(images) || images.length > 4 || images.some((url) =>
      typeof url !== 'string' || url.length > 500 || !/^https:\/\//i.test(url))) {
      throw new BadRequestException('Chỉ chấp nhận tối đa 4 đường dẫn ảnh HTTPS');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const purchase = await tx.orderItem.findFirst({
          where: {
            productId: dto.productId,
            order: { userId, status: OrderStatus.COMPLETED, NOT: { returnRequest: { is: { status: ReturnStatus.APPROVED } } } },
          },
          select: { id: true },
        });
        if (!purchase) throw new ForbiddenException('Bạn chỉ có thể đánh giá sản phẩm đã nhận');
        const author = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { fullName: true } });
        const prior = await tx.productReview.findFirst({ where: { productId: dto.productId, userId }, select: { id: true } });
        const data = { rating: dto.rating, comment, images, authorName: author.fullName, isVerified: true };
        return prior
          ? tx.productReview.update({ where: { id: prior.id }, data })
          : tx.productReview.create({ data: { ...data, productId: dto.productId, userId } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Đánh giá vừa được cập nhật. Vui lòng thử lại.');
      }
      throw error;
    }
  }

  staffList() {
    return this.prisma.productReview.findMany({
      include: { product: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async reply(id: string, message: unknown, actor?: { id: string; email?: string; ip?: string }) {
    if (typeof message !== 'string' || !message.trim() || message.length > 2000) {
      throw new BadRequestException('Nhập phản hồi từ 1 đến 2.000 ký tự');
    }
    const existing = await this.prisma.productReview.findUnique({
      where: { id },
      select: { id: true, authorName: true, product: { select: { name: true } } },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy đánh giá');
    await this.prisma.productReview.update({
      where: { id },
      data: { staffReply: message.trim(), staffReplyAt: new Date() },
    });
    if (actor) {
      const productName = existing.product?.name ?? '';
      await this.prisma.adminAuditLog.create({
        data: {
          actorId: actor.id,
          actorEmail: actor.email ?? actor.id,
          action: 'REPLY',
          resource: 'review',
          resourceId: id,
          summary: `Trả lời đánh giá của ${existing.authorName}${productName ? ` về ${productName}` : ''}`.slice(0, 300),
          metadata: { authorName: existing.authorName, productName } as Prisma.InputJsonValue,
          ip: actor.ip?.slice(0, 64) ?? null,
        },
      }).catch(() => undefined);
    }
    return { saved: true };
  }
}
