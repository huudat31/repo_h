import { ApiError, fetchApi } from './api';
import type { PreviewKind } from '../components/3d/appliance-previews';

type CatalogProduct = {
  id: string;
  name: string;
  slug: string;
  price: number;
  stock: number;
  flashPrice?: number | null;
  images: string[];
  specs?: Record<string, unknown> | null;
  model3dUrl?: string | null;
  brand?: { name: string } | null;
  category?: { name: string } | null;
  warrantyMonths?: number;
  variants?: { price: number; stock: number; flashPrice?: number | null }[];
};

export type ShowroomProduct = CatalogProduct & { preview: PreviewKind; displayName: string };

const exhibits = [
  { slug: 'robot-hut-bui-ecovacs-deebot-t30-pro-omni', preview: 'vacuum', displayName: 'Robot hút bụi' },
  { slug: 'may-giat-say-panasonic-inverter-10kg', preview: 'washer', displayName: 'Máy giặt' },
  { slug: 'laptop-asus-rog-zephyrus-g16-oled-2026', preview: 'laptop', displayName: 'Laptop' },
  { slug: 'tv-oled-sony-bravia-xr-65-inch-4k', preview: 'television', displayName: 'Tivi' },
  { slug: 'tu-lanh-panasonic-inverter-540l-prime-plus', preview: 'fridge', displayName: 'Tủ lạnh' },
  { slug: 'noi-chien-khong-dau-philips-xxl-7-2l', preview: 'air-fryer', displayName: 'Nồi chiên' },
] as const;

const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

function salePrice(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function variantRows(product: CatalogProduct) {
  const variants = product.variants ?? [];
  if (!Array.isArray(variants)) throw new ApiError(502, 'Danh sách phiên bản không hợp lệ.');
  return variants.map(({ price, stock, flashPrice }) => {
    if (!Number.isFinite(price) || price < 0 || !Number.isSafeInteger(stock) || stock < 0) {
      throw new ApiError(502, 'Thông tin phiên bản không hợp lệ.');
    }
    return { price, stock, flashPrice: salePrice(flashPrice) };
  });
}

export async function loadShowroomCatalog(readProduct = (slug: string) => fetchApi<CatalogProduct>(`/products/slug/${slug}`)) {
  const results = await Promise.allSettled(exhibits.map(async ({ slug, preview, displayName }): Promise<ShowroomProduct | null> => {
    try {
      const product = await readProduct(slug);
      if (!product || typeof product.id !== 'string' || !uuid.test(product.id) || product.slug !== slug || !product.name?.trim() ||
          !Number.isFinite(product.price) || product.price < 0 || !Number.isSafeInteger(product.stock) || product.stock < 0) {
        throw new ApiError(502, 'Thông tin sản phẩm trưng bày không hợp lệ.');
      }
      const { id, name, price, stock, flashPrice, images, specs, model3dUrl, brand, category, warrantyMonths } = product;
      return {
        id, name, slug, price, stock, flashPrice: salePrice(flashPrice), specs, model3dUrl, warrantyMonths, preview, displayName,
        images: Array.isArray(images) ? images.filter((image) => typeof image === 'string').slice(0, 1) : [],
        brand: brand ? { name: brand.name } : null,
        category: category ? { name: category.name } : null,
        variants: variantRows(product),
      };
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  }));
  return {
    products: results.flatMap((result) => result.status === 'fulfilled' && result.value ? [result.value] : []),
    unavailable: results.some((result) => result.status === 'rejected'),
  };
}
