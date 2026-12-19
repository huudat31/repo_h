import { ApiError, fetchApi } from './api';

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: 'CUSTOMER' | 'STAFF' | 'ADMIN';
};

export type Session = { token?: string; authenticated?: boolean; user: SessionUser };

const SESSION_KEY = 'techstore_session';
export const SESSION_EVENT = 'techstore:session';

let refreshPromise: Promise<boolean> | null = null;

function readSession(): Session | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Returns a truthy marker when the user has an active session.
 * Browser sessions authenticate via HttpOnly cookies (`ts_access` / `ts_refresh`)
 * and never persist raw JWT secrets into `localStorage`.
 */
export function getToken(): string | null {
  const session = readSession();
  if (!session) return null;
  if (session.authenticated) return 'cookie';
  return session.token ?? null;
}

export function getStoredUser(): SessionUser | null {
  return readSession()?.user ?? null;
}

export function isOperatorRole(role?: SessionUser['role'] | null): role is 'ADMIN' | 'STAFF' {
  return role === 'ADMIN' || role === 'STAFF';
}

export function operatorHomeFor(role?: SessionUser['role'] | null): '/admin' | '/portal' | null {
  if (role === 'ADMIN') return '/admin';
  if (role === 'STAFF') return '/portal';
  return null;
}

export function saveSession(session: Session) {
  // Never store raw JWT secrets in localStorage; keep only non-sensitive UI metadata.
  const safeState: Session = { authenticated: true, user: session.user };
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(safeState));
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function clearSession(notifyServer = false) {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(SESSION_KEY);
    window.dispatchEvent(new Event(SESSION_EVENT));
    if (notifyServer) {
      void fetch('/api/store/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => undefined);
    }
  }
}

let hydratePromise: Promise<SessionUser | null> | null = null;

/**
 * Re-synchronizes browser UI metadata (`localStorage.techstore_session`) from
 * server-side HttpOnly cookies (`ts_access` / `ts_refresh`) without triggering
 * browser 401 console errors when unauthenticated.
 */
export async function hydrateSession(_signal?: AbortSignal): Promise<SessionUser | null> {
  if (typeof window === 'undefined') return null;
  if (!hydratePromise) {
    hydratePromise = fetchApi<{ authenticated: boolean; user: SessionUser | null }>('/auth/session', {
      credentials: 'same-origin',
    })
      .then((res) => {
        if (res.authenticated && res.user) {
          saveSession({ authenticated: true, user: res.user });
          return res.user;
        }
        return null;
      })
      .finally(() => {
        hydratePromise = null;
      });
  }
  return hydratePromise;
}

async function refreshSession(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!refreshPromise) {
    refreshPromise = fetch('/api/store/auth/refresh', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) return false;
        const data = (await response.json().catch(() => null)) as Session | null;
        if (data?.user) {
          saveSession(data);
        }
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function fetchWithSession<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const makeHeaders = () => {
    const headers = new Headers(options.headers);
    const marker = getToken();
    if (marker && marker !== 'cookie') {
      headers.set('Authorization', `Bearer ${marker}`);
    }
    return headers;
  };

  const markerBefore = getToken();
  try {
    return await fetchApi<T>(endpoint, {
      ...options,
      credentials: 'same-origin',
      headers: makeHeaders(),
    });
  } catch (error: unknown) {
    if (
      markerBefore &&
      error instanceof ApiError &&
      error.status === 401 &&
      !endpoint.replace(/^\//, '').startsWith('auth/refresh')
    ) {
      // Only attempt cookie refresh for cookie-backed sessions (not mocked/legacy tokens).
      if (markerBefore === 'cookie' && (await refreshSession())) {
        return fetchApi<T>(endpoint, {
          ...options,
          credentials: 'same-origin',
          headers: makeHeaders(),
        });
      }
      if (getToken() === markerBefore) clearSession(false);
    }
    throw error;
  }
}
