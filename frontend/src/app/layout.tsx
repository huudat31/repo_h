import type { Metadata } from 'next';
import { Be_Vietnam_Pro } from 'next/font/google';
import './globals.css';
import AppShell from '@/components/AppShell';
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
    images: [
      {
        url: '/images/products/decor-living-interior.jpg',
        width: 1200,
        height: 630,
        alt: 'TechStore — Thiết Bị Gia Dụng & Điện Máy Chính Hãng',
      },
    ],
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
        <AppShell>{children}</AppShell>
        <ToastViewport />
      </body>
    </html>
  );
}
