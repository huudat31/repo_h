# Route & API Inventory – TechStore

Tài liệu này liệt kê **toàn bộ route frontend** (khám phá từ `frontend/src/app/**` và navigation) và **toàn bộ endpoint API backend** (khám phá từ `backend/src/modules/**`), kèm chế độ render, quyền truy cập, HTTP status quan sát thực tế trên `https://repo-h-wch3.vercel.app/` và trạng thái kiểm thử.

---

## 1. Frontend Routes Inventory (Next.js App Router)

| # | Route | Source File | Rendering | Auth / Role | Live HTTP Status | Title hiện tại | Trạng thái trên live site (`2026-12-10`) |
|---|---|---|---|---|---:|---|---|
| 1 | `/` | `frontend/src/app/page.tsx` | Dynamic SSR (`fetchApi` `no-store`) | Public | 200 | `TechStore - Thiết Bị Công Nghệ & Điện Gia Dụng Chính Hãng` | **Lỗi P0**: Mất mục *"Mua theo danh mục"*, hiển thị *"Chưa kết nối được danh mục sản phẩm."*, Hero trống nửa phải. (`home_1440x900.png`, `home_360x800.png`) |
| 2 | `/products` | `frontend/src/app/products/page.tsx` | Dynamic SSR (`searchParams`) | Public | 200 | `Thiết bị gia dụng – TechStore` | **Lỗi P0**: *"Chưa tải được danh mục và thương hiệu."*, *"Chưa thể tải danh sách sản phẩm."* Thiếu sorting; mobile bộ lọc mở sẵn chiếm ~560px. (`products_1440x900.png`, `products_360x800.png`) |
| 3 | `/products/[slug]` | `frontend/src/app/products/[slug]/page.tsx` | Dynamic SSR (`generateMetadata`) | Public | 200 (kể cả slug không tồn tại!) | `Chi tiết sản phẩm – TechStore` | **Lỗi P0**: Fallback *"Chưa tải được sản phẩm"* cho cả slug hợp lệ (`noi-chien-khong-dau-philips-xxl-7-2l`) lẫn slug không tồn tại (`khong-ton-tai-audit-test`). (`product-detail_1440x900.png`, `product-404_1440x900.png`) |
| 4 | `/cart` | `frontend/src/app/cart/page.tsx` | CSR (`localStorage`) | Public | 200 | Generic root title | Hoạt động client-side khi có SP (từ Showroom), **lỗi P2**: trạng thái trống thiếu `<h1>`, nút xóa thiếu `aria-label`, `+` không chặn tồn kho, lệch màu/token, CLS 0.0517 trên mobile. (`cart_1440x900.png`, `cart_populated_1440x900.png`) |
| 5 | `/checkout` | `frontend/src/app/checkout/page.tsx` | CSR + API (`/addons`, `/payments/bank-details`, `/orders/quote`, `/orders`) | Public / Optional JWT | 200 | Generic root title | **Lỗi P0/P2**: Gọi 2 API fail ngay cả khi giỏ trống (`ERR_CONNECTION_REFUSED`); khi có hàng từ Showroom thì không quote/đặt đơn được (API sập + ID không phải UUID). Thiếu VNPAY dù metadata quảng cáo. (`checkout_populated_1440x900.png`, `checkout_quote_error_1440x900.png`) |
| 6 | `/checkout/success` | `frontend/src/app/checkout/success/page.tsx` | CSR (`Suspense` + `useSearchParams`) | Session JWT hoặc `sessionStorage` phone | 200 | Generic root title | Không có `orderCode` hiển thị *"Thiếu mã đơn để xem thông tin."*; có `?orderCode=TS-TEST-001` hiển thị *"Hãy nhập mã đơn và số điện thoại trên trang tra cứu."* (`checkout-success_1440x900.png`, `checkout-success-code_1440x900.png`) |
| 7 | `/compare` | `frontend/src/app/compare/page.tsx` | CSR (`localStorage` + `/products/compare`) | Public | 200 | Generic root title | **Lỗi P1 (`BUG-004`)**: Khi có >=2 SP và API lỗi, stale closure hiển thị `(0 sản phẩm)` và bảng rỗng. `ComparisonBar` vẫn hiện thừa và đè Footer. (`compare_populated_1440x900.png`, `compare_populated_360x800.png`) |
| 8 | `/yeu-thich` | `frontend/src/app/yeu-thich/page.tsx` | CSR (`/favorites`) | Yêu cầu JWT (hiển thị CTA đăng nhập nếu chưa login) | 200 | Generic root title | Chưa đăng nhập hiện nút *"Đăng nhập để xem yêu thích"* → `/tai-khoan?next=/yeu-thich`. Có session giả lập → lỗi *"Chưa tải được danh sách yêu thích."* (`yeu-thich_1440x900.png`) |
| 9 | `/tai-khoan` | `frontend/src/app/tai-khoan/page.tsx` | CSR (`/auth/login`, `/auth/register`, `/auth/profile`, `/auth/addresses`, `/auth/change-password`) | Public (form) / JWT (dashboard) | 200 | Generic root title | Form login/register (`?mode=register` hoạt động) hiển thị sạch; submit login fail `ERR_CONNECTION_REFUSED`; **Lỗi P1 (`BUG-009`)**: session giả lập trong `localStorage` vẫn mở màn hình Tài khoản dù `/auth/profile` lỗi mạng; CLS `0.1076` trên `?mode=register@360x800`. (`tai-khoan_1440x900.png`, `tai_khoan_stale_session_1440x900.png`) |
| 10 | `/tai-khoan/don-hang` | `frontend/src/app/tai-khoan/don-hang/page.tsx` | CSR (`/orders/mine`, `/warranty/requests`) | Yêu cầu JWT | 200 | Generic root title | Chưa login hiện CTA đăng nhập (`/tai-khoan?next=/tai-khoan/don-hang`); có session lỗi API hiện lỗi tải đơn & bảo hành; **Lỗi P1 (`BUG-012`)**: thiếu label `OPEN` trong `WARRANTY_STATUS`. (`tai-khoan-don-hang_1440x900.png`, `tai_khoan_don_hang_stale_1440x900.png`) |
| 11 | `/tra-cuu-don-hang` | `frontend/src/app/tra-cuu-don-hang/page.tsx` | CSR (`Suspense` + `/orders/:code`) | Public (cần SĐT) / Optional JWT | 200 | Generic root title | Form có validate `required`; submit mã đơn + SĐT thất bại `ERR_CONNECTION_REFUSED` → *"Chưa thể tra cứu đơn hàng. Vui lòng thử lại."* (`tra-cuu-don-hang_1440x900.png`) |
| 12 | `/tra-cuu-bao-hanh` | `frontend/src/app/tra-cuu-bao-hanh/page.tsx` | CSR (`/warranty/lookup`) | Public | 200 | Generic root title | Form có validate `required`; submit serial thất bại `ERR_CONNECTION_REFUSED` → *"Chưa thể tra cứu bảo hành. Vui lòng thử lại."* (`tra-cuu-bao-hanh_1440x900.png`) |
| 13 | `/portal` | `frontend/src/app/portal/page.tsx` → `OperationsPortal.tsx` | CSR (`/auth/profile` + `/operations/*`, `/orders/*`, `/warranty/staff/*`, `/reviews/staff`) | `STAFF` hoặc `ADMIN` | 200 | `Vận hành cửa hàng \| TechStore` | Chặn truy cập tốt khi chưa đăng nhập hoặc fake ADMIN không qua được `/auth/profile`. **Blocked** kiểm thử 7 tab vận hành do API sập + chưa có tài khoản staging. Thiếu tính năng tạo mới sản phẩm (`BUG-011`). (`portal_1440x900.png`) |
| 14 | `/admin` | `frontend/src/app/admin/page.tsx` → `OperationsPortal({ adminOnly: true })` | CSR | `ADMIN` only | 200 | `Quản trị cửa hàng \| TechStore` | Chung gate với `/portal`; link *"Đến trang tài khoản"* không truyền `?next=/admin`, và `AuthForm` luôn redirect non-CUSTOMER về `/portal`. (`admin_1440x900.png`) |
| 15 | `/showroom` | `frontend/src/app/showroom/page.tsx` → `VirtualShowroom3D.tsx` | CSR + Three.js WebGL | Public | 200 | Generic root title | WebGL render chạy nhưng **nhiều lỗi P0/P1/P2**: ID giả không checkout được, vỡ bố cục nặng ở mọi viewport, 2 `<main>`, 2 `<header>`, 7 nút thiếu `aria-label`, không có touch drag/zoom, Wireframe phá Exploded View, Fullscreen không resize canvas, ảnh Robot là mạch điện tử. (`showroom_1440x900.png`, `showroom_360x800.png`, `showroom_768x1024.png`) |

