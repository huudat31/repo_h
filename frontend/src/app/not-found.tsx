import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Không tìm thấy trang (404)',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:py-24">
      <div className="store-panel space-y-4 p-7 sm:p-8">
        <p className="store-kicker">Lỗi 404</p>
        <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">Không tìm thấy trang</h1>
        <p className="text-sm leading-relaxed text-store-muted">
          Liên kết này có thể đã thay đổi hoặc sản phẩm không còn tồn tại. Bạn có thể tìm lại trong danh mục hoặc trở về trang chủ.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/products" className="store-button-primary">Xem danh mục</Link>
          <Link href="/" className="store-button-secondary">Về trang chủ</Link>
        </div>
      </div>
    </div>
  );
}
