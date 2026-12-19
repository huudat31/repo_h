const assert = require('node:assert/strict');
const { test } = require('node:test');
const { randomUUID } = require('node:crypto');
const { plainToInstance } = require('class-transformer');
const { validate } = require('class-validator');
const { Role } = require('@prisma/client');

const { HealthController } = require('../src/modules/health/health.controller');
const { ListProductsQueryDto } = require('../src/modules/products/products.dto');
const { ProductsService } = require('../src/modules/products/products.service');
const { PaymentsService } = require('../src/modules/payments/payments.service');
const { OrdersService } = require('../src/modules/orders/orders.service');
const { OrdersController } = require('../src/modules/orders/orders.controller');
const { OperationsService } = require('../src/modules/operations/operations.service');
const { OperationsController } = require('../src/modules/operations/operations.controller');
const { detectImageType } = require('../src/modules/operations/uploads.controller');
const { RedisService } = require('../src/modules/redis/redis.service');
const { AuthService } = require('../src/modules/auth/auth.service');
const {
  BrandCreate,
  ProductUpdate,
  ServiceAddonCreate,
  UserUpdate,
  VariantUpdate,
} = require('../src/modules/operations/operations.dto');
const { WarrantyService, warrantyEndDate } = require('../src/modules/warranty/warranty.service');
const { RateLimitGuard } = require('../src/modules/security/rate-limit');
const { MailService } = require('../src/modules/notifications/mail.service');
const { ReviewsService } = require('../src/modules/reviews/reviews.service');

test('readiness allows an empty catalog and does not leak database errors', async () => {
  const emptyDatabase = new HealthController({ $queryRaw: async () => [] });
  assert.deepEqual(await emptyDatabase.readiness(), { status: 'ok', database: 'up' });

  const offlineDatabase = new HealthController({
    $queryRaw: async () => { throw new Error('test-only connection details'); },
  });
  await assert.rejects(offlineDatabase.readiness(), (error) => {
    assert.equal(error.getStatus(), 503);
    assert.deepEqual(error.getResponse(), { status: 'unavailable', database: 'down' });
    return true;
  });
});

test('list query treats empty values as absent and rejects duplicate or invalid filters', async () => {
  const optional = plainToInstance(ListProductsQueryDto, { minPrice: '  ', page: '2', hasInverter: 'false', sort: 'rating_desc' });
  assert.deepEqual(await validate(optional), []);
  assert.equal(optional.minPrice, undefined);
  assert.equal(optional.page, 2);
  assert.equal(optional.hasInverter, false);

  const invalid = plainToInstance(ListProductsQueryDto, { minPrice: ['1', '2'], sort: 'invalid', limit: '101' });
  const errors = await validate(invalid);
  assert.deepEqual(errors.map(({ property }) => property).sort(), ['limit', 'minPrice', 'sort']);

  const commercial = plainToInstance(ListProductsQueryDto, { sort: 'best_selling', onSale: 'true' });
  assert.deepEqual(await validate(commercial), []);
  assert.equal(commercial.sort, 'best_selling');
  assert.equal(commercial.onSale, true);
});

test('catalog pricing applies sale and inventory information to the selected page', async () => {
  const id = randomUUID();
  const categoryId = randomUUID();
  const result = {
    $transaction: (work, options) => {
      assert.equal(options.isolationLevel, 'RepeatableRead');
      return work({
        $queryRaw: async (strings, ...values) => {
          assert.ok(strings.join(' ').includes('LATERAL'));
          assert.ok(values.some((value) => value?.sql?.includes('"effectivePrice" ASC')));
          return [{ total: 1, rows: [{ id, price: 350, avgRating: 4.5, reviewCount: 2 }] }];
        },
        product: { findMany: async () => [{
          id, categoryId, price: 400, stock: 0, variants: [{ stock: 1 }, { stock: 3 }],
          flashSales: [{ salePrice: 300, endsAt: new Date('2030-01-01T00:00:00Z'), quantityLimit: 5, soldCount: 2 }],
        }] },
      });
    },
  };
  const catalog = await new ProductsService(result).findAll({ sort: 'price_asc' });
  assert.equal(catalog.pagination.total, 1);
  assert.equal(catalog.data[0].price, 350);
  assert.equal(catalog.data[0].flashPrice, 300);
  assert.equal(catalog.data[0].isFlashSaleActive, true);
  assert.equal(catalog.data[0].availableStock, 4);
  assert.equal(catalog.data[0].avgRating, 4.5);
});

test('unconfigured payment methods remain disabled and do not reserve inventory', async () => {
  const disabledGateway = { isConfigured: () => false };
  const service = new PaymentsService(null, disabledGateway, disabledGateway, { get: () => undefined });
  const configuredMethods = service.methods().methods.filter(({ available }) => available);
  assert.deepEqual(configuredMethods, [{ provider: 'COD', available: true }]);
  const order = new OrdersService({ $transaction: () => assert.fail('must not quote with unavailable payment') }, null, service);
  assert.throws(() => order.quote({ paymentProvider: 'VNPAY' }), (error) => error.getStatus() === 400);
});

