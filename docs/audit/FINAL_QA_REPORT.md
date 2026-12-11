# Báo cáo QA Hồi Quy Độc Lập & Đánh Giá UI/UX – TechStore

- **Vai trò thực hiện**: Independent QA Engineer & Senior UI/UX Reviewer
- **Ngày kiểm thử**: `2026-12-11` (UTC+7)
- **Phạm vi mã nguồn**: Nhánh `product/household-store` (working tree trên baseline `524cec7`)
- **Môi trường kiểm thử độc lập**:
  - **Local Full-Stack QA** (dựng độc lập, dữ liệu tách biệt hoàn toàn, đã dọn sạch sau kiểm thử): PostgreSQL 16 (`techstore_reg` cổng `55433`, 3 migration + seed), NestJS production build (`127.0.0.1:5055`), Next.js production build (`127.0.0.1:3055`), Google Chrome Stable thật (headless + SwiftShader WebGL) và Google Lighthouse CLI.
  - **Read-Only Production Probe**: `https://repo-h-wch3.vercel.app/`, `https://repo-h.vercel.app`, `https://repo-h-5wv1.vercel.app` (chỉ gửi `GET`, tuyệt đối không ghi dữ liệu hay thay đổi cấu hình).
- **Tài liệu đầu vào đã đối chiếu**: [`AUDIT_REPORT.md`](./AUDIT_REPORT.md), [`BUG_LIST.md`](./BUG_LIST.md), [`UI_UX_REPORT.md`](./UI_UX_REPORT.md), [`IMPLEMENTATION_REPORT.md`](./IMPLEMENTATION_REPORT.md), [`FIXED_BUGS.md`](./FIXED_BUGS.md), [`TEST_RESULTS.md`](./TEST_RESULTS.md).

---

## 1. Kết luận & Khuyến nghị phát hành (Go / No-Go Decision)

> **KHUYẾN NGHỊ: CHƯA DEPLOY PRODUCTION NGAY (NO-GO FOR DIRECT PRODUCTION) — ĐẠT CHUẨN ĐỂ DEPLOY STAGING / VERCEL PREVIEW (GO FOR STAGING).**

**Tổng điểm đánh giá độc lập: `87.0 / 100`**

### Lý do quyết định
1. **Về mặt mã nguồn ứng dụng**: Bản sửa của Codex (kèm 6 bản vá nhỏ do QA phát hiện và xử lý trực tiếp, bao gồm cả tách Route Group `products/(catalog)` sửa dứt điểm `REG-001`) đã khắc phục toàn diện các lỗi chức năng, bảo mật, responsive và Showroom 3D trên môi trường local PostgreSQL 16 + Chrome thật (**24/27 bug `VERIFIED FIXED`**, 0 console error, 0 failed network request, 0 overflow trên 6 viewport, Lighthouse Accessibility/SEO/Best Practices = `100/100`).
2. **Các hạng mục bắt buộc phải hoàn tất trên môi trường Vercel sau khi push**:
   - **P0 (`BUG-001` & `BUG-002` — cấu hình & xác minh trên Vercel)**: Cần thiết lập `DATABASE_URL`, `JWT_SECRET` (backend), chạy `prisma migrate deploy` trên PostgreSQL và thiết lập `API_BASE_URL`, `SITE_URL` (frontend) rồi xác minh `GET /api/health` (`200`) và `GET /api/store/products` (`200`).
   - **P1 (`REG-SEC-001` — lỗ hổng dependency)**: `npm audit --omit=dev` ghi nhận lỗ hổng **Critical** trên `next@14.2.35` (đã hết vòng hỗ trợ active LTS) và **14 lỗ hổng** (10 High, 4 Moderate) trên nhánh `@nestjs/*` 10.x. Cần lên PR nâng cấp major riêng.

---

## 2. Bảng điểm chi tiết theo thang 100 (Nguyên tắc không cho điểm tối đa với phần chưa kiểm thử)

