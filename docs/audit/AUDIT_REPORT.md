# TechStore Full-Stack & UI/UX Audit Report

- **Đối tượng kiểm thử**: `https://repo-h-wch3.vercel.app/` (TechStore – Thiết bị gia dụng, điện máy & Showroom 3D)
- **Repository / Commit được audit**: `/home/huudat/repo_h` (`main` @ `524cec753e80de42fecfea584ca393d930edf7bc`)
- **Ngày kiểm thử**: `2026-12-10` (ICT / UTC+7)
- **Phương pháp kiểm thử**:
  - Chạy trình duyệt thật **Google Chrome** (`playwright-core` + SwiftShader WebGL) quét tự động **20 routes × 6 viewports** (`360×800`, `390×844`, `768×1024`, `1280×800`, `1440×900`, `1920×1080` = **120 lượt kiểm tra**).
  - Chạy bộ kiểm thử tương tác E2E thực tế trên Chrome (tìm kiếm, lọc, đăng nhập, giả lập session lỗi, Showroom 3D, Giỏ hàng, Thanh toán, So sánh, Tra cứu đơn, Tra cứu bảo hành).
  - Thu thập **62 ảnh chụp màn hình** thực tế trong [`docs/audit/screenshots/`](./screenshots/), đối chiếu trực tiếp với toàn bộ mã nguồn `frontend/src/**` và `backend/src/**`.
  - Kiểm tra read-only các deployment backend liên quan (`https://repo-h.vercel.app`, `https://repo-h-5wv1.vercel.app`) và bundle JS đang chạy trên production.
  - **Không sửa source code ứng dụng** và **không tạo giao dịch thật hay ghi dữ liệu production**.

---

## 1. Tóm tắt điều hành (Executive Summary)

Hiện tại website production `https://repo-h-wch3.vercel.app/` **không thể sử dụng cho bất kỳ luồng mua hàng hoặc vận hành nào** do lỗi hạ tầng/cấu hình API nghiêm trọng nhất (**P0**), kèm theo các lỗi logic nghiệp vụ, tương thích dữ liệu Showroom 3D, lỗi React state ở trang So sánh, và vỡ bố cục nghiêm trọng trên Showroom 3D (đặc biệt trên mobile và tablet).

### Tổng hợp số lượng phát hiện

| Mức độ | Đã xác nhận (Confirmed) | Nghi ngờ (Suspected) | Chưa thể kiểm thử (Blocked) | Tổng |
|---|---:|---:|---:|---:|
| **P0 – Blocker** | 3 (`BUG-001`–`BUG-003`) | 0 | — | 3 |
| **P1 – High** | 9 (`BUG-004`–`BUG-012`) | 0 | — | 9 |
| **P2 – Medium** | 9 (`BUG-013`–`BUG-021`) | 2 (`BUG-026`–`BUG-027`) | — | 11 |
| **P3 – Low** | 4 (`BUG-022`–`BUG-025`) | 0 | — | 4 |
| **Tổng cộng** | **25 lỗi đã xác nhận** | **2 lỗi nghi ngờ** | **4 nhóm luồng bị chặn** | **27 mục** |

### Nguyên nhân gốc rễ cấp hệ thống (Verified Root Causes)

