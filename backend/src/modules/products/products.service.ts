import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ListProductsQueryDto, ProductSort } from './products.dto';

type Sale = { salePrice: number; startsAt: Date; endsAt: Date; soldCount: number; quantityLimit: number | null };

function saleFields(sales: Sale[], price: number) {
  const sale = sales.find((item) => item.salePrice < price && (item.quantityLimit === null || item.soldCount < item.quantityLimit));
  return {
    isFlashSaleActive: Boolean(sale),
    flashPrice: sale?.salePrice ?? null,
    flashSaleEndsAt: sale?.endsAt ?? null,
    flashAvailable: sale?.quantityLimit == null ? null : sale.quantityLimit - sale.soldCount,
  };
}

function activeSales(at: Date) {
  return {
    where: { isActive: true, startsAt: { lte: at }, endsAt: { gt: at } },
    orderBy: [{ salePrice: 'asc' as const }, { id: 'asc' as const }],
  };
}

const sortOrder: Record<ProductSort, Prisma.Sql> = {
  newest: Prisma.sql`"createdAt" DESC, id`,
  price_asc: Prisma.sql`"effectivePrice" ASC, "createdAt" DESC, id`,
  price_desc: Prisma.sql`"effectivePrice" DESC, "createdAt" DESC, id`,
  rating_desc: Prisma.sql`rating DESC NULLS LAST, "createdAt" DESC, id`,
};

