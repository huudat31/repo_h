'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { buttonClass } from '@/components/AddressFields';
import ProductCard, { type ProductCardProps } from '@/components/ProductCard';
import OperatorPreviewNotice from '@/components/OperatorPreviewNotice';
import { StoreSkeleton, StoreState } from '@/components/StoreState';
import Breadcrumb from '@/components/ui/Breadcrumb';
import { ApiError } from '@/lib/api';
import { getFavorites, subscribeToFavorites } from '@/lib/favorites';
import { getStoredUser, getToken, isOperatorRole, SESSION_EVENT, type SessionUser } from '@/lib/session';

export default function FavoritesPage() {
  const [products, setProducts] = useState<ProductCardProps['product'][]>([]);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [operatorRole, setOperatorRole] = useState<SessionUser['role'] | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let request = 0;
    function load() {
      const current = ++request;
      const role = getStoredUser()?.role;
      if (isOperatorRole(role)) {
        setOperatorRole(role);
        setLoading(false);
        return;
      }
      setOperatorRole(null);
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

  if (operatorRole) {
    return (
      <OperatorPreviewNotice
        role={operatorRole}
        pageTitle="Sản phẩm yêu thích chỉ dành cho khách hàng"
        description="Tài khoản nội bộ không lưu danh sách yêu thích mua sắm. Hãy chuyển sang tài khoản khách hàng nếu bạn muốn kiểm tra tính năng này."
      />
    );
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-8 sm:px-6 md:py-12">
      <Breadcrumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Sản phẩm yêu thích' }]} />

      <div className="border-b border-store-border pb-5">
        <p className="store-kicker">Danh sách đã lưu</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">Sản phẩm yêu thích</h1>
      </div>

      {loading ? (
        <StoreSkeleton label="Đang tải danh sách yêu thích…" className="max-w-none !px-0 !py-2" />
      ) : !signedIn ? (
        <StoreState
          title="Đăng nhập để xem sản phẩm yêu thích"
          description="Danh sách sản phẩm bạn đã đánh dấu yêu thích sẽ được đồng bộ trên tài khoản cá nhân."
        >
          <Link href="/tai-khoan?next=/yeu-thich" className={buttonClass}>
            Đăng nhập để xem yêu thích
          </Link>
        </StoreState>
      ) : error ? (
        <StoreState
          error
          title="Không thể tải danh sách yêu thích"
          description={error}
        >
          <button type="button" className="store-button-secondary" onClick={() => setRevision((value) => value + 1)}>
            Thử lại
          </button>
        </StoreState>
      ) : products.length ? (
        <section aria-label="Danh sách sản phẩm đã lưu">
          <h2 className="sr-only">Danh sách sản phẩm đã lưu</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        </section>
      ) : (
        <StoreState
          title="Bạn chưa lưu sản phẩm nào"
          description="Nhấn biểu tượng trái tim trên thẻ sản phẩm để lưu lại thiết bị bạn quan tâm."
        >
          <Link href="/products" className={buttonClass}>
            Xem sản phẩm
          </Link>
        </StoreState>
      )}
    </div>
  );
}
