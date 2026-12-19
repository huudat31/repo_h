'use client';

import { useEffect, useState } from 'react';
import type { AddressFields as Address } from '@/lib/orders';
import {
  findDistrict,
  findProvince,
  findWard,
  getCachedVietnamLocations,
  loadVietnamLocations,
  type ProvinceOption,
} from '@/lib/vietnam-locations';

export const EMPTY_ADDRESS: Address = {
  recipientName: '',
  phone: '',
  provinceName: '',
  provinceId: 0,
  districtName: '',
  districtId: 0,
  wardName: '',
  wardCode: '',
  detailAddress: '',
  isDefault: false,
};

export const fieldClass = 'store-field';
export const buttonClass = 'store-button-primary';

export default function AddressFields({
  prefix,
  value,
  onChange,
}: {
  prefix: string;
  value: Address;
  onChange: (value: Address) => void;
}) {
  const [provinces, setProvinces] = useState<ProvinceOption[]>(() => getCachedVietnamLocations() ?? []);
  const [loadingLocations, setLoadingLocations] = useState(() => !getCachedVietnamLocations());
  const [loadFailed, setLoadFailed] = useState(false);

  const [manualProvince, setManualProvince] = useState(false);
  const [manualDistrict, setManualDistrict] = useState(false);
  const [manualWard, setManualWard] = useState(false);

  useEffect(() => {
    if (provinces.length > 0) return;
    let active = true;
    setLoadingLocations(true);
    loadVietnamLocations()
      .then((list) => {
        if (active) {
          setProvinces(list);
          setLoadFailed(false);
        }
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      })
      .finally(() => {
        if (active) setLoadingLocations(false);
      });
    return () => {
      active = false;
    };
  }, [provinces.length]);

  const hasDataset = provinces.length > 0 && !loadFailed;
  const selectedProvince = hasDataset
    ? (findProvince(provinces, value.provinceId) ?? findProvince(provinces, value.provinceName))
    : undefined;
  const selectedDistrict = hasDataset
    ? findDistrict(selectedProvince, value.districtId, value.districtName)
    : undefined;
  const selectedWard = hasDataset
    ? findWard(selectedDistrict, value.wardCode, value.wardName)
    : undefined;

  const showProvinceInput = !hasDataset || manualProvince || Boolean(value.provinceName.trim() && !selectedProvince);
  const showDistrictInput =
    showProvinceInput ||
    manualDistrict ||
    !selectedProvince ||
    Boolean(value.districtName.trim() && !selectedDistrict);
  const showWardInput =
    showDistrictInput ||
    manualWard ||
    !selectedDistrict ||
    selectedDistrict.wards.length === 0 ||
    Boolean(value.wardName.trim() && !selectedWard);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label htmlFor={`${prefix}-recipientName`} className="store-label">
        <span>Họ tên người nhận</span>
        <input
          id={`${prefix}-recipientName`}
          type="text"
          autoComplete="name"
          maxLength={100}
          required
          value={value.recipientName}
          onChange={(event) => onChange({ ...value, recipientName: event.target.value })}
          className={fieldClass}
        />
      </label>

      <label htmlFor={`${prefix}-phone`} className="store-label">
        <span>Số điện thoại</span>
        <input
          id={`${prefix}-phone`}
          type="tel"
          autoComplete="tel"
          maxLength={20}
          required
          value={value.phone}
          onChange={(event) => onChange({ ...value, phone: event.target.value })}
          className={fieldClass}
        />
      </label>

      {/* Tỉnh / Thành phố */}
      <label htmlFor={`${prefix}-provinceName`} className="store-label">
        <span>Tỉnh / Thành phố</span>
        {loadingLocations ? (
          <select id={`${prefix}-provinceName`} disabled className={fieldClass} value="">
            <option value="">Đang tải 63 Tỉnh / Thành phố…</option>
          </select>
        ) : !showProvinceInput ? (
          <select
            id={`${prefix}-provinceName`}
            required
            value={selectedProvince ? String(selectedProvince.id) : ''}
            onChange={(event) => {
              const raw = event.target.value;
              if (raw === '__other__') {
                setManualProvince(true);
                setManualDistrict(false);
                setManualWard(false);
                onChange({
                  ...value,
                  provinceName: '',
                  provinceId: 0,
                  districtName: '',
                  districtId: 0,
                  wardName: '',
                  wardCode: '',
                });
                return;
              }
              const prov = provinces.find((p) => String(p.id) === raw);
              if (prov) {
                setManualProvince(false);
                setManualDistrict(false);
                setManualWard(false);
                onChange({
                  ...value,
                  provinceName: prov.name,
                  provinceId: prov.id,
                  districtName: '',
                  districtId: 0,
                  wardName: '',
                  wardCode: '',
                });
              }
            }}
            className={fieldClass}
          >
            <option value="" disabled>Chọn Tỉnh / Thành phố</option>
            {provinces.map((prov) => (
              <option key={prov.id} value={prov.id}>{prov.name}</option>
            ))}
            <option value="__other__">Khác (tự nhập)…</option>
          </select>
        ) : (
          <div className="flex gap-2">
            <input
              id={`${prefix}-provinceName`}
              type="text"
              autoComplete="address-level1"
              maxLength={100}
              required
              placeholder="Nhập tên Tỉnh / Thành phố"
              value={value.provinceName}
              onChange={(event) => onChange({ ...value, provinceName: event.target.value, provinceId: 0 })}
              className={fieldClass}
            />
            {hasDataset && (
              <button
                type="button"
                onClick={() => {
                  setManualProvince(false);
                  setManualDistrict(false);
                  setManualWard(false);
                  onChange({
                    ...value,
                    provinceName: '',
                    provinceId: 0,
                    districtName: '',
                    districtId: 0,
                    wardName: '',
                    wardCode: '',
                  });
                }}
                className="shrink-0 rounded-lg border border-store-border px-2.5 text-xs font-medium text-store-muted hover:text-store-ink"
              >
                Danh sách
              </button>
            )}
          </div>
        )}
      </label>

      {/* Quận / Huyện */}
      <label htmlFor={`${prefix}-districtName`} className="store-label">
        <span>Quận / Huyện</span>
        {loadingLocations ? (
          <select id={`${prefix}-districtName`} disabled className={fieldClass} value="">
            <option value="">Đang tải…</option>
          </select>
        ) : !showDistrictInput && selectedProvince ? (
          <select
            id={`${prefix}-districtName`}
            required
            value={selectedDistrict ? String(selectedDistrict.id) : ''}
            onChange={(event) => {
              const raw = event.target.value;
              if (raw === '__other__') {
                setManualDistrict(true);
                setManualWard(false);
                onChange({ ...value, districtName: '', districtId: 0, wardName: '', wardCode: '' });
                return;
              }
              const dist = selectedProvince.districts.find((d) => String(d.id) === raw);
              if (dist) {
                setManualDistrict(false);
                setManualWard(false);
                onChange({
                  ...value,
                  districtName: dist.name,
                  districtId: dist.id,
                  wardName: '',
                  wardCode: '',
                });
              }
            }}
            className={fieldClass}
          >
            <option value="" disabled>
              Chọn Quận / Huyện ({selectedProvince.districts.length})
            </option>
            {selectedProvince.districts.map((dist) => (
              <option key={dist.id} value={dist.id}>{dist.name}</option>
            ))}
            <option value="__other__">Khác (tự nhập)…</option>
          </select>
        ) : !hasDataset || manualProvince || manualDistrict || Boolean(value.districtName.trim() && !selectedDistrict) ? (
          <div className="flex gap-2">
            <input
              id={`${prefix}-districtName`}
              type="text"
              autoComplete="address-level2"
              maxLength={100}
              required
              placeholder="Nhập tên Quận / Huyện"
              value={value.districtName}
              onChange={(event) => onChange({ ...value, districtName: event.target.value, districtId: 0 })}
              className={fieldClass}
            />
            {selectedProvince && (
              <button
                type="button"
                onClick={() => {
                  setManualDistrict(false);
                  setManualWard(false);
                  onChange({ ...value, districtName: '', districtId: 0, wardName: '', wardCode: '' });
                }}
                className="shrink-0 rounded-lg border border-store-border px-2.5 text-xs font-medium text-store-muted hover:text-store-ink"
              >
                Danh sách
              </button>
            )}
          </div>
        ) : (
          <select id={`${prefix}-districtName`} disabled className={fieldClass} value="">
            <option value="">Chọn Tỉnh / Thành phố trước</option>
          </select>
        )}
      </label>

      {/* Phường / Xã */}
      <label htmlFor={`${prefix}-wardName`} className="store-label">
        <span>Phường / Xã</span>
        {loadingLocations ? (
          <select id={`${prefix}-wardName`} disabled className={fieldClass} value="">
            <option value="">Đang tải…</option>
          </select>
        ) : !showWardInput && selectedDistrict ? (
          <select
            id={`${prefix}-wardName`}
            required
            value={selectedWard ? selectedWard.code : ''}
            onChange={(event) => {
              const raw = event.target.value;
              if (raw === '__other__') {
                setManualWard(true);
                onChange({ ...value, wardName: '', wardCode: '' });
                return;
              }
              const ward = selectedDistrict.wards.find((w) => w.code === raw);
              if (ward) {
                setManualWard(false);
                onChange({ ...value, wardName: ward.name, wardCode: ward.code });
              }
            }}
            className={fieldClass}
          >
            <option value="" disabled>
              Chọn Phường / Xã ({selectedDistrict.wards.length})
            </option>
            {selectedDistrict.wards.map((ward) => (
              <option key={ward.code} value={ward.code}>{ward.name}</option>
            ))}
            <option value="__other__">Khác (tự nhập)…</option>
          </select>
        ) : !hasDataset ||
          manualProvince ||
          manualDistrict ||
          manualWard ||
          (selectedDistrict && selectedDistrict.wards.length === 0) ||
          Boolean(value.wardName.trim() && !selectedWard) ? (
          <div className="flex gap-2">
            <input
              id={`${prefix}-wardName`}
              type="text"
              autoComplete="address-level3"
              maxLength={100}
              required
              placeholder="Nhập tên Phường / Xã"
              value={value.wardName}
              onChange={(event) => onChange({ ...value, wardName: event.target.value, wardCode: '' })}
              className={fieldClass}
            />
            {selectedDistrict && selectedDistrict.wards.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setManualWard(false);
                  onChange({ ...value, wardName: '', wardCode: '' });
                }}
                className="shrink-0 rounded-lg border border-store-border px-2.5 text-xs font-medium text-store-muted hover:text-store-ink"
              >
                Danh sách
              </button>
            )}
          </div>
        ) : (
          <select id={`${prefix}-wardName`} disabled className={fieldClass} value="">
            <option value="">Chọn Quận / Huyện trước</option>
          </select>
        )}
      </label>

      <label htmlFor={`${prefix}-detailAddress`} className="store-label">
        <span>Số nhà và tên đường</span>
        <input
          id={`${prefix}-detailAddress`}
          type="text"
          autoComplete="street-address"
          maxLength={200}
          required
          placeholder="Ví dụ: Số 123 Lê Lợi"
          value={value.detailAddress}
          onChange={(event) => onChange({ ...value, detailAddress: event.target.value })}
          className={fieldClass}
        />
      </label>
    </div>
  );
}