test('linked order requires ownership while phone lookup is scoped to guest orders', async () => {
  const ownId = randomUUID();
  const otherId = randomUUID();
  const order = {
    id: randomUUID(), userId: ownId, orderCode: 'ORD-TEST1234', recipientPhone: '0901234567',
    shippingAddress: { street: 'test address' }, statusEvents: [], items: [],
  };
  const service = new OrdersService({ order: { findUnique: async () => order } }, null, null);
  await assert.rejects(service.findByCode(order.orderCode, order.recipientPhone, { id: otherId, role: Role.CUSTOMER }),
    (error) => error.getStatus() === 404);
  await assert.rejects(service.findByCode(order.orderCode, order.recipientPhone), (error) => error.getStatus() === 404);
  assert.equal((await service.findByCode(order.orderCode, '', { id: ownId, role: Role.CUSTOMER })).orderCode, order.orderCode);

  order.userId = null;
  const publicOrder = await service.findByCode(order.orderCode, order.recipientPhone);
  assert.equal(publicOrder.orderCode, order.orderCode);
  assert.equal(publicOrder.recipientPhone, undefined);
  assert.equal(publicOrder.shippingAddress, undefined);
});

test('creating a product initializes the variant stock ledger in the same transaction', async () => {
  const categoryId = randomUUID();
  const actorId = randomUUID();
  const productId = randomUUID();
  const variantId = randomUUID();
  const events = [];
  const db = {
    $transaction: (work) => work({
      category: { findUnique: async () => ({ id: categoryId }) },
      product: {
        findFirst: async () => null,
        create: async ({ data }) => {
          assert.equal(data.stock, 0);
          assert.equal(data.variants.create[0].stock, 8);
          return { id: productId, slug: 'test-fixture', isPublished: false, variants: [{ id: variantId, stock: 8 }] };
        },
      },
      productVariant: { findFirst: async () => null },
      stockMovement: { createMany: async ({ data }) => { events.push(...data); } },
    }),
  };
  const ops = new OperationsService(db, { delPattern: async () => {}, del: async () => {} }, {});
  await ops.createProduct({
    name: 'Sản phẩm thử', slug: 'test-fixture', sku: 'TEST-SKU', categoryId, price: 500,
    variants: [{ name: 'Biến thể thử', sku: 'TEST-SKU-A', price: 500, stock: 8 }],
  }, actorId);
  assert.equal(events.length, 1);
  assert.deepEqual({ productId, variantId, quantity: 8, kind: 'RECEIPT', actorId },
    (({ reason, ...entry }) => entry)(events[0]));
});

test('warranty accounts for short months and phone lookups mask the serial number', async () => {
  assert.equal(warrantyEndDate(new Date('2025-01-31T10:00:00Z'), 1).toISOString(), '2025-02-28T10:00:00.000Z');
  assert.equal(warrantyEndDate(new Date('2024-01-31T10:00:00Z'), 1).toISOString(), '2024-02-29T10:00:00.000Z');
  const row = { id: 'fixture', customerPhone: '0901234567', customerName: 'Fixture', serialNumber: 'SAMPLE1234',
    startDate: new Date('2024-01-01'), endDate: new Date('2040-01-01'), status: 'ACTIVE', product: {} };
  const service = new WarrantyService({ warrantyRecord: { findMany: async () => [row] } });
  const [byPhone] = await service.lookup(row.customerPhone);
  assert.equal(byPhone.serialNumber, '••••1234');
  assert.equal(byPhone.customerPhone, undefined);
  assert.equal(byPhone.customerName, undefined);
  assert.equal((await service.lookup(row.serialNumber))[0].serialNumber, row.serialNumber);
});

test('checkout transaction stops before writing an order if stock changed during allocation', async () => {
  const productId = randomUUID();
  const db = {
    $transaction: (work) => work({
      product: {
        findMany: async () => [{ id: productId, name: 'Fixture', stock: 1, price: 300, variants: [] }],
        updateMany: async ({ where }) => {
          assert.equal(where.stock.gte, 1);
          return { count: 0 };
        },
      },
      flashSale: { findMany: async () => [] },
      order: { create: async () => assert.fail('an unavailable item must not create an order') },
    }),
  };
  const orders = new OrdersService(db, null, { assertAvailable: () => {} });
  await assert.rejects(orders.createOrder({ recipientPhone: '0901234567', items: [{ productId, quantity: 1 }] }),
    (error) => error.getStatus() === 409);
});

test('order confirmation email renders product descriptions as text', async () => {
  const mail = new MailService({ get: (key, fallback) => key === 'MAIL_DRIVER' ? 'nodemailer' : fallback });
  mail.sendMail = async ({ html }) => {
    assert.match(html, /&lt;item&gt; &amp; fixture/);
    assert.doesNotMatch(html, /<item>/);
    return true;
  };
  assert.ok(await mail.sendOrderConfirmationEmail({ items: [{ productName: '<item> & fixture', price: 100, quantity: 1 }] },
    'qa@example.invalid'));
});

