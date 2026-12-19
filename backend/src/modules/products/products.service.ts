import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ListProductsQueryDto, ProductSort } from './products.dto';

type Sale = {
  variantId?: string | null;
  salePrice: number;
  startsAt: Date;
  endsAt: Date;
  soldCount: number;
  quantityLimit: number | null;
};

function effectiveSalePrice(sale: Sale, targetPrice: number, variantId?: string | null, basePrice?: number): number {
  if (sale.variantId) return Math.round(sale.salePrice);
  if (variantId && basePrice != null && targetPrice > basePrice) {
    return Math.round(sale.salePrice + (targetPrice - basePrice));
  }
  return Math.round(sale.salePrice);
}

function saleFields(
  sales: Sale[],
  price: number,
  options?: { variantId?: string | null; basePrice?: number },
) {
  const available = sales.filter((item) => item.quantityLimit === null || item.soldCount < item.quantityLimit);
  const variantId = options?.variantId ?? null;
  const basePrice = options?.basePrice;
  const variantSale = variantId
    ? available.find((item) => item.variantId === variantId && item.salePrice < price)
    : undefined;
  const productSale = available.find((item) => {
    if (item.variantId != null) return false;
    return effectiveSalePrice(item, price, variantId, basePrice) < price;
  });
  const sale = variantSale ?? productSale;
  const computedPrice = sale ? effectiveSalePrice(sale, price, variantId, basePrice) : null;
  return {
    isFlashSaleActive: Boolean(sale),
    flashPrice: computedPrice,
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
  best_selling: Prisma.sql`"soldCount" DESC, "createdAt" DESC, id`,
};

type CatalogRow = { id: string; price: number; avgRating: number | null; reviewCount: number; soldCount?: number };

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListProductsQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const ordering =
      query.onSale && !query.sort
        ? Prisma.sql`"hasFlashSale" DESC, "createdAt" DESC, id`
        : sortOrder[query.sort ?? 'newest'];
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
      conditions.push(Prisma.sql`(unaccent(p.name) ILIKE unaccent(${term}) OR p.sku ILIKE ${term} OR unaccent(COALESCE(p.description, '')) ILIKE unaccent(${term}))`);
    }
    if (query.categoryId) conditions.push(Prisma.sql`p."categoryId" IN (SELECT id FROM children)`);
    if (query.brandSlug) conditions.push(Prisma.sql`EXISTS (SELECT 1 FROM brands b WHERE b.id = p."brandId" AND b.slug = ${query.brandSlug})`);
    if (query.hasInverter) conditions.push(Prisma.sql`p.specs->>'inverter' ILIKE 'có%'`);
    if (query.onSale) conditions.push(Prisma.sql`(fs."salePrice" IS NOT NULL OR (p."originalPrice" IS NOT NULL AND p."originalPrice" > COALESCE(v.price, p.price)))`);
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
            (fs."salePrice" IS NOT NULL) AS "hasFlashSale",
            r.rating, r."reviewCount", COALESCE(sold.qty, 0)::int AS "soldCount"
          FROM products p
          LEFT JOIN LATERAL (
            SELECT variant.id, variant.price FROM product_variants variant
            WHERE variant."productId" = p.id
            ORDER BY (variant.stock > 0) DESC, variant.price, variant.sku LIMIT 1
          ) v ON true
          LEFT JOIN LATERAL (
            SELECT MIN(variant.price) AS "minPrice" FROM product_variants variant
            WHERE variant."productId" = p.id
          ) mv ON true
          LEFT JOIN LATERAL (
            SELECT
              CASE
                WHEN f."variantId" IS NOT NULL THEN f."salePrice"
                WHEN v.id IS NOT NULL AND mv."minPrice" IS NOT NULL AND v.price > mv."minPrice"
                  THEN f."salePrice" + (v.price - mv."minPrice")
                ELSE f."salePrice"
              END AS "salePrice"
            FROM flash_sales f
            WHERE f."productId" = p.id AND f."isActive" AND f."startsAt" <= ${at} AND f."endsAt" > ${at}
              AND (f."quantityLimit" IS NULL OR f."soldCount" < f."quantityLimit")
              AND (f."variantId" IS NULL OR f."variantId" = v.id)
              AND (
                CASE
                  WHEN f."variantId" IS NOT NULL THEN f."salePrice"
                  WHEN v.id IS NOT NULL AND mv."minPrice" IS NOT NULL AND v.price > mv."minPrice"
                    THEN f."salePrice" + (v.price - mv."minPrice")
                  ELSE f."salePrice"
                END
              ) < COALESCE(v.price, p.price)
            ORDER BY (f."variantId" IS NOT NULL) DESC, f."salePrice", f.id LIMIT 1
          ) fs ON true
          LEFT JOIN LATERAL (
            SELECT AVG(r.rating) AS rating, COUNT(*)::int AS "reviewCount"
            FROM product_reviews r WHERE r."productId" = p.id
          ) r ON true
          LEFT JOIN LATERAL (
            SELECT COALESCE(SUM(oi.quantity), 0)::int AS qty
            FROM order_items oi
            JOIN orders o ON o.id = oi."orderId"
            WHERE oi."productId" = p.id AND o.status <> 'CANCELLED'
          ) sold ON true
          WHERE ${Prisma.join(conditions, ' AND ')}
        )
        SELECT (SELECT COUNT(*)::int FROM matching) AS total,
          (SELECT COALESCE(jsonb_agg(
            jsonb_build_object('id', id, 'price', price, 'avgRating', ROUND(rating, 1), 'reviewCount', "reviewCount", 'soldCount', "soldCount")
            ORDER BY ${ordering}
          ), '[]'::jsonb)
          FROM (SELECT * FROM matching ORDER BY ${ordering} LIMIT ${limit} OFFSET ${skip}) page_rows) AS rows
      `;
      const ids = result.rows.map(({ id }) => id);
      const products = ids.length ? await tx.product.findMany({
        where: { id: { in: ids }, isPublished: true },
        include: { category: true, brand: true, flashSales: activeSales(at), variants: { select: { id: true, stock: true, price: true } } },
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
        const pricedVariants = variants.filter((row): row is { id: string; stock: number; price: number } => typeof row.price === 'number');
        const defaultVariant = pricedVariants.length
          ? [...pricedVariants].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || a.price - b.price)[0]
          : undefined;
        const basePrice = pricedVariants.length ? Math.min(...pricedVariants.map((v) => v.price)) : price;
        return {
          ...product,
          price,
          ...saleFields(flashSales, price, { variantId: defaultVariant?.id, basePrice }),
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
    const at = new Date();
    const siblingCategoryIds = product.category?.parentId
      ? (await this.prisma.category.findMany({
          where: { OR: [{ id: product.categoryId }, { parentId: product.category.parentId }] },
          select: { id: true },
        })).map((c) => c.id)
      : [product.categoryId];

    const [crossSells, relatedRaw] = await Promise.all([
      product.crossSellIds.length
        ? this.prisma.product.findMany({
            where: { id: { in: product.crossSellIds }, isPublished: true },
            include: { brand: true, category: true, flashSales: activeSales(at), variants: { select: { id: true, stock: true, price: true } } },
          })
        : Promise.resolve([]),
      this.prisma.product.findMany({
        where: {
          id: { not: product.id },
          categoryId: { in: siblingCategoryIds },
          isPublished: true,
        },
        include: { brand: true, category: true, flashSales: activeSales(at), variants: { select: { id: true, stock: true, price: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        take: 4,
      }),
    ]);

    const formatCard = (row: (typeof relatedRaw)[number]) => {
      const { flashSales: rowSales, variants: rowVariants, ...rest } = row;
      const lowestVariant = rowVariants.length
        ? [...rowVariants].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || a.price - b.price)[0]
        : undefined;
      const effectiveBase = lowestVariant?.price ?? row.price;
      const minBasePrice = rowVariants.length ? Math.min(...rowVariants.map((v) => v.price)) : row.price;
      return {
        ...rest,
        price: effectiveBase,
        ...saleFields(rowSales, effectiveBase, { variantId: lowestVariant?.id, basePrice: minBasePrice }),
        hasVariants: rowVariants.length > 0,
        availableStock: rowVariants.length ? rowVariants.reduce((sum, v) => sum + v.stock, 0) : row.stock,
      };
    };

    const productMinBase = variants.length ? Math.min(...variants.map((v) => v.price)) : product.price;
    return {
      ...details,
      ...saleFields(flashSales, product.price, { basePrice: productMinBase }),
      variants: variants.map((variant) => ({
        ...variant,
        ...saleFields(flashSales, variant.price, { variantId: variant.id, basePrice: productMinBase }),
      })),
      crossSells: crossSells.map(formatCard),
      relatedProducts: relatedRaw.map(formatCard),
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
      const minBasePrice = row.variants.length ? Math.min(...row.variants.map((v) => v.price)) : row.price;
      return [row.id, { ...row, price, ...saleFields(flashSales, price, { variantId: variant?.id, basePrice: minBasePrice }) }];
    }));
    const products = ids.flatMap((id) => byId.get(id) ?? []);
    const specKeys = Array.from(new Set(products.flatMap((product) => Object.keys(product.specs ?? {}))));
    return { products, specKeys };
  }

  async findCardsByIds(ids: string[]) {
    if (!ids.length) return [];
    const at = new Date();
    const [rows, ratings] = await Promise.all([
      this.prisma.product.findMany({
        where: { id: { in: ids }, isPublished: true },
        include: {
          brand: true,
          category: true,
          flashSales: activeSales(at),
          variants: { select: { id: true, stock: true, price: true } },
        },
      }),
      this.prisma.productReview.groupBy({
        by: ['productId'],
        where: { productId: { in: ids } },
        _avg: { rating: true },
        _count: { _all: true },
      }),
    ]);

    const ratingByProduct = new Map(
      ratings.map((row) => [
        row.productId,
        {
          avgRating: row._avg.rating != null ? Number(row._avg.rating.toFixed(1)) : null,
          reviewCount: row._count._all,
        },
      ]),
    );

    const byId = new Map(
      rows.map(({ flashSales, variants, ...product }) => {
        const lowestVariant = variants.length
          ? [...variants].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || a.price - b.price)[0]
          : undefined;
        const effectiveBase = lowestVariant?.price ?? product.price;
        const minBasePrice = variants.length ? Math.min(...variants.map((v) => v.price)) : product.price;
        const rating = ratingByProduct.get(product.id);
        return [
          product.id,
          {
            ...product,
            price: effectiveBase,
            ...saleFields(flashSales, effectiveBase, { variantId: lowestVariant?.id, basePrice: minBasePrice }),
            avgRating: rating?.avgRating ?? null,
            reviewCount: rating?.reviewCount ?? 0,
            hasVariants: variants.length > 0,
            availableStock: variants.length ? variants.reduce((sum, v) => sum + v.stock, 0) : product.stock,
          },
        ];
      }),
    );

    return ids.flatMap((id) => {
      const card = byId.get(id);
      return card ? [card] : [];
    });
  }
}
