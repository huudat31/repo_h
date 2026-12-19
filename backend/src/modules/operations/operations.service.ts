import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, PaymentStatus, Prisma, ReturnStatus, Role } from '@prisma/client';
import { hash } from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { SearchService } from '../search/search.service';
import { extractLocalUploadFilename, removeLocalUploadFiles } from './uploads.controller';
import {
  AuditLogsQuery,
  BrandCreate,
  BrandUpdate,
  CategoryCreate,
  CategoryUpdate,
  FlashSaleCreate,
  FlashSaleUpdate,
  InventoryAdjustment,
  ListQuery,
  OrdersQuery,
  ProductCreate,
  ProductUpdate,
  ServiceAddonCreate,
  ServiceAddonUpdate,
  UserCreate,
  UsersQuery,
  UserUpdate,
  VariantCreate,
  VariantUpdate,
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

  async catalogOptions() {
    return this.prisma.product.findMany({
      orderBy: [{ name: 'asc' }, { sku: 'asc' }],
      select: {
        id: true,
        name: true,
        sku: true,
        price: true,
        variants: {
          orderBy: [{ price: 'asc' }, { sku: 'asc' }],
          select: { id: true, name: true, sku: true, price: true },
        },
      },
    });
  }

  async updateProduct(id: string, data: ProductUpdate) {
    const { previousSlug, removedImages, updated } = await this.write(() => this.prisma.$transaction(async (tx) => {
      const current = await tx.product.findUnique({
        where: { id },
        select: { id: true, slug: true, sku: true, images: true },
      });
      if (!current) {
        throw new NotFoundException('Không tìm thấy sản phẩm.');
      }
      if (data.categoryId) {
        const category = await tx.category.findUnique({ where: { id: data.categoryId }, select: { id: true } });
        if (!category) throw new BadRequestException('Danh mục không tồn tại.');
      }
      if (data.brandId) {
        const brand = await tx.brand.findUnique({ where: { id: data.brandId }, select: { id: true } });
        if (!brand) throw new BadRequestException('Thương hiệu không tồn tại.');
      }
      if (data.sku && data.sku.toUpperCase() !== current.sku.toUpperCase()) {
        const [dupProduct, dupVariant] = await Promise.all([
          tx.product.findFirst({ where: { id: { not: id }, sku: { equals: data.sku, mode: 'insensitive' } }, select: { id: true } }),
          tx.productVariant.findFirst({ where: { sku: { equals: data.sku, mode: 'insensitive' } }, select: { id: true } }),
        ]);
        if (dupProduct || dupVariant) throw new ConflictException('Một SKU đã được sử dụng.');
      }
      const next = await tx.product.update({
        where: { id },
        data: {
          name: data.name ?? undefined,
          slug: data.slug ?? undefined,
          sku: data.sku ?? undefined,
          categoryId: data.categoryId ?? undefined,
          brandId: data.brandId === undefined ? undefined : data.brandId,
          shortDescription: data.shortDescription === undefined ? undefined : data.shortDescription,
          description: data.description,
          price: data.price ?? undefined,
          originalPrice: data.originalPrice === undefined ? undefined : data.originalPrice,
          images: data.images ?? undefined,
          model3dUrl: data.model3dUrl === undefined ? undefined : data.model3dUrl,
          lowStockThreshold: data.lowStockThreshold ?? undefined,
          powerWatts: data.powerWatts === undefined ? undefined : data.powerWatts,
          warrantyMonths: data.warrantyMonths ?? undefined,
          isPublished: data.isPublished ?? undefined,
        },
        include: { category: true, brand: true, variants: { orderBy: { sku: 'asc' } } },
      });
      const nextSet = new Set(next.images ?? []);
      const removed = data.images ? (current.images ?? []).filter((url) => !nextSet.has(url)) : [];
      return { previousSlug: current.slug, removedImages: removed, updated: next };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));

    await Promise.all([
      updated.isPublished ? this.search.indexProduct(updated) : this.search.removeProduct(updated.id),
      this.clearCatalogCache(previousSlug),
      updated.slug !== previousSlug ? this.clearCatalogCache(updated.slug) : undefined,
      removedImages.length ? this.cleanupUnusedUploads(removedImages) : undefined,
    ]);
    return updated;
  }

  async deleteProduct(id: string) {
    const result = await this.write(() => this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id },
        select: { id: true, name: true, sku: true, slug: true, images: true, variants: { select: { id: true } } },
      });
      if (!product) {
        throw new NotFoundException('Không tìm thấy sản phẩm.');
      }
      const variantIds = product.variants.map((v) => v.id);
      const [orderItemCount, warrantyCount] = await Promise.all([
        tx.orderItem.count({
          where: variantIds.length ? { OR: [{ productId: id }, { variantId: { in: variantIds } }] } : { productId: id },
        }),
        tx.warrantyRecord.count({ where: { productId: id } }),
      ]);
      if (orderItemCount > 0 || warrantyCount > 0) {
        throw new ConflictException(
          'Sản phẩm đã phát sinh đơn hàng hoặc phiếu bảo hành nên không thể xóa. Hãy chuyển sang trạng thái Ẩn để bảo toàn dữ liệu.',
        );
      }
      await tx.flashSale.deleteMany({ where: { productId: id } });
      await tx.stockMovement.deleteMany({ where: { productId: id } });
      await tx.product.delete({ where: { id } });
      return product;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));

    await Promise.all([
      this.search.removeProduct(id),
      this.clearCatalogCache(result.slug),
      result.images?.length ? this.cleanupUnusedUploads(result.images) : undefined,
    ]);
    const label = result.name ? `${result.name}${result.sku ? ` (${result.sku})` : ''}` : undefined;
    return label ? { deleted: true, id, label } : { deleted: true, id };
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
          shortDescription: data.shortDescription ?? undefined,
          description: data.description,
          images: data.images ?? [],
          model3dUrl: data.model3dUrl,
          price: data.price,
          originalPrice: data.originalPrice ?? undefined,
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

  async createVariant(productId: string, data: VariantCreate, actorId: string) {
    const { variant, slug } = await this.write(() => this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: productId }, select: { id: true, slug: true } });
      if (!product) throw new NotFoundException('Không tìm thấy sản phẩm.');
      const [dupProduct, dupVariant] = await Promise.all([
        tx.product.findFirst({ where: { sku: { equals: data.sku, mode: 'insensitive' } }, select: { id: true } }),
        tx.productVariant.findFirst({ where: { sku: { equals: data.sku, mode: 'insensitive' } }, select: { id: true } }),
      ]);
      if (dupProduct || dupVariant) throw new ConflictException('Một SKU đã được sử dụng.');

      const created = await tx.productVariant.create({
        data: {
          productId,
          name: data.name,
          sku: data.sku,
          price: data.price,
          stock: data.stock ?? 0,
        },
      });
      if (created.stock > 0) {
        await tx.stockMovement.create({
          data: {
            productId,
            variantId: created.id,
            quantity: created.stock,
            kind: 'RECEIPT',
            reason: 'Tồn đầu kỳ khi thêm biến thể',
            actorId,
          },
        });
      }
      return { variant: created, slug: product.slug };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    await this.clearCatalogCache(slug);
    return variant;
  }

  async updateVariant(productId: string, variantId: string, data: VariantUpdate) {
    const { variant, slug } = await this.write(() => this.prisma.$transaction(async (tx) => {
      const current = await tx.productVariant.findFirst({
        where: { id: variantId, productId },
        include: { product: { select: { slug: true } } },
      });
      if (!current) throw new NotFoundException('Biến thể không thuộc sản phẩm này.');
      if (data.sku && data.sku.toUpperCase() !== current.sku.toUpperCase()) {
        const [dupProduct, dupVariant] = await Promise.all([
          tx.product.findFirst({ where: { sku: { equals: data.sku, mode: 'insensitive' } }, select: { id: true } }),
          tx.productVariant.findFirst({
            where: { id: { not: variantId }, sku: { equals: data.sku, mode: 'insensitive' } },
            select: { id: true },
          }),
        ]);
        if (dupProduct || dupVariant) throw new ConflictException('Một SKU đã được sử dụng.');
      }
      const updated = await tx.productVariant.update({
        where: { id: variantId },
        data: {
          name: data.name ?? undefined,
          sku: data.sku ?? undefined,
          price: data.price ?? undefined,
        },
      });
      return { variant: updated, slug: current.product.slug };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    await this.clearCatalogCache(slug);
    return variant;
  }

  async updateVariantPrice(productId: string, variantId: string, price: number) {
    await this.updateVariant(productId, variantId, { price });
    return { saved: true };
  }

  async deleteVariant(productId: string, variantId: string) {
    const { slug, label } = await this.write(() => this.prisma.$transaction(async (tx) => {
      const current = await tx.productVariant.findFirst({
        where: { id: variantId, productId },
        include: { product: { select: { name: true, slug: true } } },
      });
      if (!current) throw new NotFoundException('Biến thể không thuộc sản phẩm này.');
      const orderItemCount = await tx.orderItem.count({ where: { variantId } });
      if (orderItemCount > 0) {
        throw new ConflictException('Biến thể đã phát sinh đơn hàng nên không thể xóa.');
      }
      await tx.stockMovement.deleteMany({ where: { productId, variantId } });
      await tx.productVariant.delete({ where: { id: variantId } });
      const variantLabel = current.name
        ? `${current.name}${current.sku ? ` (${current.sku})` : ''}${current.product?.name ? ` · ${current.product.name}` : ''}`
        : undefined;
      return { slug: current.product.slug, label: variantLabel };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    await this.clearCatalogCache(slug);
    return label ? { deleted: true, id: variantId, label } : { deleted: true, id: variantId };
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
          where: {
            userId: { in: userIds },
            status: { not: OrderStatus.CANCELLED },
            paymentStatus: { not: PaymentStatus.REFUNDED },
            NOT: { returnRequest: { is: { status: ReturnStatus.APPROVED } } },
          },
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

  async updateUser(id: string, data: UserUpdate, actorId?: string) {
    if (data.password && Buffer.byteLength(data.password, 'utf8') > 72) {
      throw new BadRequestException('Mật khẩu vượt quá độ dài được hỗ trợ.');
    }
    const hashedPassword = data.password ? await hash(data.password, 12) : undefined;

    return this.write(() => this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id }, select: publicUser });
      if (!target) {
        throw new NotFoundException('Không tìm thấy người dùng.');
      }
      if (target.role === Role.ADMIN) {
        throw new BadRequestException('Màn hình này chỉ quản lý tài khoản khách hàng và nhân viên.');
      }
      if (actorId && id === actorId) {
        throw new BadRequestException('Không thể tự thay đổi quyền tài khoản đang đăng nhập.');
      }
      if (data.email && data.email.toLowerCase() !== target.email.toLowerCase()) {
        const dup = await tx.user.findFirst({
          where: { id: { not: id }, email: { equals: data.email, mode: 'insensitive' } },
          select: { id: true },
        });
        if (dup) throw new ConflictException('Email này đã được sử dụng.');
      }
      const role = data.role ?? target.role;
      const isActive = data.isActive ?? target.isActive;
      const fullName = data.fullName ?? target.fullName;
      const email = data.email ?? target.email;
      const phone = data.phone === undefined ? target.phone : data.phone;

      const changed =
        role !== target.role ||
        isActive !== target.isActive ||
        fullName !== target.fullName ||
        email !== target.email ||
        phone !== target.phone ||
        Boolean(hashedPassword);
      if (!changed) {
        return target;
      }

      const revokeSession =
        role !== target.role ||
        isActive !== target.isActive ||
        email !== target.email ||
        Boolean(hashedPassword);

      return tx.user.update({
        where: { id },
        data: {
          fullName,
          email,
          phone,
          role,
          isActive,
          ...(hashedPassword ? { password: hashedPassword } : {}),
          ...(revokeSession ? { tokenVersion: { increment: 1 } } : {}),
        },
        select: publicUser,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
  }

  async deleteUser(id: string, actorId: string) {
    if (id === actorId) {
      throw new BadRequestException('Không thể xóa tài khoản đang đăng nhập.');
    }
    return this.write(() => this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id }, select: { id: true, email: true, role: true } });
      if (!target) {
        throw new NotFoundException('Không tìm thấy người dùng.');
      }
      if (target.role === Role.ADMIN) {
        throw new BadRequestException('Không thể xóa tài khoản quản trị viên.');
      }
      const [orderCount, warrantyRequestCount] = await Promise.all([
        tx.order.count({ where: { userId: id } }),
        tx.warrantyRequest.count({ where: { userId: id } }),
      ]);
      if (orderCount > 0 || warrantyRequestCount > 0) {
        throw new ConflictException(
          'Tài khoản đã phát sinh đơn hàng hoặc yêu cầu bảo hành nên không thể xóa. Hãy tắt Cho phép đăng nhập để khóa tài khoản.',
        );
      }
      await tx.user.delete({ where: { id } });
      return target.email ? { deleted: true, id, label: target.email } : { deleted: true, id };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
  }

  categories() {
    return this.prisma.category.findMany({
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      include: { _count: { select: { products: true, children: true } } },
    });
  }

  async createCategory(data: CategoryCreate) {
    const category = await this.write(() => this.prisma.category.create({ data }));
    await this.clearCatalogCache();
    return category;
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

  async deleteCategory(id: string) {
    const label = await this.write(() => this.prisma.$transaction(async (tx) => {
      const category = await tx.category.findUnique({
        where: { id },
        include: { _count: { select: { products: true, children: true } } },
      });
      if (!category) {
        throw new NotFoundException('Không tìm thấy danh mục.');
      }
      if (category._count.products > 0 || category._count.children > 0) {
        throw new ConflictException(
          'Danh mục vẫn còn sản phẩm hoặc danh mục con nên không thể xóa. Hãy di chuyển dữ liệu trước khi xóa.',
        );
      }
      await tx.category.delete({ where: { id } });
      return category.name;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    await this.clearCatalogCache();
    return label ? { deleted: true, id, label } : { deleted: true, id };
  }

  brands() {
    return this.prisma.brand.findMany({
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      include: { _count: { select: { products: true } } },
    });
  }

  async createBrand(data: BrandCreate) {
    const brand = await this.write(() => this.prisma.brand.create({ data }));
    await this.clearCatalogCache();
    return brand;
  }

  async updateBrand(id: string, data: BrandUpdate) {
    const { previousLogo, brand } = await this.write(() => this.prisma.$transaction(async (tx) => {
      const current = await tx.brand.findUnique({ where: { id }, select: { logoUrl: true } });
      if (!current) throw new NotFoundException('Không tìm thấy thương hiệu.');
      const updated = await tx.brand.update({
        where: { id },
        data: {
          name: data.name ?? undefined,
          slug: data.slug ?? undefined,
          origin: data.origin === undefined ? undefined : data.origin,
          logoUrl: data.logoUrl === undefined ? undefined : data.logoUrl,
        },
      });
      return { previousLogo: current.logoUrl, brand: updated };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    await Promise.all([
      this.clearCatalogCache(),
      previousLogo && previousLogo !== brand.logoUrl ? this.cleanupUnusedUploads([previousLogo]) : undefined,
    ]);
    return brand;
  }

  async deleteBrand(id: string) {
    const { label, logoUrl } = await this.write(() => this.prisma.$transaction(async (tx) => {
      const brand = await tx.brand.findUnique({
        where: { id },
        include: { _count: { select: { products: true } } },
      });
      if (!brand) {
        throw new NotFoundException('Không tìm thấy thương hiệu.');
      }
      if (brand._count.products > 0) {
        throw new ConflictException(
          'Thương hiệu đang gắn với sản phẩm nên không thể xóa. Hãy chuyển sản phẩm sang thương hiệu khác trước.',
        );
      }
      await tx.brand.delete({ where: { id } });
      return { label: brand.name, logoUrl: brand.logoUrl };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    await Promise.all([
      this.clearCatalogCache(),
      logoUrl ? this.cleanupUnusedUploads([logoUrl]) : undefined,
    ]);
    return label ? { deleted: true, id, label } : { deleted: true, id };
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
        maxDiscount: data.discountType === 'PERCENT' ? (data.maxDiscount ?? null) : null,
        maxPerUser: data.maxPerUser ?? null,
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
          maxDiscount: discountType === 'PERCENT' ? (data.maxDiscount === undefined ? voucher.maxDiscount : data.maxDiscount) : null,
          maxPerUser: data.maxPerUser === undefined ? undefined : data.maxPerUser,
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

  deleteVoucher(id: string) {
    return this.write(() => this.prisma.$transaction(async (tx) => {
      const voucher = await tx.voucher.findUnique({ where: { id } });
      if (!voucher) {
        throw new NotFoundException('Không tìm thấy mã giảm giá.');
      }
      const orderCount = await tx.order.count({ where: { voucherCode: voucher.code } });
      if (voucher.usedCount > 0 || orderCount > 0) {
        throw new ConflictException(
          'Mã giảm giá đã phát sinh trong đơn hàng nên không thể xóa. Hãy tắt kích hoạt chương trình.',
        );
      }
      await tx.voucher.delete({ where: { id } });
      return voucher.code ? { deleted: true, id, label: voucher.code } : { deleted: true, id };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
  }

  async flashSales() {
    return this.prisma.flashSale.findMany({
      orderBy: [{ startsAt: 'desc' }, { id: 'desc' }],
      include: {
        product: { select: { id: true, name: true, sku: true, price: true } },
        variant: { select: { id: true, name: true, sku: true, price: true } },
      },
    });
  }

  async createFlashSale(data: FlashSaleCreate) {
    const result = await this.write(() => this.prisma.$transaction(async (tx) => {
      const startsAt = new Date(data.startsAt);
      const endsAt = new Date(data.endsAt);
      const isActive = data.isActive ?? true;
      const variantId = data.variantId ?? null;
      await this.checkSale(tx, data.productId, data.salePrice, startsAt, endsAt, isActive, undefined, variantId);
      return tx.flashSale.create({
        data: { ...data, variantId, startsAt, endsAt, isActive },
        include: {
          product: { select: { id: true, name: true, sku: true, price: true } },
          variant: { select: { id: true, name: true, sku: true, price: true } },
        },
      });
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
      const variantId = data.variantId === undefined ? sale.variantId : (data.variantId ?? null);
      const salePrice = data.salePrice ?? sale.salePrice;
      const isActive = data.isActive ?? sale.isActive;
      const quantityLimit = data.quantityLimit === undefined ? sale.quantityLimit : data.quantityLimit;
      if (quantityLimit !== null && quantityLimit < sale.soldCount) {
        throw new BadRequestException('Hạn mức không thể thấp hơn số lượng đã bán.');
      }
      if (sale.soldCount > 0 && (productId !== sale.productId || variantId !== sale.variantId)) {
        throw new BadRequestException('Chương trình đã phát sinh đơn hàng. Hãy tạo chương trình mới cho sản phẩm/biến thể khác.');
      }
      await this.checkSale(tx, productId, salePrice, startsAt, endsAt, isActive, id, variantId);
      return tx.flashSale.update({
        where: { id },
        data: { productId, variantId, salePrice, startsAt, endsAt, isActive, quantityLimit },
        include: {
          product: { select: { id: true, name: true, sku: true, price: true } },
          variant: { select: { id: true, name: true, sku: true, price: true } },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    await this.clearCatalogCache();
    return result;
  }

  async deleteFlashSale(id: string) {
    const label = await this.write(() => this.prisma.$transaction(async (tx) => {
      const sale = await tx.flashSale.findUnique({
        where: { id },
        include: {
          product: { select: { name: true, sku: true } },
          variant: { select: { name: true } },
        },
      });
      if (!sale) {
        throw new NotFoundException('Không tìm thấy chương trình Flash sale.');
      }
      const orderItemCount = await tx.orderItem.count({ where: { flashSaleId: id } });
      if (sale.soldCount > 0 || orderItemCount > 0) {
        throw new ConflictException(
          'Flash sale đã phát sinh đơn hàng nên không thể xóa. Hãy tắt kích hoạt chương trình.',
        );
      }
      await tx.flashSale.delete({ where: { id } });
      return sale.product?.name
        ? `${sale.product.name}${sale.variant?.name ? ` · ${sale.variant.name}` : ''}`
        : undefined;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    await this.clearCatalogCache();
    return label ? { deleted: true, id, label } : { deleted: true, id };
  }

  addons() {
    return this.prisma.serviceAddon.findMany({ orderBy: [{ price: 'asc' }, { code: 'asc' }] });
  }

  createAddon(data: ServiceAddonCreate) {
    return this.write(() => this.prisma.serviceAddon.create({
      data: {
        name: data.name,
        code: data.code,
        price: data.price,
        description: data.description ?? undefined,
        isActive: data.isActive ?? true,
      },
    }));
  }

  updateAddon(id: string, data: ServiceAddonUpdate) {
    return this.write(() => this.prisma.serviceAddon.update({
      where: { id },
      data: {
        name: data.name ?? undefined,
        code: data.code ?? undefined,
        price: data.price ?? undefined,
        description: data.description === undefined ? undefined : data.description,
        isActive: data.isActive ?? undefined,
      },
    }));
  }

  deleteAddon(id: string) {
    return this.write(() => this.prisma.$transaction(async (tx) => {
      const addon = await tx.serviceAddon.findUnique({ where: { id } });
      if (!addon) {
        throw new NotFoundException('Không tìm thấy dịch vụ đi kèm.');
      }
      const usedInOrder = await tx.$queryRaw<{ found: number }[]>`
        SELECT 1 AS found FROM orders
        WHERE "selectedAddons"::jsonb @> jsonb_build_array(jsonb_build_object('code', ${addon.code}))
        LIMIT 1
      `;
      if (usedInOrder.length > 0) {
        throw new ConflictException(
          'Dịch vụ đi kèm đã phát sinh trong đơn hàng nên không thể xóa. Hãy tắt kích hoạt dịch vụ.',
        );
      }
      await tx.serviceAddon.delete({ where: { id } });
      return addon.code ? { deleted: true, id, label: `${addon.name} (${addon.code})` } : { deleted: true, id };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
  }

  async deleteReview(id: string) {
    const { slug, label } = await this.write(() => this.prisma.$transaction(async (tx) => {
      const review = await tx.productReview.findUnique({
        where: { id },
        select: { id: true, authorName: true, product: { select: { name: true, slug: true } } },
      });
      if (!review) {
        throw new NotFoundException('Không tìm thấy đánh giá.');
      }
      await tx.productReview.delete({ where: { id } });
      const reviewLabel = review.authorName && review.product?.name
        ? `của ${review.authorName} về ${review.product.name}`
        : undefined;
      return { slug: review.product.slug, label: reviewLabel };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
    await this.clearCatalogCache(slug);
    return label ? { deleted: true, id, label } : { deleted: true, id };
  }

  async logAudit(
    actor: { id: string; email: string },
    entry: { action: string; resource: string; resourceId?: string; summary: string; metadata?: Record<string, unknown>; ip?: string },
  ) {
    try {
      await this.prisma.adminAuditLog.create({
        data: {
          actorId: actor.id,
          actorEmail: actor.email,
          action: entry.action,
          resource: entry.resource,
          resourceId: entry.resourceId ?? null,
          summary: entry.summary.slice(0, 300),
          metadata: (entry.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
          ip: entry.ip?.slice(0, 64) ?? null,
        },
      });
    } catch {
      // Never block an already-committed operation if audit persistence temporarily fails.
    }
  }

  async auditLogs(query: AuditLogsQuery) {
    const pagination = this.pagination(query);
    const contains = this.contains(query.search);
    const where: Prisma.AdminAuditLogWhereInput = {
      resource: query.resource || undefined,
      OR: contains
        ? [
            { actorEmail: contains },
            { summary: contains },
            { action: contains },
            { resourceId: contains },
          ]
        : undefined,
    };
    const [items, total] = await Promise.all([
      this.prisma.adminAuditLog.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.prisma.adminAuditLog.count({ where }),
    ]);
    return { items, total, page: pagination.page, limit: pagination.limit };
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

  private async cleanupUnusedUploads(urls: (string | null | undefined)[]) {
    const localUrls = Array.from(new Set(urls.filter((url): url is string => Boolean(extractLocalUploadFilename(url)))));
    if (!localUrls.length || !this.prisma?.product?.findFirst || !this.prisma?.brand?.findFirst) return;
    const orphanUrls: string[] = [];
    for (const url of localUrls) {
      try {
        const [usedByProduct, usedByBrand] = await Promise.all([
          this.prisma.product.findFirst({ where: { images: { has: url } }, select: { id: true } }),
          this.prisma.brand.findFirst({ where: { logoUrl: url }, select: { id: true } }),
        ]);
        if (!usedByProduct && !usedByBrand) orphanUrls.push(url);
      } catch {
        // Ignore lookup error and leave file untouched
      }
    }
    if (orphanUrls.length) await removeLocalUploadFiles(orphanUrls);
  }

  private async checkSale(
    tx: Prisma.TransactionClient,
    productId: string,
    salePrice: number,
    startsAt: Date,
    endsAt: Date,
    isActive: boolean,
    excludeId?: string,
    variantId?: string | null,
  ) {
    if (!(startsAt < endsAt)) {
      throw new BadRequestException('Thời gian kết thúc phải sau thời gian bắt đầu.');
    }
    const product = await tx.product.findUnique({
      where: { id: productId },
      select: { price: true, variants: { select: { id: true, price: true } } },
    });
    if (!product) {
      throw new NotFoundException('Không tìm thấy sản phẩm Flash sale.');
    }
    if (variantId) {
      const targetVariant = product.variants.find((item) => item.id === variantId);
      if (!targetVariant) {
        throw new BadRequestException('Biến thể không thuộc sản phẩm đã chọn.');
      }
      if (isActive && salePrice >= targetVariant.price) {
        throw new BadRequestException('Giá Flash sale phải thấp hơn giá bán của biến thể đã chọn.');
      }
    } else if (isActive && salePrice >= Math.min(product.price, ...product.variants.map((item) => item.price))) {
      throw new BadRequestException('Giá Flash sale phải thấp hơn giá bán của sản phẩm và các biến thể.');
    }
    if (!isActive) return;
    const overlap = await tx.flashSale.findFirst({
      where: {
        id: excludeId ? { not: excludeId } : undefined,
        productId,
        ...(variantId ? { OR: [{ variantId: null }, { variantId }] } : {}),
        isActive: true,
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
      select: { id: true },
    });
    if (overlap) {
      throw new ConflictException('Sản phẩm hoặc biến thể đã có Flash sale trùng thời gian.');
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
