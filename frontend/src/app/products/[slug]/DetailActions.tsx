'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';
import { buttonClass } from '@/components/AddressFields';
import FavoriteButton from '@/components/buyer/FavoriteButton';
import ProductSpecsTable from '@/components/ProductSpecsTable';
import type { ProductCardProps } from '@/components/ProductCard';
import { addToCart, getCart, MAX_CART_QUANTITY } from '@/lib/cart-store';
import { formatPrice } from '@/lib/formatters';

export type DetailProduct = ProductCardProps['product'] & {
  sku: string;
  stock: number;
  shortDescription?: string | null;
  description?: string | null;
  warrantyMonths?: number | null;
  variants?: { id: string; name: string; sku: string; price: number; stock: number; flashPrice?: number | null; isFlashSaleActive?: boolean; flashAvailable?: number | null; specs?: Record<string, unknown> | null }[];
};

export default function DetailActions({ product }: { product: DetailProduct }) {
  const router = useRouter();
  const variants = product.variants ?? [];
  const [variantId, setVariantId] = useState(() => variants.find((variant) => variant.stock > 0)?.id ?? variants[0]?.id);
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const variant = variants.find((item) => item.id === variantId);
  const basePrice = variant?.price ?? product.price;
  const selected = variant ?? product;
  const salePrice = selected.flashPrice;
  const onSale = Boolean(selected.isFlashSaleActive && salePrice != null && salePrice < basePrice && (selected.flashAvailable == null || quantity <= selected.flashAvailable));
  const price = onSale ? salePrice! : basePrice;
  const comparePrice = onSale ? basePrice : variant ? null : product.originalPrice;
  const stock = variant?.stock ?? product.stock;
  const specs = { ...product.specs, ...variant?.specs };

  function add(checkout: boolean) {
    const id = variant?.id ?? product.id;
    const inCart = getCart().find((item) => item.id === id)?.quantity ?? 0;
    if (stock <= 0 || quantity + inCart > Math.min(stock, MAX_CART_QUANTITY)) {
      setMessage(`Giỏ hàng hiện có ${inCart}. Tối đa ${Math.min(stock, MAX_CART_QUANTITY)} sản phẩm cho mỗi đơn.`);
      return;
    }
    addToCart({
      id,
      productId: product.id,
      variantId: variant?.id,
      name: variant ? `${product.name} · ${variant.name}` : product.name,
      slug: product.slug,
      price,
      image: product.images?.[0] || '',
      specs,
    }, quantity);
    if (checkout) router.push('/checkout');
    else setMessage('Đã thêm vào giỏ hàng.');
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          {product.brand && <p className="text-sm font-semibold text-blue-800">{product.brand.name}</p>}
          <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight text-slate-900 sm:text-3xl">{product.name}</h1>
          <p className="mt-2 text-xs leading-5 text-slate-600">Mã sản phẩm {variant?.sku ?? product.sku}</p>
        </div>
        <FavoriteButton productId={product.id} />
      </div>
      {(product.shortDescription || product.description) && <p className="text-sm leading-relaxed text-slate-700">{product.shortDescription || product.description}</p>}
      <div className="flex flex-wrap items-baseline gap-2 rounded-xl border border-slate-200 bg-white p-4">
        <strong className="text-2xl text-blue-900 sm:text-3xl">{formatPrice(price)}</strong>
        {comparePrice != null && comparePrice > price && <span className="text-sm text-slate-500 line-through">{formatPrice(comparePrice)}</span>}
        {onSale && <span className="text-sm font-semibold text-rose-700">Flash sale</span>}
        <p className={`w-full text-sm font-medium ${stock > 0 ? 'text-emerald-800' : 'text-slate-600'}`} role="status">{stock > 0 ? (stock <= 5 ? `Còn ${stock} sản phẩm` : 'Còn hàng') : 'Tạm hết hàng'}</p>
      </div>
      {variants.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Chọn phiên bản</legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((option) => (
              <label key={option.id} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-sm ${variantId === option.id ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white'}`}>
                <input className="mt-1" type="radio" name="variant" checked={variantId === option.id} onChange={() => { setVariantId(option.id); setQuantity(1); setMessage(''); }} />
                <span>{option.name}{option.stock === 0 && <span className="block text-xs text-slate-600">Tạm hết hàng</span>}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="product-quantity" className="text-sm font-medium text-slate-700">Số lượng</label>
        <div className="flex overflow-hidden rounded-lg border border-slate-300 bg-white">
          <button className="w-9 px-2 py-1.5 hover:bg-slate-100 disabled:opacity-50" aria-label="Giảm số lượng" disabled={quantity <= 1 || stock === 0} onClick={() => setQuantity(quantity - 1)}>−</button>
          <output id="product-quantity" className="min-w-9 px-2 py-1.5 text-center text-sm font-semibold">{quantity}</output>
          <button className="w-9 px-2 py-1.5 hover:bg-slate-100 disabled:opacity-50" aria-label="Tăng số lượng" disabled={quantity >= Math.min(stock, MAX_CART_QUANTITY)} onClick={() => setQuantity(quantity + 1)}>+</button>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <button className={`${buttonClass} gap-2`} disabled={stock <= 0} onClick={() => add(false)}><ShoppingBag className="h-4 w-4" /> Thêm vào giỏ</button>
        <button className="rounded-lg border border-blue-700 bg-white px-4 py-2.5 text-sm font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-60" disabled={stock <= 0} onClick={() => add(true)}>Mua ngay</button>
      </div>
      {message && <p role="status" className="text-sm font-medium text-slate-800">{message}</p>}
      <p className="text-sm text-slate-700"><strong>Bảo hành</strong> · {product.warrantyMonths != null ? `${product.warrantyMonths} tháng` : 'Thông tin theo đơn hàng'}</p>
      <ProductSpecsTable specs={specs} />
    </div>
  );
}
