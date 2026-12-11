import type { Metadata } from 'next';
import VirtualShowroom3D from '@/components/3d/VirtualShowroom3D';
import { loadShowroomCatalog } from '@/lib/showroom-catalog';

export const metadata: Metadata = {
  title: 'Showroom 3D',
  description: 'Khám phá thiết bị theo góc nhìn 3D và xem sản phẩm đang bán tại TechStore.',
};

export const dynamic = 'force-dynamic';

export default async function ShowroomPage() {
  const { products, unavailable } = await loadShowroomCatalog();

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Showroom 3D</h1>
        <p className="max-w-2xl text-base leading-relaxed text-slate-600">Khám phá thiết bị từ nhiều góc nhìn, rồi xem thông tin và chọn phiên bản tại trang sản phẩm.</p>
      </div>
      <VirtualShowroom3D products={products} unavailable={unavailable} />
    </div>
  );
}
