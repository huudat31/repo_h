import Link from 'next/link';

const groups = [
  { title: 'Mua sắm', links: [['Danh mục sản phẩm', '/products'], ['So sánh thiết bị', '/compare'], ['Showroom 3D', '/showroom']] },
  { title: 'Hỗ trợ', links: [['Tra cứu đơn hàng', '/tra-cuu-don-hang'], ['Tra cứu bảo hành', '/tra-cuu-bao-hanh']] },
  { title: 'Tài khoản', links: [['Đăng nhập / tài khoản', '/tai-khoan'], ['Đơn hàng của tôi', '/tai-khoan/don-hang'], ['Trang vận hành', '/portal']] },
];

export default function Footer() {
  return (
    <footer className="mt-12 border-t border-store-border bg-white">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-9 text-sm lg:grid-cols-4">
        <div>
          <Link href="/" className="font-bold text-store-ink">TechStore</Link>
          <p className="mt-2 max-w-52 leading-relaxed text-store-muted">Thiết bị gia dụng và điện máy.</p>
        </div>
        {groups.map(({ title, links }) => (
          <nav key={title} className="flex flex-col items-start gap-2" aria-label={title}>
            <p className="font-semibold text-store-ink">{title}</p>
            {links.map(([label, href]) => <Link key={href} href={href} className="text-store-muted hover:text-store-primary hover:underline">{label}</Link>)}
          </nav>
        ))}
      </div>
    </footer>
  );
}
