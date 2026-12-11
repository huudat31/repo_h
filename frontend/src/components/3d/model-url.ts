export function getProductModelUrl(value?: string | null) {
  if (!value) return undefined;

  try {
    const url = new URL(value, 'https://techstore.invalid');
    const isLocal = value.startsWith('/') && !value.startsWith('//') && url.origin === 'https://techstore.invalid';
    const isRemote = /^https:\/\//i.test(value) && !url.username && !url.password;
    if ((isLocal || isRemote) && /\.(glb|gltf)$/i.test(url.pathname)) return value;
  } catch {
    return undefined;
  }
}
