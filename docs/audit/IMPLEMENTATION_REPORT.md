# Báo cáo triển khai TechStore

**Baseline:** commit `524cec7` trên nhánh `product/household-store`. Bộ báo cáo audit ban đầu và ảnh trước sửa (`docs/audit/screenshots/`) được giữ nguyên; ảnh bằng chứng sau sửa và kiểm thử live full-stack được lưu tại `docs/audit/screenshots_after/`.

## Kiến trúc xác nhận từ source

- **Frontend (`frontend/`)**: Next.js 14.2.35 App Router, React 18, TypeScript, Tailwind CSS, Three.js. Trang công khai render động theo request (SSR) đọc `API_BASE_URL` phía server; trình duyệt gọi cùng origin qua proxy `/api/store/[...path]`.
- **Backend (`backend/`)**: NestJS 10 + Prisma 5 + PostgreSQL 16. Toàn bộ catalog, biến thể SKU, kho, giỏ đối chiếu giá/tồn, đơn hàng, voucher, bảo hành và báo cáo vận hành đọc/ghi trực tiếp trên PostgreSQL. Redis và Elasticsearch là tích hợp tùy chọn, không chặn khởi động ứng dụng.
- **Xác thực & phân quyền**: JWT Bearer được kiểm tra ở server (kiểm tra `isActive`, `role`, quyền sở hữu bản ghi). Thu hồi phiên khi tài khoản bị khóa có hiệu lực ngay lập tức (`401`). Trình duyệt xác minh lại `/api/store/auth/profile` trước khi hiển thị khu vực tài khoản và cổng vận hành.
- **Media & Showroom 3D**: Ảnh sản phẩm gia dụng/phụ kiện bị lỗi ORB hoặc lệch ảnh trước đây đã được thay bằng 7 ảnh studio tối ưu nội bộ trong `frontend/public/images/products/` (tổng 180 KB) kèm cơ chế nâng cấp an toàn URL cũ trong `backend/prisma/seed.ts`.

## Các hạng mục đã triển khai và hoàn thiện

1. **Kết nối SSR, proxy cùng origin & readiness PostgreSQL (P0)**:
   - Bỏ fallback `localhost:5000` khỏi bundle production. SSR đọc `API_BASE_URL` lúc chạy, browser gọi `/api/store/*` có timeout riêng cho thanh toán, chặn redirect/HTML/payload quá cỡ và truyền `Authorization` + `Idempotency-Key`.
   - Bổ sung `GET /api/health` kiểm tra kết nối và schema PostgreSQL; tách Redis/Elasticsearch khỏi boot path bắt buộc.
2. **Nghiệp vụ thương mại điện tử & bảo mật (P0–P1)**:
   - Chuẩn hóa bộ lọc/sắp xếp (`newest`, `price_asc`, `price_desc`, `rating_desc`) theo giá hiệu lực của SKU trước khi phân trang; từ chối tham số không hợp lệ (`400`) và chấp nhận query rỗng.
   - Checkout kiểm phương thức thanh toán đã cấu hình, đối chiếu tồn/giá ở server, giữ idempotency key và chống race condition khi mua sản phẩm cuối cùng trong kho (`[201, 409]`).
   - Portal vận hành hỗ trợ tạo sản phẩm + biến thể kèm sổ tồn đầu kỳ; bảo hành lưu snapshot `warrantyMonths` tại thời điểm mua và che serial (`••••9812`) khi tra cứu theo số điện thoại.
   - Chặn IDOR khi đọc hoặc hủy đơn của người khác (`404`), kích hoạt rate limit chống brute-force (`429` + `Retry-After: 60`) và thu hồi JWT ngay khi khóa tài khoản (`401`).
3. **UI/UX, hiệu năng CLS/LCP, A11y & ESLint (P1–P2)**:
   - Thống nhất design tokens, trạng thái loading/empty/error (`StoreState`), hộp thoại xác nhận, `Navbar`, `Footer`, `ProductCard` và bảng thông số (`ProductSpecsTable` với nhãn tiếng Việt chuẩn hóa và bố cục `<th scope="row">` không vỡ cột).
   - Khắc phục triệt để CLS trên `/products` (từ `0.26–0.29` xuống `0.00–0.05`) bằng chiều cao tối thiểu `<main>` và `StoreSkeleton`.
   - Khắc phục vùng chạm mobile (`min-h-11`), bổ sung `aria-label` cho link ảnh thẻ sản phẩm, trang 404 tiếng Việt, redirect `/login` & `/register`, `robots.txt`, `sitemap.xml`, `noindex` cho route riêng tư.
   - Cấu hình ESLint chuẩn Next.js (`frontend/.eslintrc.json`, `eslint@^8.57.0`, `eslint-config-next@14.2.35`), đạt 0 cảnh báo và 0 lỗi.
4. **Showroom 3D**:
   - Nạp sản phẩm thật từ PostgreSQL, CTA dẫn đúng PDP để chọn SKU; tách vòng đời scene khỏi trạng thái `Tách lớp` + `Khung lưới`, dùng `OrbitControls` hỗ trợ cảm ứng, theo dõi `ResizeObserver`, dọn tài nguyên WebGL và có fallback rõ ràng khi WebGL không khả dụng. Mô hình dựng hình học được ghi chú rõ là *"Mô hình minh họa cho loại thiết bị"*.

## Phạm vi đã xác minh thực tế vs. giới hạn ngoài repo

- **Đã xác minh live trên stack QA cục bộ (PostgreSQL 16 + NestJS prod + Next.js prod + Google Chrome thật)**:
  - Migration sạch cả 3 bản (kèm seed lặp idempotent và DB rỗng), 22/22 unit test, `tsc --noEmit`, `next lint`, production build frontend/backend, **12/12 Playwright E2E** (0 fail, 0 skipped), kiểm thử RBAC/IDOR/race condition/JWT revocation/rate limit, audit 15 route × 6 viewport (90 lượt tải, 0 lỗi console, 0 request lỗi, 0 ảnh vỡ, 0 overflow) và **Google Lighthouse** (100/100 Accessibility, Best Practices, SEO; 97–100 Performance).
  - Chi tiết tại [TEST_RESULTS.md](./TEST_RESULTS.md) và bảng đối chiếu mã lỗi tại [FIXED_BUGS.md](./FIXED_BUGS.md).
- **Chưa thực hiện trên production**: Chưa thay đổi biến môi trường, chưa chạy migration hay triển khai lên Vercel/PostgreSQL production theo đúng phạm vi yêu cầu. Các hạng mục cần cấu hình trên staging/production được liệt kê tại [REMAINING_ISSUES.md](./REMAINING_ISSUES.md) và [DEPLOYMENT_CHECKLIST.md](./DEPLOYMENT_CHECKLIST.md).
