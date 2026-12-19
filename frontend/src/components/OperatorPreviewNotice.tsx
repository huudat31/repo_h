'use client';

import Link from 'next/link';
import { ArrowUpRight, Eye, LogOut } from 'lucide-react';
import { showToast } from '@/components/ui/ToastProvider';
import { clearSession, operatorHomeFor, type SessionUser } from '@/lib/session';

export default function OperatorPreviewNotice({
  role,
  pageTitle,
  description,
}: {
  role: SessionUser['role'];
  pageTitle: string;
  description: string;
}) {
  const home = operatorHomeFor(role) ?? '/portal';
  const isAdmin = role === 'ADMIN';

  return (
    <div className="mx-auto max-w-xl px-4 py-14 sm:px-6 sm:py-20">
      <div className="store-panel space-y-4 p-7 sm:p-8">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
          <Eye className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <p className="store-kicker">Chế độ xem trước · {isAdmin ? 'Quản trị viên' : 'Nhân viên vận hành'}</p>
          <h1 className="text-2xl font-bold tracking-tight text-store-ink">{pageTitle}</h1>
          <p className="text-sm leading-relaxed text-store-muted">{description}</p>
        </div>
        <div className="flex flex-wrap gap-2.5 pt-2">
          <Link href={home} className="store-button-primary">
            {isAdmin ? 'Về trang quản trị' : 'Về trang vận hành'}
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/products" className="store-button-secondary">
            Xem trước sản phẩm
          </Link>
          <button
            type="button"
            onClick={() => {
              clearSession(true);
              showToast('Đã đăng xuất. Bạn có thể đăng nhập bằng tài khoản khách hàng.', 'info');
            }}
            className="store-button-secondary gap-1.5"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Đăng xuất
          </button>
        </div>
      </div>
    </div>
  );
}
