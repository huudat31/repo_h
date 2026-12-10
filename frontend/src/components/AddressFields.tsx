import type { AddressFields as Address } from '@/lib/orders';

export const EMPTY_ADDRESS: Address = {
  recipientName: '', phone: '', provinceName: '', districtName: '', wardName: '', detailAddress: '', isDefault: false,
};

export const fieldClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100';
export const buttonClass = 'inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60';

const fields = [
  { key: 'recipientName', label: 'Họ tên người nhận', autoComplete: 'name', maxLength: 100 },
  { key: 'phone', label: 'Số điện thoại', autoComplete: 'tel', maxLength: 20 },
  { key: 'provinceName', label: 'Tỉnh / Thành phố', autoComplete: 'address-level1', maxLength: 100 },
  { key: 'districtName', label: 'Quận / Huyện (nếu có)', autoComplete: 'address-level2', maxLength: 100 },
  { key: 'wardName', label: 'Phường / Xã', autoComplete: 'address-level3', maxLength: 100 },
  { key: 'detailAddress', label: 'Số nhà và tên đường', autoComplete: 'street-address', maxLength: 200 },
] as const;

export default function AddressFields({
  prefix, value, onChange,
}: {
  prefix: string;
  value: Address;
  onChange: (value: Address) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map(({ key, label, autoComplete, maxLength }) => (
        <label key={key} htmlFor={`${prefix}-${key}`} className="space-y-1 text-sm font-medium text-slate-700">
          <span>{label}</span>
          <input
            id={`${prefix}-${key}`}
            type={key === 'phone' ? 'tel' : 'text'}
            autoComplete={autoComplete}
            maxLength={maxLength}
            required={key !== 'districtName'}
            value={value[key]}
            onChange={(event) => onChange({ ...value, [key]: event.target.value })}
            className={fieldClass}
          />
        </label>
      ))}
    </div>
  );
}
