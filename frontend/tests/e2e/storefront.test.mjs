import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { chromium } from 'playwright-core';

const base = new URL(process.env.E2E_BASE_URL || 'http://127.0.0.1:3000');
const api = new URL('/api/store/', base);
const viewports = [
  { width: 360, height: 800 }, { width: 390, height: 844 },
  { width: 768, height: 1024 }, { width: 1280, height: 800 },
  { width: 1440, height: 900 }, { width: 1920, height: 1080 },
];

function assertConfigured(base) {
  assert.ok(!base.username && !base.password, 'Use a site origin with no embedded credentials');
}

function endpoint(path) {
  return new URL(path.replace(/^\//, ''), api).href;
}

async function responseJson(response, status = 200) {
  assert.equal(response.status, status, 'Unexpected HTTP status from ' + new URL(response.url).pathname);
  return response.json();
}

test('connected catalog, categories, brands, sorting, filters and a missing product', { timeout: 25_000 }, async () => {
  assertConfigured(base);
  const [catalog, facets, categories, brands] = await Promise.all([
    fetch(endpoint('products?limit=12&sort=price_asc')),
    fetch(endpoint('products/facets')),
    fetch(endpoint('categories')),
    fetch(endpoint('brands')),
  ]).then((results) => Promise.all(results.map((response) => responseJson(response))));

  assert.ok(catalog.data.length > 0, 'A seeded catalog is required for this connected test');
  assert.ok(facets.categories.length && facets.brands.length && categories.length && brands.length);
  const price = (product) => product.flashPrice ?? product.price;
  const costs = catalog.data.map(price);
  assert.deepEqual(costs, costs.toSorted((a, b) => a - b));
  const product = catalog.data[0];
  const params = new URLSearchParams({ search: product.sku, categoryId: product.categoryId, minPrice: String(price(product)) });
  const filtered = await responseJson(await fetch(endpoint('products?' + params)));
  assert.ok(filtered.data.some((candidate) => candidate.id === product.id));
  const detail = await responseJson(await fetch(endpoint('products/slug/' + product.slug)));
  assert.equal(detail.id, product.id);
  assert.equal((await fetch(endpoint('products/slug/not-a-real-techstore-sku-e2e'))).status, 404);
});

describe('Chromium storefront', () => {
  let browser;
  before(async () => {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
      channel: process.env.CHROMIUM_PATH ? undefined : 'chrome',
      timeout: 12_000,
    });
  });
  after(async () => { await browser?.close(); });

  for (const viewport of viewports) {
    test(`public pages fit ${viewport.width}×${viewport.height}`, { timeout: 90_000 }, async (context) => {
      const page = await browser.newPage({ viewport, hasTouch: viewport.width <= 768, reducedMotion: 'reduce' });
      try {
        await page.addInitScript(() => {
          window.qaPerformance = { lcp: 0, cls: 0 };
          new PerformanceObserver((list) => {
            const last = list.getEntries().at(-1);
            if (last) window.qaPerformance.lcp = last.startTime;
          }).observe({ type: 'largest-contentful-paint', buffered: true });
          let windowStart = 0;
          let lastShift = 0;
          let windowScore = 0;
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (entry.hadRecentInput) continue;
              if (windowScore && entry.startTime - lastShift < 1000 && entry.startTime - windowStart < 5000) {
                windowScore += entry.value;
              } else {
                windowScore = entry.value;
                windowStart = entry.startTime;
              }
              lastShift = entry.startTime;
              window.qaPerformance.cls = Math.max(window.qaPerformance.cls, windowScore);
            }
          }).observe({ type: 'layout-shift', buffered: true });
        });
        const uncaught = [];
        page.on('pageerror', (error) => uncaught.push(error.message));
        page.on('console', (message) => {
          if (message.type() === 'error') uncaught.push(message.text());
        });
        page.on('response', (response) => {
          if (new URL(response.url()).origin === base.origin && response.status() >= 500) {
            uncaught.push('HTTP ' + response.status() + ' ' + new URL(response.url()).pathname);
          }
        });
        const checks = [];
        for (const path of ['/', '/products', '/showroom', '/compare', '/cart', '/checkout', '/tai-khoan', '/portal', '/admin', '/tra-cuu-don-hang', '/tra-cuu-bao-hanh']) {
          const response = await page.goto(new URL(path, base).href, { waitUntil: 'load', timeout: 15_000 });
          assert.equal(response.status(), 200, path);
          await page.getByRole('heading', { level: 1 }).first().waitFor({ timeout: 5_000 });
          const stats = await page.evaluate(() => ({
            mains: document.querySelectorAll('main').length,
            overflow: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
            ...window.qaPerformance,
          }));
          checks.push({ path, ...stats });
          assert.equal(stats.mains, 1, path);
          assert.ok(stats.overflow < 2, `${path}: horizontal overflow ${stats.overflow}px`);
          assert.ok(stats.cls <= 0.1, `${path}: measured cumulative layout shift ${stats.cls}`);
        }
        assert.deepEqual(uncaught, []);
        context.diagnostic(JSON.stringify(checks));
      } finally {
        await page.close();
      }
    });
  }

  test('storefront links and loaded images resolve on the main navigation', { timeout: 45_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      const seen = new Set();
      for (const path of ['/', '/products', '/showroom']) {
        await page.goto(new URL(path, base).href, { waitUntil: 'load' });
        const broken = await page.locator('main img').evaluateAll((images) => images
          .filter((image) => image.loading !== 'lazy' && image.complete && image.naturalWidth === 0)
          .map((image) => image.alt));
        assert.deepEqual(broken, [], path);
        for (const href of await page.locator('header a[href], footer a[href], main a[href]').evaluateAll((links) => links.map((link) => link.href))) {
          const url = new URL(href);
          if (url.origin === base.origin && !url.hash) seen.add(url.pathname);
        }
      }
      for (const path of [...seen].slice(0, 24)) {
        const response = await page.request.get(new URL(path, base).href, { timeout: 8000 });
        assert.ok(response.status() < 400, path + ' returned ' + response.status());
      }
    } finally {
      await page.close();
    }
  });

  test('WebGL unavailable, login redirects, private indexing, slow network and expired session', { timeout: 45_000 }, async () => {
    const page = await browser.newPage();
    try {
      await page.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
          return get.call(this, type, ...args);
        };
      });
      await page.goto(new URL('/showroom', base).href);
      const fallback = page.getByText(/không hỗ trợ WebGL|không thể hiển thị 3D|không khả dụng.*3D/i).first();
      await fallback.waitFor();
      await page.goto(new URL('/register', base).href);
      assert.equal(new URL(page.url()).pathname, '/tai-khoan');
      assert.equal(new URL(page.url()).searchParams.get('mode'), 'register');
      const robots = page.locator('meta[name="robots"]');
      assert.match(await robots.first().getAttribute('content'), /noindex/);

      let profileRequests = 0;
      await page.route('**/api/store/auth/profile', async (route) => {
        profileRequests++;
        if (profileRequests === 1) {
          await new Promise((resolve) => setTimeout(resolve, 750));
          await route.fulfill({ status: 503, json: { message: 'Kết nối thử bị gián đoạn' } });
        } else {
          await route.fulfill({ status: 401, json: { message: 'Phiên hết hạn' } });
        }
      });
      await page.evaluate(() => localStorage.setItem('techstore_session', JSON.stringify({
        token: 'expired-test-token', user: { id: 'fixture', fullName: 'Expired fixture', role: 'ADMIN', email: 'expired@example.test' },
      })));
      await page.goto(new URL('/tai-khoan', base).href);
      await page.getByRole('heading', { name: 'Chưa thể xác thực tài khoản' }).waitFor();
      assert.equal(profileRequests, 1);
      await page.getByRole('button', { name: 'Thử lại' }).click();
      await page.waitForFunction(() => !localStorage.getItem('techstore_session'));
      assert.ok(!(await page.getByText('Expired fixture').count()));
    } finally {
      await page.close();
    }
  });

});

