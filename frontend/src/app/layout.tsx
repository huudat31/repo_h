import type { Metadata } from 'next';
import './globals.css';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { publicSiteUrl } from '@/lib/site-url';
import ComparisonBar from '@/components/comparison/ComparisonBar';

export const metadata: Metadata = {
  metadataBase: publicSiteUrl() ?? undefined,
  title: { default: 'TechStore | Thiết bị gia dụng và điện máy', template: '%s | TechStore' },
  description:
    'Hệ thống thương mại điện tử công nghệ & điện máy gia dụng cao cấp: Panasonic, Philips, Sunhouse với so sánh sản phẩm, tra cứu bảo hành điện tử.',
  openGraph: {
    title: 'TechStore - Thiết Bị Công Nghệ & Điện Máy Chính Hãng',
    description: 'Mua sắm thiết bị chính hãng, so sánh thông số trực quan và tra cứu bảo hành.',
    type: 'website',
    locale: 'vi_VN',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body className="min-h-screen flex flex-col bg-store-surface text-store-ink antialiased">
        <a href="#noi-dung" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">Đến nội dung chính</a>
        <Navbar />
        <main id="noi-dung" className="min-h-[calc(100vh-14rem)] flex-1">{children}</main>
        <ComparisonBar />
        <Footer />
      </body>
    </html>
  );
}
