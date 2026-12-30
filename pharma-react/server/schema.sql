CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY, title TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES categories(id),
  name TEXT NOT NULL UNIQUE,
  price INTEGER NOT NULL CHECK (price > 0),
  img TEXT, prescription BOOLEAN NOT NULL DEFAULT false,
  description TEXT, contraindications TEXT, side_effects TEXT
);
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE,
  hash TEXT NOT NULL, token TEXT UNIQUE
);
CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'Оплачен'
);
CREATE TABLE IF NOT EXISTS order_items (
  order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  price INTEGER NOT NULL,
  PRIMARY KEY (order_id, product_id)
);

-- Новые поля добавляются без переинициализации существующего тома.
ALTER TABLE products ADD COLUMN IF NOT EXISTS stock integer NOT NULL DEFAULT 100 CHECK(stock >= 0);
ALTER TABLE products ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS comment text NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS reserved boolean NOT NULL DEFAULT false;

ALTER TABLE products ADD COLUMN IF NOT EXISTS photo bytea;
ALTER TABLE products ADD COLUMN IF NOT EXISTS photo_key uuid;
ALTER TABLE users ADD COLUMN IF NOT EXISTS nickname text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS photo bytea;
ALTER TABLE users ADD COLUMN IF NOT EXISTS photo_key uuid;
CREATE TABLE IF NOT EXISTS reviews (
  id serial PRIMARY KEY,
  product_id integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stars smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1500),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Только сервер может записать отзыв от имени администрации (без покупателя).
ALTER TABLE reviews ALTER COLUMN user_id DROP NOT NULL;
DROP INDEX IF EXISTS reviews_admin_product;
ALTER TABLE reviews DROP CONSTRAINT IF EXISTS reviews_product_id_user_id_key;

CREATE TABLE IF NOT EXISTS product_searches (
  product_id integer PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  hits bigint NOT NULL DEFAULT 1,
  last_hit timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE products ADD COLUMN IF NOT EXISTS discount_percent integer
  CHECK (discount_percent BETWEEN 1 AND 99);
ALTER TABLE products ADD COLUMN IF NOT EXISTS sale_price integer
  GENERATED ALWAYS AS (
    CASE WHEN discount_percent IS NOT NULL THEN
      GREATEST(1, (price::bigint * (100 - discount_percent) + 50) / 100)
    END
  ) STORED CHECK (sale_price < price);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS contact_phone text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS contact_email text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS last_four text CHECK(last_four ~ '^[0-9]{4}$');
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS pinned boolean NOT NULL DEFAULT false;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS demo boolean NOT NULL DEFAULT false;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS created_at timestamptz;
UPDATE reviews SET created_at=updated_at WHERE created_at IS NULL;
ALTER TABLE reviews ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS admin_up integer NOT NULL DEFAULT 0;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS admin_down integer NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS reactions(
 review_id integer REFERENCES reviews ON DELETE CASCADE,
 user_id integer REFERENCES users ON DELETE CASCADE,
 kind text CHECK (kind IN ('up','down')),
 PRIMARY KEY(review_id,user_id,kind)
);
CREATE TABLE IF NOT EXISTS favorites(
 user_id integer REFERENCES users ON DELETE CASCADE,
 product_id integer REFERENCES products ON DELETE CASCADE,
 PRIMARY KEY(user_id,product_id)
);
CREATE TABLE IF NOT EXISTS messages(
 id serial PRIMARY KEY,user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
 staff boolean NOT NULL,body text NOT NULL,created_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_thread ON messages(user_id,id);
CREATE TABLE IF NOT EXISTS notices(
 id serial PRIMARY KEY,user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
 product_id integer REFERENCES products ON DELETE CASCADE,
 body text NOT NULL,seen boolean DEFAULT false,created_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notices_by_owner ON notices(user_id,id);
CREATE OR REPLACE FUNCTION notify_sale() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT NEW.archived AND NEW.sale_price IS NOT NULL AND
    (OLD.archived OR OLD.sale_price IS NULL OR NEW.sale_price<OLD.sale_price OR NEW.discount_percent>OLD.discount_percent) THEN
   INSERT INTO notices(user_id,product_id,body)
   SELECT user_id,NEW.id,NEW.name||' — скидка '||NEW.discount_percent||'%, цена '||NEW.sale_price||' ₽'
   FROM favorites WHERE product_id=NEW.id;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER favorite_sale AFTER UPDATE OF discount_percent,price,archived ON products
FOR EACH ROW EXECUTE FUNCTION notify_sale();
CREATE TABLE IF NOT EXISTS data_updates (name text PRIMARY KEY);

CREATE TABLE IF NOT EXISTS cart_items (
  user_id integer REFERENCES users(id) ON DELETE CASCADE,
  product_id integer REFERENCES products(id) ON DELETE CASCADE,
  quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 99),
  PRIMARY KEY(user_id, product_id)
);

CREATE TABLE IF NOT EXISTS review_replies (
  id serial PRIMARY KEY,
  review_id integer NOT NULL REFERENCES reviews ON DELETE CASCADE,
  user_id integer REFERENCES users ON DELETE CASCADE,
  reply_to integer REFERENCES review_replies ON DELETE SET NULL,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS replies_thread ON review_replies(review_id,id);
CREATE INDEX IF NOT EXISTS reviews_product ON reviews(product_id);
UPDATE orders SET status='Собран' WHERE status='Подтверждён';
UPDATE users u SET phone='7'||substr(u.phone,2)
 WHERE u.phone ~ '^8[0-9]{10}$'
 AND NOT EXISTS (SELECT 1 FROM users x WHERE x.phone='7'||substr(u.phone,2));
