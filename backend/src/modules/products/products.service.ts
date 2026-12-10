import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface ProductQueryDto {
  search?: string;
  categoryId?: string;
  brandSlug?: string;
  hasInverter?: boolean;
  minPrice?: number;
  maxPrice?: number;
  minPower?: number;
  maxPower?: number;
  minRating?: number;
  page?: number;
  limit?: number;
}

type Sale = { salePrice: number; startsAt: Date; endsAt: Date; soldCount: number; quantityLimit: number | null };

function saleFields(sales: Sale[], price: number) {
  const sale = sales.find((item) => item.salePrice < price && (item.quantityLimit === null || item.soldCount < item.quantityLimit));
  return { flashPrice: sale?.salePrice ?? null, flashSaleEndsAt: sale?.endsAt ?? null, flashAvailable: sale?.quantityLimit == null ? null : sale.quantityLimit - sale.soldCount };
}

function activeSales(at: Date) {
  return { where: { isActive: true, startsAt: { lte: at }, endsAt: { gt: at } }, orderBy: { startsAt: 'desc' as const } };
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ProductQueryDto = {}) {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 20);
    const { minPrice, maxPrice, minRating, minPower, maxPower } = query;
    if (!Number.isSafeInteger(page) || page < 1 || page > 10000 || !Number.isInteger(limit) || limit < 1 || limit > 100 ||
        [minPrice, maxPrice, minRating, minPower, maxPower].some((value) => value !== undefined && (!Number.isFinite(value) || value < 0)) ||
        (minRating !== undefined && minRating > 5) || (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) ||
        (minPower !== undefined && maxPower !== undefined && minPower > maxPower)) {
      throw new BadRequestException('Bộ lọc hoặc số trang không hợp lệ');
    }

    const conditions = [Prisma.sql`p."isPublished" = true`];
    const search = query.search?.trim().slice(0, 120);
    if (search) {
      const term = '%' + search.replace(/[\\%_]/g, '\\$&') + '%';
      conditions.push(Prisma.sql`(p.name ILIKE ${term} OR p.sku ILIKE ${term} OR p.description ILIKE ${term})`);
    }
    if (query.categoryId) conditions.push(Prisma.sql`p."categoryId" IN (SELECT id FROM children)`);
    if (query.brandSlug) conditions.push(Prisma.sql`EXISTS (SELECT 1 FROM brands b WHERE b.id = p."brandId" AND b.slug = ${query.brandSlug})`);
    if (query.hasInverter) conditions.push(Prisma.sql`p.specs->>'inverter' ILIKE 'có%'`);
    if (minPrice !== undefined) conditions.push(Prisma.sql`COALESCE(fs."salePrice", p.price) >= ${minPrice}`);
    if (maxPrice !== undefined) conditions.push(Prisma.sql`COALESCE(fs."salePrice", p.price) <= ${maxPrice}`);
    if (minRating !== undefined && minRating > 0) conditions.push(Prisma.sql`COALESCE(r.rating, 0) >= ${minRating}`);
    if (minPower !== undefined) conditions.push(Prisma.sql`p."powerWatts" >= ${minPower}`);
    if (maxPower !== undefined) conditions.push(Prisma.sql`p."powerWatts" <= ${maxPower}`);

    const at = new Date();
    const skip = (page - 1) * limit;
    const [result] = await this.prisma.$queryRaw<{ ids: string[]; total: number }[]>`
      WITH RECURSIVE children AS (
        SELECT id FROM categories WHERE id = ${query.categoryId ?? ''}
        UNION
        SELECT c.id FROM categories c JOIN children parent ON c."parentId" = parent.id
      ), matching AS (
        SELECT p.id, p."createdAt"
        FROM products p
        LEFT JOIN LATERAL (
          SELECT f."salePrice" FROM flash_sales f
          WHERE f."productId" = p.id AND f."isActive" AND f."startsAt" <= ${at} AND f."endsAt" > ${at}
            AND (f."quantityLimit" IS NULL OR f."soldCount" < f."quantityLimit") AND f."salePrice" < p.price
          ORDER BY f."startsAt" DESC LIMIT 1
        ) fs ON true
        LEFT JOIN LATERAL (SELECT AVG(r.rating) AS rating FROM product_reviews r WHERE r."productId" = p.id) r ON true
        WHERE ${Prisma.join(conditions, ' AND ')}
      )
      SELECT (SELECT COUNT(*)::int FROM matching) AS total,
             ARRAY(SELECT id FROM matching ORDER BY "createdAt" DESC, id LIMIT ${limit} OFFSET ${skip}) AS ids
    `;

    const products = await this.prisma.product.findMany({
      where: { id: { in: result.ids }, isPublished: true },
      include: { category: true, brand: true, reviews: { select: { rating: true } }, flashSales: activeSales(at), variants: { select: { stock: true } } },
    });
    const byId = new Map(products.map(({ reviews, variants, flashSales, ...product }) => [
      product.id,
      {
        ...product,
        ...saleFields(flashSales, product.price),
        avgRating: reviews.length ? Number((reviews.reduce((sum, row) => sum + row.rating, 0) / reviews.length).toFixed(1)) : null,
        reviewCount: reviews.length,
        hasVariants: variants.length > 0,
        availableStock: variants.length ? variants.reduce((total, row) => total + row.stock, 0) : product.stock,
      },
    ]));

    return {
      data: result.ids.flatMap((id) => byId.get(id) ?? []),
      pagination: { page, limit, total: result.total, totalPages: Math.ceil(result.total / limit) },
    };
  }

  async getFacets(categoryId?: string) {
    const [brands, categories] = await Promise.all([
      this.prisma.brand.findMany({
        include: { _count: { select: { products: { where: { isPublished: true, ...(categoryId && { categoryId }) } } } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.category.findMany({ orderBy: { name: 'asc' } }),
    ]);
    return {
      brands: brands.map((b) => ({ id: b.id, name: b.name, slug: b.slug, count: b._count.products })),
      categories,
      priceRanges: [
        { label: 'Dưới 2 triệu', min: 0, max: 2000000 },
        { label: 'Từ 2 - 5 triệu', min: 2000000, max: 5000000 },
        { label: 'Từ 5 - 15 triệu', min: 5000000, max: 15000000 },
        { label: 'Trên 15 triệu', min: 15000000, max: 100000000 },
      ],
      features: [{ key: 'inverter', label: 'Công nghệ tiết kiệm điện (Inverter)' }],
    };
  }

  async findBySlug(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: { slug, isPublished: true },
      include: {
        category: true, brand: true, variants: true, flashSales: activeSales(new Date()),
        reviews: {
          orderBy: { createdAt: 'desc' },
          select: { id: true, authorName: true, rating: true, comment: true, images: true, isVerified: true, staffReply: true, staffReplyAt: true, createdAt: true },
        },
      },
    });
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm');

    const { flashSales, ...details } = product;
    const crossSells = product.crossSellIds.length ? await this.prisma.product.findMany({
      where: { id: { in: product.crossSellIds }, isPublished: true },
    }) : [];
    return { ...details, ...saleFields(flashSales, product.price), crossSells };
  }

  async compare(productIds: string[]) {
    const ids = Array.from(new Set(productIds)).slice(0, 4);
    const rows = await this.prisma.product.findMany({
      where: { id: { in: ids }, isPublished: true },
      include: { brand: true, category: true, variants: true, flashSales: activeSales(new Date()) },
    });
    if (new Set(rows.map((row) => row.categoryId)).size > 1) {
      throw new BadRequestException('Chọn sản phẩm cùng danh mục để so sánh');
    }
    const byId = new Map(rows.map(({ flashSales, ...row }) => [row.id, { ...row, ...saleFields(flashSales, row.price) }]));
    const products = ids.flatMap((id) => byId.get(id) ?? []);
    const specKeys = Array.from(new Set(products.flatMap((product) => Object.keys(product.specs ?? {}))));
    return { products, specKeys };
  }
}
