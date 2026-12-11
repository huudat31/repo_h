const assert = require('node:assert/strict');
const { test } = require('node:test');
const { backendApiBase, backendApiEndpoint } = require('../../build/qa/lib/backend-api.js');
const { ApiError, fetchApi } = require('../../build/qa/lib/api.js');
const proxy = require('../../build/qa/app/api/store/[...path]/route.js');

const configured = { API_BASE_URL: 'https://api.techstore.test/api' };

function withEnv(t) {
  const names = ['API_BASE_URL', 'API_INTERNAL_URL', 'NEXT_PUBLIC_API_URL', 'VERCEL'];
  const previous = new Map(names.map((name) => [name, process.env[name]]));
  for (const name of names) delete process.env[name];
  t.after(() => {
    for (const [name, value] of previous) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
}

test('deployment base handles origin-only URLs, overrides and rejects invalid production configuration', () => {
  assert.equal(backendApiBase({})?.href, undefined);
  assert.equal(backendApiBase({ API_BASE_URL: 'https://api.techstore.test' }).href, 'https://api.techstore.test/api/');
  assert.equal(backendApiBase({ ...configured, API_INTERNAL_URL: 'http://backend:5000/api/' }).href, 'http://backend:5000/api/');
  for (const value of ['http://localhost:5000/api', 'https://127.0.0.1/api', 'https://u:secret@example.test/api', 'https://example.test/?q=x']) {
    assert.equal(backendApiBase({ API_BASE_URL: value, VERCEL: '1' }), null);
  }
});

test('catalog SSR normalizes its endpoint and keeps path on configured backend', (t) => {
  withEnv(t);
  process.env.API_BASE_URL = configured.API_BASE_URL;
  assert.equal(backendApiEndpoint('/products?sort=price_asc').href, 'https://api.techstore.test/api/products?sort=price_asc');
  for (const path of ['//outside.test/api', 'https://outside.test', '/%2e%2e/elsewhere']) {
    assert.equal(backendApiEndpoint(path), null);
  }
});

test('SSR receives catalog data and fails closed when no server is configured', async (t) => {
  withEnv(t);
  const fetch = t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url.href, 'https://api.techstore.test/api/products');
    return Response.json({ data: [{ id: 'fixture' }], pagination: { page: 1 } });
  });
  await assert.rejects(fetchApi('/products'), { status: 503 });
  assert.equal(fetch.mock.callCount(), 0);
  process.env.API_BASE_URL = configured.API_BASE_URL;
  assert.equal((await fetchApi('/products')).data[0].id, 'fixture');
});

test('browser calls the same origin even if a legacy backend URL exists', async (t) => {
  withEnv(t);
  process.env.NEXT_PUBLIC_API_URL = 'https://legacy-backend.test/api';
  globalThis.window = {};
  t.after(() => { delete globalThis.window; });
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url, '/api/store/categories');
    return Response.json([]);
  });
  assert.deepEqual(await fetchApi('/categories'), []);
});

test('transport errors, malformed data and server errors are safe while validation stays useful', async (t) => {
  withEnv(t);
  process.env.API_BASE_URL = configured.API_BASE_URL;
  const cases = [
    [new Response('oops', { headers: { 'content-type': 'text/html' } }), 502, /không hợp lệ/],
    [Response.json({ message: 'internal database details' }, { status: 500 }), 500, /tạm thời/],
    [Response.json({ message: ['Kiểm tra địa chỉ', 'Kiểm tra số lượng'] }, { status: 400 }), 400, /Kiểm tra số lượng/],
    [Response.json(null, { status: 404 }), 404, /Không thể xử lý/],
  ];
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('upstream transport details'); });
  await assert.rejects(fetchApi('/products'), { status: 503 });
  for (const [response, status, message] of cases) {
    fetch.mock.mockImplementation(async () => response);
    await assert.rejects(fetchApi('/products'), (error) => error instanceof ApiError && error.status === status && message.test(error.message));
  }
});

test('proxy forwards authenticated application requests and keeps callback and private headers isolated', async (t) => {
  withEnv(t);
  process.env.API_BASE_URL = configured.API_BASE_URL;
  const request = new Request('https://store.test/api/store/orders/quote?limit=1', {
    method: 'POST',
    headers: { Authorization: 'Bearer fixture', Cookie: 'internal-cookie=fixture', 'Content-Type': 'application/json' },
    body: '{"items":[]}',
  });
  const fetch = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url.href, configured.API_BASE_URL + '/orders/quote?limit=1');
    assert.equal(init.headers.get('authorization'), 'Bearer fixture');
    assert.equal(init.headers.has('cookie'), false);
    assert.equal(new TextDecoder().decode(init.body), '{"items":[]}');
    return Response.json({ finalAmount: 0 }, { headers: { 'Set-Cookie': 'upstream-cookie=fixture' } });
  });
  const response = await proxy.POST(request, { params: { path: ['orders', 'quote'] } });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { finalAmount: 0 });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.has('set-cookie'), false);
  const blocked = await proxy.GET(new Request('https://store.test/test'), { params: { path: ['payments', 'momo', 'ipn'] } });
  assert.equal(blocked.status, 404);
  assert.equal(fetch.mock.callCount(), 1);
});

test('proxy rejects redirects, HTML and oversized submissions', async (t) => {
  withEnv(t);
  process.env.API_BASE_URL = configured.API_BASE_URL;
  const headers = { 'Content-Type': 'application/json' };
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.redirect('https://outside.test/location'));
  const endpoint = { params: { path: ['orders'] } };
  assert.equal((await proxy.GET(new Request('https://store.test/orders'), endpoint)).status, 502);
  fetch.mock.mockImplementationOnce(async () => new Response('<script></script>', { headers: { 'content-type': 'text/html' } }));
  assert.equal((await proxy.GET(new Request('https://store.test/orders'), endpoint)).status, 502);
  const oversized = new Request('https://store.test/orders', { method: 'POST', headers, body: 'x'.repeat(256 * 1024 + 1) });
  assert.equal((await proxy.POST(oversized, endpoint)).status, 413);
  assert.equal(fetch.mock.callCount(), 2);
});

test('payment initiation uses a longer upstream deadline than catalog reads', async (t) => {
  withEnv(t);
  process.env.API_BASE_URL = configured.API_BASE_URL;
  const timeout = t.mock.method(AbortSignal, 'timeout', () => new AbortController().signal);
  t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  await proxy.POST(
    new Request('https://store.test/api/store/payments/create-url', { method: 'POST' }),
    { params: { path: ['payments', 'create-url'] } },
  );
  await proxy.GET(
    new Request('https://store.test/api/store/products'),
    { params: { path: ['products'] } },
  );
  assert.deepEqual(timeout.mock.calls.map(({ arguments: args }) => args[0]), [32_000, 8_000]);
});