test('order retry reuses the original checkout and its reservation', async () => {
  const productId = randomUUID();
  const item = { id: productId, name: 'Có hàng', sku: 'QA-01', stock: 1, price: 100000, variants: [], warrantyMonths: 12 };
  let saved;
  let reservations = 0;
  let ledgerEntries = 0;
  const tx = {
    order: {
      findUnique: async ({ where }) => saved?.idempotencyKey === where.idempotencyKey ? saved : null,
      create: async ({ data }) => (saved = { ...data, id: randomUUID() }),
    },
    product: {
      findMany: async () => [item],
      updateMany: async ({ where, data }) => {
        assert.equal(where.stock.gte, 1);
        item.stock -= data.stock.decrement;
        reservations++;
        return { count: 1 };
      },
    },
    flashSale: { findMany: async () => [] },
    serviceAddon: { findMany: async () => [] },
    stockMovement: { createMany: async ({ data }) => { ledgerEntries += data.length; } },
  };
  const orders = new OrdersService({
    $transaction: (work, options) => {
      assert.equal(options.isolationLevel, 'Serializable');
      return work(tx);
    },
  }, null, { assertAvailable() {} });
  const request = {
    paymentProvider: 'COD', recipientPhone: '0900000001', recipientName: 'QA',
    shippingAddress: { detailAddress: 'Địa chỉ thử' }, idempotencyKey: randomUUID(),
    items: [{ productId, quantity: 1 }],
  };
  const first = await orders.createOrder(request);
  const duplicate = await orders.createOrder(request);
  assert.equal(first.id, duplicate.id);
  assert.equal(item.stock, 0);
  assert.equal(reservations, 1);
  assert.equal(ledgerEntries, 1);
  await assert.rejects(orders.createOrder({ ...request, idempotencyKey: randomUUID() }), (error) => error.getStatus() === 409);
});

test('rate limit rejects repeated sign-in scope requests with a retry time', async () => {
  const guard = new RateLimitGuard(
    { get: () => ({ name: 'unit-login', windowMs: 60_000, addressLimit: 50, subjectLimit: 1, subject: (request) => request.body.email }) },
    { incrementWindow: async () => null },
  );
  const responseHeaders = new Map();
  const request = { ip: '192.0.2.2', body: { email: ' QA@example.test ' } };
  const context = {
    getHandler: () => null,
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => ({ setHeader: (key, value) => responseHeaders.set(key, value) }) }),
  };
  assert.equal(await guard.canActivate(context), true);
  request.body.email = 'qa@example.test';
  request.ip = '192.0.2.3';
  await assert.rejects(guard.canActivate(context), (error) => error.getStatus() === 429);
  assert.equal(responseHeaders.get('Retry-After'), 60);
});

test('admin CRUD DTOs validate and normalize extended update/create payloads', async () => {
  const userDto = plainToInstance(UserUpdate, {
    fullName: '  Nguyễn Văn Mới  ',
    email: '  New.Staff@TechStore.VN ',
    phone: '   ',
    password: 'NewPassword@2026',
    role: Role.STAFF,
  });
  assert.deepEqual(await validate(userDto), []);
  assert.equal(userDto.fullName, 'Nguyễn Văn Mới');
  assert.equal(userDto.email, 'new.staff@techstore.vn');
  assert.equal(userDto.phone, null);

  const brandDto = plainToInstance(BrandCreate, {
    name: '  Lock&Lock  ',
    slug: 'lock-and-lock',
    origin: '  ',
    logoUrl: '/images/brands/lock.png',
  });
  assert.deepEqual(await validate(brandDto), []);
  assert.equal(brandDto.origin, null);

  const addonDto = plainToInstance(ServiceAddonCreate, {
    name: 'Lắp đặt nhanh',
    code: ' install_fast ',
    price: 200000,
    description: '',
  });
  assert.deepEqual(await validate(addonDto), []);
  assert.equal(addonDto.code, 'INSTALL_FAST');
  assert.equal(addonDto.description, null);

  const variantDto = plainToInstance(VariantUpdate, { name: 'Bản 6L', sku: 'SKU-6L', price: 1500000 });
  assert.deepEqual(await validate(variantDto), []);

  const productDto = plainToInstance(ProductUpdate, { slug: 'san-pham-moi', brandId: '', originalPrice: 2000000 });
  assert.deepEqual(await validate(productDto), []);
  assert.equal(productDto.brandId, null);
});

