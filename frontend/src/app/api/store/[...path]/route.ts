import { backendApiEndpoint } from '../../../../lib/backend-api';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 40;

const allowedResources = new Set([
  'addons', 'auth', 'brands', 'categories', 'favorites', 'operations',
  'orders', 'payments', 'products', 'reviews', 'shipping', 'uploads', 'warranty',
]);
const MAX_BODY_SIZE = 256 * 1024;
const MAX_UPLOAD_BODY_SIZE = 5.5 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 8_000;
const PAYMENT_UPSTREAM_TIMEOUT_MS = 32_000;
const acceptHeaders = ['authorization', 'content-type', 'idempotency-key'] as const;
const AUTH_COOKIE_NAMES = new Set(['ts_access', 'ts_refresh']);
const SAFE_FORWARDED_IP_RE = /^[0-9a-fA-F:.,\s]{3,128}$/;

function extractClientIpHeader(request: Request): string | null {
  const raw = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip');
  if (!raw) return null;
  const trimmed = raw.trim();
  return SAFE_FORWARDED_IP_RE.test(trimmed) ? trimmed : null;
}

function errorResponse(status: number, message: string) {
  return Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

function filterAuthCookies(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  const kept = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .filter((part) => {
      const eq = part.indexOf('=');
      if (eq <= 0) return false;
      return AUTH_COOKIE_NAMES.has(part.slice(0, eq).trim());
    });
  return kept.length ? kept.join('; ') : null;
}

function extractAllowedSetCookies(upstream: Response): string[] {
  const rawList =
    typeof upstream.headers.getSetCookie === 'function'
      ? upstream.headers.getSetCookie()
      : upstream.headers.get('set-cookie')
        ? [upstream.headers.get('set-cookie')!]
        : [];
  return rawList.filter((cookie) => {
    const eq = cookie.indexOf('=');
    return eq > 0 && AUTH_COOKIE_NAMES.has(cookie.slice(0, eq).trim());
  });
}

async function readBody(request: Request, maxBytes: number) {
  if (!request.body) return undefined;
  if (Number(request.headers.get('content-length')) > maxBytes) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      length += next.value.byteLength;
      if (length > maxBytes) {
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

  const isUploadRead = request.method === 'GET' && path[0] === 'uploads' && path.length === 2;
  const isImageUpload = request.method === 'POST' && path[0] === 'operations' && path[1] === 'uploads' && path[2] === 'image';

  const headers = new Headers({ Accept: isUploadRead ? 'image/*' : 'application/json' });
  for (const name of acceptHeaders) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const authCookies = filterAuthCookies(request.headers.get('cookie'));
  if (authCookies) {
    headers.set('cookie', authCookies);
  }
  const forwardedFor = extractClientIpHeader(request);
  if (forwardedFor) {
    headers.set('x-forwarded-for', forwardedFor);
  }

  let body: Awaited<ReturnType<typeof readBody>>;
  try {
    body = await readBody(request, isImageUpload ? MAX_UPLOAD_BODY_SIZE : MAX_BODY_SIZE);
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

    const contentType = upstream.headers.get('content-type')?.toLowerCase() ?? '';
    if (upstream.status === 503 && contentType.startsWith('application/json')) {
      const parsed = await upstream.json().catch(() => null) as { message?: unknown } | null;
      const safeMessage =
        typeof parsed?.message === 'string' && parsed.message.trim().length > 0 && parsed.message.length <= 300
          ? parsed.message.trim()
          : 'Dịch vụ tạm thời chưa sẵn sàng.';
      return errorResponse(503, safeMessage);
    }

    if (upstream.status >= 500 || (upstream.status >= 300 && upstream.status < 400)) {
      void upstream.body?.cancel().catch(() => undefined);
      return errorResponse(502, 'Máy chủ cửa hàng tạm thời không phản hồi.');
    }

    if (isUploadRead && upstream.ok && contentType.startsWith('image/')) {
      const responseHeaders = new Headers({
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      });
      return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
    }

    if (upstream.status !== 204 && !contentType.startsWith('application/json')) {
      void upstream.body?.cancel().catch(() => undefined);
      return errorResponse(upstream.status >= 400 ? upstream.status : 502, 'Máy chủ cửa hàng trả về dữ liệu không hợp lệ.');
    }

    const responseHeaders = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    for (const name of ['content-type', 'retry-after']) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    if (path[0] === 'auth') {
      for (const cookie of extractAllowedSetCookies(upstream)) {
        responseHeaders.append('set-cookie', cookie);
      }
      const isAuthTokenRoute =
        request.method === 'POST' &&
        upstream.ok &&
        path.length === 2 &&
        ['login', 'register', 'refresh'].includes(path[1]);
      if (isAuthTokenRoute) {
        const parsed = await upstream.json().catch(() => null);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && 'token' in parsed) {
          const safeBody = { ...(parsed as Record<string, unknown>) };
          delete safeBody.token;
          return Response.json({ authenticated: true, ...safeBody }, { status: upstream.status, headers: responseHeaders });
        }
        return Response.json(parsed, { status: upstream.status, headers: responseHeaders });
      }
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