| # | Tiêu chí đánh giá | Điểm tối đa | Điểm đạt | Tỷ lệ | Cơ sở chứng minh & phần bị trừ điểm |
|---|---|---:|---:|---:|---|
| 1 | **Tính đúng đắn của chức năng** | 30 | **25.5** | 85.0% | **Đã xác minh**: Trang chủ, `/products` lọc/sắp xếp/phân trang, PDP biến thể & HTTP `404` thật cho slug sai (browser + Googlebot), giỏ đối chiếu giá/tồn & chặn vượt tồn, checkout COD + idempotency, hủy đơn, tra cứu đơn & bảo hành, yêu thích, sổ địa chỉ, `/compare` online & offline, Showroom 3D → PDP → Checkout quote, Portal Staff/Admin tạo sản phẩm & ẩn tab theo vai trò.<br>**Trừ `-4.5`**: `-2.0` chưa kiểm thử sandbox MoMo/VNPAY/GHN/GHTK/SMTP thật; `-2.0` `BUG-001`/`BUG-002` mới xác minh cục bộ, chưa chạy trên Vercel Staging/Prod; `-0.5` thiếu asset `.glb` thật theo từng SKU (`BUG-008`). |
| 2 | **UI/UX** | 20 | **18.0** | 90.0% | **Đã xác minh**: Đối chiếu screenshot trước/sau cho thấy lột xác toàn diện — xóa hoàn toàn theme cyber neon & 3 hệ màu rời rạc, Showroom 3D bố cục 2 cột sạch kiểu studio, bảng thông số PDP và `/compare` đều có nhãn tiếng Việt có dấu, nút CTA *"Thêm vào giỏ"* / *"Chọn phiên bản"* thẳng hàng trên lưới sản phẩm, 7 ảnh lỗi/sai đã được thay bằng ảnh studio nội bộ.<br>**Trừ `-2.0`**: `-1.0` Showroom vẫn dùng mô hình hình học minh họa và 4 SP còn lại phụ thuộc Unsplash ngoài (từng gây trễ tải); `-1.0` Footer còn đơn giản (thiếu hotline, giờ làm việc, chính sách đổi trả) và `/products` chưa có chip lọc nhanh. |
| 3 | **Responsive** | 10 | **9.5** | 95.0% | **Đã xác minh**: Kiểm thử đủ 6 viewport (`360×800`, `390×844`, `768×1024`, `1280×800`, `1440×900`, `1920×1080`) trên 15 route: `0 px` horizontal overflow, `0` chồng lấn tọa độ Showroom 3D, mobile canvas ≥ `320 px`, bộ lọc `/products` thu gọn mặc định trên mobile (sản phẩm đầu hiện tại `y = 395px`), tap target Navbar đạt chuẩn.<br>**Trừ `-0.5`**: Chưa kiểm thử cảm ứng pinch-to-zoom trên thiết bị di động vật lý thật (mới xác minh `OrbitControls`, `touch-action: none` và giả lập cảm ứng Chrome). |
| 4 | **Backend & Data Integrity** | 15 | **13.5** | 90.0% | **Đã xác minh**: Chạy thật trên PostgreSQL 16 với 3 migration + seed lặp idempotent; `GET /api/health` kiểm tra bảng DB không phụ thuộc Redis/ES; race condition 2 người mua sản phẩm tồn cuối (`stock = 1`) trả đúng `[201, 409]`; snapshot `warrantyMonths` trên đơn; query validation `200`/`400` chính xác; từ chối tạo đơn bằng cổng thanh toán chưa cấu hình (`400`) mà không giữ tồn.<br>**Trừ `-1.5`**: Chưa kiểm thử migration/connection pooling trên PostgreSQL staging thực tế và chưa test webhook IPN trùng lặp từ cổng thanh toán thật. |
| 5 | **Performance** | 10 | **8.5** | 85.0% | **Đã xác minh**: Lighthouse Desktop đạt **100/100** trên `/`, `/products`, `/products/[slug]` (`LCP 327–786 ms`, `CLS 0.000–0.0498`, `TBT 0–22 ms`) và **97/100** trên `/showroom` WebGL (`LCP 350 ms`, `CLS 0.0005`); chuyển sản phẩm Showroom mất `122 ms`; CLS `/tai-khoan?mode=register@360x800` giảm từ `0.1076` xuống `0.0002`.<br>**Trừ `-1.5`**: `-1.0` Mobile Slow 4G `/` có `LCP = 2.524 ms` (vượt nhẹ mốc `2.500 ms` do ảnh Hero tải từ Unsplash ngoài); `-0.5` chưa đo TTFB/INP trên hạ tầng Vercel Edge thật. |
| 6 | **Security** | 10 | **7.5** | 75.0% | **Đã xác minh**: Ma trận RBAC 3 vai trò (`401`/`403`/`200`), Staff bị chặn khỏi `/admin` cả UI lẫn API; chống IDOR đọc/hủy đơn người khác (`404`); thu hồi JWT ngay lập tức khi khóa tài khoản (`401`); rate limit đăng nhập (`429` + `Retry-After: 60`); tra cứu bảo hành SĐT che serial `••••9812`; 6 route riêng tư có `noindex, nofollow`.<br>**Trừ `-2.5`**: `-1.5` lỗ hổng bảo mật dependency (`next@14.2.35` Critical, `@nestjs/*` 10.x 14 advisories); `-1.0` chưa kiểm thử rate limit đa instance với Redis thực và chữ ký webhook IPN thật. |
| 7 | **Accessibility** | 5 | **4.5** | 90.0% | **Đã xác minh**: Lighthouse Accessibility **100/100** trên 5/5 bài đo; 0 phần tử tương tác thiếu nhãn; đúng `1 <main>`, `1 <header>` (kể cả sau khi đăng nhập `/tai-khoan`), `1 <h1>`; trạng thái toggle có `aria-pressed`; lỗi form dùng `role="alert"`.<br>**Trừ `-0.5`**: Chưa kiểm thử thủ công bằng screen reader vật lý (NVDA/VoiceOver) xuyên suốt các bảng CRUD trong Portal. |
| | **TỔNG ĐIỂM** | **100** | **87.0** | **87.0%** | **Đạt điều kiện Staging / Preview; cần đóng cấu hình P0 trên Vercel + kế hoạch `next` LTS cho Production.** |

