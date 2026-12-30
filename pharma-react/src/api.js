import { load } from './utils';

export async function api(url, { method = 'GET', body, file, token=load('token') } = {}) {
  const res = await fetch('/api' + url, {
    method,
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && { 'Content-Type': 'application/json' }),
      ...(file && { 'Content-Type': file.type }),
    },
    body: file ?? (body && JSON.stringify(body)),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(data?.error || 'Сервер недоступен'),{status:res.status});
  return data;
}