test('safe delete returns 409 Conflict when product, variant, or user has orders/warranty', async () => {
  const productId = randomUUID();
  const variantId = randomUUID();
  const userId = randomUUID();
  const adminId = randomUUID();
  const noopCache = { delPattern: async () => {}, del: async () => {} };
  const removedSearch = [];
  const search = { removeProduct: async (id) => removedSearch.push(id) };

  const blockedProductOps = new OperationsService({
    $transaction: (work) => work({
      product: { findUnique: async () => ({ id: productId, slug: 'demo', variants: [{ id: variantId }] }) },
      orderItem: { count: async () => 1 },
      warrantyRecord: { count: async () => 0 },
    }),
  }, noopCache, search);
  await assert.rejects(blockedProductOps.deleteProduct(productId), (err) => err.getStatus() === 409);

  let productDeleted = false;
  const cleanProductOps = new OperationsService({
    $transaction: (work) => work({
      product: {
        findUnique: async () => ({ id: productId, slug: 'demo', variants: [] }),
        delete: async () => { productDeleted = true; },
      },
      orderItem: { count: async () => 0 },
      warrantyRecord: { count: async () => 0 },
      flashSale: { deleteMany: async () => ({ count: 0 }) },
      stockMovement: { deleteMany: async () => ({ count: 0 }) },
    }),
  }, noopCache, search);
  assert.deepEqual(await cleanProductOps.deleteProduct(productId), { deleted: true, id: productId });
  assert.equal(productDeleted, true);
  assert.deepEqual(removedSearch, [productId]);

  const blockedVariantOps = new OperationsService({
    $transaction: (work) => work({
      productVariant: { findFirst: async () => ({ id: variantId, product: { slug: 'demo' } }) },
      orderItem: { count: async () => 2 },
    }),
  }, noopCache, search);
  await assert.rejects(blockedVariantOps.deleteVariant(productId, variantId), (err) => err.getStatus() === 409);

  const blockedUserOps = new OperationsService({
    $transaction: (work) => work({
      user: { findUnique: async () => ({ id: userId, role: Role.CUSTOMER }) },
      order: { count: async () => 1 },
      warrantyRequest: { count: async () => 0 },
    }),
  }, noopCache, search);
  await assert.rejects(blockedUserOps.deleteUser(userId, adminId), (err) => err.getStatus() === 409);
  await assert.rejects(blockedUserOps.deleteUser(adminId, adminId), (err) => err.getStatus() === 400);

  const adminTargetOps = new OperationsService({
    $transaction: (work) => work({
      user: { findUnique: async () => ({ id: userId, role: Role.ADMIN }) },
    }),
  }, noopCache, search);
  await assert.rejects(adminTargetOps.deleteUser(userId, adminId), (err) => err.getStatus() === 400);
});

test('safe delete returns 409 Conflict for referenced category, brand, voucher, flash sale, and addon', async () => {
  const id = randomUUID();
  const noopCache = { delPattern: async () => {}, del: async () => {} };

  const ops = new OperationsService({
    $transaction: (work) => work({
      category: { findUnique: async () => ({ id, _count: { products: 2, children: 0 } }) },
      brand: { findUnique: async () => ({ id, _count: { products: 1 } }) },
      voucher: { findUnique: async () => ({ id, code: 'USED10', usedCount: 1 }) },
      order: { count: async () => 0 },
      flashSale: { findUnique: async () => ({ id, soldCount: 0 }) },
      orderItem: { count: async () => 1 },
      serviceAddon: { findUnique: async () => ({ id, code: 'INSTALL' }) },
      $queryRaw: async () => [{ found: 1 }],
    }),
  }, noopCache, {});

  await assert.rejects(ops.deleteCategory(id), (err) => err.getStatus() === 409);
  await assert.rejects(ops.deleteBrand(id), (err) => err.getStatus() === 409);
  await assert.rejects(ops.deleteVoucher(id), (err) => err.getStatus() === 409);
  await assert.rejects(ops.deleteFlashSale(id), (err) => err.getStatus() === 409);
  await assert.rejects(ops.deleteAddon(id), (err) => err.getStatus() === 409);
});

test('operations controller rejects STAFF from admin-only delete and management endpoints with 403', async () => {
  const controller = new OperationsController({}, {});
  const staffReq = { user: { id: randomUUID(), email: 'staff@test.local', role: Role.STAFF } };
  const targetId = randomUUID();

  for (const call of [
    () => controller.deleteProduct(staffReq, targetId),
    () => controller.deleteVariant(staffReq, targetId, targetId),
    () => controller.deleteUser(staffReq, targetId),
    () => controller.deleteCategory(staffReq, targetId),
    () => controller.createBrand(staffReq, { name: 'X', slug: 'x' }),
    () => controller.deleteBrand(staffReq, targetId),
    () => controller.deleteVoucher(staffReq, targetId),
    () => controller.deleteFlashSale(staffReq, targetId),
    () => controller.createAddon(staffReq, { name: 'A', code: 'A', price: 0 }),
    () => controller.deleteAddon(staffReq, targetId),
    () => controller.deleteReview(staffReq, targetId),
    () => Promise.resolve().then(() => controller.auditLogs(staffReq, {})),
  ]) {
    await assert.rejects(Promise.resolve().then(call), (err) => err.getStatus() === 403);
  }
});

