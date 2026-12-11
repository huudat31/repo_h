import { ApiError, fetchApi } from './api';

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: 'CUSTOMER' | 'STAFF' | 'ADMIN';
};

export type Session = { token: string; user: SessionUser };

const SESSION_KEY = 'techstore_session';
export const SESSION_EVENT = 'techstore:session';

function readSession(): Session | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getToken(): string | null {
  return readSession()?.token ?? null;
}

export function getStoredUser(): SessionUser | null {
  return readSession()?.user ?? null;
}

export function saveSession(session: Session) {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function clearSession() {
  window.localStorage.removeItem(SESSION_KEY);
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function fetchWithSession<T>(endpoint: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetchApi<T>(endpoint, { ...options, headers }).catch((error: unknown) => {
    if (token && error instanceof ApiError && error.status === 401 && getToken() === token) clearSession();
    throw error;
  });
}
