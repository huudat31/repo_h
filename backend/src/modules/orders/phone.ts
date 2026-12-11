export function normalizePhone(phone: unknown) {
  if (typeof phone !== 'string') return '';
  const digits = phone.replace(/\D/g, '');
  return digits.startsWith('84') && digits.length === 11 ? `0${digits.slice(2)}` : digits;
}
