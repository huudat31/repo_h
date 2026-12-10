import OperationsPortal from '../portal/OperationsPortal';

export const metadata = { title: 'Quản trị cửa hàng | TechStore' };

export default function AdminPage() {
  return <OperationsPortal adminOnly />;
}
