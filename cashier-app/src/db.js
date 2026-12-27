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
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    INSERT OR IGNORE INTO app_settings (key, value) VALUES ('sales_retention_days', '30');
  `);

export const searchProducts = (text = '') =>
  db.getAllSync(
    'SELECT * FROM products WHERE name LIKE ? OR barcode LIKE ? ORDER BY name',
    [`%${text}%`, `%${text}%`]
  );

const barcodeCandidates = (value) => {
  const barcode = String(value ?? '').replace(/\s/g, '');
  const candidates = [barcode];
  if (/^\d{12}$/.test(barcode)) candidates.push(`0${barcode}`);
  else if (/^0\d{12}$/.test(barcode)) candidates.push(barcode.slice(1));
  else candidates.push(barcode);
  return candidates;
};

export const findByBarcode = (barcode) => {
  const [first, second] = barcodeCandidates(barcode);
  const product = db.getFirstSync(
    `SELECT * FROM products
     WHERE REPLACE(TRIM(barcode), ' ', '') = ? OR REPLACE(TRIM(barcode), ' ', '') = ?`,
    [first, second]
  );
  console.log('[barcode] lookup:', {
    scanned: String(barcode ?? ''),
    candidates: [first, second],
    matched: product?.barcode ?? null,
  });
  return product;
};

export const saveProduct = ({ id, barcode, name, price }) => {
  const barcodeText = String(barcode ?? '').trim();
  const values = [barcodeText || null, name, price];
  const result = id
    ? db.runSync('UPDATE products SET barcode = ?, name = ?, price = ? WHERE id = ?', [...values, id])
    : db.runSync('INSERT INTO products (barcode, name, price) VALUES (?, ?, ?)', values);
  console.log('[barcode] saved:', barcodeText);
  return result;
};

export const deleteProduct = (id) => db.runSync('DELETE FROM products WHERE id = ?', [id]);

export const getSales = () =>
  db.getAllSync('SELECT id, date, total, cash, change_due FROM sales ORDER BY date DESC');

export const getSaleItems = (saleId) =>
  db.getAllSync(
    'SELECT id, product_id, name, price, quantity FROM sale_items WHERE sale_id = ? ORDER BY id',
    [saleId]
  );

export const deleteSale = (id) => db.runSync('DELETE FROM sales WHERE id = ?', [id]);

export const getSalesRetentionDays = () => {
  const { value } = db.getFirstSync(
    'SELECT value FROM app_settings WHERE key = ?',
    ['sales_retention_days']
  );
  return value === 'forever' ? value : Number(value);
};

export const setSalesRetentionDays = (days) => {
  if (![7, 30, 90, 'forever'].includes(days)) {
    throw new RangeError('Sales retention must be 7, 30, 90, or forever.');
  }
  return db.runSync(
    'UPDATE app_settings SET value = ? WHERE key = ?',
    [String(days), 'sales_retention_days']
  );
};

export const pruneExpiredSales = () => {
  const days = getSalesRetentionDays();
  if (days === 'forever') return 0;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return db.runSync('DELETE FROM sales WHERE date < ?', [cutoff]).changes;
};

export const saveSale = (cart, total, cash) =>
  db.withTransactionSync(() => {
    const { lastInsertRowId } = db.runSync(
      'INSERT INTO sales (date, total, cash, change_due) VALUES (?, ?, ?, ?)',
      [Date.now(), total, cash, cash - total]
    );
    cart.forEach((i) =>
      db.runSync(
        `INSERT INTO sale_items (sale_id, product_id, name, price, quantity)
         VALUES (?, (SELECT id FROM products WHERE id = ?), ?, ?, ?)`,
        [lastInsertRowId, i.id, i.name, i.price, i.quantity]
      )
    );
  });