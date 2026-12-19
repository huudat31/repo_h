-- 1. Enable PostgreSQL unaccent extension for accent-insensitive Vietnamese product search
CREATE EXTENSION IF NOT EXISTS unaccent;

-- 2. Per-user voucher usage limit (optional; NULL = unlimited per user within global usageLimit)
ALTER TABLE "vouchers" ADD COLUMN IF NOT EXISTS "maxPerUser" INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'vouchers_max_per_user_positive') THEN
    ALTER TABLE "vouchers"
      ADD CONSTRAINT "vouchers_max_per_user_positive" CHECK ("maxPerUser" IS NULL OR "maxPerUser" >= 1);
  END IF;
END $$;

-- 3. High-traffic composite and foreign-key indexes for production scale
CREATE INDEX IF NOT EXISTS "addresses_userId_idx" ON "addresses"("userId");
CREATE INDEX IF NOT EXISTS "products_isPublished_createdAt_idx" ON "products"("isPublished", "createdAt");
CREATE INDEX IF NOT EXISTS "product_variants_productId_idx" ON "product_variants"("productId");
CREATE INDEX IF NOT EXISTS "warranty_records_orderId_idx" ON "warranty_records"("orderId");
CREATE INDEX IF NOT EXISTS "orders_userId_idx" ON "orders"("userId");
CREATE INDEX IF NOT EXISTS "orders_status_createdAt_idx" ON "orders"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "orders_completedAt_idx" ON "orders"("completedAt");
CREATE INDEX IF NOT EXISTS "orders_recipientPhone_idx" ON "orders"("recipientPhone");
CREATE INDEX IF NOT EXISTS "order_items_orderId_idx" ON "order_items"("orderId");
CREATE INDEX IF NOT EXISTS "order_items_productId_idx" ON "order_items"("productId");
CREATE INDEX IF NOT EXISTS "order_items_variantId_idx" ON "order_items"("variantId");
