-- Allow targeting a specific product variant in Flash Sale campaigns (NULL = product-wide)
ALTER TABLE "flash_sales" ADD COLUMN IF NOT EXISTS "variantId" TEXT;

CREATE INDEX IF NOT EXISTS "flash_sales_productId_variantId_startsAt_endsAt_idx"
  ON "flash_sales"("productId", "variantId", "startsAt", "endsAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'flash_sales_variantId_fkey') THEN
    ALTER TABLE "flash_sales"
      ADD CONSTRAINT "flash_sales_variantId_fkey"
      FOREIGN KEY ("variantId") REFERENCES "product_variants"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
