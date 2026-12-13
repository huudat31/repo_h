import Link from 'next/link';
import PolicyPageShell from '@/components/PolicyPageShell';

export const metadata = {
  title: 'Giới thiệu TechStore',
  description: 'Thông tin về hệ thống thương mại điện tử thiết bị gia dụng, điện máy và Showroom 3D TechStore.',
};

export default function AboutPage() {
  return (
    <PolicyPageShell
      currentHref="/gioi-thieu"
      kicker="Về cửa hàng"
      title="Giới thiệu TechStore"
      summary="Hệ thống bán lẻ thiết bị gia dụng, điện gia dụng và đồ dùng nội thất với thông số minh bạch, tồn kho đồng bộ trực tiếp và bảo hành điện tử."
    >
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">Định hướng sản phẩm</h2>
        <p className="text-store-muted">
          TechStore tập trung cung cấp các nhóm sản phẩm thiết yếu cho căn nhà hiện đại: đồ dùng nhà bếp, điện gia dụng, thiết bị vệ sinh nhà cửa, đồ phòng tắm, giải pháp lưu trữ – sắp xếp, trang trí nội thất, đồ dùng bàn ăn và đồ dùng phòng ngủ.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">Minh bạch thông tin &amp; trải nghiệm chọn mua</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-store-muted">
          <li>Thông số kỹ thuật, chất liệu, kích thước, dung tích và hướng dẫn sử dụng được hiển thị rõ ràng trên từng trang sản phẩm.</li>
          <li>Giá bán, chương trình ưu đãi và số lượng tồn kho được đồng bộ trực tiếp từ hệ thống quản lý kho của cửa hàng trước khi xác nhận đơn hàng.</li>
          <li>Công cụ so sánh thiết bị cùng danh mục và không gian <Link href="/showroom" className="store-link">Showroom 3D</Link> hỗ trợ khách hàng quan sát trước khi quyết định.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-store-ink">Theo dõi &amp; hỗ trợ sau bán hàng</h2>
        <p className="text-store-muted">
          Khách hàng có thể <Link href="/tra-cuu-don-hang" className="store-link">tra cứu đơn hàng</Link>, kiểm tra thời hạn qua <Link href="/tra-cuu-bao-hanh" className="store-link">bảo hành điện tử</Link> hoặc gửi yêu cầu đổi trả và bảo hành trực tiếp từ mục <Link href="/tai-khoan/don-hang" className="store-link">Đơn hàng của tôi</Link>.
        </p>
      </section>
    </PolicyPageShell>
  );
}
