# Test Matrix – TechStore QA & Regression Verification

Tài liệu ghi nhận **kết quả thực thi thực tế** trên `https://repo-h-wch3.vercel.app/` (Google Chrome headless + SwiftShader WebGL, ngày `2026-12-10`) trên 6 viewports và bộ kiểm thử E2E, đồng thời định nghĩa **ma trận hồi quy (regression suite)** để Codex xác nhận sau khi sửa.

---

## 1. Ma trận kiểm thử đa màn hình (20 Routes × 6 Viewports = 120 lượt kiểm tra)

Ký hiệu trạng thái:
- **PASS**: Tải HTTP 200, không lỗi chức năng, không lỗi console/network, không overflow, không chồng lấn.
- **FAIL (P0/P1/P2)**: Có lỗi đã xác nhận (ghi rõ Bug ID).
- **404**: Trả HTTP 404.

| Route | `360×800` | `390×844` | `768×1024` | `1280×800` | `1440×900` | `1920×1080` | Max CLS | Overflow | Console/Net Errors | Bằng chứng chính |
|---|---|---|---|---|---|---|---:|---:|---|---|
| `/` | FAIL (`BUG-001`, `018`, `022`) | FAIL (`BUG-001`, `018`) | FAIL (`BUG-001`) | FAIL (`BUG-001`) | FAIL (`BUG-001`, `015`) | FAIL (`BUG-001`) | `0.0000` | 0px | 404 `/favicon.ico`; SSR API fail | [`home_360x800.png`](./screenshots/home_360x800.png), [`home_1440x900.png`](./screenshots/home_1440x900.png) |
| `/products` | FAIL (`BUG-001`, `010`, `014`, `018`) | FAIL (`BUG-001`, `014`) | FAIL (`BUG-001`, `010`) | FAIL (`BUG-001`, `010`) | FAIL (`BUG-001`, `010`) | FAIL (`BUG-001`, `010`) | `0.0000` | 0px | SSR `/products` & `/facets` fail | [`products_360x800.png`](./screenshots/products_360x800.png), [`products_1440x900.png`](./screenshots/products_1440x900.png) |
| `/products/noi-chien-khong-dau-philips-xxl-7-2l` | FAIL (`BUG-001`) | FAIL (`BUG-001`) | FAIL (`BUG-001`) | FAIL (`BUG-001`) | FAIL (`BUG-001`) | FAIL (`BUG-001`) | `0.0000` | 0px | SSR `/products/slug/...` fail | [`product-detail_1440x900.png`](./screenshots/product-detail_1440x900.png) |
| `/products/khong-ton-tai-audit-test` | FAIL (`BUG-020`: HTTP 200) | FAIL (`BUG-020`) | FAIL (`BUG-020`) | FAIL (`BUG-020`) | FAIL (`BUG-020`) | FAIL (`BUG-020`) | `0.0000` | 0px | SSR lỗi mạng thay vì 404 | [`product-404_1440x900.png`](./screenshots/product-404_1440x900.png) |
| `/cart` | FAIL (`BUG-017`, `018`, `019`) | FAIL (`BUG-017`, `018`) | FAIL (`BUG-017`) | FAIL (`BUG-017`) | FAIL (`BUG-017`, `023`) | FAIL (`BUG-017`, `021`) | `0.0517` | 0px | 0 (client-only) | [`cart_1440x900.png`](./screenshots/cart_1440x900.png), [`cart_populated_1440x900.png`](./screenshots/cart_populated_1440x900.png) |
| `/checkout` | FAIL (`BUG-001`, `013`) | FAIL (`BUG-001`, `013`) | FAIL (`BUG-001`, `013`) | FAIL (`BUG-001`, `013`) | FAIL (`BUG-001`, `013`, `024`) | FAIL (`BUG-001`, `013`) | `0.0000` | 0px | 2× `ERR_CONNECTION_REFUSED` (`/addons`, `/bank-details`) | [`checkout_populated_1440x900.png`](./screenshots/checkout_populated_1440x900.png), [`checkout_quote_error_1440x900.png`](./screenshots/checkout_quote_error_1440x900.png) |
| `/checkout/success` | PASS (minor `BUG-018`, `023`) | PASS (minor) | PASS (minor) | PASS (minor) | PASS (minor `BUG-023`) | PASS (minor) | `0.0000` | 0px | 0 | [`checkout-success_1440x900.png`](./screenshots/checkout-success_1440x900.png) |
| `/checkout/success?orderCode=TS-TEST-001` | PASS (minor `BUG-023`) | PASS (minor) | PASS (minor) | PASS (minor) | PASS (minor) | PASS (minor) | `0.0000` | 0px | 0 (chặn đúng khi thiếu SĐT/token) | [`checkout-success-code_1440x900.png`](./screenshots/checkout-success-code_1440x900.png) |
| `/compare` (populated 2 SP) | FAIL (`BUG-004`, `015`) | FAIL (`BUG-004`, `015`) | FAIL (`BUG-004`, `015`) | FAIL (`BUG-004`, `015`) | FAIL (`BUG-004`, `015`) | FAIL (`BUG-004`, `015`) | `0.0000` | 0px | `ERR_CONNECTION_REFUSED` (`/products/compare`) | [`compare_populated_360x800.png`](./screenshots/compare_populated_360x800.png), [`compare_populated_1440x900.png`](./screenshots/compare_populated_1440x900.png) |
| `/yeu-thich` | PASS (gate; `BUG-018`, `023`) | PASS (gate) | PASS (gate) | PASS (gate) | PASS (gate; UX trống) | PASS (gate) | `0.0000` | 0px | 0 (chưa login); API fail khi có session | [`yeu-thich_1440x900.png`](./screenshots/yeu-thich_1440x900.png) |
| `/tai-khoan` | FAIL (`BUG-001`, `009`, `018`, `019`) | FAIL (`BUG-001`, `009`) | FAIL (`BUG-001`, `009`) | FAIL (`BUG-001`, `009`) | FAIL (`BUG-001`, `009`) | FAIL (`BUG-001`, `009`) | `0.0362` | 0px | `POST /auth/login` fail `ERR_CONNECTION_REFUSED` | [`tai-khoan_1440x900.png`](./screenshots/tai-khoan_1440x900.png), [`tai_khoan_stale_session_1440x900.png`](./screenshots/tai_khoan_stale_session_1440x900.png) |
| `/tai-khoan?mode=register` | FAIL (`BUG-019`: CLS `0.1076`) | FAIL (`BUG-019`: CLS `0.0786`) | PASS (form; API fail) | PASS (form; CLS `0.0162`) | PASS (form; API fail) | PASS (form; API fail) | **`0.1076`** | 0px | API fail khi submit | [`tai-khoan-register_360x800.png`](./screenshots/tai-khoan-register_360x800.png) |
| `/tai-khoan/don-hang` | FAIL (`BUG-001`, `012`, `018`) | FAIL (`BUG-001`, `012`) | FAIL (`BUG-001`, `012`) | FAIL (`BUG-001`, `012`) | FAIL (`BUG-001`, `012`) | FAIL (`BUG-001`, `012`) | `0.0000` | 0px | `/orders/mine` & `/warranty/requests` fail khi có session | [`tai-khoan-don-hang_1440x900.png`](./screenshots/tai-khoan-don-hang_1440x900.png), [`tai_khoan_don_hang_stale_1440x900.png`](./screenshots/tai_khoan_don_hang_stale_1440x900.png) |
| `/tra-cuu-don-hang` | FAIL (`BUG-001`, `019`) | FAIL (`BUG-001`) | FAIL (`BUG-001`) | FAIL (`BUG-001`) | FAIL (`BUG-001`) | FAIL (`BUG-001`) | `0.0343` | 0px | `GET /orders/:code` fail `ERR_CONNECTION_REFUSED` | [`tra-cuu-don-hang_1440x900.png`](./screenshots/tra-cuu-don-hang_1440x900.png) |
| `/tra-cuu-bao-hanh` | FAIL (`BUG-001`) | FAIL (`BUG-001`) | FAIL (`BUG-001`) | FAIL (`BUG-001`) | FAIL (`BUG-001`) | FAIL (`BUG-001`) | `0.0000` | 0px | `GET /warranty/lookup` fail `ERR_CONNECTION_REFUSED` | [`tra-cuu-bao-hanh_1440x900.png`](./screenshots/tra-cuu-bao-hanh_1440x900.png) |
| `/portal` | PASS (gate; E2E Blocked) | PASS (gate; Blocked) | PASS (gate; Blocked) | PASS (gate; Blocked) | PASS (gate; `BUG-011`, `021`) | PASS (gate; Blocked) | `0.0000` | 0px | `/auth/profile` fail khi có fake session → gate chặn đúng | [`portal_1440x900.png`](./screenshots/portal_1440x900.png) |
| `/admin` | FAIL (`BUG-011`; Blocked) | FAIL (`BUG-011`; Blocked) | FAIL (`BUG-011`; Blocked) | FAIL (`BUG-011`; Blocked) | FAIL (`BUG-011`; Blocked) | FAIL (`BUG-011`; Blocked) | `0.0000` | 0px | Như `/portal` | [`admin_1440x900.png`](./screenshots/admin_1440x900.png) |
| `/showroom` | **FAIL P0/P1** (`BUG-003`, `005`, `006`, `007`, `008`, `015`, `016`) | **FAIL P0/P1** | **FAIL P0/P1** | **FAIL P0/P1** | **FAIL P0/P1** | **FAIL P0/P1** | `0.0000` | 0px (nhưng card bị clip tràn container!) | Warning `THREE.Clock` deprecated | [`showroom_360x800.png`](./screenshots/showroom_360x800.png), [`showroom_768x1024.png`](./screenshots/showroom_768x1024.png), [`showroom_1440x900.png`](./screenshots/showroom_1440x900.png) |
| `/login` | 404 (`BUG-020`) | 404 (`BUG-020`) | 404 (`BUG-020`) | 404 (`BUG-020`) | 404 (`BUG-020`) | 404 (`BUG-020`) | `0.0000` | 0px | HTTP 404 | [`legacy-login-404_1440x900.png`](./screenshots/legacy-login-404_1440x900.png) |
| `/register` | 404 (`BUG-020`) | 404 (`BUG-020`) | 404 (`BUG-020`) | 404 (`BUG-020`) | 404 (`BUG-020`) | 404 (`BUG-020`) | `0.0000` | 0px | HTTP 404 | [`legacy-register-404_1440x900.png`](./screenshots/legacy-register-404_1440x900.png) |