type CatalogRow = { id: string; price: number; avgRating: number | null; reviewCount: number };

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListProductsQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const ordering = sortOrder[query.sort ?? 'newest'];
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
    if (minPrice !== undefined) conditions.push(Prisma.sql`COALESCE(fs."salePrice", v.price, p.price) >= ${minPrice}`);
    if (maxPrice !== undefined) conditions.push(Prisma.sql`COALESCE(fs."salePrice", v.price, p.price) <= ${maxPrice}`);
    if (minRating !== undefined && minRating > 0) conditions.push(Prisma.sql`COALESCE(r.rating, 0) >= ${minRating}`);
    if (minPower !== undefined) conditions.push(Prisma.sql`p."powerWatts" >= ${minPower}`);
    if (maxPower !== undefined) conditions.push(Prisma.sql`p."powerWatts" <= ${maxPower}`);

    const at = new Date();
    const skip = (page - 1) * limit;
    const { result, products } = await this.prisma.$transaction(async (tx) => {
      const [result] = await tx.$queryRaw<{ rows: CatalogRow[]; total: number }[]>`
        WITH RECURSIVE children AS (
          SELECT id FROM categories WHERE id = ${query.categoryId ?? ''}
          UNION
          SELECT c.id FROM categories c JOIN children parent ON c."parentId" = parent.id
        ), matching AS (
          SELECT p.id, p."createdAt", COALESCE(v.price, p.price) AS price,
            COALESCE(fs."salePrice", v.price, p.price) AS "effectivePrice",
            r.rating, r."reviewCount"
          FROM products p
          LEFT JOIN LATERAL (
            SELECT variant.price FROM product_variants variant
            WHERE variant."productId" = p.id
            ORDER BY (variant.stock > 0) DESC, variant.price, variant.sku LIMIT 1
          ) v ON true
          LEFT JOIN LATERAL (
            SELECT f."salePrice" FROM flash_sales f
            WHERE f."productId" = p.id AND f."isActive" AND f."startsAt" <= ${at} AND f."endsAt" > ${at}
              AND (f."quantityLimit" IS NULL OR f."soldCount" < f."quantityLimit")
              AND f."salePrice" < COALESCE(v.price, p.price)
            ORDER BY f."salePrice", f.id LIMIT 1
          ) fs ON true
          LEFT JOIN LATERAL (
            SELECT AVG(r.rating) AS rating, COUNT(*)::int AS "reviewCount"
            FROM product_reviews r WHERE r."productId" = p.id
          ) r ON true
          WHERE ${Prisma.join(conditions, ' AND ')}
        )
        SELECT (SELECT COUNT(*)::int FROM matching) AS total,
          (SELECT COALESCE(jsonb_agg(
            jsonb_build_object('id', id, 'price', price, 'avgRating', ROUND(rating, 1), 'reviewCount', "reviewCount")
            ORDER BY ${ordering}
          ), '[]'::jsonb)
          FROM (SELECT * FROM matching ORDER BY ${ordering} LIMIT ${limit} OFFSET ${skip}) page_rows) AS rows
      `;
      const ids = result.rows.map(({ id }) => id);
      const products = ids.length ? await tx.product.findMany({
        where: { id: { in: ids }, isPublished: true },
        include: { category: true, brand: true, flashSales: activeSales(at), variants: { select: { stock: true } } },
      }) : [];
      return { result, products };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    const byId = new Map(products.map(({ variants, flashSales, ...product }) => [
      product.id,
      { product, variants, flashSales },
    ]));

    return {
      data: result.rows.flatMap(({ id, price, avgRating, reviewCount }) => {
        const entry = byId.get(id);
        if (!entry) return [];
        const { product, variants, flashSales } = entry;
        return {
          ...product,
          price,
          ...saleFields(flashSales, price),
          avgRating,
          reviewCount,
          hasVariants: variants.length > 0,
          availableStock: variants.length ? variants.reduce((total, row) => total + row.stock, 0) : product.stock,
        };
      }),
      pagination: { page, limit, total: result.total, totalPages: Math.ceil(result.total / limit) },
    };
  }

  async getFacets(categoryId?: string) {
    const [brands, categories] = await Promise.all([
      this.prisma.$queryRaw<{ id: string; name: string; slug: string; count: number }[]>`
        WITH RECURSIVE children AS (
          SELECT id FROM categories WHERE id = ${categoryId ?? ''}
          UNION
          SELECT c.id FROM categories c JOIN children parent ON c."parentId" = parent.id
        )
        SELECT b.id, b.name, b.slug, COUNT(p.id)::int AS count
        FROM brands b
        LEFT JOIN products p ON p."brandId" = b.id AND p."isPublished"
          AND (${!categoryId} OR p."categoryId" IN (SELECT id FROM children))
        GROUP BY b.id, b.name, b.slug
        ORDER BY b.name, b.id
      `,
      this.prisma.category.findMany({ orderBy: { name: 'asc' } }),
    ]);
    return {
      brands,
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
    if (!slug || slug.length > 100) throw new NotFoundException('Không tìm thấy sản phẩm');
    const product = await this.prisma.product.findFirst({
      where: { slug, isPublished: true },
      include: {
        category: true, brand: true, variants: { orderBy: [{ price: 'asc' }, { sku: 'asc' }] }, flashSales: activeSales(new Date()),
        reviews: {
          orderBy: { createdAt: 'desc' },
          take: 100,
          select: { id: true, authorName: true, rating: true, comment: true, images: true, isVerified: true, staffReply: true, staffReplyAt: true, createdAt: true },
        },
      },
    });
    if (!product) throw new NotFoundException('Không tìm thấy sản phẩm');

    const { flashSales, variants, ...details } = product;
    const crossSells = product.crossSellIds.length ? await this.prisma.product.findMany({
      where: { id: { in: product.crossSellIds }, isPublished: true },
    }) : [];
    return {
      ...details,
      ...saleFields(flashSales, product.price),
      variants: variants.map((variant) => ({ ...variant, ...saleFields(flashSales, variant.price) })),
      crossSells,
    };
  }

  async compare(productIds: string[]) {
    const ids = Array.from(new Set(productIds)).slice(0, 4);
    const rows = await this.prisma.product.findMany({
      where: { id: { in: ids }, isPublished: true },
      include: {
        brand: true,
        category: true,
        variants: { orderBy: [{ price: 'asc' }, { sku: 'asc' }] },
        flashSales: activeSales(new Date()),
      },
    });
    if (new Set(rows.map((row) => row.categoryId)).size > 1) {
      throw new BadRequestException('Chọn sản phẩm cùng danh mục để so sánh');
    }
    const byId = new Map(rows.map(({ flashSales, ...row }) => {
      const variant = row.variants.find(({ stock }) => stock > 0) ?? row.variants[0];
      const price = variant?.price ?? row.price;
      return [row.id, { ...row, price, ...saleFields(flashSales, price) }];
    }));
    const products = ids.flatMap((id) => byId.get(id) ?? []);
    const specKeys = Array.from(new Set(products.flatMap((product) => Object.keys(product.specs ?? {}))));
    return { products, specKeys };
  }
}