test('image upload magic-byte detector accepts valid raster formats and rejects spoofed SVG/HTML', () => {
  assert.deepEqual(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), { ext: '.jpg', mimeType: 'image/jpeg' });
  assert.deepEqual(detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])), { ext: '.png', mimeType: 'image/png' });
  assert.deepEqual(detectImageType(Buffer.from('RIFF1234WEBPxxxx')), { ext: '.webp', mimeType: 'image/webp' });
  assert.deepEqual(detectImageType(Buffer.from('GIF89a123456')), { ext: '.gif', mimeType: 'image/gif' });
  assert.equal(detectImageType(Buffer.from('<svg onload=alert(1)></svg>')), null);
  assert.equal(detectImageType(Buffer.from('<html>not an image</html>')), null);
});

test('Redis delPattern scans incrementally and unlinks keys without blocking KEYS command', async () => {
  const redis = new RedisService({ get: () => undefined });
  const unlinked = [];
  let scanCalls = 0;
  redis.isConnected = true;
  redis.client = {
    keys: () => assert.fail('must never call blocking KEYS in production'),
    scan: async (cursor) => {
      scanCalls++;
      return cursor === '0' ? ['42', ['k1', 'k2']] : ['0', ['k3']];
    },
    unlink: async (...keys) => { unlinked.push(...keys); },
  };
  await redis.delPattern('products:*');
  assert.equal(scanCalls, 2);
  assert.deepEqual(unlinked, ['k1', 'k2', 'k3']);
});

test('forgotPassword hides account existence and resetPassword rotates tokenVersion once', async () => {
  const userId = randomUUID();
  let storedToken = null;
  let mailedUrl = '';
  let versionBumped = false;
  const prisma = {
    user: {
      findFirst: async ({ where }) =>
        where.email.equals === 'known@techstore.vn'
          ? { id: userId, email: 'known@techstore.vn', fullName: 'Known User' }
          : null,
    },
    $transaction: async (work) => work({
      passwordResetToken: {
        deleteMany: async () => {},
        create: async ({ data }) => { storedToken = { id: randomUUID(), ...data, usedAt: null, user: { id: userId, isActive: true } }; },
        findUnique: async ({ where }) => (storedToken?.tokenHash === where.tokenHash ? storedToken : null),
        update: async ({ data }) => { storedToken.usedAt = data.usedAt; },
      },
      user: {
        update: async ({ data }) => {
          assert.equal(data.tokenVersion.increment, 1);
          versionBumped = true;
        },
      },
    }),
  };
  const auth = new AuthService(
    prisma,
    { sign: () => 'jwt', verify: () => ({}) },
    { get: () => 'http://localhost:3000' },
    { sendPasswordResetEmail: async (_email, _name, url) => { mailedUrl = url; return true; } },
  );

  const missing = await auth.forgotPassword({ email: 'nobody@techstore.vn' });
  assert.equal(missing.sent, true);
  assert.equal(mailedUrl, '');

  const found = await auth.forgotPassword({ email: 'known@techstore.vn' });
  assert.equal(found.sent, true);
  const rawToken = new URL(mailedUrl).searchParams.get('token');
  assert.ok(rawToken && rawToken.length === 64);

  const reset = await auth.resetPassword({ token: rawToken, newPassword: 'NewStrongPassword2026!' });
  assert.equal(reset.success, true);
  assert.equal(versionBumped, true);

  // Reusing the same reset token must fail with 400
  await assert.rejects(
    auth.resetPassword({ token: rawToken, newPassword: 'AnotherPassword2026!' }),
    (err) => err.getStatus() === 400,
  );
});

test('OrdersController records audit logs for staff status, payment, refund and return actions', async () => {
  const orderId = randomUUID();
  const auditEntries = [];
  const fakeService = {
    updateStatus: async () => ({ id: orderId, orderCode: 'ORD-AUDIT01', status: 'CONFIRMED' }),
    confirmPayment: async () => ({ id: orderId, orderCode: 'ORD-AUDIT01', paymentProvider: 'BANK_TRANSFER' }),
    confirmRefund: async () => ({ id: orderId, orderCode: 'ORD-AUDIT01' }),
    decideReturn: async () => ({ orderId, status: 'APPROVED' }),
    logAudit: async (actor, entry) => { auditEntries.push({ actor, entry }); },
  };
  const controller = new OrdersController(fakeService);
  const req = { user: { id: randomUUID(), email: 'staff@techstore.vn', role: Role.STAFF }, ip: '127.0.0.1' };

  await controller.updateStatus(orderId, { status: 'CONFIRMED', note: 'Đã gọi xác nhận' }, req);
  await controller.confirmPayment(orderId, { reference: 'FT2612170001' }, req);
  await controller.decideReturn(orderId, { status: 'APPROVED', restock: true, note: 'Nguyên seal' }, req);
  await controller.confirmRefund(orderId, { reference: 'RF2612170001' }, req);

  assert.deepEqual(auditEntries.map((x) => x.entry.action), ['STATUS', 'CONFIRM_PAYMENT', 'RETURN', 'CONFIRM_REFUND']);
  assert.ok(auditEntries[0].entry.summary.includes('ORD-AUDIT01'));
  assert.ok(auditEntries[1].entry.summary.includes('FT2612170001'));
  assert.ok(auditEntries[2].entry.summary.includes('hoàn tồn kho'));
  assert.ok(auditEntries[3].entry.summary.includes('RF2612170001'));
});

