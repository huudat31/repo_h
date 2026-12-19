import { Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from '../products/products.service';

type FavoriteActor = { user: { id: string; role?: Role } };

@ApiTags('favorites')
@UseGuards(AuthGuard('jwt'))
@Controller('favorites')
export class FavoritesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
  ) {}

  @Get()
  async list(@Req() request: FavoriteActor) {
    if (request.user.role && request.user.role !== Role.CUSTOMER) return [];
    const rows = await this.prisma.favorite.findMany({
      where: { userId: request.user.id, product: { isPublished: true } },
      orderBy: { createdAt: 'desc' },
      select: { productId: true },
    });
    return this.products.findCardsByIds(rows.map((row) => row.productId));
  }

  @Post(':productId')
  async add(@Req() request: FavoriteActor, @Param('productId') productId: string) {
    if (request.user.role && request.user.role !== Role.CUSTOMER) {
      throw new ForbiddenException('Tài khoản quản trị / nhân viên không sử dụng danh sách yêu thích khách hàng.');
    }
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
  async remove(@Req() request: FavoriteActor, @Param('productId') productId: string) {
    if (request.user.role && request.user.role !== Role.CUSTOMER) {
      throw new ForbiddenException('Tài khoản quản trị / nhân viên không sử dụng danh sách yêu thích khách hàng.');
    }
    await this.prisma.favorite.deleteMany({ where: { userId: request.user.id, productId } });
    return { saved: false };
  }
}
