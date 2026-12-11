import { backendApiEndpoint } from '../../../../lib/backend-api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 40;

const allowedResources = new Set([
  'addons', 'auth', 'brands', 'categories', 'favorites', 'operations',
  'orders', 'payments', 'products', 'reviews', 'warranty',
]);
const MAX_BODY_SIZE = 256 * 1024;
const UPSTREAM_TIMEOUT_MS = 8_000;
const PAYMENT_UPSTREAM_TIMEOUT_MS = 32_000;
const acceptHeaders = ['authorization', 'content-type', 'idempotency-key'] as const;

function errorResponse(status: number, message: string) {
  return Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function readBody(request: Request) {
  if (!request.body) return undefined;
  if (Number(request.headers.get('content-length')) > MAX_BODY_SIZE) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      length += next.value.byteLength;
      if (length > MAX_BODY_SIZE) {
        void reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(next.value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

async function proxy(request: Request, { params }: { params: { path: string[] } }) {
  const { path } = params;
  if (!allowedResources.has(path[0]) || path.length > 6 || path.some((part) => !part || /^\.{1,2}$/.test(part) || /[\\/\u0000-\u001f]/.test(part))) {
    return errorResponse(404, 'Không tìm thấy đường dẫn API.');
  }
  if (path[0] === 'payments' && ['momo', 'vnpay'].includes(path[1])) {
    return errorResponse(404, 'Không tìm thấy đường dẫn API.');
  }

  const target = backendApiEndpoint(path.map(encodeURIComponent).join('/'));
  if (!target) return errorResponse(503, 'Chưa cấu hình kết nối máy chủ cửa hàng.');
  target.search = new URL(request.url).search;

  const headers = new Headers({ Accept: 'application/json' });
  for (const name of acceptHeaders) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  let body: Awaited<ReturnType<typeof readBody>>;
  try {
    body = await readBody(request);
  } catch {
    return errorResponse(400, 'Không đọc được nội dung yêu cầu.');
  }
  if (body === null) return errorResponse(413, 'Nội dung yêu cầu quá lớn.');

  const startsPayment = request.method === 'POST' && path.length === 2 && path[0] === 'payments' && path[1] === 'create-url';
  try {
    const upstream = await fetch(target, {
      method: request.method,
      headers,
      body,
      signal: AbortSignal.timeout(startsPayment ? PAYMENT_UPSTREAM_TIMEOUT_MS : UPSTREAM_TIMEOUT_MS),
      redirect: 'manual',
      cache: 'no-store',
    });

    if (upstream.status >= 500 || (upstream.status >= 300 && upstream.status < 400)) {
      void upstream.body?.cancel().catch(() => undefined);
      return errorResponse(502, 'Máy chủ cửa hàng tạm thời không phản hồi.');
    }

    const contentType = upstream.headers.get('content-type');
    if (upstream.status !== 204 && !contentType?.toLowerCase().startsWith('application/json')) {
      void upstream.body?.cancel().catch(() => undefined);
      return errorResponse(upstream.status >= 400 ? upstream.status : 502, 'Máy chủ cửa hàng trả về dữ liệu không hợp lệ.');
    }

    const responseHeaders = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    for (const name of ['content-type', 'retry-after']) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return errorResponse(504, 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.');
    }
    return errorResponse(503, 'Không thể kết nối máy chủ cửa hàng.');
  }
}

export { proxy as GET, proxy as POST, proxy as PATCH, proxy as DELETE, proxy as PUT };
