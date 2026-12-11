# Báo cáo Đánh giá UI/UX Chuyên Sâu – TechStore

Đánh giá dựa trên **kiểm tra trực tiếp 62 ảnh chụp màn hình** trên 6 kích thước màn hình (`360×800`, `390×844`, `768×1024`, `1280×800`, `1440×900`, `1920×1080`) và kiểm tra mã nguồn giao diện (`frontend/src/**`).

Định hướng chuẩn mục tiêu: **Modern Premium E-commerce** — tin cậy, rõ ràng thông số kỹ thuật, tối ưu tỷ lệ chuyển đổi (tham khảo tổ chức UX thực tế của Điện Máy Xanh, Samsung, LG, Apple; không sao chép nhận diện thương hiệu).

---

## 1. Bảng điểm tổng quan theo 14 tiêu chí UI/UX

| # | Tiêu chí | Đánh giá | Điểm (1–10) | Nhận định cốt lõi có bằng chứng |
|---|---|---|---:|---|
| 1 | **Visual Hierarchy** | Yếu | 4/10 | Trang chủ có hero tối khổng lồ rỗng nửa phải khi không có ảnh (`home_1440x900.png`); trên `/showroom`, các lớp HUD tranh nhau sự chú ý và đè lên chính sản phẩm 3D (`showroom_360x800.png`). |
| 2 | **Typography** | Trung bình | 6/10 | Font system sans ở storefront sạch, dễ đọc; nhưng `/showroom` lạm dụng `font-mono` toàn bộ cho giá tiền, specs, badge, heading tiếng Việt gây cảm giác "terminal hacker" thay vì bán lẻ gia dụng. |
| 3 | **Color Consistency** | Yếu | 3/10 | **3 hệ màu hoàn toàn rời rạc** trong 1 website: Storefront dùng Blue (`#1d4ed8` / `bg-blue-700`), Cart & Compare dùng Blue-600 + Red-600 (`#dc2626`), Portal dùng Forest Green (`#11664f` / `#122b2a`), Showroom dùng Dark Neon Cyan + Purple (`#06b6d4`, `#a855f7`). |
| 4 | **Spacing System** | Trung bình | 5/10 | Storefront giữ spacing ổn (`max-w-7xl`, `space-y-9`), nhưng `body` gắn cứng `pb-12` (`layout.tsx:27`) tạo một dải xám trống 48px vô nghĩa dưới Footer ở mọi trang; `/cart` và `/compare` dùng `container` (rộng hơn `max-w-7xl` trên `1920×1080`). |
| 5 | **Grid System** | Trung bình | 6/10 | Grid sản phẩm `grid-cols-2 md:grid-cols-3 lg:grid-cols-4` hợp lý; nhưng `/checkout` (`max-w-6xl`), `/cart` (`container`), `/products` (`max-w-7xl`) và `/portal` (`max-width: 1370px`) không thống nhất container width. |
| 6 | **Layout Alignment** | Yếu | 4/10 | Showroom có chồng lấn tọa độ nghiêm trọng trên cả desktop lẫn mobile (`prevBtn` `x:33..79` đè `hudCard` `x:41..425`; bottom dock đè helper hint; `ComparisonBar` đè Footer và Showroom dock). |
| 7 | **Component Consistency** | Yếu | 4/10 | 3 kiểu nút CTA khác nhau: `rounded-lg bg-blue-700` (`AddressFields.tsx`), `rounded-xl bg-blue-600 shadow-md` (`cart`, `compare`), `rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500` (`VirtualShowroom3D`), và `background: #11664f` (`portal.module.css`). |
| 8 | **Navigation** | Trung bình | 5/10 | Thanh tìm kiếm & sub-nav gọn gàng, nhưng không có trạng thái active (`aria-current="page"`) trên Navbar; Showroom tự render thêm 1 `<header>` thứ 2 (`showroom_1440x900.png`); Footer chỉ có 4 link, thiếu danh mục, chính sách và liên hệ. |
| 9 | **Product Discoverability** | Rất yếu | 2/10 | Live site hiện không tải được danh mục/sản phẩm (`BUG-001`). Kể cả khi API sống: Trang chủ lọc cứng chỉ 3 danh mục (`gia-dung`, `dien-lanh`, `smart-home`), ẩn Tivi/Laptop/Phụ kiện; `/products` thiếu **Sắp xếp**, thiếu chip lọc nhanh (khoảng giá, thương hiệu, Inverter), thiếu autocomplete tìm kiếm. |
| 10 | **Conversion Flow** | Rất yếu | 2/10 | Luồng Mua hàng từ Showroom bị gãy cứng ở Checkout (`BUG-003`). Giỏ hàng không hiển thị bảo hành/ưu đãi/freeship threshold, không giới hạn tồn kho khi bấm `+`. Checkout tách 2 bước bấm (*"Kiểm tra đơn hàng"* → *"Xác nhận đặt hàng"*) nhưng không tự động tính báo giá khi đổi phương thức/voucher, gây thêm ma sát không cần thiết; thiếu lựa chọn VNPAY. |
| 11 | **Accessibility** | Trung bình-Yếu | 5/10 | Có dùng `role="alert"`, `role="status"`, `<label>` đúng trên form chính; **nhưng**: tap target mobile quá nhỏ (`33×33px` và cao `16px`), `/showroom` có 2 `<main>`, 2 `<header>`, 7 nút icon thiếu `aria-label`, `/cart` trống thiếu `<h1>`, nút xóa trong `/cart` và `/compare` thiếu `aria-label`. |
| 12 | **Responsive Design** | Yếu | 4/10 | Trang storefront không bị horizontal overflow (`overflowPx = 0` trên 120/120 lượt đo), nhưng `/showroom` **hoàn toàn không dùng được trên `360×800` và `390×844`** (`showroom_360x800.png`), và `/products` mở sẵn bộ lọc `<details open>` đẩy nội dung xuống dưới fold trên mobile (`products_360x800.png`). |
| 13 | **User Feedback** | Trung bình | 6/10 | Có phản hồi lỗi/trạng thái rõ ràng không treo loading vô hạn; tuy nhiên thông báo lỗi quá chung (*"Chưa kết nối được danh mục sản phẩm."*), không có skeleton loading chuẩn, và nút *"Tải lại"* trên `/products` & `/products/[slug]` dùng thẻ `<a>` gây reload toàn trang. |
| 14 | **Micro-interactions** | Trung bình-Yếu | 4/10 | Showroom phát âm thanh Web Audio `beep`/`sawtooth` mặc định bật (`isAudioEnabled = true`) gây giật mình và rò rỉ `AudioContext`; `Product3DCanvasViewer` có icon `animate-spin` quay liên tục không cần thiết; thiếu skeleton mượt và phản hồi khi thêm giỏ hàng (toast/mini-cart drawer). |