---

## 3. Kết quả phân loại từng mã lỗi (`BUG-001` → `BUG-027`)

| Bug ID | Mức | Phân loại độc lập | Bằng chứng tái hiện thực tế trên trình duyệt / API |
|---|---|---|---|
| **BUG-001** | P0 | **PARTIALLY FIXED** *(Local OK / Prod Blocked)* | Local prod bundle có `0` chuỗi `localhost:5000`; trình duyệt chỉ gọi `/api/store/*`; `/` tải 6 danh mục + 8 SP, `/products` tải 11 SP. **Tuy nhiên** production `https://repo-h-wch3.vercel.app/api/store/products` vẫn trả `HTTP 404` do chưa deploy/cấu hình `API_BASE_URL` trên Vercel. |
| **BUG-002** | P0 | **PARTIALLY FIXED** *(Local OK / Prod Blocked)* | Local NestJS chạy sạch không cần Redis/ES, `GET /api/health` → `200 {"status":"ok","database":"up"}`, CORS header đúng origin. **Tuy nhiên** `https://repo-h.vercel.app/api/health` và `https://repo-h-5wv1.vercel.app/api/health` vẫn timeout (`000`) do chưa triển khai/cấu hình env trên Vercel. |
| **BUG-003** | P0 | **VERIFIED FIXED** | Showroom điều hướng sang `/products/may-giat-say-panasonic-inverter-10kg`; thêm giỏ lưu đúng UUID `productId` + `variantId`; `/checkout` gửi `POST /api/store/orders/quote` trả `201`. |
| **BUG-004** | P1 | **VERIFIED FIXED** *(sau vá nhãn UI `REG-UI-001`)* | Chặn hoàn toàn `/api/store/products/compare*` (offline): không còn `(0 sản phẩm)`, hiển thị đủ 2 sản phẩm Philips & Sunhouse, 12 hàng thông số tiếng Việt có dấu + banner dữ liệu đã lưu + checkbox lọc điểm khác nhau hoạt động. |
| **BUG-005** | P1 | **VERIFIED FIXED** *(sau vá chiều cao `REG-UI-005`)* | Đo tọa độ DOM trên cả 6 viewport (`360×800` → `1920×1080`): `canvasOverlapsAside = false`, `prevOverlapsAside = false`, `nextOverlapsAside = false`, `overflow = 0`; mobile `360×800` canvas cao ≥ `320 px` thông thoáng. |
| **BUG-006** | P1 | **VERIFIED FIXED** | Dùng `OrbitControls`, canvas có `touch-action: none`; kéo cảm ứng trên `360×800` không làm cuộn nhầm trang (`scrollDelta = 0`). |
| **BUG-007** | P1 | **VERIFIED FIXED** | Bật `Tách lớp` rồi `Khung lưới`: cả hai giữ `aria-pressed="true"`; toggle Fullscreen resize canvas từ `838×524` lên `1438×773` trong khung `1440×900`; `0` cảnh báo `THREE.Clock`; tắt WebGL hiện fallback ảnh + CTA hoạt động bình thường. |
| **BUG-008** | P1 | **PARTIALLY FIXED** | 7 ảnh sản phẩm lỗi/sai (Robot Ecovacs, Điều hòa, Lọc khí, 2 Nồi chiên, Nước giặt, Chân đế) đã thay bằng ảnh studio nội bộ sắc nét; Showroom ghi chú *"Mô hình minh họa cho loại thiết bị"*; PDP ẩn tab 3D nếu không có `model3dUrl`. **Còn mở**: chưa có asset `.glb` thật theo từng SKU. |
| **BUG-009** | P1 | **VERIFIED FIXED** | Token sai (`401`): xóa `localStorage.techstore_session` và hiện form đăng nhập. Giả lập `503` cho `/api/store/auth/profile`: không hiển thị form đổi mật khẩu/địa chỉ, `0` request `/auth/addresses`, hiển thị rõ *"Chưa thể xác thực tài khoản"* kèm nút *"Thử lại"* và *"Đăng xuất"*. |
| **BUG-010** | P1 | **VERIFIED FIXED** | Đổi sort `price_asc` và `price_desc` khi đang có bộ lọc `minPrice=1000000&maxPrice=20000000`: giữ nguyên bộ lọc trên URL, giá hiển thị trên DOM tăng/giảm đúng thứ tự (`1.99M → 18.99M` và ngược lại). |
| **BUG-011** | P1 | **VERIFIED FIXED** | Gate `/admin` trỏ `/tai-khoan?next=/admin` và đăng nhập Admin quay về đúng `/admin`; Staff đăng nhập `/portal` bị ẩn 3 tab Admin (`Báo cáo`, `Tài khoản`, `Danh mục & ưu đãi`) và bị chặn tại `/admin`; Admin điền form UI *"Thêm sản phẩm mới"* tạo sản phẩm `UIQA-*` xuất hiện ngay trong catalog. |
| **BUG-012** | P1 | **VERIFIED FIXED** | Yêu cầu bảo hành mới tạo ở trạng thái `OPEN` hiển thị *"Mới tiếp nhận"* trên `/tai-khoan/don-hang`, không rò mã `OPEN`. |
| **BUG-013** | P2 | **VERIFIED FIXED** | Mở `/checkout` khi giỏ trống: `0` API request và `0` console error. |
| **BUG-014** | P2 | **VERIFIED FIXED** | Trên `360×800`, bộ lọc thu gọn mặc định (thẻ sản phẩm đầu tại `y = 395px`); nhập `minPrice > maxPrice` báo lỗi inline `role="alert"` không đổi URL; lọc hợp lệ tạo URL sạch không có tham số rỗng. |
| **BUG-015** | P2 | **VERIFIED FIXED** | `document.body` có `paddingBottom = 0px` (không còn dải trống 48px); `ComparisonBar` hiển thị trên `/products` và ẩn hoàn toàn trên `/compare`, `/checkout`, `/showroom`, `/portal`, `/admin`. |
| **BUG-016** | P2 | **VERIFIED FIXED** *(sau vá `REG-UI-004`)* | `/showroom` có đúng `1 <main>`, `1 <header>`, `0` nút thiếu nhãn, điều hướng bằng Next `<Link>`; `/tai-khoan` khi đã đăng nhập cũng đã chuẩn hóa về đúng `1 <header>`. |
| **BUG-017** | P2 | **VERIFIED FIXED** | Giỏ trống có `<h1>`; giỏ đặt `quantity = 70` (vượt tồn `60`) & giá cũ `1.000 ₫` tự đồng bộ giá thật `1.990.000 ₫`, hiện cảnh báo *"Chỉ còn 60 sản phẩm."*, chặn nút thanh toán bằng `role="alert"`; đặt `quantity = 2` hiện đúng *"Tạm tính (2 món)"* và nút xóa có `aria-label` đầy đủ. |
| **BUG-018** | P2 | **VERIFIED FIXED** | Kiểm tra trên `360×800` và `390×844` qua 8 route chính: `0` vi phạm vùng chạm Navbar (`tapViolations = []`). |
| **BUG-019** | P2 | **VERIFIED FIXED** | CLS tối đa trên 8 route mobile (`360×800` & `390×844`, bao gồm `/tai-khoan?mode=register`): **`0.002`** (trước sửa là `0.1076`). |
| **BUG-020** | P2 | **VERIFIED FIXED** *(sau vá `REG-001`)* | `/login` → `308 /tai-khoan`, `/register` → `308 /tai-khoan?mode=register`, route sai trả `404` tiếng Việt; sau khi tách `products/(catalog)/`, `/products/slug-khong-ton-tai-qa` trả đúng **`HTTP 404`** (kèm UI tiếng Việt) cho cả browser lẫn `Googlebot/2.1`, trong khi `/products` trả `200`. |
| **BUG-021** | P2 | **VERIFIED FIXED** *(sau vá `REG-UI-002` & `REG-UI-003`)* | Hợp nhất 1 hệ thiết kế duy nhất cho Storefront, Cart, Compare, Showroom và Portal; xóa nốt component chết `AccessoryBundleCard.tsx`; bổ sung nút *"Chọn phiên bản"* / *"Xem chi tiết"* đồng nhất lưới `ProductCard`. |
| **BUG-022** | P3 | **VERIFIED FIXED** | `GET /favicon.ico` → `200`, `GET /icon.svg` → `200`, `0` lỗi 404 console. |
| **BUG-023** | P3 | **VERIFIED FIXED** *(sau vá `REG-UI-004`)* | 15/15 route có `<title>` duy nhất và đều có hậu tố thương hiệu `| TechStore` (`duplicatedHomeTitles = []`, `titlesMissingBrand = []`). |
| **BUG-024** | P3 | **VERIFIED FIXED** | `GET /api/payments/methods` trả động theo cấu hình môi trường (`COD`, `BANK_TRANSFER` bật; `MOMO`, `VNPAY` tắt); gửi đơn `VNPAY` khi chưa cấu hình bị backend từ chối `400`; `layout.tsx` không còn quảng cáo sai cổng thanh toán. |
| **BUG-025** | P3 | **VERIFIED FIXED** | Admin tạo danh mục mới + publish 1 sản phẩm → danh mục mới lập tức xuất hiện trong *"Mua theo danh mục"* trên `/`. |
| **BUG-026** | P2 | **VERIFIED FIXED** | Query rỗng trả `200`; `minPrice > maxPrice`, số âm, chữ thay số, sort không hợp lệ đều trả `400`. |
| **BUG-027** | P2 | **VERIFIED FIXED** | Tạo Flash Sale đang chạy trên DB thật → mở PDP & `/products` trên Chrome: giá sale hiển thị đúng `1.490.000 ₫`, **`0` React hydration warnings/errors**. |

