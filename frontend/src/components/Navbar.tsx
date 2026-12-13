'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Heart, Scale, Search, ShoppingBag, UserRound } from 'lucide-react';
import { getCart } from '@/lib/cart-store';
import { getCompareList } from '@/lib/compare-store';
import { getStoredUser, SESSION_EVENT } from '@/lib/session';

const primaryNav = [
  { href: '/products', label: 'Sản phẩm' },
  { href: '/products?onSale=true', label: 'Ưu đãi' },
  { href: '/tra-cuu-don-hang', label: 'Tra cứu đơn' },
  { href: '/tra-cuu-bao-hanh', label: 'Bảo hành' },
  { href: '/showroom', label: 'Showroom 3D' },
] as const;

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const current = (href: string) =>
    pathname === href || (href !== '/' && pathname.startsWith(href + '/')) ? ('page' as const) : undefined;

  const [cartCount, setCartCount] = useState(0);
  const [compareCount, setCompareCount] = useState(0);
  const [accountName, setAccountName] = useState<string | null>(null);
  const [isOperator, setIsOperator] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const syncCart = () => setCartCount(getCart().reduce((sum, item) => sum + item.quantity, 0));
    const syncCompare = () => setCompareCount(getCompareList().length);
    const syncAccount = () => {
      const user = getStoredUser();
      setAccountName(user ? (user.fullName?.split(' ').at(-1) || 'Tài khoản') : null);
      setIsOperator(Boolean(user && user.role !== 'CUSTOMER'));
    };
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

  const action =
    'relative inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-store-ink transition-colors duration-150 hover:bg-store-secondary/80 hover:text-store-primary aria-[current=page]:bg-store-secondary aria-[current=page]:font-semibold aria-[current=page]:text-store-primary';
  const badge =
    'absolute right-0.5 top-0.5 grid min-w-[18px] place-items-center rounded-full bg-store-primary px-1 text-[10px] font-bold leading-[18px] text-white tabular-nums md:static';

  return (
    <header className="sticky top-0 z-40 border-b border-store-border bg-white/95 backdrop-blur-sm">
      <div className="mx-auto grid max-w-7xl grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2.5 px-4 py-2.5 sm:px-6 md:grid-cols-[auto_1fr_auto] md:gap-x-8 md:py-3">
        <Link
          href="/"
          aria-current={current('/')}
          className="inline-flex min-h-11 items-center gap-2.5 whitespace-nowrap text-store-ink transition-opacity hover:opacity-90"
        >
          <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-store-primary text-sm font-bold text-white">
            T
            <span className="absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-store-accent" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-base font-bold tracking-tight text-store-ink">TechStore</span>
            <span className="hidden text-[11px] font-medium text-store-muted sm:block">Gia dụng &amp; Điện máy</span>
          </span>
        </Link>

        <form
          onSubmit={submit}
          role="search"
          className="relative col-span-2 col-start-1 row-start-2 md:col-span-1 md:col-start-2 md:row-start-1"
        >
          <input
            type="search"
            aria-label="Tìm sản phẩm"
            placeholder="Tìm nồi chiên, máy lọc không khí, điều hòa…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="store-field bg-store-surface pr-12"
          />
          <button
            type="submit"
            aria-label="Tìm kiếm"
            className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-store-primary transition-colors hover:bg-store-secondary/80"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <nav aria-label="Tiện ích mua sắm" className="col-start-2 row-start-1 flex items-center justify-end gap-1 md:col-start-3">
          <Link href="/compare" aria-current={current('/compare')} className={action} aria-label={`So sánh (${compareCount})`}>
            <Scale className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="hidden xl:inline">So sánh</span>
            {compareCount > 0 && <span className={badge}>{compareCount}</span>}
          </Link>
          <Link href="/yeu-thich" aria-current={current('/yeu-thich')} className={action} aria-label="Sản phẩm yêu thích">
            <Heart className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="hidden xl:inline">Yêu thích</span>
          </Link>
          <Link
            href="/tai-khoan"
            aria-current={current('/tai-khoan')}
            className={action}
            aria-label={accountName ? 'Tài khoản' : 'Đăng nhập'}
          >
            <UserRound className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="hidden lg:inline">{accountName ? 'Tài khoản' : 'Đăng nhập'}</span>
          </Link>
          <Link href="/cart" aria-current={current('/cart')} className={action} aria-label={`Giỏ hàng (${cartCount})`}>
            <ShoppingBag className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="hidden lg:inline">Giỏ hàng</span>
            {cartCount > 0 && <span className={badge}>{cartCount}</span>}
          </Link>
        </nav>
      </div>

      <div className="border-t border-store-border/80 bg-white">
        <nav
          aria-label="Điều hướng chính"
          className="mx-auto flex max-w-7xl items-center justify-between gap-4 overflow-x-auto whitespace-nowrap px-4 sm:px-6"
        >
          <div className="flex items-center gap-1">
            {primaryNav.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={current(href)}
                className="relative inline-flex min-h-11 items-center px-3 text-xs font-medium text-store-muted transition-colors duration-150 hover:text-store-primary aria-[current=page]:font-semibold aria-[current=page]:text-store-primary aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-3 aria-[current=page]:after:bottom-0 aria-[current=page]:after:h-0.5 aria-[current=page]:after:rounded-full aria-[current=page]:after:bg-store-primary sm:text-sm"
              >
                {label}
              </Link>
            ))}
          </div>
          {isOperator && (
            <Link
              href="/portal"
              aria-current={current('/portal') ?? current('/admin')}
              className="inline-flex min-h-11 items-center rounded-md px-3 text-xs font-semibold text-store-primary transition-colors hover:bg-store-secondary/70 sm:text-sm"
            >
              Vận hành cửa hàng
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