---

## 2. Phát hiện chi tiết các thành phần mang cảm giác "AI-generated / Template kém thực tế"

Dưới đây là các thành phần **được xác nhận trực tiếp qua screenshot và code** cần loại bỏ hoặc thiết kế lại hoàn toàn để đạt chuẩn thương mại điện tử thực tế:

1. **Toàn bộ giao diện Cyberpunk Neon của `/showroom` (`showroom/page.tsx`, `VirtualShowroom3D.tsx`)**:
   - **Bằng chứng**: [`showroom_1440x900.png`](./screenshots/showroom_1440x900.png), [`showroom_360x800.png`](./screenshots/showroom_360x800.png), [`showroom_product_1_1440x900.png`](./screenshots/showroom_product_1_1440x900.png).
   - **Biểu hiện template AI**:
     - Badge kỹ thuật vô nghĩa với người mua đồ gia dụng: `THREE.JS WEBGL RENDERER`, `PBR MATERIALS 60 FPS`, `3D VIRTUAL SHOWROOM [INTERACTIVE WEBGL]`, chấm cyan nhấp nháy `animate-pulse shadow-[0_0_10px_#22d3ee]`.
     - Tiêu đề toàn tiếng Anh hoa `VIRTUAL 3D SHOWROOM EXPERIENCE` trong khi toàn bộ website dùng tiếng Việt.
     - Nút mua hàng dùng gradient 3 màu `from-blue-600 via-indigo-600 to-cyan-500` + `shadow-cyan-500/25`, khung kính mờ `backdrop-blur-xl` trên nền đen `bg-slate-950`, lưới sàn neon + hạt cyber bay lơ lửng (`Floating Cyber Particles`) + vòng hào quang trần nhà (`Ceiling Holographic Halo`) + ánh sáng tím/xanh neon chiếu lên máy giặt (`showroom_product_1_1440x900.png` — máy giặt Panasonic bị tím lè như sân khấu bar!).
     - Copywriting phóng đại phi thực tế: `"Lực hút 11.000 Pa Vô địch"`.
   - **Giải pháp chuẩn Samsung / Apple / LG**: Chuyển sang **Studio Light / Neutral Architectural Showroom** (nền xám studio `#f1f5f9`–`#e2e8f0` hoặc dark slate trung tính tối giản `#0f172a` với ánh sáng trắng trung thực `0xffffff`, bỏ lưới neon, bỏ hạt cyber, bỏ badge kỹ thuật `THREE.JS` / `60 FPS`, bỏ header thứ 2, tách layout thành 2 cột desktop: 70% Stage 3D sạch + 30% Side Panel thông số & mua hàng không bao giờ đè canvas; trên mobile xếp dọc: Stage 3D phía trên + Panel thông tin bên dưới).