### Routes không tồn tại / Legacy Routes đã kiểm thử

| Route | HTTP Status | Hành vi hiện tại | Ghi chú |
|---|---:|---|---|
| `/login` | 404 | Trang 404 tiếng Anh mặc định của Next.js (`404: This page could not be found.`) | Trước đây tồn tại ở bản cũ; người dùng hoặc bookmark `/login` gặp 404 thô, chưa có redirect về `/tai-khoan` hoặc trang `not-found.tsx` tiếng Việt. (`legacy-login-404_1440x900.png`) |
| `/register` | 404 | Trang 404 tiếng Anh mặc định của Next.js | Nên redirect về `/tai-khoan?mode=register` và tạo `frontend/src/app/not-found.tsx` tiếng Việt. (`legacy-register-404_1440x900.png`) |
| `/favicon.ico` | 404 | Trả HTTP 404 gây 1 lỗi console mỗi lần tải trang | Thiếu `frontend/src/app/icon.tsx` hoặc `frontend/public/favicon.ico`. |

### Orphaned / Dead Components trong Source Code Frontend (chưa được import ở bất kỳ route nào)
- `frontend/src/components/3d/Hero3DScene.tsx` — Không được import.
- `frontend/src/components/3d/TiltCard3D.tsx` — Không được import.
- `frontend/src/components/product-detail/AccessoryBundleCard.tsx` — Không được import (trang chi tiết đang render `ProductCard` trực tiếp cho `crossSells`).

