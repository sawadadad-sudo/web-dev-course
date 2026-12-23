import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { query } from './db.js';

export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return `${salt}:${scryptSync(password, salt, 32).toString('hex')}`;
}
export const checkPassword = (password, hash) =>
  timingSafeEqual(Buffer.from(hashPassword(password, hash.split(':')[0])), Buffer.from(hash));

// middleware: по токену находит пользователя
export async function auth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const [user] = token ? await query('SELECT id, name, phone FROM users WHERE token = $1', [token]) : [];
  if (!user) return res.status(401).json({ error: 'Войдите в аккаунт' });
  req.user = user;
  next();
}
