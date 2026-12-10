import { fetchWithSession, getStoredUser } from './session';
import type { ProductCardProps } from '@/components/ProductCard';

type Product = ProductCardProps['product'];
const FAVORITES_EVENT = 'techstore:favorites';
let cache: { userId: string; products: Promise<Product[]> } | undefined;

export function getFavorites() {
  const userId = getStoredUser()?.id;
  if (!userId) return Promise.resolve<Product[]>([]);
  if (cache?.userId === userId) return cache.products;
  const products = fetchWithSession<Product[]>('/favorites').catch((error) => {
    if (cache?.products === products) cache = undefined;
    throw error;
  });
  cache = { userId, products };
  return products;
}

export function subscribeToFavorites(listener: () => void) {
  window.addEventListener(FAVORITES_EVENT, listener);
  return () => window.removeEventListener(FAVORITES_EVENT, listener);
}

export async function setFavorite(productId: string, favorite: boolean) {
  await fetchWithSession(`/favorites/${encodeURIComponent(productId)}`, { method: favorite ? 'POST' : 'DELETE' });
  cache = undefined;
  window.dispatchEvent(new Event(FAVORITES_EVENT));
}
