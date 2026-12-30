export const MAX_QTY = 99;

// в базе телефон хранится только цифрами: «+7 (999) 123-45-67» и «79991234567» — один номер
export const normalizePhone = p => String(p ?? '').replace(/\D/g, '').replace(/^8(?=\d{10}$)/,'7');
export const validPhone = p => /^\+?[\d\s()-]+$/.test(String(p ?? '')) && /^\d{10,15}$/.test(normalizePhone(p));

export const validRegistration = ({ name, phone, password } = {}) =>
  !!String(name ?? '').trim() && validPhone(phone) && String(password ?? '').length >= 4;

export const validItems = items =>
  Array.isArray(items) && items.length > 0 &&
  items.every(i => Number.isInteger(i?.quantity) && i.quantity > 0 && i.quantity <= MAX_QTY);

// одинаковые товары объединяются в одну позицию (иначе нарушается первичный ключ order_items)
export function normalizeItems(items) {
  const total = new Map();
  for (const { name, quantity } of items) total.set(name, (total.get(name) ?? 0) + quantity);
  return [...total].map(([name, quantity]) => ({ name, quantity }));
}
