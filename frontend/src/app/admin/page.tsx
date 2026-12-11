import OperationsPortal from '../portal/OperationsPortal';

export const metadata = { title: 'Quản trị cửa hàng', robots: { index: false, follow: false } };

export default function AdminPage() {
  return <OperationsPortal adminOnly />;
}