2. **Mô hình 3D hình khối thô sơ & sai nhận diện (`VirtualShowroom3D.tsx`, `Product3DCanvasViewer.tsx`)**:
   - **Bằng chứng**: [`showroom_product_1_1440x900.png`](./screenshots/showroom_product_1_1440x900.png) (máy giặt = 1 khối hộp + 1 hình tròn xanh), [`showroom_product_5_1440x900.png`](./screenshots/showroom_product_5_1440x900.png) (nồi chiên = 1 hình trụ đen + 1 đĩa vàng phẳng + 1 hộp xám lơ lửng), [`cart_populated_1440x900.png`](./screenshots/cart_populated_1440x900.png) (ảnh Robot hút bụi là ảnh **bo mạch xanh** `photo-1518770660439-4636190af475`).
   - `Product3DCanvasViewer.tsx` trên trang chi tiết hiển thị **cùng 1 hộp màu đen có vòng cyan** cho mọi sản phẩm (nồi chiên, tủ lạnh, TV đều ra cùng 1 chiếc hộp!).
   - **Giải pháp**: Nếu chưa có file `.glb`/`.gltf` thật cho từng sản phẩm, **tuyệt đối không gắn nhãn "Mô hình 3D" giả cho mọi sản phẩm**. Chỉ hiển thị tab 3D cho các sản phẩm có asset `.glb` thật (dùng `GLTFLoader` + `DRACOLoader` + `OrbitControls` chính thức của Three.js hỗ trợ cảm ứng) và hiển thị bộ ảnh studio góc cạnh thực tế / ảnh 360° cho các sản phẩm còn lại. Thay toàn bộ ảnh stock sai ngữ cảnh (như ảnh bo mạch cho Robot hút bụi).

3. **Trang chủ & Footer quá sơ sài như wireframe (`home_1440x900.png`, `home_360x800.png`)**:
   - Khi API chưa có dữ liệu hoặc chỉ có ít sản phẩm, Hero trở thành một khối chữ nhật đen trống trải; trang chủ thiếu hoàn toàn **dải cam kết bán lẻ** (Bảo hành chính hãng, Giao lắp tận nhà, 1 đổi 1, Trả góp/Thanh toán minh bạch), thiếu **phân nhóm theo nhu cầu thực tế** (Nhà bếp, Giặt sấy, Điều hòa - Tủ lạnh, Robot - Lọc khí), và Footer chỉ có 4 đường link trần trụi thiếu hotline, giờ làm việc, địa chỉ cửa hàng/trung tâm bảo hành, chính sách đổi trả/vận chuyển.

4. **Trang `/tai-khoan/don-hang` và `/yeu-thich` khi chưa đăng nhập quá trống trải (`tai-khoan-don-hang_1440x900.png`, `yeu-thich_1440x900.png`)**:
   - Chỉ có một dòng tiêu đề `<h1>` và một nút xanh treo lơ lửng trên nền trắng rộng mênh mông (`1440×900`), không có card mô tả lợi ích/hướng dẫn hay liên kết tra cứu đơn không cần đăng nhập.

5. **Phân mảnh thiết kế giữa 3 phân hệ**:
   - Storefront (`blue-700`, `slate-*`, `rounded-xl`), Cart/Compare (`blue-600`, `red-600`, `gray-*`), Portal (`#11664f` xanh lá đậm — `portal_1440x900.png`), và Showroom (cyber cyan-purple) nhìn như 4 dự án ghép lại.

---

## 3. Phân tích Responsive trên 6 Viewports