1. **Frontend không có biến môi trường `NEXT_PUBLIC_API_URL` trên Vercel (`BUG-001`, P0)**:
   - Bằng chứng trực tiếp từ JS chunk production (`/_next/static/chunks/4-b8817e3dc7be18b6.js` và `/_next/static/chunks/app/layout-89b242c7a39e194f.js`): Next.js biên dịch fallback nguyên văn `NEXT_PUBLIC_API_URL||"http://localhost:5000/api"` (từ `frontend/src/lib/api.ts:1`).
   - Hệ quả phía SSR (Server Components): `/` và `/products` gọi `http://localhost:5000/api/products` và `/products/facets` từ Vercel Serverless -> `ECONNREFUSED` -> bị `Promise.allSettled` nuốt lỗi -> trang chủ mất sạch mục *"Mua theo danh mục"* và hiển thị *"Chưa kết nối được danh mục sản phẩm."*; `/products` hiển thị *"Chưa tải được danh mục và thương hiệu."* + *"Chưa thể tải danh sách sản phẩm."* ; `/products/[slug]` trả HTTP 200 với màn hình *"Chưa tải được sản phẩm"*.
   - Hệ quả phía Client (Browser): Mọi thao tác trên `/tai-khoan`, `/tai-khoan/don-hang`, `/yeu-thich`, `/checkout`, `/tra-cuu-don-hang`, `/tra-cuu-bao-hanh`, `/portal`, `/admin`, `/compare` đều gửi `fetch("http://localhost:5000/api/...")` từ trình duyệt -> thất bại toàn bộ với `net::ERR_CONNECTION_REFUSED`.

2. **Backend deployment trên Vercel đang lỗi 500 `FUNCTION_INVOCATION_FAILED` (`BUG-002`, P0)**:
   - Kiểm tra read-only cho thấy cả hai project backend (`https://repo-h.vercel.app` và `https://repo-h-5wv1.vercel.app`) trả `HTTP 500 FUNCTION_INVOCATION_FAILED` trên mọi đường dẫn (`/`, `/api`, `/api/products`).
   - Nguyên nhân xác minh từ mã nguồn: `backend/src/main.ts:40` khởi chạy tiến trình server dài hạn `await app.listen(port)` và **không có Vercel Serverless entrypoint/adapter**; đồng thời `backend/src/modules/auth/jwt.strategy.ts:9-11` ném lỗi ngay lúc boot nếu thiếu `JWT_SECRET` (>= 32 ký tự ở `production`), và Prisma cần `DATABASE_URL` trỏ PostgreSQL đang chạy + đã migrate & seed.

3. **Showroom 3D tách rời hoàn toàn khỏi catalog & checkout (`BUG-003`, P0)**:
   - `VirtualShowroom3D.tsx:41-156` hardcode 6 sản phẩm với ID giả (`p-robot`, `p-1`, `p-rog`, `p-tivi`, `p-fridge`, `p-2`) và không gửi `variantId` cho các sản phẩm có biến thể (`may-giat-say-panasonic-inverter-10kg`, `noi-chien-khong-dau-philips-xxl-7-2l`).
   - Khi người dùng bấm *"Mua Sản Phẩm Này"* trên `/showroom`, giỏ hàng lưu `id: "p-robot"`, đến `/checkout` gửi `items: [{ productId: "p-robot", quantity: ... }]`. Backend `OrderLineDto` (`backend/src/modules/orders/orders.dto.ts:45-47`) bắt buộc `@IsUUID() productId: string` -> **100% đơn từ Showroom sẽ bị reject HTTP 400** ngay cả sau khi khôi phục backend!

