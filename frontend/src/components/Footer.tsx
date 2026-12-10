import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="mt-12 border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-7 text-sm sm:grid-cols-3">
        <div>
          <Link href="/" className="font-bold text-slate-900">TechStore</Link>
          <p className="mt-1 text-slate-600">Thiết bị gia dụng và điện máy.</p>
        </div>
        <nav className="flex flex-col gap-2 text-slate-700" aria-label="Hỗ trợ">
          <Link href="/tra-cuu-don-hang" className="hover:text-blue-800 hover:underline">Tra cứu đơn hàng</Link>
          <Link href="/tra-cuu-bao-hanh" className="hover:text-blue-800 hover:underline">Tra cứu bảo hành</Link>
        </nav>
        <nav className="flex flex-col gap-2 text-slate-700" aria-label="Tài khoản và quản trị">
          <Link href="/tai-khoan" className="hover:text-blue-800 hover:underline">Tài khoản</Link>
          <Link href="/portal" className="hover:text-blue-800 hover:underline">Trang vận hành</Link>
        </nav>
      </div>
    </footer>
  );
}
