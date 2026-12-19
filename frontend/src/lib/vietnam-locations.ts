export type WardOption = {
  name: string;
  code: string;
};

export type DistrictOption = {
  id: number;
  name: string;
  wards: WardOption[];
};

export type ProvinceOption = {
  id: number;
  name: string;
  zone: 'hcm' | 'hub' | 'remote';
  districts: DistrictOption[];
};

const HUB_PROVINCE_IDS = new Set([201, 203, 205, 207, 220, 224]);
const HUB_PROVINCE_NAMES = ['ha noi', 'da nang', 'binh duong', 'dong nai', 'can tho', 'hai phong'];

let cachedProvinces: ProvinceOption[] | null = null;
let inflightLoad: Promise<ProvinceOption[]> | null = null;

function stripAccents(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function normalizeAdminName(value: string) {
  return stripAccents(value)
    .replace(/^thanh pho\s+/i, '')
    .replace(/^tp\.?\s+/i, '')
    .replace(/^tinh\s+/i, '')
    .replace(/^quan\s+/i, 'q ')
    .replace(/^q\.?\s+/i, 'q ')
    .replace(/^huyen\s+/i, 'h ')
    .replace(/^thi xa\s+/i, 'tx ')
    .replace(/^tx\.?\s+/i, 'tx ')
    .replace(/^phuong\s+/i, 'p ')
    .replace(/^p\.?\s+/i, 'p ')
    .replace(/^xa\s+/i, 'x ')
    .replace(/^thi tran\s+/i, 'tt ')
    .replace(/^tt\.?\s+/i, 'tt ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getCachedVietnamLocations(): ProvinceOption[] | null {
  return cachedProvinces;
}

export async function loadVietnamLocations(): Promise<ProvinceOption[]> {
  if (cachedProvinces) return cachedProvinces;
  if (inflightLoad) return inflightLoad;

  inflightLoad = fetch('/data/vietnam-locations.json', { cache: 'force-cache' })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as ProvinceOption[];
      if (!Array.isArray(data) || data.length === 0) {
        throw new Error('Invalid Vietnam locations dataset');
      }
      cachedProvinces = data;
      return data;
    })
    .finally(() => {
      inflightLoad = null;
    });

  return inflightLoad;
}

export function findProvince(
  provinces: ProvinceOption[],
  nameOrId?: string | number,
): ProvinceOption | undefined {
  if (typeof nameOrId === 'number' && nameOrId > 0) {
    const byId = provinces.find((p) => p.id === nameOrId);
    if (byId) return byId;
  }
  if (typeof nameOrId === 'string' && nameOrId.trim()) {
    const clean = normalizeAdminName(nameOrId);
    return provinces.find((p) => normalizeAdminName(p.name) === clean);
  }
  return undefined;
}

export function findDistrict(
  province: ProvinceOption | undefined,
  districtId?: number,
  districtName?: string,
): DistrictOption | undefined {
  if (!province) return undefined;
  if (districtId && districtId > 0) {
    const byId = province.districts.find((d) => d.id === districtId);
    if (byId) return byId;
  }
  if (districtName && districtName.trim()) {
    const clean = normalizeAdminName(districtName);
    return province.districts.find((d) => normalizeAdminName(d.name) === clean);
  }
  return undefined;
}

export function findWard(
  district: DistrictOption | undefined,
  wardCode?: string,
  wardName?: string,
): WardOption | undefined {
  if (!district) return undefined;
  if (wardCode && wardCode.trim()) {
    const byCode = district.wards.find((w) => w.code === wardCode.trim());
    if (byCode) return byCode;
  }
  if (wardName && wardName.trim()) {
    const clean = normalizeAdminName(wardName);
    return district.wards.find((w) => normalizeAdminName(w.name) === clean);
  }
  return undefined;
}

export const FREE_SHIPPING_THRESHOLD = 5_000_000;

export function estimateRegionalShippingFee(
  provinceName?: string,
  provinceId?: number,
  totalQuantity = 1,
  carrier: 'GHN' | 'GHTK' = 'GHN',
  subtotal = 0,
): number {
  if (subtotal >= FREE_SHIPPING_THRESHOLD) return 0;
  const matched = cachedProvinces
    ? (findProvince(cachedProvinces, provinceId) ?? findProvince(cachedProvinces, provinceName))
    : undefined;
  const norm = stripAccents(provinceName ?? '');
  const pid = provinceId ?? 0;
  let base = 45_000;
  if (matched?.zone === 'hcm' || pid === 202 || norm.includes('ho chi minh') || norm === 'hcm' || norm === 'tphcm') {
    base = carrier === 'GHTK' ? 25_000 : 30_000;
  } else if (
    matched?.zone === 'hub' ||
    HUB_PROVINCE_IDS.has(pid) ||
    HUB_PROVINCE_NAMES.some((k) => norm.includes(k))
  ) {
    base = carrier === 'GHTK' ? 32_000 : 35_000;
  } else if (!norm) {
    base = 30_000;
  }
  const extraUnits = Math.max(0, totalQuantity - 3);
  const surcharge = Math.min(30_000, extraUnits * 5_000);
  return base + surcharge;
}