---

## 2. Ma trận kiểm thử nghiệp vụ End-to-End

### A. Luồng Khách hàng (Customer E2E)

| TC ID | Bước kiểm thử | Kết quả hiện tại | Trạng thái | Ghi chú & Bug liên quan |
|---|---|---|---|---|
| `TC-CUS-01` | Trang chủ `/` hiển thị danh mục & sản phẩm nổi bật | Mất mục danh mục, hiện *"Chưa kết nối được danh mục sản phẩm."* | **FAIL** | `BUG-001`, `BUG-002`, `BUG-025` |
| `TC-CUS-02` | Tìm kiếm từ Navbar (*"nồi chiên"*) → `/products?search=...` | Điều hướng đúng URL nhưng trang kết quả lỗi API | **FAIL** | `BUG-001` |
| `TC-CUS-03` | Lọc theo danh mục, thương hiệu, giá, công suất, sao, Inverter | Dropdown danh mục & thương hiệu rỗng; URL rác param rỗng; không validate `min > max` | **FAIL** | `BUG-001`, `BUG-014`, `BUG-026` |
| `TC-CUS-04` | Sắp xếp danh sách sản phẩm trên `/products` | Không tồn tại điều khiển sắp xếp ở UI lẫn backend | **FAIL** | `BUG-010` |
| `TC-CUS-05` | Phân trang `/products?page=2` | Không thể tải trang 1 nên không hiển thị phân trang | **BLOCKED** | Chờ `BUG-001`/`BUG-002` |
| `TC-CUS-06` | Mở chi tiết sản phẩm `/products/[slug]`, chọn biến thể, xem 360°/3D, đánh giá | Hiển thị *"Chưa tải được sản phẩm"*; code-audit phát hiện `Product3DCanvasViewer` dùng khối hộp giả & recreate WebGL khi đổi `autoRotate` | **FAIL / BLOCKED** | `BUG-001`, `BUG-008` |
| `TC-CUS-07` | So sánh 2–4 sản phẩm trên `/compare` + lọc *"Chỉ hiển thị điểm khác biệt"* | Báo `(0 sản phẩm)` và bảng rỗng dù `localStorage` có 2 SP | **FAIL** | `BUG-004`, `BUG-015` |
| `TC-CUS-08` | Giỏ hàng `/cart`: hiển thị SP, tăng/giảm số lượng, xóa, tính tổng | Tăng/giảm/xóa hoạt động client-side; nhưng sai tổng số món (`cart.length`), không giới hạn stock, thiếu `<h1>` lúc trống & `aria-label` nút xóa | **PARTIAL FAIL** | `BUG-017` |
| `TC-CUS-09` | Checkout `/checkout`: tải dịch vụ kèm, chuyển khoản, tính báo giá, đặt đơn COD | 3 API (`/addons`, `/bank-details`, `/orders/quote`) đều fail `ERR_CONNECTION_REFUSED`; thiếu option VNPAY; item từ Showroom không có UUID | **FAIL** | `BUG-001`, `BUG-002`, `BUG-003`, `BUG-013`, `BUG-024` |
| `TC-CUS-10` | Thanh toán MoMo / VNPAY sandbox & callback `/checkout/success` | Không thực thi giao dịch thật trên production; API backend đang 500 | **BLOCKED** | Chờ môi trường staging & `BUG-002` |
| `TC-CUS-11` | Tra cứu đơn hàng `/tra-cuu-don-hang` bằng mã đơn + SĐT | Form validate required OK; submit lỗi `ERR_CONNECTION_REFUSED` | **FAIL** | `BUG-001` |
| `TC-CUS-12` | Tra cứu bảo hành `/tra-cuu-bao-hanh` bằng serial/SĐT | Form validate required OK; submit lỗi `ERR_CONNECTION_REFUSED` | **FAIL** | `BUG-001` |
| `TC-CUS-13` | Tài khoản `/tai-khoan`: đăng ký, đăng nhập, sổ địa chỉ, đổi mật khẩu | Form render OK (`?mode=register` OK); submit fail `ERR_CONNECTION_REFUSED`; session giả không bị chặn ở `/tai-khoan` khi API lỗi mạng | **FAIL / BLOCKED** | `BUG-001`, `BUG-009`, `BUG-019` |
| `TC-CUS-14` | Đơn hàng của tôi `/tai-khoan/don-hang`: xem đơn, hủy, đổi trả, gửi yêu cầu bảo hành | Chưa login chặn đúng; có session fail API; code-audit xác nhận thiếu label `OPEN` | **BLOCKED + FAIL** | `BUG-001`, `BUG-012` |
| `TC-CUS-15` | Sản phẩm yêu thích `/yeu-thich` | Chưa login hiện CTA đăng nhập; có session fail API | **BLOCKED** | `BUG-001` |

