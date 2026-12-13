import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, Prisma, Role } from '@prisma/client';
import { hash } from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { SearchService } from '../search/search.service';
import {
  CategoryCreate,
  CategoryUpdate,
  FlashSaleCreate,
  FlashSaleUpdate,
  InventoryAdjustment,
  ListQuery,
  OrdersQuery,
  ProductCreate,
  ProductUpdate,
  UserCreate,
  UsersQuery,
  UserUpdate,
  VoucherCreate,
  VoucherUpdate,
} from './operations.dto';

const publicUser = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  isActive: true,
  createdAt: true,
} as const;

type LowStockRow = {
  productId: string;
  variantId: string | null;
  name: string;
  sku: string;
  stock: number;
  threshold: number;
};

@Injectable()
export class OperationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly search: SearchService,
  ) {}

  async overview() {
    const [grouped, products, baseUnits, variantUnits, lowStock] = await Promise.all([
      this.prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.product.count({ where: { isPublished: true } }),
      this.prisma.product.aggregate({
        where: { isPublished: true, variants: { none: {} } },
        _sum: { stock: true },
      }),
      this.prisma.productVariant.aggregate({
        where: { product: { isPublished: true } },
        _sum: { stock: true },
      }),
      this.prisma.$queryRaw<LowStockRow[]>`
        SELECT * FROM (
          SELECT p.id AS "productId", NULL::text AS "variantId", p.name, p.sku, p.stock,
                 p."lowStockThreshold" AS threshold
          FROM products p
          WHERE p."isPublished" AND p.stock <= p."lowStockThreshold"
            AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v."productId" = p.id)
          UNION ALL
          SELECT p.id, v.id, p.name || ' · ' || v.name, v.sku, v.stock, p."lowStockThreshold"
          FROM products p JOIN product_variants v ON v."productId" = p.id
          WHERE p."isPublished" AND v.stock <= p."lowStockThreshold"
        ) AS low_stock
        ORDER BY stock ASC, sku ASC LIMIT 20
      `,
    ]);
    const counts = new Map(grouped.map((row) => [row.status, row._count._all]));
    return {
      orders: {
        pending: counts.get(OrderStatus.PENDING) ?? 0,
        confirmed: counts.get(OrderStatus.CONFIRMED) ?? 0,
        processing: counts.get(OrderStatus.PROCESSING) ?? 0,
        shipping: counts.get(OrderStatus.SHIPPING) ?? 0,
        completed: counts.get(OrderStatus.COMPLETED) ?? 0,
        cancelled: counts.get(OrderStatus.CANCELLED) ?? 0,
      },
      inventory: { products, units: (baseUnits._sum.stock ?? 0) + (variantUnits._sum.stock ?? 0) },
      lowStock,
    };
  }

  async orders(query: OrdersQuery) {
    const pagination = this.pagination(query);
    const contains = this.contains(query.search);
    const where: Prisma.OrderWhereInput = {
      status: query.status ?? undefined,
      OR: contains ? [
        { orderCode: contains },
        { recipientName: contains },
        { recipientPhone: contains },
      ] : undefined,
    };
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: { items: true, returnRequest: true, statusEvents: { orderBy: { createdAt: 'asc' } } },
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items, total, page: pagination.page, limit: pagination.limit };
  }

  async inventory(query: ListQuery) {
    const pagination = this.pagination(query);
    const contains = this.contains(query.search);
    const where: Prisma.ProductWhereInput = {
      OR: contains ? [
        { name: contains },
        { sku: contains },
        { variants: { some: { sku: contains } } },
      ] : undefined,
    };
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        include: { variants: { orderBy: { sku: 'asc' } } },
      }),
      this.prisma.product.count({ where }),
    ]);
    return { items, total, page: pagination.page, limit: pagination.limit };
  }

  async adjustInventory(data: InventoryAdjustment, actorId: string) {
    if (data.kind === 'RECEIPT' && !data.quantity) {
      throw new BadRequestException('Số lượng nhập kho phải lớn hơn 0.');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: data.productId },
        select: { id: true, slug: true, sku: true, stock: true, _count: { select: { variants: true } } },
      });
      if (!product) {
        throw new NotFoundException('Không tìm thấy sản phẩm.');
      }
      if (product._count.variants && !data.variantId) {
        throw new BadRequestException('Hãy chọn biến thể cần cập nhật tồn kho.');
      }

      const variant = data.variantId ? await tx.productVariant.findFirst({
        where: { id: data.variantId, productId: product.id },
        select: { id: true, stock: true, sku: true },
      }) : null;
      if (data.variantId && !variant) {
        throw new NotFoundException('Biến thể không thuộc sản phẩm này.');
      }

      const previousStock = variant?.stock ?? product.stock;
      const stock = data.kind === 'COUNT' ? data.quantity : previousStock + data.quantity;
      if (stock > 2147483647) {
        throw new BadRequestException('Số lượng tồn kho vượt giới hạn.');
      }

      const updated = variant
        ? await tx.productVariant.updateMany({ where: { id: variant.id, stock: previousStock }, data: { stock } })
        : await tx.product.updateMany({ where: { id: product.id, stock: previousStock }, data: { stock } });

      if (!updated.count) {
        throw new ConflictException('Tồn kho đã thay đổi. Tải lại trước khi xác nhận.');
      }

      const movement = await tx.stockMovement.create({
        data: {
          productId: product.id,
          variantId: variant?.id,
          quantity: stock - previousStock,
          kind: data.kind,
          reason: data.reason,
          actorId,
        },
      });
      return {
        productId: product.id,
        variantId: variant?.id ?? null,
        slug: product.slug,
        sku: variant?.sku ?? product.sku,
        previousStock,
        stock,
        movement,
      };
    });
    await this.clearCatalogCache(result.slug);
    return result;
  }

  async updateProduct(id: string, data: ProductUpdate) {
    const result = await this.write(() => this.prisma.product.update({
      where: { id },
      data: {
        name: data.name ?? undefined,
        description: data.description,
        price: data.price ?? undefined,
        images: data.images ?? undefined,
        model3dUrl: data.model3dUrl,
        lowStockThreshold: data.lowStockThreshold ?? undefined,
        powerWatts: data.powerWatts,
        isPublished: data.isPublished ?? undefined,
      },
      include: { category: true },
    }));
    await Promise.all([
      result.isPublished ? this.search.indexProduct(result) : this.search.removeProduct(result.id),
      this.clearCatalogCache(result.slug),
    ]);
    return result;
  }

  async createProduct(data: ProductCreate, actorId: string) {
    if (!data.name || data.price == null) throw new BadRequestException('Nhập tên và giá sản phẩm.');
    const variants = data.variants ?? [];
    if (variants.length && data.stock) throw new BadRequestException('Nhập tồn kho theo từng biến thể.');
    const skus = [data.sku, ...variants.map(({ sku }) => sku)];
    if (new Set(skus.map((sku) => sku.toUpperCase())).size !== skus.length) {
      throw new BadRequestException('SKU sản phẩm và biến thể phải khác nhau.');
    }

    const result = await this.write(() => this.prisma.$transaction(async (tx) => {
      const [category, brand, existingProduct, existingVariant] = await Promise.all([
        tx.category.findUnique({ where: { id: data.categoryId }, select: { id: true } }),
        data.brandId ? tx.brand.findUnique({ where: { id: data.brandId }, select: { id: true } }) : null,
        tx.product.findFirst({ where: { sku: { in: skus, mode: 'insensitive' } }, select: { id: true } }),
        tx.productVariant.findFirst({ where: { sku: { in: skus, mode: 'insensitive' } }, select: { id: true } }),
      ]);
      if (!category || (data.brandId && !brand)) throw new BadRequestException('Danh mục hoặc thương hiệu không tồn tại.');
      if (existingProduct || existingVariant) throw new ConflictException('Một SKU đã được sử dụng.');

      const product = await tx.product.create({
        data: {
          name: data.name,
          slug: data.slug,
          sku: data.sku,
          categoryId: data.categoryId,
          brandId: data.brandId ?? undefined,
          description: data.description,
          images: data.images ?? [],
          model3dUrl: data.model3dUrl,
          price: data.price,
          stock: data.stock ?? 0,
          powerWatts: data.powerWatts,
          lowStockThreshold: data.lowStockThreshold ?? undefined,
          warrantyMonths: data.warrantyMonths ?? undefined,
          isPublished: data.isPublished ?? false,
          variants: { create: variants.map(({ name, sku, price, stock }) => ({ name, sku, price, stock: stock ?? 0 })) },
        },
        include: { variants: true, category: true, brand: true },
      });
      const openingStock = product.variants.length ? product.variants : [{ id: null, stock: product.stock }];
      const movements = openingStock.filter(({ stock }) => stock > 0).map(({ id, stock }) => ({
        productId: product.id,
        variantId: id,
        quantity: stock,
        kind: 'RECEIPT' as const,
        reason: 'Tồn đầu kỳ khi tạo sản phẩm',
        actorId,
      }));
      if (movements.length) await tx.stockMovement.createMany({ data: movements });
      return product;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    await Promise.all([
      result.isPublished ? this.search.indexProduct(result) : undefined,
      this.clearCatalogCache(result.slug),
    ]);
    return result;
  }

  stockHistory(productId: string) {
    return this.prisma.stockMovement.findMany({
      where: { productId },
      select: { id: true, variantId: true, quantity: true, kind: true, reason: true, createdAt: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 30,
    });
  }

  async updateVariantPrice(productId: string, variantId: string, price: number) {
    const updated = await this.prisma.productVariant.updateMany({ where: { id: variantId, productId }, data: { price } });
    if (!updated.count) throw new NotFoundException('Biến thể không thuộc sản phẩm này.');
    return { saved: true };
  }

  async users(query: UsersQuery) {
    const pagination = this.pagination(query);
    const contains = this.contains(query.search);
    const where: Prisma.UserWhereInput = {
      role: query.role ?? undefined,
      OR: contains ? [{ fullName: contains }, { email: contains }, { phone: contains }] : undefined,
    };
    const [rawItems, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: publicUser,
      }),
      this.prisma.user.count({ where }),
    ]);

    const userIds = rawItems.map((u) => u.id);
    const stats = userIds.length
      ? await this.prisma.order.groupBy({
          by: ['userId'],
          where: { userId: { in: userIds }, status: { not: OrderStatus.CANCELLED } },
          _count: { _all: true },
          _sum: { finalAmount: true },
        })
      : [];
    const byUser = new Map(
      stats
        .filter((s): s is typeof s & { userId: string } => Boolean(s.userId))
        .map((s) => [s.userId, { orderCount: s._count._all, totalSpent: s._sum.finalAmount ?? 0 }]),
    );

    const items = rawItems.map((item) => ({
      ...item,
      orderCount: byUser.get(item.id)?.orderCount ?? 0,
      totalSpent: byUser.get(item.id)?.totalSpent ?? 0,
    }));

    return { items, total, page: pagination.page, limit: pagination.limit };
  }

  async userOrders(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new NotFoundException('Không tìm thấy người dùng.');
    return this.prisma.order.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 20,
      select: {
        id: true,
        orderCode: true,
        status: true,
        paymentStatus: true,
        paymentProvider: true,
        finalAmount: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    });
  }

  async createUser(data: UserCreate) {
    if (Buffer.byteLength(data.password, 'utf8') > 72) {
      throw new BadRequestException('Mật khẩu vượt quá độ dài được hỗ trợ.');
    }
    const password = await hash(data.password, 12);
    return this.write(() => this.prisma.user.create({
      data: { ...data, password },
      select: publicUser,
    }));
  }

  async updateUser(id: string, data: UserUpdate) {
    return this.write(() => this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id }, select: publicUser });
      if (!target) {
        throw new NotFoundException('Không tìm thấy người dùng.');
      }
      if (target.role === Role.ADMIN) {
        throw new BadRequestException('Màn hình này chỉ quản lý tài khoản khách hàng và nhân viên.');
      }
      const role = data.role ?? target.role;
      const isActive = data.isActive ?? target.isActive;
      if (role === target.role && isActive === target.isActive) {
        return target;
      }
      return tx.user.update({
        where: { id },
        data: { role, isActive, tokenVersion: { increment: 1 } },
        select: publicUser,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
  }

  categories() {
    return this.prisma.category.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }] });
  }

  createCategory(data: CategoryCreate) {
    return this.write(() => this.prisma.category.create({ data }));
  }

  async updateCategory(id: string, data: CategoryUpdate) {
    const category = await this.write(() => this.prisma.$transaction(async (tx) => {
      if (data.parentId) {
        const categories = await tx.category.findMany({ select: { id: true, parentId: true } });
        const parents = new Map(categories.map((row) => [row.id, row.parentId]));
        if (!parents.has(data.parentId)) {
          throw new NotFoundException('Không tìm thấy danh mục cha.');
        }
        const seen = new Set([id]);
        let parentId: string | null = data.parentId;
        while (parentId) {
          if (seen.has(parentId)) {
            throw new BadRequestException('Danh mục cha tạo thành vòng lặp.');
          }
          seen.add(parentId);
          parentId = parents.get(parentId) ?? null;
        }
      }

      return tx.category.update({
        where: { id },
        data: {
          name: data.name ?? undefined,
          slug: data.slug ?? undefined,
          description: data.description,
          parentId: data.parentId,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    await this.clearCatalogCache();
    return category;
  }

  vouchers() {
    return this.prisma.voucher.findMany({ orderBy: [{ validFrom: 'desc' }, { code: 'asc' }] });
  }

  createVoucher(data: VoucherCreate) {
    const validFrom = new Date(data.validFrom);
    const validTo = new Date(data.validTo);
    this.checkVoucher(data.discountType, data.discountValue, validFrom, validTo);
    return this.write(() => this.prisma.voucher.create({
      data: {
        ...data,
        minOrderValue: data.minOrderValue ?? undefined,
        usageLimit: data.usageLimit ?? undefined,
        isActive: data.isActive ?? undefined,
        validFrom,
        validTo,
      },
    }));
  }

  updateVoucher(id: string, data: VoucherUpdate) {
    return this.write(() => this.prisma.$transaction(async (tx) => {
      const voucher = await tx.voucher.findUnique({ where: { id } });
      if (!voucher) {
        throw new NotFoundException('Không tìm thấy mã giảm giá.');
      }
      const validFrom = data.validFrom ? new Date(data.validFrom) : voucher.validFrom;
      const validTo = data.validTo ? new Date(data.validTo) : voucher.validTo;
      const discountType = data.discountType ?? voucher.discountType;
      const discountValue = data.discountValue ?? voucher.discountValue;
      const usageLimit = data.usageLimit ?? voucher.usageLimit;

      this.checkVoucher(discountType, discountValue, validFrom, validTo);
      if (usageLimit < voucher.usedCount) {
        throw new BadRequestException('Giới hạn lượt dùng phải từ số lượt đã sử dụng trở lên.');
      }
      return tx.voucher.update({
        where: { id },
        data: {
          code: data.code ?? undefined,
          title: data.title ?? undefined,
          minOrderValue: data.minOrderValue ?? undefined,
          maxDiscount: data.maxDiscount,
          isActive: data.isActive ?? undefined,
          validFrom,
          validTo,
          discountType,
          discountValue,
          usageLimit,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
  }

  async flashSales() {
    return this.prisma.flashSale.findMany({
      orderBy: [{ startsAt: 'desc' }, { id: 'desc' }],
      include: { product: { select: { id: true, name: true, sku: true, price: true } } },
    });
  }

  async createFlashSale(data: FlashSaleCreate) {
    const result = await this.write(() => this.prisma.$transaction(async (tx) => {
      const startsAt = new Date(data.startsAt);
      const endsAt = new Date(data.endsAt);
      const isActive = data.isActive ?? true;
      await this.checkSale(tx, data.productId, data.salePrice, startsAt, endsAt, isActive);
      return tx.flashSale.create({ data: { ...data, startsAt, endsAt, isActive } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    await this.clearCatalogCache();
    return result;
  }

  async updateFlashSale(id: string, data: FlashSaleUpdate) {
    const result = await this.write(() => this.prisma.$transaction(async (tx) => {
      const sale = await tx.flashSale.findUnique({ where: { id } });
      if (!sale) {
        throw new NotFoundException('Không tìm thấy chương trình Flash sale.');
      }
      const startsAt = data.startsAt ? new Date(data.startsAt) : sale.startsAt;
      const endsAt = data.endsAt ? new Date(data.endsAt) : sale.endsAt;
      const productId = data.productId ?? sale.productId;
      const salePrice = data.salePrice ?? sale.salePrice;
      const isActive = data.isActive ?? sale.isActive;
      const quantityLimit = data.quantityLimit === undefined ? sale.quantityLimit : data.quantityLimit;
      if (quantityLimit !== null && quantityLimit < sale.soldCount) {
        throw new BadRequestException('Hạn mức không thể thấp hơn số lượng đã bán.');
      }
      if (sale.soldCount > 0 && productId !== sale.productId) {
        throw new BadRequestException('Chương trình đã phát sinh đơn hàng. Hãy tạo chương trình cho sản phẩm mới.');
      }
      await this.checkSale(tx, productId, salePrice, startsAt, endsAt, isActive, id);
      return tx.flashSale.update({
        where: { id },
        data: { productId, salePrice, startsAt, endsAt, isActive, quantityLimit },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    await this.clearCatalogCache();
    return result;
  }

  private pagination(query: ListQuery) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    return { page, limit, skip: (page - 1) * limit };
  }

  private contains(search?: string): Prisma.StringFilter | undefined {
    return search ? { contains: search, mode: 'insensitive' } : undefined;
  }

  private async clearCatalogCache(slug?: string) {
    await Promise.all([
      this.redis.delPattern('products:list:*'),
      slug ? this.redis.del(`product:slug:${slug}`) : this.redis.delPattern('product:slug:*'),
    ]);
  }

  private checkVoucher(discountType: string, discountValue: number, validFrom: Date, validTo: Date) {
    if (!(validFrom < validTo)) {
      throw new BadRequestException('Thời gian hết hạn phải sau thời gian bắt đầu.');
    }
    if (discountType === 'PERCENT' && discountValue > 100) {
      throw new BadRequestException('Phần trăm giảm giá không thể vượt quá 100.');
    }
    if (discountType === 'FIXED' && !Number.isInteger(discountValue)) {
      throw new BadRequestException('Giảm theo số tiền phải là số nguyên VND.');
    }
  }

  private async checkSale(
    tx: Prisma.TransactionClient,
    productId: string,
    salePrice: number,
    startsAt: Date,
    endsAt: Date,
    isActive: boolean,
    excludeId?: string,
  ) {
    if (!(startsAt < endsAt)) {
      throw new BadRequestException('Thời gian kết thúc phải sau thời gian bắt đầu.');
    }
    const product = await tx.product.findUnique({
      where: { id: productId },
      select: { price: true, variants: { select: { price: true } } },
    });
    if (!product) {
      throw new NotFoundException('Không tìm thấy sản phẩm Flash sale.');
    }
    if (isActive && salePrice >= Math.min(product.price, ...product.variants.map((item) => item.price))) {
      throw new BadRequestException('Giá Flash sale phải thấp hơn giá bán của sản phẩm và các biến thể.');
    }
    if (!isActive) return;
    const overlap = await tx.flashSale.findFirst({
      where: {
        id: excludeId ? { not: excludeId } : undefined,
        productId,
        isActive: true,
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
      select: { id: true },
    });
    if (overlap) {
      throw new ConflictException('Sản phẩm đã có Flash sale trùng thời gian.');
    }
  }

  private async write<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025' || error.code === 'P2003') {
          throw new NotFoundException('Không tìm thấy bản ghi liên quan.');
        }
        if (error.code === 'P2002') {
          throw new ConflictException('Mã hoặc đường dẫn này đã được sử dụng.');
        }
        if (error.code === 'P2034') {
          throw new ConflictException('Dữ liệu vừa thay đổi. Tải lại và thử lại.');
        }
      }
      throw error;
    }
  }
}