4. **Các lỗi logic & UX nghiêm trọng khác đã xác nhận trên trình duyệt thật**:
   - **Trang So sánh `/compare` (`BUG-004`, P1)**: Lỗi stale closure React (`setDetailedProducts(items)` khi `items` vẫn là `[]`) khiến fallback offline hiển thị *"Ma Trận So Sánh Sản Phẩm (0 sản phẩm)"* dù `localStorage` đang có 2 sản phẩm và `ComparisonBar` hiện `2/4`.
   - **Showroom 3D vỡ bố cục toàn diện (`BUG-005`–`BUG-008`, P1)**: Trên mobile `360×800`/`390×844`, card thông tin đè kín ~90% canvas 3D, tràn lề phải, đè lên thanh điều khiển trên cùng; trên mọi viewport từ `768px` đến `1440px`, nút mũi tên `<` đè thẳng lên chữ thông số trong card, thanh chọn sản phẩm dưới đáy đè lên dòng hướng dẫn, thiếu hoàn toàn touch controls, bật Wireframe làm sập Exploded View, bật Fullscreen không resize WebGL canvas (`1406×748` trong khung `1440×900`), đèn vòng bệ không đổi màu theo sản phẩm, ảnh đại diện Robot Ecovacs là ảnh bo mạch máy tính (`photo-1518770660439-4636190af475`), và mô hình 3D chỉ là các khối hộp/trụ cơ bản thiếu texture.
   - **Phiên đăng nhập & Quản trị (`BUG-009`, `BUG-011`, `BUG-012`, P1)**: `/tai-khoan` vẫn hiển thị dashboard đã đăng nhập bằng `localStorage` chưa xác thực khi API lỗi mạng (chỉ xóa khi gặp 401); `/portal` & backend thiếu chức năng tạo sản phẩm mới; `/tai-khoan/don-hang` thiếu ánh xạ trạng thái `OPEN` của `WarrantyRequestStatus`.
   - **Thiếu sắp xếp sản phẩm & filter mobile kém (`BUG-010`, `BUG-014`)**: `/products` không có tính năng sắp xếp (cả UI lẫn backend); trên mobile `360×800`, `<details open>` mở sẵn bộ lọc chiếm ~560px đẩy danh sách sản phẩm xuống dưới màn hình đầu tiên.
   - **Accessibility & CLS (`BUG-016`–`BUG-019`)**: Mobile tap target chỉ `33×33px` (icon navbar) và `16px` cao (link nav); `/showroom` có 2 `<main>`, 2 `<header>`, 7 nút icon không có `aria-label`; `/cart` trống thiếu `<h1>`; `/tai-khoan?mode=register@360x800` có `CLS = 0.1076`.

---

## 2. Phân tách rõ phạm vi xác minh (Verified vs Suspected vs Untestable)

### A. Đã xác nhận hoàn toàn bằng trình duyệt thật & mã nguồn (25 lỗi)
- Toàn bộ kết nối API, console errors, failed requests (`http://localhost:5000/api/...`), HTTP status codes trên 20 routes × 6 viewports.
- Giao diện, bố cục, khoảng trống, chồng lấn phần tử, tap target, landmarks, headings, CLS trên tất cả 6 viewports (`360×800` đến `1920×1080`).
- Toàn bộ tương tác phía client: Navbar search, `/products` filter submit, `/showroom` WebGL + Exploded View + Wireframe + Fullscreen + đổi 6 sản phẩm + Mua hàng, `/cart` populated + tăng/giảm số lượng, `/checkout` populated + disable chuyển khoản + quote error, `/compare` populated + stale-state bug + `ComparisonBar` đè Footer/Showroom, `/tai-khoan` login error + `?mode=register` + stale session, `/portal` & `/admin` access gate + từ chối fake ADMIN khi API lỗi, `/tra-cuu-don-hang`, `/tra-cuu-bao-hanh`, `/favicon.ico` 404, `/login` & `/register` 404.
- Phân tích mã nguồn đối chiếu 100% tuyến API backend và Prisma schema/seed.

### B. Lỗi nghi ngờ cần xác minh lại sau khi backend hoạt động (2 mục)
- **`BUG-026` (Suspected)**: `ProductsController.findAll` (`backend/src/modules/products/products.controller.ts:25-31`) nhận `@Query('minPrice') minPrice?: number` không qua DTO `@Type(() => Number)`; với global `ValidationPipe({ transform: true })`, cần kiểm thử thực tế các tổ hợp tham số rỗng / không truyền để chắc chắn không sinh `NaN` gây HTTP 400.
- **`BUG-027` (Suspected)**: `ProductCard.tsx:39` và `DetailActions.tsx:30` so sánh `new Date(flashSaleEndsAt).getTime() > Date.now()` trực tiếp khi render (nguy cơ hydration mismatch nếu flash sale vừa hết hạn giữa SSR và CSR), và `CartPage` không đồng bộ lại giá/tồn kho thực tế với backend trước khi vào `/checkout`.

