export const load = (key, def = null) => JSON.parse(localStorage.getItem(key)) ?? def;
export const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
export const validPhone = p => /^\d{10,15}$/.test(p.replace(/\D/g, ''));

export function notify(text) {
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText = 'position:fixed;top:20px;right:20px;background:#27AE60;color:#fff;padding:15px 25px;border-radius:8px;z-index:9999';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

export function addToCart({ name, price }) {
  const cart = load('cart', []);
  const item = cart.find(i => i.name === name);
  item ? item.quantity++ : cart.push({ name, price, quantity: 1 });
  save('cart', cart);
  notify(`${name} добавлен в корзину!`);
}
