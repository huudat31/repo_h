import { StoreSkeleton } from '@/components/StoreState';

export default function LoadingProducts() {
  return <StoreSkeleton label="Đang tải danh mục sản phẩm…" className="max-w-7xl" />;
}
