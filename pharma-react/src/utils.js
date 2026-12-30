export const load = (key, def = null) => JSON.parse(localStorage.getItem(key)) ?? def;
export const save = (key, value) => {
  localStorage.setItem(key, JSON.stringify(value));
  if (key === 'token') window.dispatchEvent(new Event('sessionchange'));
};
export const validPhone = p => /^\d{10,15}$/.test(p.replace(/\D/g, ''));

export function notify(text) {
  const el = document.createElement('div');
  el.textContent = text;
  el.className='toast';
  el.setAttribute('role',text.startsWith('Ошибка')?'alert':'status');
  document.querySelector('.toast')?.remove();
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

