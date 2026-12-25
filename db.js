import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabaseSync('cashier.db');

// Money is stored as whole centavos.
export const initDb = () =>
  db.execSync(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      barcode TEXT UNIQUE,
      name TEXT NOT NULL,
      price INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date INTEGER NOT NULL,
      total INTEGER NOT NULL,
      cash INTEGER NOT NULL,
      change_due INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sale_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      price INTEGER NOT NULL,
      quantity INTEGER NOT NULL
    );
  `);

export const searchProducts = (text = '') =>
  db.getAllSync(
    'SELECT * FROM products WHERE name LIKE ? OR barcode LIKE ? ORDER BY name',
    [`%${text}%`, `%${text}%`]
  );

export const saveProduct = ({ id, barcode, name, price }) => {
  const values = [barcode || null, name, price];
  return id
    ? db.runSync('UPDATE products SET barcode = ?, name = ?, price = ? WHERE id = ?', [...values, id])
    : db.runSync('INSERT INTO products (barcode, name, price) VALUES (?, ?, ?)', values);
};

export const deleteProduct = (id) => db.runSync('DELETE FROM products WHERE id = ?', [id]);
