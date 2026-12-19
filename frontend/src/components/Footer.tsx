import Link from 'next/link';

const groups = [
  {
    title: 'Mua sắm',
    links: [
      ['Danh mục sản phẩm', '/products'],
      ['Ưu đãi nổi bật', '/products?onSale=true'],
      ['Sản phẩm bán chạy', '/products?sort=best_selling'],
      ['So sánh thiết bị', '/compare'],
      ['Showroom 3D', '/showroom'],
    ],
  },
  {
    title: 'Chính sách & Hỗ trợ',
    links: [
      ['Giới thiệu TechStore', '/gioi-thieu'],
      ['Chính sách giao hàng', '/chinh-sach/giao-hang'],
      ['Chính sách đổi trả', '/chinh-sach/doi-tra'],
      ['Chính sách bảo hành', '/chinh-sach/bao-hanh'],
      ['Chính sách bảo mật', '/chinh-sach/bao-mat'],
    ],
  },
  {
    title: 'Tài khoản & Tra cứu',
    links: [
      ['Đăng nhập / Tài khoản', '/tai-khoan'],
      ['Đơn hàng của tôi', '/tai-khoan/don-hang'],
      ['Tra cứu đơn hàng', '/tra-cuu-don-hang'],
      ['Tra cứu bảo hành', '/tra-cuu-bao-hanh'],
      ['Sản phẩm yêu thích', '/yeu-thich'],
      ['Cổng vận hành', '/portal'],
    ],
  },
];

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-store-border bg-white">
      <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6">
        <div className="grid grid-cols-2 gap-8 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="col-span-2 lg:col-span-1">
            <Link href="/" className="inline-flex items-center gap-2.5 text-store-ink">
              <span className="relative grid h-8 w-8 place-items-center rounded-lg bg-store-primary text-xs font-bold text-white">
                T
                <span className="absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full bg-store-accent" aria-hidden="true" />
              </span>
              <span className="text-base font-bold tracking-tight">TechStore</span>
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-store-muted">
              Thiết bị gia dụng và điện máy chính hãng với thông số rõ ràng, đối chiếu trực quan và bảo hành điện tử minh bạch.
            </p>
          </div>
          {groups.map(({ title, links }) => (
            <nav key={title} className="flex flex-col items-start gap-2.5 text-sm" aria-label={title}>
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-store-ink">{title}</p>
              {links.map(([label, href]) => (
                <Link
                  key={href}
                  href={href}
                  className="text-store-muted transition-colors duration-150 hover:text-store-primary hover:underline underline-offset-4"
                >
                  {label}
                </Link>
              ))}
            </nav>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-store-border pt-6 text-xs text-store-muted">
          <p>© {new Date().getFullYear()} TechStore. Hệ thống bán lẻ thiết bị gia dụng &amp; điện máy.</p>
          <p>Dữ liệu sản phẩm, tồn kho và bảo hành đồng bộ trực tiếp từ hệ thống cửa hàng.</p>
        </div>
      </div>
    </footer>
  );
}
