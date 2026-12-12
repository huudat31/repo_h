import type { Metadata } from 'next';
import { Be_Vietnam_Pro } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ComparisonBar from '@/components/comparison/ComparisonBar';
import ToastViewport from '@/components/ui/ToastProvider';
import { publicSiteUrl } from '@/lib/site-url';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['vietnamese', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: publicSiteUrl() ?? undefined,
  title: { default: 'TechStore | Thiết bị gia dụng và điện máy', template: '%s | TechStore' },
  description:
    'Hệ thống thương mại điện tử thiết bị gia dụng & điện máy chính hãng: Panasonic, Philips, Sunhouse, Ecovacs với so sánh thông số và tra cứu bảo hành điện tử.',
  openGraph: {
    title: 'TechStore — Thiết Bị Gia Dụng & Điện Máy Chính Hãng',
    description: 'Mua sắm thiết bị gia dụng chính hãng, đối chiếu thông số trực quan và tra cứu bảo hành điện tử.',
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
    <html lang="vi" className={beVietnamPro.variable}>
      <body className="flex min-h-screen flex-col bg-store-surface font-sans text-store-ink antialiased">
        <a
          href="#noi-dung"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:border focus:border-store-primary focus:bg-white focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-store-primary focus:shadow-md"
        >
          Đến nội dung chính
        </a>
        <Navbar />
        <main id="noi-dung" className="min-h-[calc(100vh-14rem)] flex-1">
          {children}
        </main>
        <ComparisonBar />
        <Footer />
        <ToastViewport />
      </body>
    </html>
  );
}
