export { validPhone } from '../server/validators.js';
export const validCard = c => /^\d{16,19}$/.test(c.replace(/\s/g, ''));
// карта действует до конца указанного месяца
export function validExpiry(e, now = new Date()) {
  const m = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(e);
  return !!m && new Date(2000 + Number(m[2]), Number(m[1]), 1) > now;
}
export const validCvv = c => /^\d{3}$/.test(c);
export const validEmail = e => /^\S+@\S+\.\S+$/.test(e);