test('Flash Sale preserves variant price delta for product-wide sales and isolates variant-specific sales', async () => {
  const productId = randomUUID();
  const baseVariantId = randomUUID();
  const proVariantId = randomUUID();
  const endsAt = new Date('2030-01-01T00:00:00Z');
  const makeDb = (flashSales) => ({
    product: {
      findFirst: async () => ({
        id: productId,
        slug: 'espresso-pro',
        name: 'Espresso Pro',
        price: 5_490_000,
        stock: 0,
        categoryId: randomUUID(),
        category: { id: randomUUID(), parentId: null, name: 'Pha chế' },
        brand: { name: 'Philips' },
        crossSellIds: [],
        reviews: [],
        variants: [
          { id: baseVariantId, name: 'Bản Bạc', sku: 'ESP-SLV', price: 5_490_000, stock: 10 },
          { id: proVariantId, name: 'Bản Đen + Cối Xay', sku: 'ESP-BLK', price: 6_290_000, stock: 5 },
        ],
        flashSales,
      }),
      findMany: async () => [],
    },
  });

  // Product-wide sale (variantId: null): base gets 4.69M (-800k), pro gets 5.49M (-800k, NOT 4.69M!)
  const wideDetail = await new ProductsService(makeDb([
    { variantId: null, salePrice: 4_690_000, startsAt: new Date(0), endsAt, soldCount: 0, quantityLimit: 10 },
  ])).findBySlug('espresso-pro');
  assert.equal(wideDetail.variants[0].flashPrice, 4_690_000);
  assert.equal(wideDetail.variants[1].flashPrice, 5_490_000);

  // Variant-specific sale (variantId: baseVariantId): only base variant is discounted
  const targetedDetail = await new ProductsService(makeDb([
    { variantId: baseVariantId, salePrice: 4_690_000, startsAt: new Date(0), endsAt, soldCount: 0, quantityLimit: 10 },
  ])).findBySlug('espresso-pro');
  assert.equal(targetedDetail.variants[0].isFlashSaleActive, true);
  assert.equal(targetedDetail.variants[0].flashPrice, 4_690_000);
  assert.equal(targetedDetail.variants[1].isFlashSaleActive, false);
  assert.equal(targetedDetail.variants[1].flashPrice, null);
});

test('logout increments tokenVersion to permanently revoke refresh tokens and resolveSession rotates cleanly', async () => {
  const userId = randomUUID();
  let version = 0;
  const prisma = {
    user: {
      findUnique: async () => ({
        id: userId,
        email: 'user@techstore.vn',
        fullName: 'Test User',
        phone: null,
        role: Role.CUSTOMER,
        isActive: true,
        tokenVersion: version,
      }),
      updateMany: async ({ where }) => {
        if (where.id === userId && where.tokenVersion === version) {
          version += 1;
          return { count: 1 };
        }
        return { count: 0 };
      },
    },
  };
  const jwt = {
    sign: (payload) => JSON.stringify(payload),
    verify: (raw) => JSON.parse(raw),
  };
  const auth = new AuthService(prisma, jwt, { get: () => 'http://localhost:3000' }, {});
  const oldRefresh = JSON.stringify({ sub: userId, ver: 0, typ: 'refresh' });

  // Before logout, refresh succeeds
  const before = await auth.refresh(oldRefresh);
  assert.equal(before.user.email, 'user@techstore.vn');

  // Logout revokes tokenVersion server-side
  const revoked = await auth.logout({ refreshToken: oldRefresh });
  assert.equal(revoked.revoked, true);
  assert.equal(version, 1);

  // Replaying old refresh token MUST fail with 401
  await assert.rejects(auth.refresh(oldRefresh), (err) => err.getStatus() === 401);

  // resolveSession with old refresh token returns unauthenticated cleanly
  const sessionAfter = await auth.resolveSession({ refreshToken: oldRefresh });
  assert.equal(sessionAfter.authenticated, false);
  assert.equal(sessionAfter.user, null);
});

