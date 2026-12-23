import compression from 'compression';
import express from 'express';
import { randomBytes, randomUUID } from 'node:crypto';
import { createWriteStream, existsSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { resolve } from 'node:path';
import { pool, query, initSchema } from './db.js';
import { seed } from './seed.js';
import swaggerUi from 'swagger-ui-express';
import { openapi } from './openapi.js';
import { MAX_QTY, normalizePhone, validPhone, validRegistration, validItems, normalizeItems } from './validators.js';
import { auth, hashPassword, checkPassword } from './auth.js';

const app = express();
app.use((req, res, next) => { console.log(req.method, req.url); next(); });
app.use(express.json());

const fail = (res, status, error) => res.status(status).json({ error });
async function startSession(user) {
  const token = randomBytes(32).toString('hex');
  await query('UPDATE users SET token = $1 WHERE id = $2', [token, user.id]);
  return { token, user: { name: user.name, phone: user.phone } };
}

app.get('/api/products', async (req, res) => {
  res.json(await query(`SELECT id, name, price, category_id AS category, img, prescription,
    description, contraindications, side_effects AS "sideEffects" FROM products ORDER BY id`));
});

app.post('/api/register', async (req, res) => {
  const { name, phone, password } = req.body ?? {};
  if (!validRegistration(req.body)) return fail(res, 400, 'Проверьте имя, телефон и пароль (от 4 символов)');
  const rows = await query('INSERT INTO users(name, phone, hash) VALUES ($1,$2,$3) ON CONFLICT (phone) DO NOTHING RETURNING id',
    [name.trim(), normalizePhone(phone), hashPassword(String(password))]);
  rows.length ? res.status(201).json({ ok: true }) : fail(res, 409, 'Этот телефон уже зарегистрирован');
});

app.post('/api/login', async (req, res) => {
  const { phone, password } = req.body ?? {};
  const [user] = await query('SELECT * FROM users WHERE phone = $1', [normalizePhone(phone)]);
  if (!user || !checkPassword(String(password ?? ''), user.hash)) return fail(res, 401, 'Неверный телефон или пароль');
  res.json(await startSession(user));
});

app.put('/api/me', auth, async (req, res) => {
  const { name, phone } = req.body ?? {};
  if (!name?.trim() || !validPhone(phone)) return fail(res, 400, 'Проверьте имя и телефон');
  if ((await query('SELECT 1 FROM users WHERE phone = $1 AND id <> $2', [normalizePhone(phone), req.user.id])).length) return fail(res, 409, 'Телефон занят');
  await query('UPDATE users SET name = $1, phone = $2 WHERE id = $3', [name.trim(), normalizePhone(phone), req.user.id]);
  res.json({ name: name.trim(), phone: normalizePhone(phone) });
});

app.get('/api/orders', auth, async (req, res) => {
  res.json(await query(`SELECT o.id AS number, to_char(o.created_at, 'DD.MM.YYYY') AS date, o.status,
      SUM(i.price * i.quantity)::int AS total
    FROM orders o JOIN order_items i ON i.order_id = o.id
    WHERE o.user_id = $1 GROUP BY o.id ORDER BY o.id DESC`, [req.user.id]));
});

app.post('/api/orders', auth, async (req, res) => {
  const items = req.body?.items;
  if (!Array.isArray(items) || !items.length) return fail(res, 400, 'Корзина пуста');
  if (!validItems(items)) return fail(res, 400, 'Неверное количество');
  const merged = normalizeItems(items);
  if (merged.some(i => i.quantity > MAX_QTY)) return fail(res, 400, 'Неверное количество');
  // транзакция: заказ и его позиции сохраняются целиком или не сохраняются вовсе
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [order] } = await client.query('INSERT INTO orders(user_id) VALUES ($1) RETURNING id', [req.user.id]);
    let total = 0;
    for (const item of merged) {
      const { rows: [row] } = await client.query(
        'INSERT INTO order_items SELECT $1, id, $2, price FROM products WHERE name = $3 RETURNING price * quantity AS sum',
        [order.id, item.quantity, String(item.name)]);
      if (!row) { await client.query('ROLLBACK'); return fail(res, 400, 'Неверный товар в корзине'); }
      total += row.sum;
    }
    await client.query('COMMIT');
    res.status(201).json({ number: order.id, total });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

app.delete('/api/orders/:id', auth, async (req, res) => {
  const rows = await query('DELETE FROM orders WHERE id = $1 AND user_id = $2 RETURNING id', [Number(req.params.id) || 0, req.user.id]);
  rows.length ? res.status(204).end() : fail(res, 404, 'Заказ не найден');
});

// загрузка рецепта потоком прямо в файл
app.post('/api/recipes', auth, async (req, res) => {
  const ext = { 'image/png': 'png', 'image/jpeg': 'jpg' }[req.headers['content-type']];
  const size = Number(req.headers['content-length']);
  if (!ext || !size || size > 5e6) return fail(res, 400, 'Нужен PNG или JPG до 5 МБ');
  const file = `${randomUUID()}.${ext}`;
  await pipeline(req, createWriteStream(`data/recipes/${file}`));
  res.status(201).json({ file });
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi));
app.use('/api', (req, res) => fail(res, 404, 'Нет такого маршрута'));

// в production сервер отдаёт и собранный React
if (existsSync('dist')) {
  app.use(compression());
  app.use('/assets', express.static('dist/assets', { immutable: true, maxAge: '1y' }));
  app.use('/webp', express.static('dist/webp', { maxAge: '1d' }));
  app.use(express.static('dist'));
  app.get('/{*path}', (req, res) => {
    if (!/^\/(catalog|product\/\d+|cart|checkout|success|login|register|profile(\/edit)?)\/?$/.test(req.path))
      res.status(404);
    res.sendFile(resolve('dist/index.html'));
  });
}
app.use((err, req, res, next) => { console.error(err); fail(res, err.status || 500, 'Ошибка сервера'); });

await initSchema();
await seed();
app.listen(3001, () => console.log('API: http://localhost:3001'));
