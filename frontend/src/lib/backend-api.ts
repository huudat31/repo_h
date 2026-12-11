export function backendApiBase(env: NodeJS.ProcessEnv = process.env): URL | null {
  const raw = [env.API_INTERNAL_URL, env.API_BASE_URL, env.NEXT_PUBLIC_API_URL].find((value) => value?.trim());
  if (!raw) return null;

  try {
    const url = new URL(raw.trim());
    if (url.username || url.password || url.search || url.hash) return null;
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (env.VERCEL === '1' && url.protocol !== 'https:') return null;
    if (env.VERCEL === '1' && /^(localhost|127\.|\[::1\])/i.test(url.hostname)) return null;

    const path = url.pathname.replace(/\/+$/, '');
    url.pathname = (path || '/api') + '/';
    return url;
  } catch {
    return null;
  }
}

export function backendApiEndpoint(endpoint: string) {
  const base = backendApiBase();
  if (!base) return null;
  const relative = endpoint.replace(/^\//, '');
  if (/^[\\/]|^[a-z][a-z\d+.-]*:/i.test(relative)) return null;
  const url = new URL(relative, base);
  return url.origin === base.origin && url.pathname.startsWith(base.pathname) ? url : null;
}