### B. Luồng Quản trị & Nhân viên (Staff & Admin RBAC)

| TC ID | Bước kiểm thử | Kết quả hiện tại | Trạng thái | Ghi chú & Bug liên quan |
|---|---|---|---|---|
| `TC-OPS-01` | Chặn truy cập `/portal` & `/admin` khi chưa đăng nhập | Hiển thị gate *"Khu vực vận hành"* đúng | **PASS** (minor `BUG-011` link `/admin`) | `portal_1440x900.png`, `admin_1440x900.png` |
| `TC-OPS-02` | Giả mạo `role: "ADMIN"` trong `localStorage` rồi mở `/portal` | `OperationsPortal` gọi `/auth/profile` → thất bại → rơi về gate từ chối truy cập | **PASS** | `portalWithFakeAdmin` trong interactive JSON |
| `TC-OPS-03` | Kiểm tra RBAC guard trong mã nguồn backend (`StaffGuard`, `requireAdmin`, `WarrantyController`, `ReviewsController`) | Mọi endpoint `/operations/*`, `/orders/:id/status`, `/warranty/staff/*`, `/reviews/staff` đều kiểm tra JWT + Role trên server | **PASS (Code Audit)** | Cần kiểm thử live lại bằng 3 role trên staging |
| `TC-OPS-04` | Đăng nhập Staff thật → Tổng quan, Đơn hàng, Kho, Hỗ trợ khách hàng | Không thể đăng nhập vì API sập + chưa có credential staging | **BLOCKED** | Chờ `BUG-001`/`BUG-002` + tài khoản staging |
| `TC-OPS-05` | Đăng nhập Admin thật → Báo cáo doanh thu/công nợ, Tài khoản, Danh mục/Coupon/Flash sale | Không thể đăng nhập vì API sập + chưa có credential staging | **BLOCKED** | Chờ `BUG-001`/`BUG-002` + tài khoản staging |
| `TC-OPS-06` | Tạo sản phẩm mới từ khu vực quản trị | Không có UI form lẫn endpoint `POST /api/operations/products` | **FAIL** | `BUG-011` |

