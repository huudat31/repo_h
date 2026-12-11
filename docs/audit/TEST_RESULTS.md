# Kết quả kiểm thử TechStore

**Ngày kiểm tra:** 11/12/2026  
**Môi trường xác minh live cục bộ:** Node.js 24.16.0, PostgreSQL 16 (`postgres:16-alpine` dùng riêng cho QA trên cổng `127.0.0.1:55432`, đã dọn sạch sau khi hoàn tất), NestJS production build (`127.0.0.1:5050` & `5051`), Next.js production build (`127.0.0.1:3050` & `3051`), Google Chrome Stable thật (headless + SwiftShader WebGL) và Google Lighthouse CLI.

## 1. Tổng hợp kiểm thử tự động & build

| Hạng mục | Lệnh đã chạy | Kết quả | Chi tiết xác minh |
|---|---|---|---|
| Backend typecheck & build | `npm --prefix backend run typecheck && npm --prefix backend run build` | **PASS** | `tsc --noEmit` 0 lỗi; `prisma generate` + `nest build` tạo `dist/main.js`. |
| Backend unit & mock tests | `npm --prefix backend test` | **11/11 PASS** | Health readiness, DTO/filter/sort, payment readiness, quyền tra đơn, stock ledger, race condition mô phỏng, bảo hành, email escape, idempotency, rate limit. |
| Frontend typecheck & lint | `npm --prefix frontend run typecheck && npm --prefix frontend run lint` | **PASS** | `tsc --noEmit` 0 lỗi; `next lint` trả `✔ No ESLint warnings or errors`. |
| Frontend unit tests | `npm --prefix frontend run test:unit` | **11/11 PASS** | 8/8 test API/SSR/proxy + 3/3 test Showroom catalog & URL `.glb`/`.gltf`. |
| Frontend production build | `npm --prefix frontend run build` | **PASS** | 19/19 route build sạch (First Load JS `99.9–112 kB`), không còn `localhost:5000` trong `.next/static`. |
| Prisma migrate & seed thật | `npx prisma migrate deploy` + 2× `npm run prisma:seed` (PostgreSQL 16) | **PASS** | Áp thành công cả 3 migration trên DB sạch & DB rỗng (`techstore_qa_empty`); seed lặp 2 lần idempotent không lỗi. |
| Playwright E2E chính thức | `E2E_BASE_URL=http://127.0.0.1:3050 E2E_EMPTY_CATALOG_BASE_URL=http://127.0.0.1:3051 E2E_ALLOW_WRITES=1 ... npm --prefix frontend run test:e2e` | **12/12 PASS (0 fail, 0 skipped)** | Đủ 6 viewport (`360×800`, `390×844`, `768×1024`, `1280×800`, `1440×900`, `1920×1080`), link & ảnh, WebGL-off fallback, login redirect, private `noindex`, slow network, expired session, empty catalog (`techstore_qa_empty`), unauthorized/invalid checkout, và idempotency checkout + hủy đơn. |

## 2. Kiểm thử nghiệp vụ, RBAC, bảo mật & đồng thời trên PostgreSQL 16 thật

| Kịch bản | Kết quả | Bằng chứng thực đo |
|---|---|---|
| Readiness & catalog | **PASS** | `GET /api/health` → `200 {"status":"ok","database":"up"}`; trang chủ hiển thị 6 danh mục + 8 sản phẩm nổi bật; `/products` hiển thị 11 sản phẩm. |
| Ma trận RBAC (3 vai trò) | **PASS** | Unauth `/operations/overview` → `401`; Buyer `/operations/overview`, `/warranty/staff/requests`, `/reviews/staff` → `403`; Staff `/operations/overview` → `200` nhưng `/operations/reports`, `/users`, `/categories` → `403`; Admin → `200` toàn bộ. |
| Tạo sản phẩm mới + xuất hiện catalog | **PASS** | Admin gọi `POST /api/operations/products` → `201`; tìm kiếm trên `/api/products` thấy ngay sản phẩm mới. |
| Race condition tồn kho cuối (stock = 1) | **PASS** | 2 người đặt đồng thời (`Promise.all`) sản phẩm chỉ còn 1 chiếc → kết quả nguyên tử **`[201, 409]`** (không oversell). |
| Chống IDOR đơn hàng | **PASS** | Buyer 2 đọc đơn của Buyer 1 → **`404`**; Buyer 2 gửi yêu cầu hủy đơn của Buyer 1 → **`404`**. |
| Vòng đời đơn + COD + Bảo hành | **PASS** | Staff duyệt `PENDING → CONFIRMED → PROCESSING → SHIPPING → COMPLETED` + xác nhận thu COD (`201`); Buyer gửi yêu cầu bảo hành (`OPEN`) → Staff xử lý (`IN_PROGRESS`); UI hiển thị tiếng Việt, không rò mã `OPEN`. |
| Che serial tra cứu bảo hành SĐT | **PASS** | Tra theo SĐT `0901234567` → serial bị che thành `••••9812`; tra đúng serial `SN-PANA-2026-9812` → trả đầy đủ. |
| Thu hồi JWT khi khóa tài khoản | **PASS** | Admin khóa tài khoản (`isActive: false`) → token đang dùng của user gọi `/api/auth/profile` lập tức nhận **`401`**. |
| Rate limiting chống brute-force | **PASS** | Gọi lặp `POST /api/auth/login` bị chặn ở lượt thứ 9 với **`429 Too Many Requests`** và header `Retry-After: 60`. |
| E2E trình duyệt Buyer & Admin Portal | **PASS** | Toàn luồng Trang chủ → `/products` sort/filter → PDP (2 biến thể) → Giỏ hàng → Đăng nhập → Checkout COD → Thành công → Tra cứu đơn → Tra cứu bảo hành → Đơn hàng của tôi → So sánh → Showroom 3D (`Tách lớp` + `Khung lưới` giữ đồng thời `aria-pressed="true"`) → `/admin` redirect login & duyệt đủ 6 tab đều **0 lỗi console, 0 alert lỗi**. |

