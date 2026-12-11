'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { buttonClass } from '@/components/AddressFields';
import ProductCard, { type ProductCardProps } from '@/components/ProductCard';
import { StoreSkeleton } from '@/components/StoreState';
import { ApiError } from '@/lib/api';
import { getFavorites, subscribeToFavorites } from '@/lib/favorites';
import { getToken, SESSION_EVENT } from '@/lib/session';

export default function FavoritesPage() {
  const [products, setProducts] = useState<ProductCardProps['product'][]>([]);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let request = 0;
    function load() {
      const current = ++request;
      setLoading(true);
      setError('');
      setSignedIn(Boolean(getToken()));
      getFavorites()
        .then((data) => { if (current === request) setProducts(data); })
        .catch((err) => {
          if (current !== request) return;
          if (err instanceof ApiError && err.status === 401) setSignedIn(false);
          else setError('Chưa tải được danh sách yêu thích.');
        })
        .finally(() => { if (current === request) setLoading(false); });
    }
    load();
    const unsubscribe = subscribeToFavorites(load);
    window.addEventListener(SESSION_EVENT, load);
    return () => {
      ++request;
      unsubscribe();
      window.removeEventListener(SESSION_EVENT, load);
    };
  }, [revision]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 md:py-12">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Sản phẩm yêu thích</h1>
      {loading ? <StoreSkeleton label="Đang tải danh sách yêu thích…" className="max-w-none !p-0" /> : !signedIn ? (
        <Link href="/tai-khoan?next=/yeu-thich" className={buttonClass}>Đăng nhập để xem yêu thích</Link>
      ) : error ? <div className="store-panel space-y-3 p-5"><p role="alert" className="text-sm text-store-sale">{error}</p><button type="button" className="store-button-secondary" onClick={() => setRevision((value) => value + 1)}>Thử lại</button></div> : products.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {products.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
          <p className="text-sm text-slate-700">Bạn chưa lưu sản phẩm nào.</p>
          <Link href="/products" className={buttonClass}>Xem sản phẩm</Link>
        </div>
      )}
    </div>
  );
}
