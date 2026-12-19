import { backendApiEndpoint } from './backend-api';

const REQUEST_TIMEOUT_MS = 10_000;
const PAYMENT_INITIATION_TIMEOUT_MS = 35_000;

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

function requestSignal(timeoutMs: number, signal?: AbortSignal | null) {
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, { once: true });
  const timeout = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs);
  return {
    signal: controller.signal,
    dispose() {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    },
  };
}

function getRequestUrl(endpoint: string) {
  if (typeof window === 'undefined') {
    const url = backendApiEndpoint(endpoint);
    if (!url) throw new ApiError(503, 'Chưa cấu hình kết nối máy chủ cửa hàng.');
    return url;
  }
  return '/api/store/' + endpoint.replace(/^\//, '');
}

export async function fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = getRequestUrl(endpoint);
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const startsPayment = endpoint.replace(/^\//, '') === 'payments/create-url' && options.method?.toUpperCase() === 'POST';
  const request = requestSignal(startsPayment ? PAYMENT_INITIATION_TIMEOUT_MS : REQUEST_TIMEOUT_MS, options.signal);
  try {
    const response = await fetch(url, {
      ...options,
      headers,
      signal: request.signal,
      cache: options.cache ?? 'no-store',
      redirect: 'error',
    });
    if (!response.ok) {
      const errorData = response.status < 500 || response.status === 503 ? (await response.json().catch(() => null)) ?? {} : {};
      const message = Array.isArray(errorData.message)
        ? errorData.message.filter((item: unknown) => typeof item === 'string').join('. ')
        : typeof errorData.message === 'string' ? errorData.message : '';
      throw new ApiError(response.status, message || (
        response.status === 429 ? 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.'
          : response.status >= 500 ? 'Máy chủ cửa hàng tạm thời không phản hồi. Vui lòng thử lại.'
            : 'Không thể xử lý yêu cầu. Vui lòng kiểm tra và thử lại.'
      ));
    }
    if (response.status === 204) return undefined as T;
    if (!response.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
      throw new ApiError(502, 'Máy chủ cửa hàng trả về dữ liệu không hợp lệ.');
    }
    return await response.json();
  } catch (error) {
    if (error instanceof ApiError || options.signal?.aborted) throw error;
    if (request.signal.aborted) throw new ApiError(504, 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.');
    if (error instanceof SyntaxError) throw new ApiError(502, 'Máy chủ cửa hàng trả về dữ liệu không hợp lệ.');
    throw new ApiError(503, 'Không thể kết nối máy chủ cửa hàng. Vui lòng thử lại.');
  } finally {
    request.dispose();
  }
}
