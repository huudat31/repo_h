import { PrismaClient, StockMovementKind } from '@prisma/client';
import { HOUSEHOLD_BRANDS, HOUSEHOLD_CATEGORIES, HOUSEHOLD_PRODUCTS } from './household-catalog.data';

/**
 * Idempotent, additive household catalog seed (~100 products across 8 core household
 * categories and 16 subcategories). Never deletes or overwrites existing records.
 */
export async function seedHouseholdCatalog(prisma: PrismaClient) {
  console.log(
    `🏡 Seeding household catalog (${HOUSEHOLD_BRANDS.length} brands, ${HOUSEHOLD_CATEGORIES.length} categories, ${HOUSEHOLD_PRODUCTS.length} products)...`,
  );

  // 1. Brands (upsert with update: {} so existing rows are never overwritten)
  const brandIds = new Map<string, string>();
  for (const brand of HOUSEHOLD_BRANDS) {
    const row = await prisma.brand.upsert({
      where: { slug: brand.slug },
      update: {},
      create: { name: brand.name, slug: brand.slug, origin: brand.origin },
      select: { id: true, slug: true },
    });
    brandIds.set(row.slug, row.id);
  }

  // 2. Categories: top-level first, then subcategories referencing parentId
  const categoryIds = new Map<string, string>();
  const topCategories = HOUSEHOLD_CATEGORIES.filter((c) => !c.parentSlug);
  const subCategories = HOUSEHOLD_CATEGORIES.filter((c) => c.parentSlug);

  for (const cat of topCategories) {
    const row = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        imageUrl: cat.imageUrl,
      },
      select: { id: true, slug: true },
    });
    categoryIds.set(row.slug, row.id);
  }

  for (const cat of subCategories) {
    const parentId = cat.parentSlug ? categoryIds.get(cat.parentSlug) : undefined;
    const row = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        imageUrl: cat.imageUrl,
        parentId: parentId ?? null,
      },
      select: { id: true, slug: true },
    });
    categoryIds.set(row.slug, row.id);
  }

  // 3. Products (additive & idempotent — interleaved round-robin across the 8 categories so newest listings show full household diversity)
  let createdProducts = 0;
  let createdFlashSales = 0;
  const now = new Date();
  const flashEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const buckets = new Map<string, typeof HOUSEHOLD_PRODUCTS>();
  const parentBySlug = new Map(HOUSEHOLD_CATEGORIES.map((c) => [c.slug, c.parentSlug ?? c.slug]));
  for (const item of HOUSEHOLD_PRODUCTS) {
    const group = parentBySlug.get(item.categorySlug) ?? item.categorySlug;
    const list = buckets.get(group) ?? [];
    list.push(item);
    buckets.set(group, list);
  }
  const orderedProducts: typeof HOUSEHOLD_PRODUCTS = [];
  const queues = Array.from(buckets.values());
  let remaining = true;
  while (remaining) {
    remaining = false;
    for (const q of queues) {
      const next = q.shift();
      if (next) {
        orderedProducts.push(next);
        remaining = true;
      }
    }
  }

  for (let index = 0; index < orderedProducts.length; index++) {
    const item = orderedProducts[index];
    const staggeredCreatedAt = new Date(now.getTime() - (orderedProducts.length - index) * 60_000);
    const categoryId = categoryIds.get(item.categorySlug);
    const brandId = brandIds.get(item.brandSlug);
    if (!categoryId) {
      throw new Error(`Missing category slug: ${item.categorySlug}`);
    }

    const existing = await prisma.product.findFirst({
      where: { OR: [{ slug: item.slug }, { sku: item.sku }] },
      select: { id: true },
    });

    let productId: string;
    if (existing) {
      productId = existing.id;
    } else {
      const variants = item.variants ?? [];
      const created = await prisma.product.create({
        data: {
          name: item.name,
          slug: item.slug,
          sku: item.sku,
          shortDescription: item.shortDescription,
          description: item.description,
          price: item.price,
          originalPrice: item.originalPrice ?? null,
          stock: variants.length ? 0 : item.stock,
          images: item.images,
          isPublished: true,
          specs: item.specs,
          categoryId,
          brandId: brandId ?? null,
          warrantyMonths: item.warrantyMonths,
          powerWatts: item.powerWatts ?? null,
          lowStockThreshold: 5,
          createdAt: staggeredCreatedAt,
          variants: variants.length
            ? {
                create: variants.map((v) => ({
                  name: v.name,
                  sku: v.sku,
                  price: v.price,
                  stock: v.stock,
                })),
              }
            : undefined,
        },
        include: { variants: { select: { id: true, stock: true } } },
      });
      productId = created.id;
      createdProducts += 1;

      // Record opening inventory ledger for newly seeded products only
      const ledgerRows = created.variants.length
        ? created.variants
            .filter((v) => v.stock > 0)
            .map((v) => ({
              productId: created.id,
              variantId: v.id,
              quantity: v.stock,
              kind: StockMovementKind.RECEIPT,
              reason: 'Nhập tồn đầu kỳ danh mục gia dụng',
            }))
        : created.stock > 0
          ? [
              {
                productId: created.id,
                variantId: null,
                quantity: created.stock,
                kind: StockMovementKind.RECEIPT,
                reason: 'Nhập tồn đầu kỳ danh mục gia dụng',
              },
            ]
          : [];
      if (ledgerRows.length) {
        await prisma.stockMovement.createMany({ data: ledgerRows });
      }
    }

    // 4. Optional active Flash Sale (only create if no active sale exists yet)
    if (item.flashSalePrice && item.flashSalePrice < item.price) {
      const activeSale = await prisma.flashSale.findFirst({
        where: { productId, isActive: true, endsAt: { gt: now } },
        select: { id: true },
      });
      if (!activeSale) {
        await prisma.flashSale.create({
          data: {
            productId,
            salePrice: item.flashSalePrice,
            startsAt: new Date(now.getTime() - 60 * 60 * 1000),
            endsAt: flashEnd,
            quantityLimit: 25,
            isActive: true,
          },
        });
        createdFlashSales += 1;
      }
    }
  }

  // 5. Additional household vouchers (idempotent upsert with update: {})
  const householdVouchers = [
    {
      code: 'GIADUNG10',
      title: 'Giảm 10% (tối đa 200.000đ) cho đơn gia dụng từ 500.000đ',
      discountType: 'PERCENT',
      discountValue: 10,
      minOrderValue: 500000,
      maxDiscount: 200000,
      usageLimit: 200,
      validFrom: now,
      validTo: new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000),
    },
    {
      code: 'FREESHIP30',
      title: 'Giảm 30.000đ phí vận chuyển cho đơn từ 300.000đ',
      discountType: 'FIXED',
      discountValue: 30000,
      minOrderValue: 300000,
      maxDiscount: 30000,
      usageLimit: 300,
      validFrom: now,
      validTo: new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000),
    },
  ];
  for (const v of householdVouchers) {
    await prisma.voucher.upsert({
      where: { code: v.code },
      update: {},
      create: v,
    });
  }

  console.log(
    `✅ Household catalog ready: ${createdProducts} new products added (${HOUSEHOLD_PRODUCTS.length} catalog items ensured), ${createdFlashSales} flash sales activated.`,
  );
  return { totalDefined: HOUSEHOLD_PRODUCTS.length, createdProducts, createdFlashSales };
}

if (require.main === module) {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_HOUSEHOLD_SEED !== '1') {
    console.error('Refusing to seed demo catalog in NODE_ENV=production without ALLOW_HOUSEHOLD_SEED=1');
    process.exit(1);
  }
  const prisma = new PrismaClient();
  seedHouseholdCatalog(prisma)
    .catch((err) => {
      console.error(err);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