---

## 2. Navigation Discovery Map

| Vùng điều hướng | Links xuất hiện | Đích đến | Trạng thái link |
|---|---|---|---|
| **Navbar Top (`Navbar.tsx`)** | Logo TechStore | `/` | Valid |
| | Form Tìm kiếm | `/products?search=<term>` hoặc `/products` | Valid (nhưng trang đích lỗi API) |
| | So sánh | `/compare` | Valid (nhưng trang đích có `BUG-004`) |
| | Yêu thích | `/yeu-thich` | Valid |
| | Đăng nhập / Tài khoản | `/tai-khoan` | Valid |
| | Giỏ hàng | `/cart` | Valid |
| **Navbar Sub-bar (`Navbar.tsx`)** | Sản phẩm | `/products` | Valid (trang đích lỗi API) |
| | Tra cứu đơn | `/tra-cuu-don-hang` | Valid |
| | Bảo hành | `/tra-cuu-bao-hanh` | Valid |
| | Showroom 3D | `/showroom` | Valid |
| **Footer (`Footer.tsx`)** | TechStore | `/` | Valid |
| | Tra cứu đơn hàng | `/tra-cuu-don-hang` | Valid |
| | Tra cứu bảo hành | `/tra-cuu-bao-hanh` | Valid |
| | Tài khoản | `/tai-khoan` | Valid |
| | Trang vận hành | `/portal` | Valid (không có link trực tiếp tới `/admin`, `/products`, `/showroom`, `/compare`, chính sách bảo hành/đổi trả) |
| **Showroom (`showroom/page.tsx` & `VirtualShowroom3D.tsx`)** | VỀ TRANG CHỦ | `/` | Valid (trùng với Navbar) |
| | Giỏ Hàng | `/cart` | Valid (trùng với Navbar) |
| | Icon `(i)` xem chi tiết (`<a href>`) | `/products/<slug>` (6 slug khớp `seed.ts`) | **Full reload** thay vì `<Link>`; trang đích lỗi API |

---

## 3. Backend API Endpoints Inventory (NestJS Global Prefix `/api`)

*Tất cả endpoint dưới đây được xác minh từ source code `backend/src/modules/**`. Trên môi trường live hiện tại (`repo-h.vercel.app` & `repo-h-5wv1.vercel.app`), **toàn bộ trả HTTP 500 `FUNCTION_INVOCATION_FAILED`** (`BUG-002`).*

