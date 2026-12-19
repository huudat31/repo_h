-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_audit_logs" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorEmail" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "resourceId" TEXT,
    "summary" TEXT NOT NULL,
    "metadata" JSONB,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_tokenHash_key" ON "password_reset_tokens"("tokenHash");
CREATE INDEX "password_reset_tokens_userId_expiresAt_idx" ON "password_reset_tokens"("userId", "expiresAt");
CREATE INDEX "admin_audit_logs_createdAt_idx" ON "admin_audit_logs"("createdAt");
CREATE INDEX "admin_audit_logs_resource_createdAt_idx" ON "admin_audit_logs"("resource", "createdAt");

-- AddForeignKey
ALTER TABLE "password_reset_tokens"
  ADD CONSTRAINT "password_reset_tokens_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Monetary & Inventory Integrity Constraints
ALTER TABLE "products"
  ADD CONSTRAINT "products_price_positive_chk" CHECK ("price" > 0),
  ADD CONSTRAINT "products_stock_non_negative_chk" CHECK ("stock" >= 0),
  ADD CONSTRAINT "products_low_stock_threshold_non_negative_chk" CHECK ("lowStockThreshold" >= 0);

ALTER TABLE "product_variants"
  ADD CONSTRAINT "product_variants_price_positive_chk" CHECK ("price" > 0),
  ADD CONSTRAINT "product_variants_stock_non_negative_chk" CHECK ("stock" >= 0);

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_total_amount_non_negative_chk" CHECK ("totalAmount" >= 0),
  ADD CONSTRAINT "orders_shipping_fee_non_negative_chk" CHECK ("shippingFee" >= 0),
  ADD CONSTRAINT "orders_discount_amount_non_negative_chk" CHECK ("discountAmount" >= 0),
  ADD CONSTRAINT "orders_final_amount_non_negative_chk" CHECK ("finalAmount" >= 0);

ALTER TABLE "flash_sales"
  ADD CONSTRAINT "flash_sales_sale_price_positive_chk" CHECK ("salePrice" > 0),
  ADD CONSTRAINT "flash_sales_sold_count_non_negative_chk" CHECK ("soldCount" >= 0);