## 3. Audit 15 route × 6 viewport (90 lượt tải trên Chrome thật)

Phạm vi route: `/`, `/products`, `/products/noi-chien-khong-dau-philips-xxl-7-2l`, `/showroom`, `/cart`, `/checkout`, `/compare`, `/yeu-thich`, `/tai-khoan`, `/tai-khoan?mode=register`, `/tai-khoan/don-hang`, `/tra-cuu-don-hang`, `/tra-cuu-bao-hanh`, `/portal`, `/admin`.

- **Console errors:** `0`
- **Failed network requests:** `0` (trước sửa có 22 lỗi `net::ERR_BLOCKED_BY_ORB`)
- **Broken images:** `0`
- **Horizontal overflow tối đa:** `0 px`
- **CLS tối đa (90 lượt):** `0.0253` (ngưỡng mục tiêu `≤ 0.1`)
- **LCP tối đa (90 lượt không throttle):** `684 ms` (ngưỡng mục tiêu `≤ 2.500 ms`)
- **Độ trễ tương tác chuyển sản phẩm Showroom 3D:** `122 ms` (ngưỡng mục tiêu `≤ 200 ms`)
- **A11y cấu trúc:** 90/90 lượt có đúng `1 <main>`, `1 <h1>`, `0` nút/link thiếu nhãn, `0` tap target nhỏ trên thanh điều hướng mobile.
- **SEO kỹ thuật:** `/robots.txt` (`200`), `/sitemap.xml` (`200`, có URL sản phẩm), 6/6 trang riêng tư (`/tai-khoan`, `/tai-khoan/don-hang`, `/portal`, `/admin`, `/cart`, `/checkout`) có `<meta name="robots" content="noindex, nofollow">`.

## 4. Kết quả đo Google Lighthouse thực tế

| Trang & chế độ | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT | Lỗi A11y |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| `/` (Desktop) | **100** | **100** | **100** | **100** | `786 ms` | `0.000` | `22 ms` | Không |
| `/` (Mobile Slow 4G) | **97** | **100** | **100** | **100** | `2.524 ms` | `0.000` | `9 ms` | Không |
| `/products` (Desktop) | **100** | **100** | **100** | **100** | `674 ms` | `0.0498` | `0 ms` | Không |
| `/products/[slug]` (Desktop) | **100** | **100** | **100** | **100** | `327 ms` | `0.000` | `0 ms` | Không |
| `/showroom` (Desktop WebGL) | **97** | **100** | **100** | **100** | `350 ms` | `0.0005` | `153 ms` | Không |

> Ghi chú: Trên `/` chế độ Mobile mô phỏng mạng Slow 4G, LCP đạt `2.524 ms` (chạm sát ngưỡng `2.500 ms` do ảnh Hero hiện trỏ tới Unsplash CDN ngoài; có thể tối ưu thêm bằng cách đưa ảnh Hero về ảnh nội bộ hoặc `next/image` priority).

## 5. Quét bảo mật phụ thuộc (`npm audit --omit=dev`)

- **Frontend (`frontend/`)**: **2 lỗ hổng** (1 High `postcss`, 1 Critical `next@14.2.35`), đều nằm trong chuỗi nâng cấp major lên Next.js 16.x (breaking change, đã ghi nhận vào [REMAINING_ISSUES.md](./REMAINING_ISSUES.md)).
- **Backend (`backend/`)**: **14 lỗ hổng** (4 Moderate, 10 High: `@nestjs/*` 10.x, `body-parser`, `multer`, `js-yaml`, `lodash`, `file-type`, `follow-redirects`, `undici`), phần lớn cần nâng cấp major NestJS 11/12 hoặc chạy `npm audit fix` cho nhóm non-breaking (`file-type`, `follow-redirects`, `undici`) trong một PR bảo trì dependency riêng.

## 6. Ảnh chụp bằng chứng sau sửa (`docs/audit/screenshots_after/`)

- Storefront desktop & mobile: `after_home_1440x900.png`, `after_home_360x800.png`, `after_products_1440x900.png`, `after_products_360x800.png`, `after_pdp_1440x900.png`, `after_products_noi_chien_khong_dau_philips_xxl_7_2l_360x800.png`.
- Luồng mua hàng & hậu mãi: `after_cart_1440x900.png`, `after_checkout_1440x900.png`, `after_checkout_success_1440x900.png`, `after_tracking_1440x900.png`, `after_warranty_1440x900.png`, `after_my_orders_1440x900.png`, `after_account_auth_1440x900.png`, `after_compare_1440x900.png`.
- Showroom 3D & Admin Portal: `after_showroom_1440x900.png`, `after_showroom_exploded_wireframe_1440x900.png`, `after_showroom_768x1024.png`, `after_showroom_360x800.png`, `after_admin_reports_1440x900.png`, `after_portal_overview_1440x900.png`, `after_portal_inventory_1440x900.png`.