test('empty deployed catalog has an explicit empty state', {
  skip: !process.env.E2E_EMPTY_CATALOG_BASE_URL,
}, async () => {
  const site = new URL(process.env.E2E_EMPTY_CATALOG_BASE_URL);
  assertConfigured(site);
  const catalog = await responseJson(await fetch(new URL('/api/store/products', site)));
  assert.equal(catalog.pagination.total, 0);
  const page = await fetch(new URL('/products', site));
  assert.equal(page.status, 200);
  assert.match(await page.text(), /chưa có sản phẩm|không tìm thấy sản phẩm/i);
});

test('unauthorized operations and invalid checkout payload fail without creating an order', async () => {
  assert.equal((await fetch(endpoint('operations/overview'))).status, 401);
  assert.equal((await fetch(endpoint('orders/quote'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ items: [{ productId: 'invalid-test-id', quantity: 0 }] }),
  })).status, 400);
});

const writesEnabled = process.env.E2E_ALLOW_WRITES === '1' &&
  Boolean(process.env.E2E_TEST_ORDER_PRODUCT && process.env.E2E_TEST_BUYER_EMAIL && process.env.E2E_TEST_BUYER_PASSWORD);

test('isolated database checkout preserves idempotency and Buyer cannot use Staff routes', {
  skip: !writesEnabled, timeout: 45_000,
}, async () => {
  assertConfigured(base);
  assert.notEqual(base.origin, 'https://repo-h-wch3.vercel.app', 'Never create a QA order in production');
  const post = (path, data, token) => fetch(endpoint(path), {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(data),
  });
  const session = await responseJson(await post('auth/login', {
    email: process.env.E2E_TEST_BUYER_EMAIL, password: process.env.E2E_TEST_BUYER_PASSWORD,
  }), 201);
  const product = await responseJson(await fetch(endpoint('products/slug/' + encodeURIComponent(process.env.E2E_TEST_ORDER_PRODUCT))));
  const variant = product.variants?.find((candidate) => candidate.stock > 0);
  assert.ok(variant || (!product.variants?.length && product.stock > 0), 'Buyable test SKU');
  const order = {
    items: [{ productId: product.id, variantId: variant?.id, quantity: 1 }],
    recipientName: 'TechStore QA',
    recipientPhone: '0900000001',
    shippingAddress: { provinceName: 'Hồ Chí Minh', wardName: 'Phường mẫu', detailAddress: 'Địa chỉ môi trường QA' },
    paymentProvider: 'COD',
  };
  const quote = await responseJson(await post('orders/quote', order, session.token), 201);
  const payload = { ...order, expectedFinalAmount: quote.finalAmount, idempotencyKey: crypto.randomUUID() };
  const first = await responseJson(await post('orders', payload, session.token), 201);
  const duplicate = await responseJson(await post('orders', payload, session.token), 201);
  assert.equal(duplicate.id, first.id);
  assert.equal((await fetch(endpoint('operations/overview'), { headers: { Authorization: 'Bearer ' + session.token } })).status, 403);
  assert.equal((await post('orders/' + first.id + '/cancel', { reason: 'Hủy giao dịch kiểm thử' }, session.token)).status, 201);
});
