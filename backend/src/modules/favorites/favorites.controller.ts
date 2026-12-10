import { Controller, Delete, Get, NotFoundException, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from '../prisma/prisma.service';

@UseGuards(AuthGuard('jwt'))
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Req() request: { user: { id: string } }) {
    const rows = await this.prisma.favorite.findMany({
      where: { userId: request.user.id, product: { isPublished: true } },
      orderBy: { createdAt: 'desc' },
      include: { product: { include: { brand: true, category: true } } },
    });
    return rows.map(({ product }) => product);
  }

  @Post(':productId')
  async add(@Req() request: { user: { id: string } }, @Param('productId') productId: string) {
    const userId = request.user.id;
    const product = await this.prisma.product.findFirst({
      where: { id: productId, isPublished: true },
      select: { id: true },
    });
    if (!product) throw new NotFoundException('Sản phẩm không tồn tại');
    await this.prisma.favorite.upsert({
      where: { userId_productId: { userId, productId } },
      create: { userId, productId },
      update: {},
    });
    return { saved: true };
  }

  @Delete(':productId')
  async remove(@Req() request: { user: { id: string } }, @Param('productId') productId: string) {
    await this.prisma.favorite.deleteMany({ where: { userId: request.user.id, productId } });
    return { saved: false };
  }
}
