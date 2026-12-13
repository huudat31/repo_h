'use client';

import React from 'react';
import { Cpu, HardDrive, Monitor, Camera, BatteryCharging, Wifi, Layers } from 'lucide-react';

interface ProductSpecsTableProps {
  specs?: Record<string, any> | null;
}

export const SPEC_LABELS: Record<string, { label: string; icon?: React.ReactNode }> = {
  thuong_hieu: { label: 'Thương hiệu', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  xuat_xu: { label: 'Xuất xứ', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  inverter: { label: 'Công nghệ Inverter', icon: <BatteryCharging className="w-4 h-4 shrink-0 text-store-success" aria-hidden="true" /> },
  cong_nghe_tiet_kiem: { label: 'Công nghệ tiết kiệm điện', icon: <BatteryCharging className="w-4 h-4 shrink-0 text-store-success" aria-hidden="true" /> },
  cpu: { label: 'Bộ vi xử lý (CPU)', icon: <Cpu className="w-4 h-4 shrink-0 text-store-primary" aria-hidden="true" /> },
  bo_xu_ly: { label: 'Bộ xử lý', icon: <Cpu className="w-4 h-4 shrink-0 text-store-primary" aria-hidden="true" /> },
  card_do_hoa: { label: 'Card đồ họa (GPU)', icon: <Cpu className="w-4 h-4 shrink-0 text-store-primary" aria-hidden="true" /> },
  ram: { label: 'Bộ nhớ RAM', icon: <HardDrive className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  bo_nho_trong: { label: 'Bộ nhớ trong', icon: <HardDrive className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  o_cung: { label: 'Ổ cứng lưu trữ', icon: <HardDrive className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  man_hinh: { label: 'Màn hình hiển thị', icon: <Monitor className="w-4 h-4 shrink-0 text-store-primary" aria-hidden="true" /> },
  kich_thuoc_man_hinh: { label: 'Kích thước màn hình', icon: <Monitor className="w-4 h-4 shrink-0 text-store-primary" aria-hidden="true" /> },
  loai_man_hinh: { label: 'Loại màn hình', icon: <Monitor className="w-4 h-4 shrink-0 text-store-primary" aria-hidden="true" /> },
  tan_so_quet: { label: 'Tần số quét', icon: <Monitor className="w-4 h-4 shrink-0 text-store-primary" aria-hidden="true" /> },
  chuan_hinh_anh: { label: 'Chuẩn hình ảnh', icon: <Monitor className="w-4 h-4 shrink-0 text-store-primary" aria-hidden="true" /> },
  cong_nghe_am_thanh: { label: 'Công nghệ âm thanh', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  camera_sau: { label: 'Camera sau', icon: <Camera className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  camera_truoc: { label: 'Camera selfie', icon: <Camera className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  pin_sac: { label: 'Dung lượng pin & Sạc', icon: <BatteryCharging className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" /> },
  dung_luong_pin: { label: 'Dung lượng pin', icon: <BatteryCharging className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" /> },
  pin: { label: 'Thời lượng Pin', icon: <BatteryCharging className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" /> },
  ket_noi: { label: 'Kết nối', icon: <Wifi className="w-4 h-4 shrink-0 text-store-primary" aria-hidden="true" /> },
  cong_ket_noi: { label: 'Các cổng giao tiếp', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  chat_lieu: { label: 'Chất liệu', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  tai_trong: { label: 'Tải trọng tối đa', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  mui_huong: { label: 'Mùi hương', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  dung_tich: { label: 'Dung tích', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  khoi_luong_giat: { label: 'Khối lượng giặt / sấy', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  dong_co: { label: 'Loại động cơ', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  toc_do_vat: { label: 'Tốc độ vắt tối đa', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  cong_suat: { label: 'Công suất', icon: <BatteryCharging className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  cong_suat_w: { label: 'Công suất (W)', icon: <BatteryCharging className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  cong_suat_lam_lanh: { label: 'Công suất làm lạnh', icon: <BatteryCharging className="w-4 h-4 shrink-0 text-store-primary" aria-hidden="true" /> },
  cong_nghe_chien: { label: 'Công nghệ nấu / chiên', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  nhiet_do: { label: 'Dải nhiệt độ', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  hen_gio: { label: 'Hẹn giờ', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  bang_dieu_khien: { label: 'Bảng điều khiển', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  kich_thuoc: { label: 'Kích thước & Trọng lượng', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  trong_luong: { label: 'Trọng lượng máy', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  luc_hut: { label: 'Lực hút', icon: <Layers className="w-4 h-4 shrink-0 text-store-primary" aria-hidden="true" /> },
  cong_nghe_dieu_huong: { label: 'Công nghệ điều hướng', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  tinh_nang_tram_sac: { label: 'Tính năng trạm sạc', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  cong_nghe_lau: { label: 'Công nghệ lau', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  cong_nghe_loc: { label: 'Công nghệ lọc', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  cong_nghe_loc_khi: { label: 'Công nghệ lọc khí', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  cong_nghe_khang_khuan: { label: 'Công nghệ kháng khuẩn', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  ngan_dong_mem: { label: 'Ngăn đông mềm', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  moi_chat_lam_lanh: { label: 'Môi chất làm lạnh', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  pham_vi_hieu_qua: { label: 'Phạm vi hiệu quả', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  dien_tich_phu_hop: { label: 'Diện tích phòng phù hợp', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  cam_bien: { label: 'Cảm biến', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  tinh_nang_dac_biet: { label: 'Tính năng đặc biệt', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  tinh_nang_noi_bat: { label: 'Tính năng nổi bật', icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" /> },
  huong_dan_su_dung: { label: 'Hướng dẫn sử dụng & bảo quản', icon: <Layers className="w-4 h-4 shrink-0 text-store-primary" aria-hidden="true" /> },
  thoi_gian_bao_hanh: { label: 'Thời gian bảo hành', icon: <Layers className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" /> },
};

export default function ProductSpecsTable({ specs }: ProductSpecsTableProps) {
  if (!specs || Object.keys(specs).length === 0) {
    return (
      <div className="text-store-muted text-sm italic py-4">
        Chưa có thông số kỹ thuật chi tiết cho sản phẩm này.
      </div>
    );
  }

  const entries = Object.entries(specs);

  return (
    <div className="overflow-hidden border border-store-border rounded-xl bg-white">
      <div className="bg-store-subtle px-5 py-3.5 border-b border-store-border">
        <h2 className="font-semibold text-store-ink text-base flex items-center gap-2">
          <Layers className="w-4 h-4 text-store-primary" aria-hidden="true" />
          <span>Thông số kỹ thuật</span>
        </h2>
      </div>
      <table className="w-full text-sm text-left border-collapse">
        <tbody>
          {entries.map(([key, value], idx) => {
            const specMeta = SPEC_LABELS[key] || {
              label: key.replace(/_/g, ' '),
              icon: <Layers className="w-4 h-4 shrink-0 text-store-muted" aria-hidden="true" />,
            };

            return (
              <tr
                key={key}
                className={idx % 2 === 0 ? 'bg-white' : 'bg-store-bg/70'}
              >
                <th scope="row" className="w-2/5 sm:w-56 align-top px-5 py-3 font-medium text-store-muted border-b border-store-border">
                  <span className="inline-flex items-start gap-2">
                    <span className="mt-0.5">{specMeta.icon}</span>
                    <span>{specMeta.label}</span>
                  </span>
                </th>
                <td className="align-top px-5 py-3 text-store-ink font-semibold border-b border-store-border break-words">
                  {String(value)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
