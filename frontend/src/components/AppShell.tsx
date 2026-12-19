'use client';

import { usePathname } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ComparisonBar from '@/components/comparison/ComparisonBar';

function isPortalRoute(pathname: string | null) {
  if (!pathname) return false;
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/portal' ||
    pathname.startsWith('/portal/')
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (isPortalRoute(pathname)) {
    return (
      <main id="noi-dung" className="min-h-screen flex-1 bg-[#F8FAFC]">
        {children}
      </main>
    );
  }

  return (
    <>
      <a
        href="#noi-dung"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:border focus:border-store-primary focus:bg-white focus:px-4 focus:py-2.5 focus:text-sm font-semibold text-store-primary shadow-md"
      >
        Đến nội dung chính
      </a>
      <Navbar />
      <main id="noi-dung" className="min-h-[calc(100vh-14rem)] flex-1">
        {children}
      </main>
      <ComparisonBar />
      <Footer />
    </>
  );
}
