const { isValidDateString, validateExpensePayload } = require('./validators');

function parseCsvRows(csv) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let afterQuote = false;

  for (let i = 0; i < csv.length; i += 1) {
    const char = csv[i];

    if (inQuotes) {
      if (char === '"') {
        if (csv[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
          afterQuote = true;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (afterQuote) {
      if (char === ',') {
        row.push(field);
        field = '';
        afterQuote = false;
      } else if (char === '\n' || char === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        afterQuote = false;
        if (char === '\r' && csv[i + 1] === '\n') i += 1;
      } else if (!/\s/.test(char)) {
        return { valid: false, error: 'CSV contains an invalid quoted field.' };
      }
      continue;
    }

    if (char === '"') {
      if (field.length > 0) {
        return { valid: false, error: 'CSV contains an invalid quoted field.' };
      }
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      if (char === '\r' && csv[i + 1] === '\n') i += 1;
    } else {
      field += char;
    }
  }

  if (inQuotes) {
    return { valid: false, error: 'CSV contains an unclosed quoted field.' };
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return { valid: true, rows: rows.filter((record) => record.some((value) => value.trim())) };
}

function normalizeHeader(value) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseExpenseDate(value) {
  const date = value.trim();
  if (isValidDateString(date)) return date;

  const localized = date.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})$/);
  if (!localized) return date;

  const [, day, month, year] = localized;
  const isoDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  return isValidDateString(isoDate) ? isoDate : date;
}

function parseExpenseCsv(csv) {
  if (typeof csv !== 'string' || !csv.trim()) {
    return { valid: false, error: 'Choose a non-empty CSV file to import.' };
  }

  const parsed = parseCsvRows(csv.replace(/^\uFEFF/, ''));
  if (!parsed.valid) return parsed;
  if (parsed.rows.length < 2) {
    return { valid: false, error: 'CSV must contain a header row and at least one expense.' };
  }

  const headers = parsed.rows[0].map(normalizeHeader);
  const findColumn = (names) => headers.findIndex((header) => names.includes(header));
  const columns = {
    date: findColumn(['date', 'expensedate']),
    category: findColumn(['category']),
    paymentMethod: findColumn(['paymentmode', 'paymentmethod']),
    description: findColumn(['description', 'details', 'note']),
    amount: findColumn(['amount', 'amountinr'])
  };
  if (columns.date < 0 || columns.category < 0 || columns.description < 0 || columns.amount < 0) {
    return {
      valid: false,
      error: 'CSV must include Date, Category, Description, and Amount columns.'
    };
  }

  const expenses = [];
  const errors = [];
  const dataRows = parsed.rows.slice(1);
  if (dataRows.length > 5000) {
    return { valid: false, error: 'A CSV import can contain at most 5,000 expenses.' };
  }

  dataRows.forEach((record, index) => {
    if (!record.some((value) => value.trim())) return;
    const amountText = (record[columns.amount] || '').trim().replace(/[₹,\s]/g, '');
    const amount = /^\d+(?:\.\d{1,2})?$/.test(amountText) ? Number(amountText) : NaN;
    const validation = validateExpensePayload({
      amount,
      category: record[columns.category] || '',
      date: parseExpenseDate(record[columns.date] || ''),
      description: record[columns.description] || '',
      paymentMethod: columns.paymentMethod < 0 ? 'UPI' : record[columns.paymentMethod] || ''
    });

    if (!validation.valid) {
      errors.push(`Row ${index + 2}: ${validation.errors.join(' ')}`);
    } else {
      expenses.push(validation.data);
    }
  });

  if (errors.length) {
    return { valid: false, error: 'CSV contains invalid expense rows.', errors: errors.slice(0, 20) };
  }
  if (!expenses.length) {
    return { valid: false, error: 'CSV does not contain any expense rows.' };
  }

  return { valid: true, data: expenses };
}

module.exports = { parseCsvRows, parseExpenseCsv, parseExpenseDate };
