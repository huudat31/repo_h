import Link from 'next/link';
import PolicyPageShell from '@/components/PolicyPageShell';

export const metadata = {
  title: 'Chính sách bảo mật thông tin',
  description: 'Nguyên tắc bảo vệ thông tin tài khoản, địa chỉ giao hàng và lịch sử đơn hàng của khách hàng.',
};

export default function PrivacyPolicyPage() {
  return (
    <PolicyPageShell
      currentHref="/chinh-sach/bao-mat"
      kicker="An toàn & riêng tư"
      title="Chính sách bảo mật thông tin"
      summary="Cách TechStore thu thập, bảo vệ và phân quyền truy cập dữ liệu cá nhân trong quá trình mua sắm."
    >
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">1. Phạm vi thông tin sử dụng</h2>
        <p className="text-store-muted">
          Hệ thống chỉ thu thập các thông tin cần thiết để xử lý giao nhận và hậu mãi: họ tên, email tài khoản, số điện thoại nhận hàng, địa chỉ giao hàng và lịch sử đơn hàng/bảo hành của chính khách hàng.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">2. Bảo vệ phiên đăng nhập &amp; kiểm soát truy cập</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-store-muted">
          <li>Mật khẩu được băm một chiều (bcrypt) trước khi lưu trữ; khi bạn đổi mật khẩu tại trang <Link href="/tai-khoan" className="store-link">Tài khoản</Link>, các phiên đăng nhập cũ sẽ tự động hết hiệu lực.</li>
          <li>Đơn hàng gắn với tài khoản cá nhân chỉ cho phép chủ sở hữu tài khoản hoặc nhân sự vận hành được phân quyền truy cập.</li>
          <li>Các thao tác tra cứu công khai áp dụng giới hạn tần suất (rate limiting) và ẩn thông tin nhạy cảm như địa chỉ chi tiết hay mã serial đầy đủ.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">3. Quản lý dữ liệu cá nhân</h2>
        <p className="text-store-muted">
          Bạn có toàn quyền cập nhật sổ địa chỉ giao hàng, đổi mật khẩu hoặc đăng xuất khỏi thiết bị bất kỳ lúc nào tại trang <Link href="/tai-khoan" className="store-link">Tài khoản</Link>.
        </p>
      </section>
    </PolicyPageShell>
  );
}
