import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:py-24">
      <h1 className="text-3xl font-bold tracking-tight">Không tìm thấy trang</h1>
      <p className="mt-3 text-store-muted">Bạn có thể tìm lại sản phẩm trong danh mục hoặc trở về trang chủ.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/products" className="store-button-primary">Xem danh mục</Link>
        <Link href="/" className="store-button-secondary">Về trang chủ</Link>
      </div>
    </div>
  );
}
