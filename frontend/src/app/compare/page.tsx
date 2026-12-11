'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ImageOff, Scale, X } from 'lucide-react';
import { buttonClass } from '@/components/AddressFields';
import { fetchApi } from '@/lib/api';
import { addToCart, getCart, MAX_CART_QUANTITY } from '@/lib/cart-store';
import { clearCompare, getCompareList, removeFromCompare, type CompareProduct } from '@/lib/compare-store';
import { formatPrice } from '@/lib/formatters';
import { SPEC_LABELS } from '@/components/ProductSpecsTable';

type LatestProduct = Omit<CompareProduct, 'image'> & {
  images?: string[];
  brand?: { name: string };
  warrantyMonths?: number;
  flashPrice?: number | null;
  isFlashSaleActive?: boolean;
  variants?: { id: string }[];
  stock?: number;
};
type Column = CompareProduct & { warrantyMonths?: number; stock?: number; needsVariant?: boolean };

const formatSpecLabel = (key: string) => SPEC_LABELS[key]?.label ?? key.replace(/_/g, ' ');
const showValue = (value: unknown) => value == null || value === '' ? '—' : typeof value === 'boolean' ? (value ? 'Có' : 'Không') : String(value);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ComparePage() {
  const [columns, setColumns] = useState<Column[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'cached'>('loading');
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [cartNotice, setCartNotice] = useState('');

  useEffect(() => {
    let request: AbortController | undefined;
    function sync() {
      request?.abort();
      const list = getCompareList();
      const ids = list.map((product) => product.id).filter((id) => uuid.test(id));
      setColumns(list);
      if (list.length < 2) {
        setState('ready');
        return;
      }
      if (ids.length < 2) {
        setState('cached');
        return;
      }
      const controller = new AbortController();
      request = controller;
      setState('loading');
      fetchApi<{ products: LatestProduct[] }>(`/products/compare?ids=${ids.join(',')}`, { signal: controller.signal })
        .then(({ products }) => {
          if (controller.signal.aborted) return;
          const byId = new Map(products.map((product) => [product.id, product]));
          setColumns(list.map((product) => {
            const live = byId.get(product.id);
            return live ? {
              ...product, ...live,
              price: live.isFlashSaleActive && live.flashPrice != null ? live.flashPrice : live.price,
              image: live.images?.[0] || product.image,
              brandName: live.brand?.name ?? product.brandName,
              needsVariant: Boolean(live.variants?.length),
            } : product;
          }));
          setState(products.length < list.length ? 'cached' : 'ready');
        })
        .catch(() => { if (!controller.signal.aborted) setState('cached'); });
    }
    sync();
    window.addEventListener('compare_updated', sync);
    return () => { request?.abort(); window.removeEventListener('compare_updated', sync); };
  }, []);

  function add(product: Column) {
    if (product.needsVariant || product.stock == null) return;
    const quantity = getCart().find((item) => item.id === product.id)?.quantity ?? 0;
    if (quantity >= Math.min(product.stock, MAX_CART_QUANTITY)) {
      setCartNotice('Giỏ hàng đã đạt số lượng có thể đặt.');
      return;
    }
    addToCart({ id: product.id, name: product.name, slug: product.slug, price: product.price, image: product.image });
    setCartNotice(`Đã thêm ${product.name} vào giỏ.`);
  }

  const keys = Array.from(new Set(columns.flatMap((product) => Object.keys(product.specs ?? {}))));
  const visible = onlyDifferences
    ? keys.filter((key) => columns.some((product) => showValue(product.specs?.[key]) !== showValue(columns[0]?.specs?.[key])))
    : keys;

  return (
    <div className="mx-auto min-h-[25rem] max-w-7xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/products" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-blue-800 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Chọn sản phẩm</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">So sánh sản phẩm</h1>
        {columns.length > 0 && <button type="button" onClick={clearCompare} className="min-h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:border-blue-500">Xóa danh sách</button>}
      </div>
      {columns.length < 2 ? (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          {state === 'loading' ? <p role="status" className="text-sm text-slate-600">Đang tải sản phẩm đã lưu…</p> : (
            <>
              <Scale className="h-7 w-7 text-blue-700" aria-hidden="true" />
              <h2 className="text-lg font-semibold">Chọn ít nhất 2 sản phẩm để so sánh</h2>
              <p className="text-sm text-slate-600">Chọn tối đa 4 sản phẩm cùng danh mục để đối chiếu thông số và giá.</p>
              <Link href="/products" className={buttonClass}>Xem sản phẩm</Link>
            </>
          )}
        </section>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600">
            <p>{columns.length} sản phẩm</p>
            <label className="inline-flex min-h-11 items-center gap-2 font-medium text-slate-700"><input type="checkbox" checked={onlyDifferences} onChange={(event) => setOnlyDifferences(event.target.checked)} /> Chỉ xem thông số khác nhau</label>
          </div>
          {cartNotice && <p role="status" className="text-sm text-store-muted">{cartNotice}</p>}
          {state === 'cached' && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Một số thông tin dùng dữ liệu đã lưu. Mở chi tiết để kiểm tra giá và tồn mới nhất.</p>}
          <div tabIndex={0} role="region" aria-label="Bảng so sánh sản phẩm, có thể cuộn ngang" className="overflow-auto rounded-2xl border border-slate-200 bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th scope="col" className="sticky left-0 z-10 w-[105px] min-w-[105px] bg-slate-50 p-3 text-left align-top sm:min-w-36">Thông tin</th>
                  {columns.map((product) => (
                    <th scope="col" key={product.id} className="min-w-[160px] border-l border-slate-200 p-3 text-left align-top sm:min-w-[205px]">
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`/products/${product.slug}`} className="grid h-16 w-16 place-items-center rounded-lg bg-slate-50">{product.image ? <img src={product.image} alt={product.name} className="h-full w-full object-contain" /> : <ImageOff aria-label={product.name} className="h-5 w-5 text-slate-400" />}</Link>
                        <button type="button" aria-label={`Bỏ so sánh ${product.name}`} className="grid h-11 w-11 place-items-center rounded-lg text-slate-600 hover:bg-slate-100" onClick={() => removeFromCompare(product.id)}><X className="h-4 w-4" aria-hidden="true" /></button>
                      </div>
                      {product.brandName && <p className="mt-2 text-xs text-slate-600">{product.brandName}</p>}
                      <Link className="mt-1 block text-sm font-semibold text-blue-800 hover:underline" href={`/products/${product.slug}`}>{product.name}</Link>
                      {product.needsVariant ? <Link href={`/products/${product.slug}`} className="store-button-secondary mt-2">Chọn phiên bản</Link>
                        : product.stock === 0 ? <p className="mt-2 text-xs text-store-muted">Tạm hết hàng</p>
                          : product.stock != null && <button className="store-button-secondary mt-2" type="button" onClick={() => add(product)}>Thêm vào giỏ</button>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {[
                  { key: 'price', label: 'Giá', value: (product: Column) => formatPrice(product.price) },
                  { key: 'warranty', label: 'Bảo hành', value: (product: Column) => product.warrantyMonths == null ? '—' : `${product.warrantyMonths} tháng` },
                  ...visible.map((key) => ({ key, label: formatSpecLabel(key), value: (product: Column) => showValue(product.specs?.[key]) })),
                ].map((row) => (
                  <tr key={row.key}>
                    <th scope="row" className="sticky left-0 z-10 bg-slate-50 p-3 text-left font-semibold">{row.label}</th>
                    {columns.map((product) => <td key={product.id} className="border-l border-slate-200 p-3 text-slate-700">{row.value(product)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