| Module | Method & Path | Guard / Role | Consumer trên Frontend | Ghi chú Audit |
|---|---|---|---|---|
| **Auth** (`auth.controller.ts`) | `POST /api/auth/register` | Public | `/tai-khoan` | OK (mã nguồn hash bcrypt, trả JWT) |
| | `POST /api/auth/login` | Public | `/tai-khoan` | OK |
| | `GET /api/auth/profile` | `AuthGuard('jwt')` | `/tai-khoan`, `/portal`, `/admin` | Kiểm tra `isActive` & `tokenVersion` trong `JwtStrategy` |
| | `POST /api/auth/change-password` | `AuthGuard('jwt')` | `/tai-khoan` | OK |
| | `GET /api/auth/addresses` | `AuthGuard('jwt')` | `/tai-khoan`, `/checkout` | OK |
| | `POST /api/auth/addresses` | `AuthGuard('jwt')` | `/tai-khoan` | OK |
| | `PATCH /api/auth/addresses/:id` | `AuthGuard('jwt')` | `/tai-khoan` | OK |
| | `DELETE /api/auth/addresses/:id` | `AuthGuard('jwt')` | `/tai-khoan` | OK |
| **Products** (`products.controller.ts`) | `GET /api/products` | Public | `/`, `/products` | **Thiếu tham số `sort`** (`BUG-010`); **Nghi ngờ** chuyển đổi `@Query` kiểu `number` (`BUG-026`) |
| | `GET /api/products/facets` | Public | `/`, `/products` | OK |
| | `GET /api/products/compare` | Public | `/compare` | Kiểm tra cùng danh mục (400 nếu khác danh mục) |
| | `GET /api/products/slug/:slug` | Public | `/products/[slug]` | Trả 404 nếu không tìm thấy / chưa publish |
| **Categories** (`categories.controller.ts`) | `GET /api/categories` | Public | *(chưa dùng ở FE, FE dùng `/products/facets`)* | OK |
| **Brands** (`brands.controller.ts`) | `GET /api/brands` | Public | *(chưa dùng ở FE)* | OK |
| **Addons** (`addons.controller.ts`) | `GET /api/addons` | Public | `/checkout` | OK |
| **Favorites** (`favorites.controller.ts`) | `GET /api/favorites` | `AuthGuard('jwt')` | `/yeu-thich`, `FavoriteButton` | OK |
| | `POST /api/favorites/:productId` | `AuthGuard('jwt')` | `FavoriteButton` | OK |
| | `DELETE /api/favorites/:productId` | `AuthGuard('jwt')` | `FavoriteButton` | OK |
| **Orders** (`orders.controller.ts`) | `POST /api/orders/quote` | Public | `/checkout` | Yêu cầu `@IsUUID()` cho `productId` → chặn toàn bộ item Showroom (`BUG-003`) |
| | `POST /api/orders` | `OptionalJwtGuard` | `/checkout` | Có idempotencyKey + transaction tồn kho |
| | `GET /api/orders` | `StaffGuard` (`STAFF`/`ADMIN`) | *(FE dùng `/operations/orders`)* | OK |
| | `GET /api/orders/mine` | `AuthGuard('jwt')` | `/tai-khoan/don-hang` | OK |
| | `GET /api/orders/user/:userId` | `AuthGuard('jwt')` | *(unused in FE)* | OK |
| | `GET /api/orders/:code` | `OptionalJwtGuard` | `/checkout/success`, `/tra-cuu-don-hang` | Yêu cầu `phone` cho đơn khách |
| | `PATCH /api/orders/:id/status` | `StaffGuard` | `/portal` (`OrdersView`) | OK |
| | `POST /api/orders/:id/cancel` | `AuthGuard('jwt')` | `/tai-khoan/don-hang` | OK |
| | `POST /api/orders/:id/return` | `AuthGuard('jwt')` | `/tai-khoan/don-hang` | OK |
| | `PATCH /api/orders/:id/return` | `StaffGuard` | `/portal` (`OrdersView`) | OK |
| | `POST /api/orders/:id/confirm-payment` | `StaffGuard` | `/portal` (`OrdersView`) | OK |
| | `POST /api/orders/:id/confirm-refund` | `StaffGuard` | `/portal` (`OrdersView`) | OK |
| **Payments** (`payments.controller.ts`) | `GET /api/payments/bank-details` | Public | `/checkout`, `/checkout/success` | 404/lỗi nếu env `BANK_TRANSFER_*` trống |
| | `POST /api/payments/create-url` | `OptionalJwtGuard` | `/checkout/success` | Hỗ trợ MOMO & VNPAY (nhưng FE checkout thiếu option VNPAY — `BUG-024`) |
| | `GET /api/payments/vnpay/return` | Public (callback) | Redirect từ VNPAY | Chưa thể kiểm thử live |
| | `GET /api/payments/vnpay/ipn` | Public (webhook) | Webhook VNPAY | Chưa thể kiểm thử live |
| | `POST /api/payments/momo/ipn` | Public (webhook) | Webhook MoMo | Chưa thể kiểm thử live |
| **Reviews** (`reviews.controller.ts`) | `GET /api/reviews/product/:productId` | Public | *(SSR nhận kèm trong `/products/slug/:slug`)* | OK |
| | `POST /api/reviews` | `AuthGuard('jwt')` | `ReviewsSection` | OK |
| | `GET /api/reviews/staff` | `AuthGuard('jwt')` + check `role !== CUSTOMER` | `/portal` (`SupportView`) | RBAC có kiểm tra trong method |
| | `PATCH /api/reviews/:id/reply` | `AuthGuard('jwt')` + check `role !== CUSTOMER` | `/portal` (`SupportView`) | RBAC có kiểm tra trong method |
| **Warranty** (`warranty.controller.ts`) | `GET /api/warranty/lookup` | Public | `/tra-cuu-bao-hanh` | OK |
| | `GET /api/warranty/requests` | `AuthGuard('jwt')` | `/tai-khoan/don-hang` | Trả status `OPEN`/`IN_PROGRESS`/`RESOLVED` (FE thiếu `OPEN` — `BUG-012`) |
| | `POST /api/warranty/requests` | `AuthGuard('jwt')` | `/tai-khoan/don-hang` | OK |
| | `GET /api/warranty/staff/requests` | `AuthGuard('jwt')` + check `role !== CUSTOMER` | `/portal` (`SupportView`) | RBAC có kiểm tra trong method |
| | `PATCH /api/warranty/staff/requests/:id` | `AuthGuard('jwt')` + check `role !== CUSTOMER` | `/portal` (`SupportView`) | RBAC có kiểm tra trong method |
| **Shipping** (`shipping.controller.ts`) | `POST /api/shipping/calculate-fee` | Public | *(unused directly in FE)* | OK |
| | `POST /api/shipping/create-order` | `StaffGuard` | *(unused in FE)* | OK |
| **Vouchers** (`vouchers.controller.ts`) | `POST /api/vouchers/validate` (hoặc GET) | Public | *(FE validate qua `/orders/quote`)* | OK |
| **Operations** (`operations.controller.ts`) | `GET /api/operations/overview` | `StaffGuard` | `/portal` (`OverviewView`) | OK |
| | `GET /api/operations/orders` | `StaffGuard` | `/portal` (`OrdersView`) | OK |
| | `GET /api/operations/inventory` | `StaffGuard` | `/portal` (`InventoryView`, `PromotionsView`) | OK |
| | `POST /api/operations/inventory/adjust` | `StaffGuard` | `/portal` (`InventoryView`) | OK |
| | `PATCH /api/operations/products/:id` | `StaffGuard` | `/portal` (`InventoryView`) | **Thiếu `POST /api/operations/products`** để tạo mới sản phẩm (`BUG-011`) |
| | `GET /api/operations/products/:id/stock-history` | `StaffGuard` | `/portal` (`StockHistory`) | OK |
| | `PATCH /api/operations/products/:id/variants/:variantId` | `StaffGuard` | `/portal` (`InventoryView`) | OK |
| | `GET /api/operations/reports` | `StaffGuard` + `ADMIN` | `/portal` / `/admin` (`ReportsView`) | OK |
| | `GET / POST / PATCH /api/operations/users(/:id)` | `StaffGuard` + `ADMIN` | `/portal` / `/admin` (`UsersView`) | OK |
| | `GET / POST / PATCH /api/operations/categories(/:id)` | `StaffGuard` + `ADMIN` | `/portal` / `/admin` (`PromotionsView`) | OK |
| | `GET / POST / PATCH /api/operations/vouchers(/:id)` | `StaffGuard` + `ADMIN` | `/portal` / `/admin` (`PromotionsView`) | OK |
| | `GET / POST / PATCH /api/operations/flash-sales(/:id)` | `StaffGuard` + `ADMIN` | `/portal` / `/admin` (`PromotionsView`) | OK |
| **Docs** (`main.ts`) | `GET /api/docs` | Public (Swagger) | Dev / QA | Trả 500 trên Vercel hiện tại |