---

## 4. Đối chiếu trực quan Screenshot Trước vs. Sau sửa lỗi

| Khu vực | Ảnh trước sửa (`screenshots/`) | Ảnh sau sửa (`screenshots_after/`) | Nhận xét chuyên sâu Senior UI/UX |
|---|---|---|---|
| **Trang chủ (Desktop)** | [`home_1440x900.png`](./screenshots/home_1440x900.png) | [`after_home_1440x900.png`](./screenshots_after/after_home_1440x900.png) | Trước: Hero hộp đen trống nửa phải, không có danh mục & sản phẩm, dải `pb-12` dưới Footer. Sau: Hero sáng cân đối 2 cột có sản phẩm flagship, 6 danh mục + 8 sản phẩm thật, trust strip 4 cam kết, Footer 4 cột gọn gàng không dải trống đáy. |
| **Danh mục (Desktop & Mobile)** | [`products_1440x900.png`](./screenshots/products_1440x900.png), [`products_360x800.png`](./screenshots/products_360x800.png) | [`after_products_1440x900.png`](./screenshots_after/after_products_1440x900.png), [`after_products_360x800.png`](./screenshots_after/after_products_360x800.png) | Trước: Lỗi không tải được SP, bộ lọc mở sẵn chiếm hết màn hình 360px, thiếu sắp xếp. Sau: 11 sản phẩm hiển thị đủ ảnh chuẩn studio, nút *"Thêm vào giỏ"* / *"Chọn phiên bản"* thẳng hàng, mobile thu gọn bộ lọc gọn gàng lộ sản phẩm ngay màn hình đầu. |
| **Showroom 3D (Desktop & Mobile)** | [`showroom_1440x900.png`](./screenshots/showroom_1440x900.png), [`showroom_360x800.png`](./screenshots/showroom_360x800.png) | [`after_showroom_1440x900.png`](./screenshots_after/after_showroom_1440x900.png), [`after_showroom_360x800.png`](./screenshots_after/after_showroom_360x800.png), [`after_showroom_exploded_wireframe_1440x900.png`](./screenshots_after/after_showroom_exploded_wireframe_1440x900.png) | Cải thiện lớn nhất toàn dự án: bỏ hoàn toàn phong cách cyberpunk neon + 2 header + card đè 90% canvas mobile; bố cục studio sáng 2 cột desktop / xếp dọc mobile (canvas ≥ 320px), `Tách lớp + Khung lưới` giữ song song, ghi chú rõ mô hình minh họa. |
| **Chi tiết sản phẩm** | [`product-detail_1440x900.png`](./screenshots/product-detail_1440x900.png) | [`after_pdp_1440x900.png`](./screenshots_after/after_pdp_1440x900.png) | Trước: Lỗi không tải được SP. Sau: Ảnh studio sắc nét, chọn 2 phiên bản mượt, bảng thông số tiếng Việt đầy đủ không vỡ cột, đánh giá có ảnh thực tế khớp thiết bị. |
| **Giỏ hàng & So sánh** | [`cart_populated_1440x900.png`](./screenshots/cart_populated_1440x900.png), [`compare_populated_1440x900.png`](./screenshots/compare_populated_1440x900.png) | [`after_cart_1440x900.png`](./screenshots_after/after_cart_1440x900.png), [`after_compare_1440x900.png`](./screenshots_after/after_compare_1440x900.png) | Trước: Ảnh bo mạch cho Robot, `/compare` lỗi `(0 sản phẩm)` và `ComparisonBar` đè Footer. Sau: Ảnh chuẩn, đồng bộ giá/tồn kho sống ở giỏ hàng, bảng so sánh tiếng Việt có dấu rõ ràng cả online lẫn offline. |
| **Tài khoản & Portal** | [`portal_1440x900.png`](./screenshots/portal_1440x900.png), [`tai_khoan_stale_session_1440x900.png`](./screenshots/tai_khoan_stale_session_1440x900.png) | [`after_portal_overview_1440x900.png`](./screenshots_after/after_portal_overview_1440x900.png), [`after_account_auth_1440x900.png`](./screenshots_after/after_account_auth_1440x900.png), [`after_my_orders_1440x900.png`](./screenshots_after/after_my_orders_1440x900.png) | Portal bỏ màu xanh lá `#11664f` lạc tông sang Navy/Blue đồng nhất với TechStore; `/tai-khoan` xác thực phiên chuẩn khi 401 hoặc 503; `/tai-khoan/don-hang` hiển thị trạng thái bảo hành tiếng Việt sạch sẽ. |

