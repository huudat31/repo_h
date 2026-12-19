'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowUpRight, Eye, Heart, LogOut, Scale, Search, ShieldCheck, ShoppingBag, UserRound, Zap } from 'lucide-react';
import { showToast } from '@/components/ui/ToastProvider';
import { getCart } from '@/lib/cart-store';
import { getCompareList } from '@/lib/compare-store';
import { clearSession, getStoredUser, hydrateSession, isOperatorRole, operatorHomeFor, SESSION_EVENT, type SessionUser } from '@/lib/session';

const primaryNav = [
  { href: '/products', label: 'Sản phẩm', accent: false },
  { href: '/products?onSale=true', label: 'Ưu đãi', accent: true },
  { href: '/showroom', label: 'Showroom 3D', accent: false },
  { href: '/tra-cuu-don-hang', label: 'Tra cứu đơn', accent: false },
  { href: '/tra-cuu-bao-hanh', label: 'Bảo hành', accent: false },
] as const;

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const current = (href: string) =>
    pathname === href || (href !== '/' && !href.includes('?') && pathname.startsWith(href + '/'))
      ? ('page' as const)
      : undefined;

  const [cartCount, setCartCount] = useState(0);
  const [compareCount, setCompareCount] = useState(0);
  const [accountName, setAccountName] = useState<string | null>(null);
  const [operatorRole, setOperatorRole] = useState<SessionUser['role'] | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const syncCart = () => setCartCount(getCart().reduce((sum, item) => sum + item.quantity, 0));
    const syncCompare = () => setCompareCount(getCompareList().length);
    const syncAccount = () => {
      const user = getStoredUser();
      const rawName = user?.fullName?.trim();
      setAccountName(user ? (rawName || 'Tài khoản') : null);
      setOperatorRole(user && isOperatorRole(user.role) ? user.role : null);
    };
    syncCart();
    syncCompare();
    syncAccount();
    if (!getStoredUser()) {
      void hydrateSession().catch(() => undefined);
    }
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
    'relative inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-store-ink transition-colors duration-150 hover:bg-store-subtle hover:text-store-primary aria-[current=page]:bg-store-secondary aria-[current=page]:font-semibold aria-[current=page]:text-store-primary';
  const badge =
    'absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-store-ink px-1 text-[10px] font-bold leading-[18px] text-white tabular-nums md:static';

  const isOperator = Boolean(operatorRole);
  const operatorHref = operatorHomeFor(operatorRole);

  return (
    <header className="sticky top-0 z-40 border-b border-store-border/80 bg-white/95 backdrop-blur-md">
      {isOperator && operatorHref && (
        <div role="status" className="bg-[#0f172a] text-white">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/25 text-indigo-300">
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="font-semibold">
                Đang xem trước cửa hàng ở chế độ {operatorRole === 'ADMIN' ? 'Quản trị viên' : 'Nhân viên vận hành'}
              </span>
              <span className="hidden text-slate-300 lg:inline">
                · Chức năng giỏ hàng, yêu thích và đặt hàng đã tạm tắt.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={operatorHref}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-indigo-500 px-3 font-semibold text-white transition-colors hover:bg-indigo-400"
              >
                {operatorRole === 'ADMIN' ? 'Về trang quản trị' : 'Về trang vận hành'}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  clearSession(true);
                  showToast('Đã đăng xuất khỏi tài khoản nội bộ.', 'info');
                }}
                className="inline-flex h-7 items-center gap-1 rounded-full border border-white/20 px-2.5 font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="mx-auto grid max-w-[1400px] grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2.5 px-4 py-2.5 sm:px-6 md:grid-cols-[auto_minmax(0,32rem)_auto] md:justify-between md:gap-x-6 md:py-3">
        <Link
          href="/"
          aria-current={current('/')}
          className="inline-flex h-10 items-center gap-2.5 whitespace-nowrap text-store-ink transition-opacity hover:opacity-90"
        >
          <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-store-ink text-sm font-bold text-white shadow-sm">
            T
            <span className="absolute bottom-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-store-accent" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-[15.5px] font-bold tracking-tight text-store-ink">TechStore</span>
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
            placeholder="Tìm nồi chiên, máy pha cà phê, máy lọc không khí…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="h-10 w-full rounded-full border border-store-border bg-[#f4f5f3] pl-4 pr-11 text-[13.5px] text-store-ink placeholder:text-store-muted/80 transition-all duration-150 focus:border-store-ink/40 focus:bg-white focus:outline-none focus:ring-4 focus:ring-store-primary/10"
          />
          <button
            type="submit"
            aria-label="Tìm kiếm"
            className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full bg-store-ink text-white transition-colors hover:bg-store-primary"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </form>

        <nav aria-label="Tiện ích mua sắm" className="col-start-2 row-start-1 flex items-center justify-end gap-1 md:col-start-3">
          <Link href="/compare" aria-current={current('/compare')} className={action} aria-label={`So sánh (${compareCount})`}>
            <Scale className="h-[17px] w-[17px]" aria-hidden="true" />
            <span className="hidden xl:inline">So sánh</span>
            {compareCount > 0 && <span className={badge}>{compareCount}</span>}
          </Link>
          {!isOperator && (
            <Link href="/yeu-thich" aria-current={current('/yeu-thich')} className={action} aria-label="Sản phẩm yêu thích">
              <Heart className="h-[17px] w-[17px]" aria-hidden="true" />
              <span className="hidden xl:inline">Yêu thích</span>
            </Link>
          )}
          <Link
            href="/tai-khoan"
            aria-current={current('/tai-khoan')}
            className={action}
            aria-label={accountName ? 'Tài khoản' : 'Đăng nhập'}
          >
            <UserRound className="h-[17px] w-[17px]" aria-hidden="true" />
            <span className="hidden max-w-[120px] truncate lg:inline">{accountName ? accountName : 'Đăng nhập'}</span>
          </Link>
          {!isOperator && (
            <Link
              href="/cart"
              aria-current={current('/cart')}
              className="relative inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-store-secondary/80 px-3.5 text-[13px] font-semibold text-store-primary transition-colors hover:bg-store-primary hover:text-white"
              aria-label={`Giỏ hàng (${cartCount})`}
            >
              <ShoppingBag className="h-[17px] w-[17px]" aria-hidden="true" />
              <span className="hidden lg:inline">Giỏ hàng</span>
              {cartCount > 0 && (
                <span className="grid min-w-[18px] place-items-center rounded-full bg-store-primary px-1 text-[10px] font-bold leading-[18px] text-white tabular-nums">
                  {cartCount}
                </span>
              )}
            </Link>
          )}
        </nav>
      </div>

      <div className="border-t border-store-border/60 bg-white">
        <nav
          aria-label="Điều hướng chính"
          className="mx-auto flex h-10 max-w-[1400px] items-center justify-between gap-4 overflow-x-auto whitespace-nowrap px-4 sm:px-6"
        >
          <div className="flex items-center gap-1">
            {primaryNav.map(({ href, label, accent }) => (
              <Link
                key={href}
                href={href}
                aria-current={current(href)}
                className={`inline-flex h-7 items-center gap-1 rounded-full px-3 text-xs font-medium transition-colors duration-150 sm:text-[13px] ${
                  accent
                    ? 'text-store-sale hover:bg-red-50'
                    : 'text-store-muted hover:bg-store-subtle hover:text-store-ink aria-[current=page]:bg-store-ink aria-[current=page]:font-semibold aria-[current=page]:text-white'
                }`}
              >
                {accent && <Zap className="h-3 w-3 fill-current" aria-hidden="true" />}
                {label}
              </Link>
            ))}
          </div>

          <div className="hidden items-center gap-3 md:flex">
            <span className="inline-flex items-center gap-1.5 text-xs text-store-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-store-primary" aria-hidden="true" />
              Chính hãng 100% · Bảo hành điện tử
            </span>
          </div>
        </nav>
      </div>
    </header>
  );
}