test('expireStaleOnlineOrders cancels expired unpaid online orders, restocks items & releases flash sale and voucher', async () => {
  const orderId = randomUUID();
  const productId = randomUUID();
  const flashSaleId = randomUUID();
  let restocked = 0;
  let flashReleased = 0;
  let voucherReleased = 0;
  let updatedOrderData = null;

  const staleOrder = {
    id: orderId,
    orderCode: 'ORD-STALE001',
    status: 'PENDING',
    paymentStatus: 'PENDING',
    paymentProvider: 'BANK_TRANSFER',
    inventoryAllocated: true,
    voucherCode: 'GIAM50K',
    createdAt: new Date(Date.now() - 45 * 60_000),
    items: [{ productId, variantId: null, quantity: 2, flashSaleId }],
    statusEvents: [],
    returnRequest: null,
  };
  const tx = {
    order: {
      findUnique: async () => staleOrder,
      update: async ({ data }) => { updatedOrderData = data; return staleOrder; },
    },
    product: { updateMany: async ({ data }) => { restocked += data.stock.increment; return { count: 1 }; } },
    flashSale: { updateMany: async ({ data }) => { flashReleased += data.soldCount.decrement; return { count: 1 }; } },
    stockMovement: { create: async () => ({}) },
    voucher: { updateMany: async ({ data }) => { voucherReleased += data.usedCount.decrement; return { count: 1 }; } },
  };
  const prisma = {
    order: { findMany: async () => [{ id: orderId, orderCode: staleOrder.orderCode }] },
    $transaction: (work) => work(tx),
  };
  const service = new OrdersService(prisma, null, null);
  const count = await service.expireStaleOnlineOrders(30);
  assert.equal(count, 1);
  assert.equal(restocked, 2);
  assert.equal(flashReleased, 2);
  assert.equal(voucherReleased, 1);
  assert.equal(updatedOrderData.status, 'CANCELLED');
  assert.equal(updatedOrderData.paymentStatus, 'FAILED');
  assert.equal(updatedOrderData.inventoryAllocated, false);
});

test('internal ADMIN and STAFF roles are blocked from placing orders with 403 Forbidden', async () => {
  const orders = new OrdersService(null, null, { assertAvailable() {} });
  const admin = { id: randomUUID(), email: 'admin@techstore.vn', role: Role.ADMIN };
  const staff = { id: randomUUID(), email: 'staff@techstore.vn', role: Role.STAFF };
  assert.throws(() => orders.quote({ paymentProvider: 'COD' }, admin), (err) => err.getStatus() === 403);
  await assert.rejects(orders.createOrder({ paymentProvider: 'COD', recipientPhone: '0901234567' }, staff), (err) => err.getStatus() === 403);
});

test('confirmPayment auto-confirms PENDING bank transfer orders and bankDetails returns VietQR bankCode', async () => {
  const orderId = randomUUID();
  const actorId = randomUUID();
  let updatedData = null;
  const order = {
    id: orderId,
    orderCode: 'ORD-BANKQR01',
    status: 'PENDING',
    paymentProvider: 'BANK_TRANSFER',
    paymentStatus: 'PENDING',
    finalAmount: 68_990_000,
    idempotencyKey: null,
    inventoryAllocated: true,
    items: [],
    statusEvents: [],
    returnRequest: null,
  };
  const tx = {
    order: {
      findUnique: async () => order,
      update: async ({ data }) => {
        updatedData = data;
        return { ...order, paymentStatus: data.paymentStatus, status: data.status ?? order.status };
      },
    },
    paymentTransaction: {
      findFirst: async () => null,
      create: async () => ({}),
    },
  };
  const orders = new OrdersService({ $transaction: (work) => work(tx) }, null, null);
  const res = await orders.confirmPayment(orderId, actorId, 'FT261219001');
  assert.equal(res.paymentStatus, 'SUCCESS');
  assert.equal(res.status, 'CONFIRMED');
  assert.equal(updatedData.status, 'CONFIRMED');

  const payments = new PaymentsService(null, { isConfigured: () => false }, { isConfigured: () => false }, {
    get: (k) => ({
      BANK_TRANSFER_BANK_NAME: 'Vietcombank',
      BANK_TRANSFER_ACCOUNT_NUMBER: '1029384756',
      BANK_TRANSFER_ACCOUNT_NAME: 'CONG TY TNHH TECHSTORE GIA DUNG',
    }[k]),
  });
  const bank = payments.bankDetails();
  assert.equal(bank.bankCode, 'VCB');
  assert.equal(bank.paymentTimeoutMinutes, 30);
});

