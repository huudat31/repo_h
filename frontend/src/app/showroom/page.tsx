import type { Metadata } from 'next';
import VirtualShowroom3D from '@/components/3d/VirtualShowroom3D';
import Breadcrumb from '@/components/ui/Breadcrumb';
import { loadShowroomCatalog } from '@/lib/showroom-catalog';

export const metadata: Metadata = {
  title: 'Showroom 3D',
  description: 'Khám phá thiết bị theo góc nhìn 3D và xem sản phẩm đang bán tại TechStore.',
};

export const dynamic = 'force-dynamic';

export default async function ShowroomPage() {
  const { products, unavailable } = await loadShowroomCatalog();

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <div className="space-y-2">
        <Breadcrumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Showroom 3D' }]} />
        <h1 className="text-2xl font-bold tracking-tight text-store-ink sm:text-3xl">Showroom 3D</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-store-muted sm:text-base">
          Quan sát kết cấu thiết bị ở nhiều góc độ, sau đó xem chi tiết và chọn phiên bản phù hợp tại trang sản phẩm.
        </p>
      </div>
      <VirtualShowroom3D products={products} unavailable={unavailable} />
    </div>
  );
}
