export const parseCsv = (text) => {
  const source = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let afterQuote = false;

  const finishRow = () => {
    row.push(field);
    rows.push(row);
    row = [];
    field = '';
  };

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (inQuotes) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
          afterQuote = true;
        }
      } else {
        field += character;
      }
    } else if (afterQuote) {
      if (character === ',') {
        row.push(field);
        field = '';
        afterQuote = false;
      } else if (character === '\r' || character === '\n') {
        finishRow();
        afterQuote = false;
        if (character === '\r' && source[index + 1] === '\n') index += 1;
      } else {
        throw new Error('Unexpected character after a quoted CSV field.');
      }
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\r' || character === '\n') {
      finishRow();
      if (character === '\r' && source[index + 1] === '\n') index += 1;
    } else if (character === '"') {
      if (field.length > 0) throw new Error('Unexpected quote in an unquoted CSV field.');
      inQuotes = true;
    } else {
      field += character;
    }
  }

  if (inQuotes) throw new Error('CSV contains an unclosed quoted field.');
  if (field.length > 0 || row.length > 0 || afterQuote) finishRow();
  return rows;
};

export const stringifyCsv = (rows) =>
  `\uFEFF${rows
    .map((row) =>
      row
        .map((value) => {
          const text = String(value ?? '');
          return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(',')
    )
    .join('\r\n')}\r\n`;

export const parseProductsCsv = (text) => {
  const rows = parseCsv(text).filter((row) => row.some((cell) => cell.trim()));
  if (rows.length === 0) throw new Error('The selected CSV is empty.');

  const headers = rows.shift().map((header) => header.trim().toLowerCase());
  const nameIndex = headers.indexOf('name');
  const priceIndex = headers.indexOf('price');
  const barcodeIndex = headers.indexOf('barcode');
  if (nameIndex < 0 || priceIndex < 0) {
    throw new Error('The CSV must have name and price columns.');
  }

  let skipped = 0;
  const products = [];
  rows.forEach((row) => {
    const name = (row[nameIndex] ?? '').trim();
    const barcode = barcodeIndex < 0 ? '' : (row[barcodeIndex] ?? '').trim();
    const price = parsePesos(row[priceIndex] ?? '');
    if (!name || price === null) {
      skipped += 1;
      return;
    }
    products.push({ barcode: barcode || null, name, price });
  });
  return { products, skipped };
};

const parsePesos = (value) => {
  const text = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  const centavos = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(centavos) ? centavos : null;
};
