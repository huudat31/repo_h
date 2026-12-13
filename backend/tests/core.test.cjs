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
const { OperationsService } = require('../src/modules/operations/operations.service');
const { WarrantyService, warrantyEndDate } = require('../src/modules/warranty/warranty.service');
const { RateLimitGuard } = require('../src/modules/security/rate-limit');
const { MailService } = require('../src/modules/notifications/mail.service');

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