### C. Luồng Showroom 3D (`/showroom`)

| TC ID | Bước kiểm thử | Kết quả hiện tại | Trạng thái | Ghi chú & Bug liên quan |
|---|---|---|---|---|
| `TC-3D-01` | Khởi tạo WebGL & render canvas | WebGL2/Three.js khởi tạo thành công, render khung hình `1406×748` có pixel; có warning deprecated `THREE.Clock` | **PASS WITH WARNING** | `BUG-007` |
| `TC-3D-02` | Kiểm tra model, texture & khớp thực tế sản phẩm | 6 model chỉ là khối hộp/trụ thô sơ không texture; ảnh Robot Ecovacs là ảnh bo mạch xanh | **FAIL** | `BUG-008` |
| `TC-3D-03` | Chuyển đổi 6 sản phẩm (nút `<`/`>` & bottom dock) | Chuyển đúng 6 sản phẩm, nhưng vòng đèn bệ đứng không đổi màu theo sản phẩm và nút `<` đè lên card thông số | **FAIL** | `BUG-005`, `BUG-007` |
| `TC-3D-04` | Xoay 360° & Zoom bằng chuột (desktop) | Xoay bằng kéo chuột & zoom bằng wheel hoạt động trên desktop | **PASS** | `VirtualShowroom3D.tsx:705-735` |
| `TC-3D-05` | Xoay 360° & Zoom bằng cảm ứng (mobile/tablet) | Không có sự kiện touch/pointer (`OrbitControls`) | **FAIL** | `BUG-006` |
| `TC-3D-06` | Exploded View (*Bóc tách linh kiện 3D*) | Bóc tách & thu gọn hoạt động độc lập; nhưng **bị reset ngay lập tức** khi bấm Wireframe | **FAIL** | `BUG-007` |
| `TC-3D-07` | Chế độ toàn màn hình (*Fullscreen*) | Container mở `1440×900` nhưng `<canvas>` giữ nguyên `1406×748` không resize | **FAIL** | `BUG-007` |
| `TC-3D-08` | Layout HUD & hiển thị mobile (`360×800`, `390×844`, `768×1024`) | Vỡ bố cục nghiêm trọng: card che 90% canvas, tràn phải, đè top controls, `<`/`>` đè specs, `ComparisonBar` đè nút mua | **FAIL** | `BUG-005`, `BUG-015`, `BUG-016` |
| `TC-3D-09` | Nút *"Mua Sản Phẩm Này"* & liên kết xem chi tiết `(i)` | Link `(i)` khớp slug trong `seed.ts` nhưng trang đích lỗi API và dùng `<a href>` reload; nút Mua thêm `id: "p-robot"` không phải UUID nên chắc chắn lỗi Checkout | **FAIL** | `BUG-001`, `BUG-003`, `BUG-016` |

