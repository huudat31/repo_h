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

test('proxy strictly allowlists ts_access/ts_refresh cookies on auth routes and serves uploaded images', async (t) => {
  withEnv(t);
  process.env.API_BASE_URL = configured.API_BASE_URL;
  const fetch = t.mock.method(globalThis, 'fetch', async (_url, init) => {
    assert.equal(init.headers.get('cookie'), 'ts_refresh=tok123');
    const headers = new Headers({ 'content-type': 'application/json' });
    headers.append('set-cookie', 'ts_access=newacc; HttpOnly; Path=/');
    headers.append('set-cookie', 'stray_cookie=ignored; Path=/');
    return new Response(JSON.stringify({ user: { id: 'u1' } }), { status: 200, headers });
  });
  const res = await proxy.POST(
    new Request('https://store.test/api/store/auth/refresh', {
      method: 'POST',
      headers: { Cookie: 'unrelated=abc; ts_refresh=tok123' },
    }),
    { params: { path: ['auth', 'refresh'] } },
  );
  assert.equal(res.status, 200);
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get('set-cookie')];
  assert.equal(cookies.length, 1);
  assert.match(cookies[0], /^ts_access=newacc/);

  fetch.mock.mockImplementationOnce(async () => new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), {
    status: 200,
    headers: { 'content-type': 'image/png' },
  }));
  const img = await proxy.GET(
    new Request('https://store.test/api/store/uploads/sample.png'),
    { params: { path: ['uploads', 'sample.png'] } },
  );
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/png');
});

test('proxy forwards sanitized X-Forwarded-For, passes through 503 business messages, and strips raw token on browser auth routes', async (t) => {
  withEnv(t);
  process.env.API_BASE_URL = configured.API_BASE_URL;

  // 1. Forward valid X-Forwarded-For and drop malformed values
  let capturedForwarded = null;
  const fetchMock = t.mock.method(globalThis, 'fetch', async (_url, init) => {
    capturedForwarded = init.headers.get('x-forwarded-for');
    return Response.json({ ok: true });
  });
  await proxy.GET(
    new Request('https://store.test/api/store/products', { headers: { 'x-forwarded-for': '203.0.113.42, 10.0.0.1' } }),
    { params: { path: ['products'] } },
  );
  assert.equal(capturedForwarded, '203.0.113.42, 10.0.0.1');

  await proxy.GET(
    new Request('https://store.test/api/store/products', { headers: { 'x-forwarded-for': '203.0.113.42;evil=1' } }),
    { params: { path: ['products'] } },
  );
  assert.equal(capturedForwarded, null);

  // 2. Pass through 503 JSON business message (e.g. GHN unconfigured) while still masking 500
  fetchMock.mock.mockImplementationOnce(async () =>
    Response.json({ message: 'Chưa cấu hình tài khoản vận chuyển GHN' }, { status: 503 }),
  );
  const ghnRes = await proxy.POST(
    new Request('https://store.test/api/store/shipping/create-order', { method: 'POST', body: '{}' }),
    { params: { path: ['shipping', 'create-order'] } },
  );
  assert.equal(ghnRes.status, 503);
  assert.deepEqual(await ghnRes.json(), { message: 'Chưa cấu hình tài khoản vận chuyển GHN' });

  fetchMock.mock.mockImplementationOnce(async () =>
    Response.json({ message: 'stack trace secret' }, { status: 500 }),
  );
  const err500 = await proxy.GET(
    new Request('https://store.test/api/store/products'),
    { params: { path: ['products'] } },
  );
  assert.equal(err500.status, 502);
  assert.match((await err500.json()).message, /tạm thời/);

  // 3. Strip raw token from /auth/login response while preserving user & HttpOnly cookies
  fetchMock.mock.mockImplementationOnce(async () => {
    const headers = new Headers({ 'content-type': 'application/json' });
    headers.append('set-cookie', 'ts_access=abc; HttpOnly; Path=/');
    return new Response(JSON.stringify({ user: { id: 'u1', email: 'a@b.vn' }, token: 'secret-jwt' }), {
      status: 201,
      headers,
    });
  });
  const loginRes = await proxy.POST(
    new Request('https://store.test/api/store/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"email":"a@b.vn","password":"secret"}',
    }),
    { params: { path: ['auth', 'login'] } },
  );
  assert.equal(loginRes.status, 201);
  const loginBody = await loginRes.json();
  assert.equal(loginBody.token, undefined);
  assert.equal(loginBody.authenticated, true);
  assert.equal(loginBody.user.email, 'a@b.vn');
});