test('buyer self-cancel allows COD CONFIRMED without tracking, blocks tracking/PROCESSING/paid orders', async () => {
  const userId = randomUUID();
  const makeService = (order) => {
    let restocked = 0;
    let voucherReleased = 0;
    const tx = {
      order: {
        findUnique: async () => order,
        update: async ({ data }) => ({ ...order, status: data.status, inventoryAllocated: data.inventoryAllocated }),
      },
      product: { updateMany: async ({ data }) => { restocked += data.stock.increment; return { count: 1 }; } },
      flashSale: { updateMany: async () => ({ count: 1 }) },
      stockMovement: { create: async () => ({}) },
      voucher: { updateMany: async ({ data }) => { voucherReleased += data.usedCount.decrement; return { count: 1 }; } },
    };
    return {
      service: new OrdersService({ $transaction: (work) => work(tx) }, null, null),
      stats: () => ({ restocked, voucherReleased }),
    };
  };

  // 1. COD CONFIRMED without trackingCode -> allowed
  const codConfirmed = {
    id: randomUUID(), orderCode: 'ORD-CODCONF1', userId, status: 'CONFIRMED',
    paymentProvider: 'COD', paymentStatus: 'PENDING', shippingTrackingCode: null,
    voucherCode: 'GIAM50K', idempotencyKey: null, inventoryAllocated: true,
    items: [{ productId: randomUUID(), variantId: null, quantity: 1, flashSaleId: null }],
    statusEvents: [], returnRequest: null,
  };
  const { service: s1, stats: st1 } = makeService(codConfirmed);
  const cancelled = await s1.cancel(codConfirmed.id, userId, 'Đổi địa chỉ giao hàng');
  assert.equal(cancelled.status, 'CANCELLED');
  assert.equal(st1().restocked, 1);
  assert.equal(st1().voucherReleased, 1);

  // 2. COD CONFIRMED WITH trackingCode -> blocked 409
  const codTracked = { ...codConfirmed, id: randomUUID(), shippingTrackingCode: 'GHN-TRACK-99' };
  const { service: s2 } = makeService(codTracked);
  await assert.rejects(s2.cancel(codTracked.id, userId, 'Muốn hủy'), (err) => err.getStatus() === 409);

  // 3. COD PROCESSING -> blocked 409
  const codPacking = { ...codConfirmed, id: randomUUID(), status: 'PROCESSING' };
  const { service: s3 } = makeService(codPacking);
  await assert.rejects(s3.cancel(codPacking.id, userId, 'Muốn hủy'), (err) => err.getStatus() === 409);

  // 4. Online PAID -> blocked 409
  const onlinePaid = {
    ...codConfirmed, id: randomUUID(), status: 'CONFIRMED',
    paymentProvider: 'BANK_TRANSFER', paymentStatus: 'SUCCESS',
  };
  const { service: s4 } = makeService(onlinePaid);
  await assert.rejects(s4.cancel(onlinePaid.id, userId, 'Muốn hủy'), (err) => err.getStatus() === 409);
});

test('cancelGuest verifies guest orderCode + phone, cancels unpaid order & rejects mismatch or user-owned order', async () => {
  const guestOrder = {
    id: randomUUID(), orderCode: 'ORD-GUEST001', userId: null,
    recipientPhone: '0912345678', status: 'PENDING',
    paymentProvider: 'BANK_TRANSFER', paymentStatus: 'PENDING',
    shippingCarrier: 'GHN', shippingTrackingCode: null,
    createdAt: new Date(), updatedAt: new Date(),
    totalAmount: 1_000_000, shippingFee: 30_000, discountAmount: 0, addonAmount: 0, finalAmount: 1_030_000,
    voucherCode: null, idempotencyKey: null, inventoryAllocated: true,
    items: [{ productId: randomUUID(), productName: 'Ấm đun', sku: 'SKU-1', price: 1_000_000, quantity: 1, variantId: null, flashSaleId: null }],
    statusEvents: [], returnRequest: null,
  };
  let restocked = 0;
  const tx = {
    order: {
      findUnique: async ({ where }) => (where.orderCode === 'ORD-GUEST001' ? guestOrder : null),
      update: async ({ data }) => ({ ...guestOrder, status: data.status, statusEvents: [{ status: 'CANCELLED', createdAt: new Date() }] }),
    },
    product: { updateMany: async ({ data }) => { restocked += data.stock.increment; return { count: 1 }; } },
    stockMovement: { create: async () => ({}) },
  };
  const service = new OrdersService({ $transaction: (work) => work(tx) }, null, null);

  // Wrong phone -> 404
  await assert.rejects(service.cancelGuest('ORD-GUEST001', '0988888888', 'Đổi ý'), (err) => err.getStatus() === 404);

  // Correct phone (+84 format normalized) -> cancels and returns redacted guest order
  const res = await service.cancelGuest('ord-guest001', '+84 912 345 678', 'Đặt nhầm sản phẩm');
  assert.equal(res.status, 'CANCELLED');
  assert.equal(restocked, 1);
  assert.equal('recipientPhone' in res, false);
});

test('ReviewsService.findByUser scopes reviews to the authenticated buyer', async () => {
  const userId = randomUUID();
  let capturedWhere = null;
  const reviews = new ReviewsService({
    productReview: {
      findMany: async ({ where }) => {
        capturedWhere = where;
        return [{ id: randomUUID(), productId: randomUUID(), rating: 5, comment: 'Rất tốt!', createdAt: new Date() }];
      },
    },
  });
  const list = await reviews.findByUser(userId);
  assert.deepEqual(capturedWhere, { userId });
  assert.equal(list.length, 1);
  assert.equal(list[0].rating, 5);
});