| Viewport | Đánh giá tổng thể | Các vấn đề cụ thể quan sát được |
|---|---|---|
| **360×800** (Mobile nhỏ) | **Kém** | 1) `/showroom`: card đè ~90% canvas 3D, tràn phải (`left=33..375` trong `344px`), che top controls, 2 nút `<`/`>` đè lên specs, header thứ 2 wrap 3 dòng. 2) `/products`: bộ lọc mở sẵn đẩy danh sách SP xuống dưới fold. 3) Navbar tap target `33×33px` và link sub-nav cao `16px`. 4) `/tai-khoan?mode=register` CLS `0.1076`. 5) `ComparisonBar` đè mất nút mua hàng trên `/showroom` và che Footer. |
| **390×844** (iPhone 14/15) | **Kém** | Lặp lại toàn bộ lỗi mobile của `360×800` trên `/showroom`, `/products`, Navbar tap target, và `/tai-khoan?mode=register` (`CLS = 0.0786`). |
| **768×1024** (iPad Portrait) | **Trung bình-Yếu** | Storefront & Portal hiển thị ổn; nhưng `/showroom` (`showroom_768x1024.png`) vẫn bị top HUD wrap đè viền trên card, card che >60% mô hình 3D, nút `<` đè chữ `"Lực hút"`, dock dưới đè helper hint. |
| **1280×800** (Laptop 13") | **Trung bình** | Storefront gọn gàng; nhưng `/showroom` (`showroom_1280x800.png`) vẫn bị nút `<` đè chữ `"Pin"` trong card và dock dưới đè 50% dòng hướng dẫn; dải `pb-12` trống dưới Footer. |
| **1440×900** (Desktop chuẩn) | **Trung bình** | Tương tự `1280×800`: nút `<` vẫn đè card Showroom (`hudOverlapsPrev: true`), dock vẫn đè helper hint; `/compare` lộ lỗi `(0 sản phẩm)` và `ComparisonBar` đè Footer. |
| **1920×1080** (Full HD) | **Trung bình** | Container không đồng nhất: Navbar & Home khóa `max-w-7xl` (`1280px`), trong khi `/cart` & `/compare` dùng `container` (`1536px`) làm các trang bị lệch độ rộng rõ rệt khi chuyển trang. |

---

## 4. Định hướng nâng cấp thiết kế (Modern Premium E-commerce Blueprint cho Codex)

1. **Thống nhất Design System (1 hệ token duy nhất trong `globals.css` / `tailwind.config.ts`)**:
   - **Màu chủ đạo**: Brand Primary `#1D4ED8` (Blue-700, hover `#1E40AF`), Surface `#FFFFFF`, Canvas `#F8FAFC` (Slate-50), Ink `#0F172A` (Slate-900), Muted `#475569` (Slate-600), Border `#E2E8F0` (Slate-200), Price/Sale Accent `#B91C1C` (Red-700, đạt tương phản WCAG AA trên nền trắng), Success `#15803D`.
   - Áp dụng đồng bộ màu này cho Storefront, Cart, Compare, **Showroom** (nền sáng studio hoặc slate trung tính không neon), và **Portal** (đồng bộ accent Blue-700 hoặc Slate-900 sidebar chuyên nghiệp thay vì xanh lá `#11664f` lạc tông).
   - Thống nhất container `max-w-7xl mx-auto px-4 sm:px-6` cho mọi trang storefront, bỏ `pb-12` cố định trên `<body>` (chỉ thêm padding đáy động khi `ComparisonBar` thực sự đang hiển thị).
2. **Tổ chức lại Trang chủ & Khám phá sản phẩm (theo chuẩn Điện Máy Xanh / Samsung / LG)**:
   - **Hero**: Layout 2 cột cân đối, bên trái thông điệp rõ + CTA chính/phụ, bên phải sản phẩm nổi bật kèm giá, badge tiết kiệm cụ thể (VNĐ) và thông số cốt lõi (Công suất / Dung tích / Inverter).
   - **Trust Strip**: 4 cam kết thực tế ngay dưới Hero (Chính hãng 100%, Bảo hành điện tử theo Serial, Giao & lắp đặt tận nơi, Đổi trả minh bạch).
   - **Danh mục trực quan**: Hiển thị đầy đủ tất cả danh mục có sản phẩm (không hardcode lọc bỏ Tivi/Laptop/Phụ kiện nếu vẫn bán).
   - **Trang `/products`**: Thêm thanh **Sắp xếp** (*Mới nhất*, *Giá tăng dần*, *Giá giảm dần*, *Đánh giá cao*), bộ lọc chip nhanh phía trên, thu gọn `<details>` mặc định trên mobile (`< 1024px`) hoặc dùng Filter Drawer chuẩn mobile.
3. **Tối ưu luồng Chuyển đổi (Cart → Checkout)**:
   - Tự động tính `quote` (debounce) khi vào `/checkout` hoặc thay đổi địa chỉ/voucher/dịch vụ kèm, rút gọn xuống **1 nút "Đặt hàng"** rõ ràng với tổng tiền cập nhật trực tiếp.
   - Bổ sung phương thức **VNPAY** khớp với backend & metadata, hiển thị rõ tồn kho tối đa ở `/cart` và đếm tổng số lượng sản phẩm thay vì chỉ `cart.length`.
   - Ẩn `ComparisonBar` trên `/compare`, `/checkout`, `/showroom`, `/portal`, `/admin`.
4. **Chuẩn hóa Accessibility & Micro-interactions**:
   - Đảm bảo mọi tap target trên mobile tối thiểu `44×44px` (`min-h-11 min-w-11` cho icon navbar, `py-2.5` cho link sub-nav).
   - Mọi trang đều có đúng **1 `<h1>`**, **1 `<main>`**, **1 `<header>`**, `<title>` riêng biệt, và mọi nút icon có `aria-label`.
   - Thay loading `<p>Đang tải…</p>` bằng Skeleton có chiều cao tương đương form/card để đưa CLS về `< 0.02`.
