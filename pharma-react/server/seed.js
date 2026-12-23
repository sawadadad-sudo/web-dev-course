import { query } from './db.js';
import { hashPassword } from './auth.js';
import { products } from './products.js';

const extra = [
  ['Нурофен', 210, 'pain', 'nurofen.png', 'Обезболивающее и жаропонижающее средство.'],
  ['Аскорбиновая кислота', 90, 'vitamins', 'ascorbic.png', 'Витамин C.'],
  ['Арбидол', 520, 'immunity', 'arbidol.png', 'Противовирусный препарат.'],
  ['Эхинацея', 180, 'immunity', 'echinacea.png', 'Растительное средство для иммунитета.'],
];

export async function seed() {
  if ((await query('SELECT 1 FROM products LIMIT 1')).length) return;
  await query(`INSERT INTO categories VALUES ('pain','Обезболивающие'), ('antibiotics','Антибиотики'), ('vitamins','Витамины'), ('immunity','Для иммунитета') ON CONFLICT DO NOTHING`);
  const all = [...products, ...extra.map(([name, price, category, img, description]) =>
    ({ name, price, category, img, description, prescription: false, contraindications: 'См. инструкцию.', sideEffects: 'См. инструкцию.' }))];
  for (const p of all) {
    await query(`INSERT INTO products(category_id, name, price, img, prescription, description, contraindications, side_effects)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [p.category, p.name, p.price, p.img, p.prescription, p.description, p.contraindications, p.sideEffects]);
  }
  // демо-пользователь с историей заказов
  const [user] = await query('INSERT INTO users(name, phone, hash) VALUES ($1,$2,$3) RETURNING id',
    ['Демо Покупатель', '79990000000', hashPassword('demo1234')]);
  for (const [productId, quantity] of [[1, 1], [3, 2]]) {
    const [order] = await query('INSERT INTO orders(user_id) VALUES ($1) RETURNING id', [user.id]);
    await query('INSERT INTO order_items SELECT $1, id, $2, price FROM products WHERE id = $3', [order.id, quantity, productId]);
  }
}
