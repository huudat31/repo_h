import Link from 'next/link';
import type { ReactNode } from 'react';
import Breadcrumb from '@/components/ui/Breadcrumb';

const policyLinks = [
  { href: '/gioi-thieu', label: 'Giới thiệu TechStore' },
  { href: '/chinh-sach/giao-hang', label: 'Chính sách giao hàng' },
  { href: '/chinh-sach/doi-tra', label: 'Chính sách đổi trả & hoàn tiền' },
  { href: '/chinh-sach/bao-hanh', label: 'Chính sách bảo hành điện tử' },
  { href: '/chinh-sach/bao-mat', label: 'Chính sách bảo mật thông tin' },
];

export default function PolicyPageShell({
  currentHref,
  kicker,
  title,
  summary,
  children,
}: {
  currentHref: string;
  kicker: string;
  title: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 md:py-12">
      <Breadcrumb items={[{ label: 'Trang chủ', href: '/' }, { label: title }]} />

      <div className="grid items-start gap-6 lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:gap-8">
        <aside className="store-panel p-4 lg:sticky lg:top-32">
          <p className="px-2.5 pb-2 text-xs font-semibold uppercase tracking-wider text-store-muted">
            Thông tin &amp; chính sách
          </p>
          <nav aria-label="Danh mục chính sách" className="grid gap-1">
            {policyLinks.map((item) => {
              const active = item.href === currentHref;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-10 items-center rounded-lg px-3 py-2 text-sm transition-colors ${
                    active
                      ? 'bg-store-secondary font-semibold text-store-primary'
                      : 'text-store-muted hover:bg-store-subtle hover:text-store-ink'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <article className="store-panel space-y-6 p-6 sm:p-8">
          <div className="space-y-2 border-b border-store-border pb-5">
            <p className="store-kicker">{kicker}</p>
            <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">{title}</h1>
            <p className="text-sm leading-relaxed text-store-muted sm:text-base">{summary}</p>
          </div>
          <div className="space-y-6 text-sm leading-relaxed text-store-ink">{children}</div>
        </article>
      </div>
    </div>
  );
}
