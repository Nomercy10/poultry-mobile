// The farm business's own details, kept on the server as the `business` setting
// (GET/PUT /settings/:key, ADMIN-only). The groundwork for branded bills.

export const BUSINESS_KEY = 'business';

export type BusinessDetails = { name: string; phone: string; address: string; gstNumber: string };

export const EMPTY_BUSINESS: BusinessDetails = { name: '', phone: '', address: '', gstNumber: '' };

/** The server stores the value as JSON text; anything unreadable counts as empty. */
export function parseBusiness(value: string | null | undefined): BusinessDetails {
  if (!value) return EMPTY_BUSINESS;
  try {
    const raw = JSON.parse(value) as Partial<Record<keyof BusinessDetails, unknown>>;
    const text = (v: unknown) => (typeof v === 'string' ? v : '');
    return { name: text(raw.name), phone: text(raw.phone), address: text(raw.address), gstNumber: text(raw.gstNumber) };
  } catch {
    return EMPTY_BUSINESS;
  }
}

const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export type BusinessErrors = { phone?: 'invalid'; gstNumber?: 'invalid' };

export function validateBusiness(b: BusinessDetails): BusinessErrors {
  const errors: BusinessErrors = {};
  if (b.phone.trim() && b.phone.replace(/\D/g, '').length < 10) errors.phone = 'invalid';
  if (b.gstNumber.trim() && !GSTIN.test(b.gstNumber.trim().toUpperCase())) errors.gstNumber = 'invalid';
  return errors;
}

export function cleanBusiness(b: BusinessDetails): BusinessDetails {
  return { name: b.name.trim(), phone: b.phone.trim(), address: b.address.trim(), gstNumber: b.gstNumber.trim().toUpperCase() };
}
