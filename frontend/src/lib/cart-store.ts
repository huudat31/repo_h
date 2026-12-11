export interface CartItem {
  id: string;
  productId?: string;
  variantId?: string;
  name: string;
  slug: string;
  price: number;
  image: string;
  quantity: number;
  specs?: Record<string, unknown>;
}

const CART_KEY = 'techstore_cart';
export const MAX_CART_QUANTITY = 100;

export const getCart = (): CartItem[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CART_KEY);
    const items: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(items)) return [];
    return items.filter((item): item is CartItem => Boolean(
      item && typeof item === 'object' && typeof item.id === 'string' &&
      typeof item.slug === 'string' && typeof item.name === 'string' &&
      Number.isFinite(item.price) && item.price >= 0 && Number.isSafeInteger(item.quantity) &&
      item.quantity >= 1 && item.quantity <= MAX_CART_QUANTITY,
    ));
  } catch {
    return [];
  }
};

export const saveCart = (items: CartItem[]): void => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event('cart_updated'));
};

export const addToCart = (product: {
  id: string;
  productId?: string;
  variantId?: string;
  name: string;
  slug: string;
  price: number;
  image: string;
  specs?: Record<string, unknown>;
}, quantity = 1): void => {
  if (!Number.isSafeInteger(quantity) || quantity < 1) return;
  const current = getCart();
  const existingIndex = current.findIndex((item) => item.id === product.id);

  if (existingIndex > -1) {
    current[existingIndex].quantity = Math.min(MAX_CART_QUANTITY, current[existingIndex].quantity + quantity);
  } else {
    current.push({ ...product, quantity: Math.min(quantity, MAX_CART_QUANTITY) });
  }

  saveCart(current);
};

export const removeFromCart = (id: string): void => {
  const current = getCart().filter((item) => item.id !== id);
  saveCart(current);
};

export const updateQuantity = (id: string, quantity: number): void => {
  const current = getCart();
  const item = current.find((i) => i.id === id);
  if (item && Number.isSafeInteger(quantity)) {
    item.quantity = Math.min(MAX_CART_QUANTITY, Math.max(1, quantity));
    saveCart(current);
  }
};

export const clearCart = (): void => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(CART_KEY);
  window.dispatchEvent(new Event('cart_updated'));
};