### C. Chức năng chưa thể kiểm thử trên live production (Blocked)
Các luồng sau **chưa thể kiểm thử end-to-end trên `https://repo-h-wch3.vercel.app/`** do bị chặn bởi `BUG-001` + `BUG-002` và chưa có tài khoản kiểm thử được cấp phép trên môi trường staging sống:
1. **Luồng Buyer có xác thực**: Đăng ký/đăng nhập thành công, CRUD sổ địa chỉ, đổi mật khẩu, lưu/bỏ yêu thích, đặt đơn thành công (COD / chuyển khoản / MoMo), kiểm thử idempotency checkout, hủy đơn, yêu cầu đổi trả, gửi đánh giá sản phẩm đã mua, gửi yêu cầu bảo hành.
2. **Luồng Staff & Admin trong `/portal` và `/admin`**: Kiểm thử live từng tab (`Tổng quan`, `Đơn hàng`, `Kho & sản phẩm`, `Hỗ trợ khách hàng`, `Báo cáo`, `Tài khoản`, `Danh mục & ưu đãi`) với 3 tài khoản `CUSTOMER` / `STAFF` / `ADMIN` thật (mã nguồn RBAC ở backend đã được đọc và xác minh trong `ROUTE_INVENTORY.md`).
3. **Trang Chi tiết sản phẩm `/products/[slug]` ở trạng thái có dữ liệu**: Gallery ảnh, xoay 360°, chọn biến thể, tồn kho theo SKU, tab Mô hình 3D (`Product3DCanvasViewer`), đánh giá + phản hồi nhân viên, sản phẩm mua kèm (đã kiểm tra source code đầy đủ và xác minh lỗi `Product3DCanvasViewer` ở mức code).
4. **Cổng thanh toán & Vận chuyển bên thứ 3**: MoMo sandbox redirect/IPN, VNPAY return/IPN, tính phí/tạo đơn GHN/GHTK.

---

## 3. Bộ tài liệu bàn giao cho Codex

Toàn bộ tài liệu nằm trong `docs/audit/` và liên kết trực tiếp tới ảnh chụp màn hình bằng chứng tại `docs/audit/screenshots/`:

1. [`AUDIT_REPORT.md`](./AUDIT_REPORT.md) — Báo cáo tổng hợp điều hành, nguyên nhân gốc rễ và phạm vi xác minh (tài liệu này).
2. [`ROUTE_INVENTORY.md`](./ROUTE_INVENTORY.md) — Danh mục đầy đủ 15 route frontend, 2 legacy 404 routes, và 42 endpoint API backend kèm guard phân quyền và trạng thái live.
3. [`UI_UX_REPORT.md`](./UI_UX_REPORT.md) — Đánh giá UI/UX chuyên sâu theo 14 tiêu chí, chỉ rõ các thành phần mang cảm giác AI-generated/template và định hướng nâng cấp Modern Premium E-commerce.
4. [`BUG_LIST.md`](./BUG_LIST.md) — Danh sách đầy đủ 27 bug/issue (25 đã xác nhận, 2 nghi ngờ) với đủ 13 trường bắt buộc, bằng chứng ảnh/network/console, root cause, đường dẫn file/dòng code, phương án sửa và acceptance criteria.
5. [`FIX_PLAN.md`](./FIX_PLAN.md) — Kế hoạch sửa lỗi theo thứ tự phụ thuộc (dependency graph) và ưu tiên P0 → P3 để Codex triển khai tuần tự không bị tắc.
6. [`TEST_MATRIX.md`](./TEST_MATRIX.md) — Ma trận kiểm thử 20 routes × 6 viewports, ma trận E2E khách hàng / quản trị / Showroom 3D và bộ tiêu chí kiểm thử hồi quy sau khi sửa.
