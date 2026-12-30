import { pool,query } from './db.js';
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
    ({ name, price, category, img, description, prescription: false, contraindications: notes[img][0], sideEffects: notes[img][1] }))];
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

const notes={
  'nurofen.png':[
    'Для таблеток 200 мг основные ограничения включают аллергию на ибупрофен, активную язву или кровотечение ЖКТ, тяжёлую недостаточность сердца, почек или печени, беременность свыше 20 недель и возраст младше 6 лет. Перечень неполный.',
    'Возможны тошнота, изжога, боль в животе и аллергические реакции. Среди серьёзных осложнений — кровотечение ЖКТ.'
  ],
  'arbidol.png':[
    'Для капсул «Максимум» 200 мг — аллергия на составляющие препарата, возраст младше 12 лет, первые три месяца беременности и грудное вскармливание.',
    'В редких случаях возможны аллергические реакции.'
  ],
  'ascorbic.png':[
    'Для добавки с сахаром — непереносимость ингредиентов, диабет и другие нарушения обмена углеводов, беременность и грудное вскармливание.',
    'Избыток витамина C может вызвать диарею, спазмы в животе и тошноту.'
  ],
  'echinacea.png':[
    'Для сиропа «Биолит» — непереносимость ингредиентов, возраст младше 14 лет, беременность, лактация, нарушения обмена углеводов и прогрессирующие системные заболевания.',
    'Эхинацея может вызывать тошноту, боль в животе и аллергические реакции, иногда тяжёлые.'
  ]
};

const samples=[
  'Упаковка соответствует фотографии. Удобно, что видно требование рецепта.',
  'В каталоге легко найти нужную упаковку. Хотелось бы больше фотографий.',
  'В карточке хорошо видно цену и количество таблеток на фото.',
  'Было бы удобно увеличить изображение упаковки.',
  'Сразу видно, чем эта упаковка отличается от маленькой.',
  'Нашёл капли через подсказки в поиске. Они вынесены в отдельную карточку.',
  'Удобно сравнивать цену в каталоге. Хотелось бы видеть фото обратной стороны.',
  'В описании указано, что в составе есть сахар.',
  'На фото хорошо видны дозировка и количество капсул.',
  'Объём флакона видно на упаковке. Добавил бы фото состава.'
];

export async function enrich(){
  const db=await pool.connect();
  try{
    await db.query('BEGIN');
    const once=await db.query("INSERT INTO data_updates VALUES ('community-v1') ON CONFLICT DO NOTHING RETURNING name");
    if(once.rowCount){
      for(const [img,[contra,side]] of Object.entries(notes)){
        await db.query(`UPDATE products SET
          contraindications=CASE WHEN btrim(contraindications)='См. инструкцию.' THEN $2 ELSE contraindications END,
          side_effects=CASE WHEN btrim(side_effects)='См. инструкцию.' THEN $3 ELSE side_effects END WHERE img=$1`,[img,contra,side]);
      }
      const {rows:[demo]}=await db.query("SELECT id FROM users WHERE phone='79990000000' AND name='Демо Покупатель'");
      // Резервный технический автор без возможности входа по номеру.
      const owner=demo||(await db.query("INSERT INTO users(name,phone,hash) VALUES('Демо Покупатель','sample-author','disabled') RETURNING id")).rows[0];
      const {rows}=await db.query('SELECT id,img FROM products WHERE NOT archived');
      const images=[...products.map(p=>p.img),...extra.map(p=>p[3])];
      for(const {id,img} of rows){
        await db.query(`INSERT INTO reviews(user_id,product_id,stars,body,demo)
          SELECT $1,$2,$3,$4,true WHERE NOT EXISTS (SELECT 1 FROM reviews WHERE user_id=$1 AND product_id=$2)`,
          [owner.id,id,id%2?5:4,samples[images.indexOf(img)]||'Карточку легко найти по названию в каталоге.']);
      }
    }
    await db.query('COMMIT');
  }catch(e){await db.query('ROLLBACK');throw e}
  finally{db.release()}
}