---

## 5. Các bản vá nhỏ QA đã trực tiếp áp dụng & xác minh lại

Trong phạm vi cho phép (*sửa trực tiếp lỗi nhỏ UI/UX và chạy lại test liên quan*), QA đã sửa 5 hạng mục nhỏ trên frontend và xác minh lại bằng `tsc --noEmit`, `next lint` (0 lỗi), 11/11 frontend unit test, `next build`, bộ tái hiện 27 bug và 11/11 Playwright E2E:

1. [`frontend/src/app/compare/page.tsx`](../../frontend/src/app/compare/page.tsx) & [`frontend/src/components/ProductSpecsTable.tsx`](../../frontend/src/components/ProductSpecsTable.tsx): Dùng chung từ điển `SPEC_LABELS` tiếng Việt cho bảng so sánh (xóa nhãn không dấu `thuong hieu`, `bang dieu khien`, `cong nghe chien`, `thoi gian bao hanh`).
2. [`frontend/src/components/ProductCard.tsx`](../../frontend/src/components/ProductCard.tsx): Bổ sung nút *"Chọn phiên bản"* cho sản phẩm có biến thể và *"Xem chi tiết"* cho ngữ cảnh không truyền `hasVariants` (như `/yeu-thich`), đồng thời tăng chiều cao nút lên `min-h-10`.
3. Xóa component chết `frontend/src/components/product-detail/AccessoryBundleCard.tsx`.
4. [`frontend/src/app/tai-khoan/page.tsx`](../../frontend/src/app/tai-khoan/page.tsx), [`frontend/src/app/checkout/success/layout.tsx`](../../frontend/src/app/checkout/success/layout.tsx), [`frontend/src/app/tai-khoan/don-hang/layout.tsx`](../../frontend/src/app/tai-khoan/don-hang/layout.tsx): Bỏ thẻ `<header>` trùng khi đã đăng nhập `/tai-khoan` và khôi phục hậu tố `| TechStore` ở `<title>`.
5. [`frontend/src/components/3d/ModelViewport.tsx`](../../frontend/src/components/3d/ModelViewport.tsx): Nâng `min-h-[320px]` cho canvas Showroom trên mobile (`360×800`) đáp ứng đúng Acceptance Criteria của `BUG-005`.
6. `frontend/src/app/products/(catalog)/` & [`frontend/src/app/products/[slug]/page.tsx`](../../frontend/src/app/products/[slug]/page.tsx): Tách danh sách `/products` (`page.tsx`, `loading.tsx`, `ProductFilters.tsx`) sang Route Group `(catalog)` và truyền `notFound()` trong `generateMetadata` để `/products/[slug]` trả đúng `HTTP 404` thật cho cả browser lẫn `Googlebot/2.1` (`REG-001`).

Các lỗi kiến trúc/routing và bảo mật tầng phụ thuộc còn mở được bàn giao chi tiết cho Codex tại [`REGRESSION_BUGS.md`](./REGRESSION_BUGS.md).
