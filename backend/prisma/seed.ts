import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { seedHouseholdCatalog } from './seed-household-catalog';

const prisma = new PrismaClient();
const obsoleteEcovacsImages = [
  'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80',
  'https://site-static.ecovacs.com/upload/sg/image/product/2024/04/25/085915_2762-DEBBOT-T30-PRO-OMNI-Black-1280x1280.jpg',
  'https://site-static.ecovacs.com/upload/sg/image/product/2024/03/13/102548_6518-DEBBOT-T30-PRO-OMNI-Black-1280x1280-3.jpg',
];
const ecovacsProductImages = ['/images/products/robot-ecovacs-t30-pro.jpg'];

async function main() {
  console.log('🌱 Seeding expanded database for Storefront...');

  // Demo users are created on demand with independently configured passwords.
  const demoAccounts = [
    { email: 'admin@techstore.vn', fullName: 'Quản trị TechStore', role: Role.ADMIN, password: process.env.DEMO_ADMIN_PASSWORD },
    { email: 'staff@techstore.vn', fullName: 'Nhân viên TechStore', role: Role.STAFF, password: process.env.DEMO_STAFF_PASSWORD },
    { email: 'buyer@techstore.vn', fullName: 'Khách mua thử', role: Role.CUSTOMER, password: process.env.DEMO_BUYER_PASSWORD },
  ];
  let buyerId: string | undefined;
  for (const account of demoAccounts) {
    if (!account.password) continue;
    if (account.password.length < 12 || Buffer.byteLength(account.password) > 72) {
      throw new Error('Mật khẩu demo cần từ 12 ký tự và tối đa 72 byte');
    }
    const user = await prisma.user.upsert({
      where: { email: account.email },
      update: {},
      create: { ...account, password: await bcrypt.hash(account.password, 12) },
    });
    if (account.role === Role.CUSTOMER) buyerId = user.id;
  }

  // 2. Brands (Thương hiệu chuyên sâu)
  const brandPana = await prisma.brand.upsert({
    where: { slug: 'panasonic' },
    update: {},
    create: {
      name: 'Panasonic',
      slug: 'panasonic',
      origin: 'Nhật Bản',
      logoUrl: 'https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=200&q=80',
    },
  });

  const brandPhilips = await prisma.brand.upsert({
    where: { slug: 'philips' },
    update: {},
    create: {
      name: 'Philips',
      slug: 'philips',
      origin: 'Hà Lan',
      logoUrl: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=200&q=80',
    },
  });

  const brandSunhouse = await prisma.brand.upsert({
    where: { slug: 'sunhouse' },
    update: {},
    create: {
      name: 'Sunhouse',
      slug: 'sunhouse',
      origin: 'Việt Nam',
      logoUrl: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=200&q=80',
    },
  });

  const brandApple = await prisma.brand.upsert({
    where: { slug: 'apple' },
    update: {},
    create: {
      name: 'Apple',
      slug: 'apple',
      origin: 'Hoa Kỳ',
      logoUrl: 'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?auto=format&fit=crop&w=200&q=80',
    },
  });

  const brandSony = await prisma.brand.upsert({
    where: { slug: 'sony' },
    update: {},
    create: {
      name: 'Sony',
      slug: 'sony',
      origin: 'Nhật Bản',
      logoUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=200&q=80',
    },
  });

  const brandEcovacs = await prisma.brand.upsert({
    where: { slug: 'ecovacs' },
    update: {},
    create: {
      name: 'Ecovacs',
      slug: 'ecovacs',
      origin: 'Quốc tế',
    },
  });

  const brandAsus = await prisma.brand.upsert({
    where: { slug: 'asus-rog' },
    update: {},
    create: {
      name: 'ASUS ROG',
      slug: 'asus-rog',
      origin: 'Đài Loan',
      logoUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=200&q=80',
    },
  });

  // 3. Categories (Điện lạnh, Gia dụng, Thiết bị số, Smart Home, Phụ kiện)
  const catDienLanh = await prisma.category.upsert({
    where: { slug: 'dien-lanh' },
    update: {},
    create: {
      name: 'Điện Lạnh (Điều Hòa & Tủ Lạnh)',
      slug: 'dien-lanh',
      description: 'Máy giặt, điều hòa không khí, tủ lạnh tiết kiệm điện Inverter',
    },
  });

  const catSmartHome = await prisma.category.upsert({
    where: { slug: 'smart-home' },
    update: {},
    create: {
      name: 'Nhà Thông Minh & Robot',
      slug: 'smart-home',
      description: 'Robot hút bụi lau nhà, máy lọc không khí thông minh, cảm biến 3D',
    },
  });

  const catTivi = await prisma.category.upsert({
    where: { slug: 'tivi-am-thanh' },
    update: {},
    create: {
      name: 'Tivi & Nghe Nhìn Cao Cấp',
      slug: 'tivi-am-thanh',
      description: 'TV OLED 4K, loa soundbar công nghệ âm thanh vòm Dolby Atmos',
    },
  });

  const catLaptopGaming = await prisma.category.upsert({
    where: { slug: 'laptop-gaming' },
    update: {},
    create: {
      name: 'Laptop Gaming & Đồ Họa',
      slug: 'laptop-gaming',
      description: 'Laptop đồ họa và gaming cấu hình cao chip AI 2026',
    },
  });

  const catGiaDung = await prisma.category.upsert({
    where: { slug: 'gia-dung' },
    update: {},
    create: {
      name: 'Gia Dụng Nhà Bếp',
      slug: 'gia-dung',
      description: 'Nồi chiên không dầu, nồi cơm điện cao tần, lò vi sóng',
    },
  });

  const catPhuKien = await prisma.category.upsert({
    where: { slug: 'phu-kien' },
    update: {},
    create: {
      name: 'Phụ Kiện Mua Kèm',
      slug: 'phu-kien',
      description: 'Chân đế máy giặt, nước giặt xả, ống đồng điều hòa',
    },
  });

  // 4. Products: Phụ kiện mua kèm (Cross-sell items)
  const pkChanDe = await prisma.product.upsert({
    where: { slug: 'chan-de-may-giat-chong-rung' },
    update: {},
    create: {
      name: 'Chân Đế Máy Giặt Đa Năng Chống Rung Inox Cao Cấp',
      slug: 'chan-de-may-giat-chong-rung',
      sku: 'PK-CHANDE-01',
      price: 249000,
      originalPrice: 350000,
      stock: 100,
      images: ['/images/products/chan-de-may-giat-inox.jpg'],
      categoryId: catPhuKien.id,
      specs: { chat_lieu: 'Inox 304 kết hợp đế cao su giảm chấn', tai_trong: '300 kg' },
    },
  });

  const pkNuocGiat = await prisma.product.upsert({
    where: { slug: 'nuoc-giat-chuyen-dung-may-giat-cua-truoc' },
    update: {},
    create: {
      name: 'Nước Giặt Chuyên Dụng Cửa Trước OMO Matic 3.6kg',
      slug: 'nuoc-giat-chuyen-dung-may-giat-cua-truoc',
      sku: 'PK-NUOCGIAT-OMO',
      price: 189000,
      stock: 200,
      images: ['/images/products/nuoc-giat-omo-matic.jpg'],
      categoryId: catPhuKien.id,
      specs: { dung_tich: '3.6 kg', mui_huong: 'Hương thơm thanh mát Comfort' },
    },
  });

  // 5. Products chính có specs, Inverter, dung tích, công suất, variants, media 360
  // SP 1: Máy giặt sấy Panasonic Inverter
  const pMayGiatPana = await prisma.product.upsert({
    where: { slug: 'may-giat-say-panasonic-inverter-10kg' },
    update: {},
    create: {
      name: 'Máy Giặt Sấy Panasonic Inverter 10.5 kg NA-V105FR1BV',
      slug: 'may-giat-say-panasonic-inverter-10kg',
      sku: 'PANA-NA-V105FR1BV',
      shortDescription: 'Công nghệ giặt nước nóng diệt khuẩn Blue Ag+, sấy tiện ích Hybrid Dry, tiết kiệm điện 3DI Inverter',
      description: 'Máy giặt sấy Panasonic thế hệ mới kết hợp công nghệ sấy nâng niu quần áo, cảm biến 3Di Inverter thông minh đo khối lượng đồ giặt tối ưu điện nước.',
      price: 16490000,
      originalPrice: 19990000,
      stock: 30,
      images: [
        'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=800&q=80',
      ],
      media360Urls: [
        'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=800&q=80',
      ],
      categoryId: catDienLanh.id,
      brandId: brandPana.id,
      warrantyMonths: 24,
      crossSellIds: [pkChanDe.id, pkNuocGiat.id],
      specs: {
        thuong_hieu: 'Panasonic',
        xuat_xu: 'Việt Nam',
        khoi_luong_giat: '10.5 kg (Giặt) / 6.0 kg (Sấy)',
        cong_nghe_tiet_kiem: '3Di Inverter & Cảm biến Econavi',
        inverter: 'Có (Inverter tiết kiệm 42% điện năng)',
        dong_co: 'Truyền động curoa êm ái',
        cong_suat: '1850 W',
        toc_do_vat: '1400 vòng/phút',
        kich_thuoc: 'Rộng 59.6 cm - Sâu 60 cm - Cao 84.5 cm (Trọng lượng 70kg)',
        tinh_nang_dac_biet: 'Giặt diệt khuẩn nước nóng 90°C Blue Ag+, Tự vệ sinh lồng giặt Auto Tub Care',
        thoi_gian_bao_hanh: '24 tháng toàn máy, Động cơ 12 năm',
      },
      variants: {
        create: [
          { name: 'Xám Đen Titan (10.5 kg)', sku: 'PANA-V105-TITAN', price: 16490000, stock: 20 },
          { name: 'Trắng Pha Lê (9.5 kg)', sku: 'PANA-V095-WHITE', price: 14490000, stock: 15 },
        ],
      },
    },
  });

  // SP 2: Nồi chiên không dầu Philips
  const pNoiChienPhilips = await prisma.product.upsert({
    where: { slug: 'noi-chien-khong-dau-philips-xxl-7-2l' },
    update: {},
    create: {
      name: 'Nồi Chiên Không Dầu Điện Tử Philips Airfryer XXL 7.2 Lít HD9285',
      slug: 'noi-chien-khong-dau-philips-xxl-7-2l',
      sku: 'PHILIPS-HD9285',
      shortDescription: 'Công nghệ Rapid Air giảm đến 90% lượng chất béo, dung tích siêu lớn chiên gà nguyên con',
      description: 'Nồi chiên Philips Airfryer XXL thế hệ mới kết nối ứng dụng NutriU, 16 chức năng nấu nướng đa dạng, lòng nồi phủ chống dính cao cấp dễ vệ sinh.',
      price: 4290000,
      originalPrice: 5690000,
      stock: 45,
      images: [
        '/images/products/noi-chien-philips-xxl.jpg',
      ],
      categoryId: catGiaDung.id,
      brandId: brandPhilips.id,
      warrantyMonths: 24,
      specs: {
        thuong_hieu: 'Philips',
        xuat_xu: 'Ba Lan',
        dung_tich: '7.2 Lít (Giỏ chiên 1.4 kg)',
        cong_suat: '2000 W',
        cong_nghe_chien: 'Rapid Air xoáy nhiệt tuần hoàn 360 độ',
        nhiet_do: '40 - 200°C',
        hen_gio: 'Lên đến 60 phút',
        bang_dieu_khien: 'Cảm ứng điện tử hiển thị LED, có kết nối Wi-Fi app NutriU',
        kich_thuoc: '41 x 30 x 33 cm (Trọng lượng 6.2 kg)',
        thoi_gian_bao_hanh: '24 tháng chính hãng toàn cầu',
      },
      variants: {
        create: [
          { name: 'Dung tích 7.2L - Màu Đen Đồng', sku: 'PHILIPS-72L-BLACK', price: 4290000, stock: 25 },
          { name: 'Dung tích 5.0L - Màu Đen', sku: 'PHILIPS-50L-BLACK', price: 2990000, stock: 20 },
        ],
      },
    },
  });

  // SP 3: Nồi chiên Sunhouse (để đối chiếu so sánh cùng phân khúc)
  const pNoiChienSunhouse = await prisma.product.upsert({
    where: { slug: 'noi-chien-khong-dau-sunhouse-mama-6l' },
    update: {},
    create: {
      name: 'Nồi Chiên Không Dầu Sunhouse Mama 6.0 Lít SHD4088',
      slug: 'noi-chien-khong-dau-sunhouse-mama-6l',
      sku: 'SUNHOUSE-SHD4088',
      shortDescription: 'Cửa kính trong suốt quan sát thực phẩm, thanh nhiệt đối lưu siêu tốc',
      description: 'Nồi chiên Sunhouse Mama trang bị đèn chiếu khoang nướng, nắp kính cường lực cao cấp dễ quan sát độ chín thực phẩm mà không cần mở nắp.',
      price: 1990000,
      originalPrice: 2890000,
      stock: 60,
      images: [
        '/images/products/noi-chien-sunhouse-mama.jpg',
      ],
      categoryId: catGiaDung.id,
      brandId: brandSunhouse.id,
      warrantyMonths: 12,
      specs: {
        thuong_hieu: 'Sunhouse',
        xuat_xu: 'Việt Nam',
        dung_tich: '6.0 Lít',
        cong_suat: '1800 W',
        cong_nghe_chien: 'Rapid Air đối lưu nhiệt',
        nhiet_do: '80 - 200°C',
        hen_gio: '60 phút',
        bang_dieu_khien: 'Cảm ứng hiện đại kèm núm xoay',
        thoi_gian_bao_hanh: '12 tháng chính hãng',
      },
    },
  });

  // SP 4: Điều hòa Panasonic Inverter 1.5 HP
  const pDieuHoaPana = await prisma.product.upsert({
    where: { slug: 'dieu-hoa-panasonic-inverter-1-5-hp' },
    update: {},
    create: {
      name: 'Điều Hòa Panasonic Inverter 1.5 HP CU/CS-XU12ZKH-8',
      slug: 'dieu-hoa-panasonic-inverter-1-5-hp',
      sku: 'PANA-XU12ZKH',
      shortDescription: 'Lọc khí nanoe™ X diệt khuẩn khử mùi thế hệ 3, làm lạnh siêu tốc iAUTO-X, Inverter tiết kiệm điện 65%',
      description: 'Dòng điều hòa cao cấp nhất của Panasonic với công nghệ nanoe X chủ động bảo vệ sức khỏe suốt 24 giờ kể cả khi tắt máy lạnh.',
      price: 15890000,
      originalPrice: 17590000,
      stock: 40,
      images: [
        '/images/products/dieu-hoa-panasonic-inverter.jpg',
      ],
      categoryId: catDienLanh.id,
      brandId: brandPana.id,
      warrantyMonths: 12,
      specs: {
        thuong_hieu: 'Panasonic',
        xuat_xu: 'Malaysia',
        cong_suat_lam_lanh: '1.5 HP (11.900 BTU)',
        cong_nghe_tiet_kiem: 'Inverter + Cảm biến ECO tích hợp trí tuệ nhân tạo A.I',
        inverter: 'Có (Inverter cao cấp nhãn năng lượng 5 sao CSPF 6.8)',
        cong_nghe_loc_khi: 'nanoe™ X thế hệ thứ 3 diệt vi khuẩn, nấm mốc và khử mùi',
        moi_chat_lam_lanh: 'Gas R32 thân thiện môi trường',
        pham_vi_hieu_qua: 'Từ 15 - 20 m² (từ 40 đến 60 m³)',
        thoi_gian_bao_hanh: '12 tháng toàn máy, Máy nén 7 năm',
      },
    },
  });

  // SP 5: Robot Hút Bụi Lau Nhà Ecovacs Deebot T30 Pro Omni
  const pRobotEcovacs = await prisma.product.upsert({
    where: { slug: 'robot-hut-bui-ecovacs-deebot-t30-pro-omni' },
    update: {},
    create: {
      name: 'Robot Hút Bụi Lau Nhà Thông Minh Ecovacs Deebot T30 Pro Omni',
      slug: 'robot-hut-bui-ecovacs-deebot-t30-pro-omni',
      sku: 'ECOVACS-T30-PRO',
      shortDescription: 'Lực hút siêu khủng 11.000 Pa, giặt giẻ nước nóng 70°C, công nghệ điều hướng TrueDetect 3D thế hệ mới',
      description: 'Ecovacs Deebot T30 Pro Omni tái định nghĩa trải nghiệm vệ sinh tự động với trạm sạc đa năng All-in-One, tự giặt giẻ sấy khô khí nóng và xòe giẻ TruEdge làm sạch cạnh tường 1mm.',
      price: 18990000,
      originalPrice: 22990000,
      stock: 35,
      images: ecovacsProductImages,
      categoryId: catSmartHome.id,
      brandId: brandEcovacs.id,
      warrantyMonths: 24,
      specs: {
        thuong_hieu: 'Ecovacs',
        xuat_xu: 'Quốc tế',
        luc_hut: '11.000 Pa (Vô địch phân khúc)',
        cong_nghe_dieu_huong: 'Lidar SLAM + Cảm biến 3D TrueDetect né vật cản thời gian thực',
        tinh_nang_tram_sac: 'Tự động giặt giẻ nước nóng 70°C, sấy khí nóng, tự hút rác 60 ngày',
        dung_luong_pin: '5.200 mAh (Dọn dẹp liên tục 290 phút)',
        cong_nghe_lau: 'Lau xoay OZMO Turbo 2.0 kèm mở rộng tay lau TruEdge 1mm',
        ket_noi: 'Wi-Fi 2.4GHz, Điều khiển bằng giọng nói YIKO 2.0 & Apple Siri',
        thoi_gian_bao_hanh: '24 tháng chính hãng',
      },
    },
  });
  await prisma.product.updateMany({
    where: { id: pRobotEcovacs.id, images: { hasSome: obsoleteEcovacsImages } },
    data: { images: ecovacsProductImages },
  });
  await prisma.product.updateMany({
    where: { id: pRobotEcovacs.id, media360Urls: { hasSome: obsoleteEcovacsImages } },
    data: { media360Urls: [] },
  });
  await prisma.brand.updateMany({
    where: {
      id: brandEcovacs.id,
      logoUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=200&q=80',
    },
    data: { logoUrl: null },
  });

  // SP 6: TV OLED Sony Bravia XR 65 Inch 4K 120Hz
  await prisma.product.upsert({
    where: { slug: 'tv-oled-sony-bravia-xr-65-inch-4k' },
    update: {},
    create: {
      name: 'Google Tivi OLED Sony Bravia XR 65 Inch 4K XR-65A80L',
      slug: 'tv-oled-sony-bravia-xr-65-inch-4k',
      sku: 'SONY-XR-65A80L',
      shortDescription: 'Màn hình OLED đen thuần khiết, bộ xử lý nhận thức Cognitive Processor XR™, âm thanh Acoustic Surface Audio+',
      description: 'Tuyệt tác nghe nhìn Sony Bravia XR A80L sở hữu hàng triệu điểm ảnh tự phát sáng, tái tạo độ sâu và màu đen tuyệt đối, hoàn hảo cho phim ảnh điện ảnh và Gaming PS5 4K 120Hz.',
      price: 43900000,
      originalPrice: 49900000,
      stock: 20,
      images: [
        'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=800&q=80',
      ],
      media360Urls: [
        'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=800&q=80',
      ],
      categoryId: catTivi.id,
      brandId: brandSony.id,
      warrantyMonths: 24,
      specs: {
        thuong_hieu: 'Sony',
        xuat_xu: 'Malaysia',
        kich_thuoc_man_hinh: '65 inch (Độ phân giải 4K Ultra HD: 3840 x 2160)',
        loai_man_hinh: 'OLED (Điểm ảnh tự phát sáng độc lập)',
        tan_so_quet: '120 Hz Native (Hỗ trợ VRR, ALLM cổng HDMI 2.1)',
        bo_xu_ly: 'Cognitive Processor XR™ (Trí tuệ nhân tạo nhận thức)',
        cong_nghe_am_thanh: 'Acoustic Surface Audio+ (Âm thanh phát ra từ chính màn hình) công suất 50W',
        chuan_hinh_anh: 'Dolby Vision, IMAX Enhanced, HDR10, HLG',
        thoi_gian_bao_hanh: '24 tháng tận nhà toàn quốc',
      },
    },
  });

  // SP 7: Tủ Lạnh Panasonic Prime+ Edition 6 Cánh Inverter 540L
  await prisma.product.upsert({
    where: { slug: 'tu-lanh-panasonic-inverter-540l-prime-plus' },
    update: {},
    create: {
      name: 'Tủ Lạnh Panasonic Inverter 540 Lít NR-YW590YMMV (Prime+ Edition)',
      slug: 'tu-lanh-panasonic-inverter-540l-prime-plus' ,
      sku: 'PANA-NR-YW590YMMV',
      shortDescription: 'Thiết kế mặt gương mờ titan 6 cánh đẳng cấp, ngăn đông mềm chuẩn -3°C Prime Fresh+, khử khuẩn nanoe™ X',
      description: 'Dòng tủ lạnh Flagship của Panasonic trang bị công nghệ làm đá tự động siêu tốc, cảm biến nhiệt Econavi tiết kiệm điện vượt trội và ngăn cấp đông siêu tốc Prime Freeze nhanh gấp 5 lần.',
      price: 52900000,
      originalPrice: 58900000,
      stock: 15,
      images: [
        'https://images.unsplash.com/photo-1571175443880-49e1d25b2bc5?auto=format&fit=crop&w=800&q=80',
      ],
      categoryId: catDienLanh.id,
      brandId: brandPana.id,
      warrantyMonths: 24,
      specs: {
        thuong_hieu: 'Panasonic',
        xuat_xu: 'Nhật Bản',
        dung_tich: '540 Lít (6 cửa kiểu Pháp)',
        cong_nghe_tiet_kiem: 'Inverter + Hệ thống cảm biến thông minh Econavi (7 cảm biến)',
        inverter: 'Có (Inverter)',
        cong_nghe_khang_khuan: 'nanoe™ X ức chế 99.99% vi khuẩn và giảm dư lượng thuốc trừ sâu',
        ngan_dong_mem: 'Prime Fresh+ bảo quản thịt cá tươi ngon 7 ngày không cần rã đông',
        tinh_nang_noi_bat: 'Làm đá tự động nhanh trong 80 phút, Ngăn rau quả tươi ẩm Fresh Safe 90%',
        thoi_gian_bao_hanh: '24 tháng toàn máy, Máy nén 12 năm',
      },
    },
  });

  // SP 8: Máy Lọc Không Khí Thông Minh Philips Series 4000i
  const pMayLocPhilips = await prisma.product.upsert({
    where: { slug: 'may-loc-khong-khi-philips-series-4000i' },
    update: {},
    create: {
      name: 'Máy Lọc Không Khí Thông Minh Philips Series 4000i AC4236/10',
      slug: 'may-loc-khong-khi-philips-series-4000i',
      sku: 'PHILIPS-AC4236',
      shortDescription: 'Lọc sạch bụi siêu mịn PM0.003 nhỏ hơn cả virus, diện tích phòng lớn đến 130m², cảm biến kép Dual Scan',
      description: 'Máy lọc không khí Philips 4000i trang bị màng lọc NanoProtect HEPA 3 lớp đạt chuẩn y tế, kết nối ứng dụng thông minh CleanHome+ theo dõi chất lượng không khí thời gian thực.',
      price: 13990000,
      originalPrice: 16990000,
      stock: 30,
      images: [
        '/images/products/may-loc-khong-khi-philips-4000i.jpg',
      ],
      categoryId: catSmartHome.id,
      brandId: brandPhilips.id,
      warrantyMonths: 24,
      specs: {
        thuong_hieu: 'Philips',
        xuat_xu: 'Đức',
        dien_tich_phu_hop: 'Lên đến 130 m² (Tốc độ phân phối khí sạch CADR 500 m³/h)',
        cong_nghe_loc: 'Màng lọc 3 lớp: Lọc thô + Than hoạt tính + HEPA NanoProtect (Bụi PM0.003)',
        cong_suat: '60 W (Động cơ DC tiết kiệm điện, độ ồn chỉ 15 dB chế độ ngủ)',
        cam_bien: 'Dual Scan AeraSense quét chất lượng không khí 1000 lần/giây',
        ket_noi: 'Wi-Fi, Điều khiển bằng Smartphone qua app Philips Air+',
        thoi_gian_bao_hanh: '24 tháng chính hãng toàn cầu',
      },
    },
  });

  // SP 9: Laptop Gaming ASUS ROG Zephyrus G16 OLED 2026
  await prisma.product.upsert({
    where: { slug: 'laptop-asus-rog-zephyrus-g16-oled-2026' },
    update: {},
    create: {
      name: 'Laptop Gaming ASUS ROG Zephyrus G16 OLED GU605MI (Intel Ultra 9 / RTX 4080 / 32GB RAM / 2TB SSD)',
      slug: 'laptop-asus-rog-zephyrus-g16-oled-2026',
      sku: 'ROG-G16-GU605MI',
      shortDescription: 'Khung nhôm nguyên khối siêu mỏng 1.49cm, màn hình 2.5K 240Hz ROG Nebula OLED, GPU RTX 4080 với sức mạnh AI',
      description: 'ASUS ROG Zephyrus G16 thế hệ mới sở hữu đèn LED chéo Slash Lighting độc bản trên nắp máy, bộ vi xử lý Intel Core Ultra 9 tích hợp NPU AI và tản nhiệt buồng hơi Vapor Chamber tản nhiệt tối đa.',
      price: 68990000,
      originalPrice: 74990000,
      stock: 12,
      images: [
        'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=800&q=80',
      ],
      media360Urls: [
        'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=800&q=80',
      ],
      categoryId: catLaptopGaming.id,
      brandId: brandAsus.id,
      warrantyMonths: 24,
      specs: {
        thuong_hieu: 'ASUS ROG',
        cpu: 'Intel Core Ultra 9 185H (16 nhân, 22 luồng, NPU AI Boost)',
        ram: '32 GB LPDDR5X 7467 MHz Onboard',
        o_cung: '2 TB PCIe 4.0 NVMe M.2 SSD',
        card_do_hoa: 'NVIDIA GeForce RTX 4080 12GB GDDR6 (TGP 115W + Dynamic Boost)',
        man_hinh: '16.0 inch 2.5K (2560 x 1600) ROG Nebula OLED, 240Hz, 0.2ms, G-Sync, 100% DCI-P3',
        trong_luong: '1.85 kg (Khung kim loại nhôm CNC nguyên khối Eclipse Gray)',
        pin: '90 Wh, hỗ trợ sạc nhanh 100W Type-C Power Delivery',
        thoi_gian_bao_hanh: '24 tháng bảo hành quốc tế chính hãng',
      },
    },
  });

  // 6. Dịch vụ đi kèm (Service Addons)
  await prisma.serviceAddon.upsert({
    where: { code: 'INSTALL_HOME' },
    update: {},
    create: {
      name: 'Dịch vụ giao hàng & lắp đặt tận nơi',
      code: 'INSTALL_HOME',
      price: 250000,
      description: 'Kỹ thuật viên chuyên nghiệp giao và lắp đặt hoàn thiện, hướng dẫn sử dụng tại nhà.',
    },
  });

  await prisma.serviceAddon.upsert({
    where: { code: 'WARRANTY_EXT_24M' },
    update: {},
    create: {
      name: 'Gói bảo hành vàng mở rộng thêm 12 tháng',
      code: 'WARRANTY_EXT_24M',
      price: 390000,
      description: 'Kéo dài thời hạn bảo hành chính hãng thêm 12 tháng, miễn phí 100% công sửa chữa và linh kiện.',
    },
  });

  // 7. Vouchers
  await prisma.voucher.upsert({
    where: { code: 'GIAM50K' },
    update: {},
    create: {
      code: 'GIAM50K',
      title: 'Giảm ngay 50.000đ cho đơn từ 1.000.000đ',
      discountType: 'FIXED',
      discountValue: 50000,
      minOrderValue: 1000000,
      validFrom: new Date(),
      validTo: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.voucher.upsert({
    where: { code: 'INVERTER500' },
    update: {},
    create: {
      code: 'INVERTER500',
      title: 'Giảm 500.000đ cho các dòng máy Inverter tiết kiệm điện',
      discountType: 'FIXED',
      discountValue: 500000,
      minOrderValue: 10000000,
      validFrom: new Date(),
      validTo: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    },
  });

  // 8. Đánh giá thực tế kèm ảnh (Product Reviews)
  await prisma.productReview.upsert({
    where: { id: 'f4434448-2c8d-4c72-85c4-abff1a2fd45e' },
    update: {},
    create: {
      id: 'f4434448-2c8d-4c72-85c4-abff1a2fd45e',
      productId: pMayGiatPana.id,
      authorName: 'Nguyễn Văn An',
      rating: 5,
      comment: 'Máy giặt cực kỳ êm ái, sấy xong đồ ấm và thơm lừng không bị nhăn. Đáng tiền từng xu!',
      images: [
        'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=600&q=80',
      ],
      isVerified: true,
    },
  });

  await prisma.productReview.upsert({
    where: { id: '55d40980-5eca-43ed-a306-ed95c12695b9' },
    update: {},
    create: {
      id: '55d40980-5eca-43ed-a306-ed95c12695b9',
      productId: pNoiChienPhilips.id,
      authorName: 'Trần Thị Thu Trang',
      rating: 5,
      comment: 'Lòng nồi siêu to, nướng gà 2kg thoải mái. Cảm ứng nhạy và vệ sinh rất nhanh chóng.',
      images: [
        '/images/products/noi-chien-philips-xxl.jpg',
      ],
      isVerified: true,
    },
  });

  // Replace broken or mismatched legacy stock URLs in existing databases without touching custom uploads.
  const legacyProductImageUpgrades: Array<{ id: string; oldUrl: string; nextImages: string[] }> = [
    {
      id: pkChanDe.id,
      oldUrl: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80',
      nextImages: ['/images/products/chan-de-may-giat-inox.jpg'],
    },
    {
      id: pkNuocGiat.id,
      oldUrl: 'https://images.unsplash.com/photo-1585421514738-01798e348b17?auto=format&fit=crop&w=800&q=80',
      nextImages: ['/images/products/nuoc-giat-omo-matic.jpg'],
    },
    {
      id: pMayGiatPana.id,
      oldUrl: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80',
      nextImages: ['https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=800&q=80'],
    },
    {
      id: pNoiChienPhilips.id,
      oldUrl: 'https://images.unsplash.com/photo-1585515320310-259814833e62?auto=format&fit=crop&w=800&q=80',
      nextImages: ['/images/products/noi-chien-philips-xxl.jpg'],
    },
    {
      id: pNoiChienSunhouse.id,
      oldUrl: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=800&q=80',
      nextImages: ['/images/products/noi-chien-sunhouse-mama.jpg'],
    },
    {
      id: pDieuHoaPana.id,
      oldUrl: 'https://images.unsplash.com/photo-1614633833026-06203530c33a?auto=format&fit=crop&w=800&q=80',
      nextImages: ['/images/products/dieu-hoa-panasonic-inverter.jpg'],
    },
    {
      id: pMayLocPhilips.id,
      oldUrl: 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?auto=format&fit=crop&w=800&q=80',
      nextImages: ['/images/products/may-loc-khong-khi-philips-4000i.jpg'],
    },
  ];
  for (const upgrade of legacyProductImageUpgrades) {
    await prisma.product.updateMany({
      where: { id: upgrade.id, images: { has: upgrade.oldUrl } },
      data: { images: upgrade.nextImages },
    });
  }
  await prisma.product.updateMany({
    where: {
      id: pMayGiatPana.id,
      media360Urls: { has: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80' },
    },
    data: {
      media360Urls: ['https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=800&q=80'],
    },
  });
  await prisma.productReview.updateMany({
    where: {
      id: '55d40980-5eca-43ed-a306-ed95c12695b9',
      images: { has: 'https://images.unsplash.com/photo-1585515320310-259814833e62?auto=format&fit=crop&w=600&q=80' },
    },
    data: { images: ['/images/products/noi-chien-philips-xxl.jpg'] },
  });

  // 9. Dữ liệu Bảo hành điện tử mẫu (E-Warranty)
  await prisma.warrantyRecord.upsert({
    where: { serialNumber: 'SN-PANA-2026-9812' },
    update: {},
    create: {
      serialNumber: 'SN-PANA-2026-9812',
      productId: pMayGiatPana.id,
      customerPhone: '0901234567',
      customerName: 'Nguyễn Văn An',
      startDate: new Date('2026-01-15'),
      endDate: new Date('2028-01-15'),
      status: 'ACTIVE',
    },
  });

  await prisma.warrantyRecord.upsert({
    where: { serialNumber: 'SN-PHILIPS-HD9285-4421' },
    update: {},
    create: {
      serialNumber: 'SN-PHILIPS-HD9285-4421',
      productId: pNoiChienPhilips.id,
      customerPhone: '0909123456',
      customerName: 'Trần Thị Thu Trang',
      startDate: new Date('2026-03-01'),
      endDate: new Date('2028-03-01'),
      status: 'ACTIVE',
    },
  });

  // Keep specs searchable on the initial catalog. Staff can set power on individual products.
  const seededProducts = await prisma.product.findMany({ where: { powerWatts: null }, select: { id: true, specs: true } });
  for (const { id, specs } of seededProducts) {
    const raw = specs && typeof specs === 'object' && !Array.isArray(specs) ? specs.cong_suat : undefined;
    const watts = typeof raw === 'string' ? raw.match(/^\s*([0-9]{1,5})\s*w\b/i) : undefined;
    if (watts) {
      await prisma.product.updateMany({
        where: { id, powerWatts: null },
        data: { powerWatts: Number(watts[1]) },
      });
    }
  }

  if (buyerId) {
    const demoProduct = pNoiChienPhilips;
    const address = {
      detailAddress: 'Địa chỉ dữ liệu mẫu', provinceName: 'TP Hồ Chí Minh',
      districtName: 'Khu vực trung tâm', wardName: 'Phường mẫu',
    };
    for (const collected of [false, true]) {
      const orderCode = collected ? 'ORD-DEMO-COD-PAID' : 'ORD-DEMO-COD-DUE';
      await prisma.order.upsert({
        where: { orderCode },
        update: {},
        create: {
          orderCode, userId: buyerId, recipientName: 'Khách mua thử', recipientPhone: '0900000001',
          shippingAddress: address, totalAmount: demoProduct.price, shippingFee: 30000, finalAmount: demoProduct.price + 30000,
          status: 'COMPLETED', completedAt: new Date(), paymentProvider: 'COD', paymentStatus: collected ? 'SUCCESS' : 'PENDING',
          items: { create: { productId: demoProduct.id, productName: demoProduct.name, sku: demoProduct.sku, price: demoProduct.price, quantity: 1 } },
          statusEvents: { create: { status: 'COMPLETED', note: 'Đơn mẫu để kiểm tra báo cáo' } },
        },
      });
    }
  }

  if (process.env.SEED_HOUSEHOLD_CATALOG === '1') {
    await seedHouseholdCatalog(prisma);
  }

  console.log('✅ Seeding completed with household & electronic appliances, reviews, addons, vouchers & warranty records!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
