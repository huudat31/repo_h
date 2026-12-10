'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart, Scale, Search, ShoppingBag, Store, UserRound } from 'lucide-react';
import { getCart } from '@/lib/cart-store';
import { getCompareList } from '@/lib/compare-store';
import { getStoredUser, SESSION_EVENT } from '@/lib/session';

export default function Navbar() {
  const router = useRouter();
  const [cartCount, setCartCount] = useState(0);
  const [compareCount, setCompareCount] = useState(0);
  const [account, setAccount] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const syncCart = () => setCartCount(getCart().reduce((sum, item) => sum + item.quantity, 0));
    const syncCompare = () => setCompareCount(getCompareList().length);
    const syncAccount = () => setAccount(Boolean(getStoredUser()));
    syncCart();
    syncCompare();
    syncAccount();
    window.addEventListener('cart_updated', syncCart);
    window.addEventListener('compare_updated', syncCompare);
    window.addEventListener(SESSION_EVENT, syncAccount);
    window.addEventListener('storage', syncAccount);
    return () => {
      window.removeEventListener('cart_updated', syncCart);
      window.removeEventListener('compare_updated', syncCompare);
      window.removeEventListener(SESSION_EVENT, syncAccount);
      window.removeEventListener('storage', syncAccount);
    };
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(search.trim() ? `/products?search=${encodeURIComponent(search.trim())}` : '/products');
  }

  const action = 'relative inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 hover:bg-blue-50 hover:text-blue-800';
  const badge = 'absolute -right-0.5 -top-0.5 rounded-full bg-blue-700 px-1.5 text-[10px] font-bold leading-4 text-white md:static';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="mx-auto grid max-w-7xl grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 px-4 py-2.5 md:grid-cols-[auto_1fr_auto] md:gap-x-7">
        <Link href="/" className="flex items-center gap-2 self-center whitespace-nowrap font-bold tracking-tight text-slate-900 hover:text-blue-800">
          <Store className="h-5 w-5 text-blue-700" aria-hidden="true" />
          <span>TechStore</span>
        </Link>
        <form onSubmit={submit} role="search" className="relative col-span-2 col-start-1 row-start-2 md:col-span-1 md:col-start-2 md:row-start-1">
          <input
            type="search"
            aria-label="Tìm sản phẩm"
            placeholder="Tìm nồi chiên, máy lọc không khí…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 pr-12 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <button aria-label="Tìm kiếm" className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-blue-800 hover:bg-blue-50">
            <Search className="h-4 w-4" />
          </button>
        </form>
        <nav aria-label="Tiện ích mua sắm" className="col-start-2 row-start-1 flex items-center justify-end gap-1 text-sm font-semibold text-slate-700 md:col-start-3">
          <Link href="/compare" className={action} aria-label={`So sánh (${compareCount})`}>
            <Scale className="h-[17px] w-[17px]" aria-hidden="true" /><span className="hidden lg:inline">So sánh</span>{compareCount > 0 && <span className={badge}>{compareCount}</span>}
          </Link>
          <Link href="/yeu-thich" className={action} aria-label="Sản phẩm yêu thích">
            <Heart className="h-[17px] w-[17px]" aria-hidden="true" /><span className="hidden lg:inline">Yêu thích</span>
          </Link>
          <Link href="/tai-khoan" className={action} aria-label={account ? 'Tài khoản' : 'Đăng nhập'}>
            <UserRound className="h-[17px] w-[17px]" aria-hidden="true" /><span className="hidden lg:inline">{account ? 'Tài khoản' : 'Đăng nhập'}</span>
          </Link>
          <Link href="/cart" className={action} aria-label={`Giỏ hàng (${cartCount})`}>
            <ShoppingBag className="h-[17px] w-[17px]" aria-hidden="true" /><span className="hidden lg:inline">Giỏ hàng</span>{cartCount > 0 && <span className={badge}>{cartCount}</span>}
          </Link>
        </nav>
      </div>
      <nav aria-label="Điều hướng chính" className="mx-auto flex max-w-7xl gap-5 overflow-x-auto whitespace-nowrap px-4 pb-2 text-xs font-medium text-slate-600 sm:text-sm">
        <Link href="/products" className="hover:text-blue-800">Sản phẩm</Link>
        <Link href="/tra-cuu-don-hang" className="hover:text-blue-800">Tra cứu đơn</Link>
        <Link href="/tra-cuu-bao-hanh" className="hover:text-blue-800">Bảo hành</Link>
        <Link href="/showroom" className="hover:text-blue-800">Showroom 3D</Link>
      </nav>
    </header>
  );
}