---

## 3. Kế hoạch kiểm thử hồi quy sau khi Codex sửa lỗi (Exit Criteria)

Sau khi Codex hoàn thành từng phase trong [`FIX_PLAN.md`](./FIX_PLAN.md), cần chạy lại toàn bộ các cổng kiểm tra sau và đạt **100% PASS**:

1. **Automated Crawl Gate (Playwright × 6 viewports)**:
   - 0 console errors & 0 uncaught `pageerror` trên tất cả 15 routes.
   - 0 failed network requests (`ERR_CONNECTION_REFUSED`, 5xx) trên tất cả 15 routes.
   - 0 broken images (`naturalWidth === 0`), 0 horizontal overflow (`scrollWidth <= clientWidth`).
   - 0 element overlap trên `/showroom` ở cả 6 viewports.
   - `CLS <= 0.05` trên 100% routes × 6 viewports.
   - 0 `unnamedInteractive`, 0 `unlabeledInputs`, `mains === 1`, `headers === 1`, `h1 === 1`, tap target Navbar mobile `>= 44px`.
2. **Staging E2E Gate (với 3 tài khoản test `buyer@techstore.vn`, `staff@techstore.vn`, `admin@techstore.vn`)**:
   - Customer full flow: `/` → search → filter + sort → `/products/[slug]` (chọn biến thể) → `/compare` (2 SP cùng danh mục) → `/cart` → `/checkout` (quote + đặt đơn COD + test idempotency gửi lặp) → `/checkout/success` → `/tra-cuu-don-hang` → `/tai-khoan/don-hang` (hủy / đổi trả / yêu cầu bảo hành hiện *"Mới tiếp nhận"*) → `/tra-cuu-bao-hanh`.
   - Showroom full flow: `/showroom` → đổi 6 sản phẩm → Exploded View + Wireframe + Fullscreen + Touch drag → Mua sản phẩm → `/cart` → `/checkout` quote HTTP 200.
   - RBAC & Operations flow: Buyer bị chặn `403` trên `/operations/*`; Staff xử lý đủ quy trình đơn `PENDING -> CONFIRMED -> PROCESSING -> SHIPPING -> COMPLETED`, xác nhận thu COD, nhập kho/kiểm kê, trả lời review & bảo hành; Admin tạo sản phẩm mới, xem báo cáo doanh thu/công nợ, tạo danh mục/coupon/flash sale và xác minh hiển thị ngay ở storefront.
