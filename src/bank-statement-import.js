const ExcelJS = require('exceljs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { validateExpensePayload } = require('./validators');
const { parseCsvRows, parseExpenseDate } = require('./csv-import');

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_ROWS = 5000;
const PDF_COLUMN_GAP = 8;
const PDFJS_STANDARD_FONT_DATA_URL = pathToFileURL(
  `${path.resolve(
    path.dirname(require.resolve('pdfjs-dist/legacy/build/pdf.mjs')),
    '..',
    '..',
    'standard_fonts'
  )}${path.sep}`
).href;

function normalizeHeader(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findHeader(rows) {
  const dateHeaders = ['date', 'transactiondate', 'valuedate', 'txndate', 'postdate'];
  const descriptionHeaders = [
    'description',
    'narration',
    'particulars',
    'transactiondetails',
    'transactiondescription',
    'remarks',
    'merchant',
    'payee'
  ];
  const debitHeaders = [
    'debit',
    'debitamount',
    'debitinr',
    'withdrawal',
    'withdrawals',
    'withdrawalamount',
    'withdrawaldr',
    'amountdebited',
    'amountdr'
  ];
  const amountHeaders = ['amount', 'amountinr', 'transactionamount', 'txnamount'];
  const directionHeaders = ['type', 'transactiontype', 'drcr', 'debitcredit', 'transactiondrcr'];

  for (let rowIndex = 0; rowIndex < Math.min(rows.length, 50); rowIndex += 1) {
    const headers = rows[rowIndex].map(normalizeHeader);
    const findColumn = (names) => headers.findIndex((header) => names.includes(header));
    const columns = {
      date: findColumn(dateHeaders),
      description: findColumn(descriptionHeaders),
      debit: findColumn(debitHeaders),
      amount: findColumn(amountHeaders),
      direction: findColumn(directionHeaders)
    };

    if (
      columns.date >= 0 &&
      columns.description >= 0 &&
      (columns.debit >= 0 || (columns.amount >= 0 && columns.direction >= 0))
    ) {
      return { rowIndex, columns };
    }
  }
  return null;
}

function parseAmount(value) {
  const text = String(value || '').trim();
  if (!text || /^[-–—]$/.test(text)) return { empty: true };

  const suffix = text.match(/\b(DR|CR)\s*$/i);
  const normalized = text
    .replace(/\b(?:INR|DR|CR)\b/gi, '')
    .replace(/[₹,\s]/g, '');
  if (!/^[+-]?\d+(?:\.\d{1,2})?$/.test(normalized)) {
    return { valid: false };
  }

  const amount = Math.abs(Number(normalized));
  return { valid: true, amount, suffix: suffix ? suffix[1].toUpperCase() : '' };
}

function isDebit(value) {
  const direction = normalizeHeader(value);
  return ['d', 'dr', 'debit', 'withdrawal', 'withdraw', 'withdrawn', 'outgoing'].includes(direction);
}

function inferCategory(description) {
  const text = description.toLowerCase();
  if (/grocery|groceries|supermarket|vegetable|bigbasket|zepto|provision/.test(text)) {
    return 'Groceries';
  }
  if (/restaurant|cafe|coffee|swiggy|zomato|dining|lunch|dinner|bakery|food/.test(text)) {
    return 'Dining & Coffee';
  }
  if (/rent|electric|utility|water bill|broadband|internet|maintenance|gas bill/.test(text)) {
    return 'Housing & Utilities';
  }
  if (/uber|ola|metro|fuel|petrol|diesel|cab|taxi|parking|toll|bus|train|irctc|rapido/.test(text)) {
    return 'Transport';
  }
  if (/pharmacy|medical|hospital|clinic|doctor|health|wellness|apollo pharmacy/.test(text)) {
    return 'Health & Wellness';
  }
  if (/game|gaming|steam|playstation|xbox|movie|cinema|netflix|spotify|entertainment/.test(text)) {
    return 'Entertainment';
  }
  if (/amazon|flipkart|myntra|shopping|retail|store/.test(text)) {
    return 'Shopping';
  }
  return 'Other';
}

function inferPaymentMethod(description) {
  if (/\bupi\b/i.test(description)) return 'UPI';
  if (/\bpos\b|\bcard\b|\bvisa\b|\bmastercard\b/i.test(description)) return 'Card';
  if (/\batm\b/i.test(description)) return 'Cash';
  return 'Bank Transfer';
}

function parseBankStatementRows(rows) {
  const header = findHeader(rows);
  if (!header) {
    return {
      valid: false,
      error: 'Could not find transaction date, description, and debit amount columns.'
    };
  }

  const dataRows = rows.slice(header.rowIndex + 1);
  if (dataRows.length > MAX_ROWS) {
    return { valid: false, error: 'A bank statement can contain at most 5,000 rows.' };
  }

  const expenses = [];
  const errors = [];
  let ignoredRows = 0;
  const { columns } = header;

  dataRows.forEach((row, index) => {
    const rawAmount = row[columns.debit >= 0 ? columns.debit : columns.amount];
    if (columns.debit < 0 && !isDebit(row[columns.direction])) {
      ignoredRows += 1;
      return;
    }

    const parsedAmount = parseAmount(rawAmount);
    if (parsedAmount.empty) {
      ignoredRows += 1;
      return;
    }
    if (!parsedAmount.valid) {
      errors.push(`Row ${header.rowIndex + index + 2}: debit amount is invalid.`);
      return;
    }
    if (parsedAmount.suffix === 'CR' || parsedAmount.amount === 0) {
      ignoredRows += 1;
      return;
    }

    const date = parseExpenseDate(String(row[columns.date] || ''));
    const rawDescription = String(row[columns.description] || '').trim();
    const description = rawDescription || 'Bank debit transaction';
    const validation = validateExpensePayload({
      amount: parsedAmount.amount,
      category: inferCategory(description),
      paymentMethod: inferPaymentMethod(description),
      date,
      description
    });

    if (!validation.valid) {
      errors.push(`Row ${header.rowIndex + index + 2}: ${validation.errors.join(' ')}`);
      return;
    }
    expenses.push(validation.data);
  });

  if (errors.length) {
    return {
      valid: false,
      error: 'Bank statement contains invalid debit transactions.',
      errors: errors.slice(0, 20)
    };
  }
  if (!expenses.length) {
    return { valid: false, error: 'No debit transactions were found in the bank statement.' };
  }

  const totalDebitAmount =
    Math.round(expenses.reduce((total, expense) => total + expense.amount, 0) * 100) / 100;
  return {
    valid: true,
    data: expenses,
    totalDebitAmount,
    ignoredRows
  };
}

function cellToText(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value !== 'object') return String(value);
  if (Array.isArray(value.richText)) {
    return value.richText.map((part) => part.text || '').join('');
  }
  if (value.text !== undefined) return String(value.text);
  if (value.result !== undefined) return cellToText(value.result);
  return '';
}

function getPdfLineSegments(items) {
  const segments = [];
  let segment = null;
  let previousItem = null;

  items.sort((a, b) => a.x - b.x);
  for (const item of items) {
    const text = item.text.trim();
    if (!text) {
      if (item.width >= PDF_COLUMN_GAP) {
        segment = null;
        previousItem = null;
      } else if (segment) {
        segment.text += ' ';
        previousItem = item;
      }
      continue;
    }

    const gap = previousItem
      ? item.x - (previousItem.x + previousItem.width)
      : 0;
    if (segment && gap > PDF_COLUMN_GAP) segment = null;
    if (!segment) {
      segment = { x: item.x, end: item.x + item.width, text };
      segments.push(segment);
    } else {
      segment.text += text;
      segment.end = item.x + item.width;
    }
    previousItem = item;
  }

  return segments.map(({ x, end, text }) => ({
    x,
    width: end - x,
    text: text.trim()
  }));
}

function getPdfPageLines(items) {
  const textItems = items
    .filter((item) => typeof item.str === 'string' && Array.isArray(item.transform))
    .map((item) => ({
      text: item.str,
      x: item.transform[4],
      y: item.transform[5],
      width: item.width
    }))
    .sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];

  for (const item of textItems) {
    let line = lines[lines.length - 1];
    if (!line || Math.abs(line.y - item.y) > 2) {
      line = { y: item.y, items: [] };
      lines.push(line);
    }
    line.items.push(item);
  }

  return lines
    .map((line) => getPdfLineSegments(line.items))
    .filter((segments) => segments.length);
}

function mapPdfLineToCells(segments, headerSegments, columnCount) {
  const centers = headerSegments.map((segment) => segment.x + segment.width / 2);
  const cells = Array(columnCount).fill('');

  for (const segment of segments) {
    const center = segment.x + segment.width / 2;
    let column = 0;
    while (
      column < centers.length - 1 &&
      center > (centers[column] + centers[column + 1]) / 2
    ) {
      column += 1;
    }
    cells[column] = cells[column]
      ? `${cells[column]} ${segment.text}`
      : segment.text;
  }

  return cells;
}

async function parsePdfStatement(buffer) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    standardFontDataUrl: PDFJS_STANDARD_FONT_DATA_URL,
    useSystemFonts: true
  });

  try {
    const document = await loadingTask.promise;
    const lines = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      lines.push(...getPdfPageLines(content.items));
    }

    const headerIndex = lines.findIndex((line) =>
      findHeader([line.map((segment) => segment.text)])
    );
    if (headerIndex < 0) {
      return {
        valid: false,
        error: 'Could not find transaction date, description, and debit columns in the PDF.'
      };
    }

    const headerSegments = lines[headerIndex];
    const headerCells = headerSegments.map((segment) => segment.text);
    const rows = [headerCells];

    for (const line of lines.slice(headerIndex + 1)) {
      const cells = mapPdfLineToCells(line, headerSegments, headerCells.length);
      if (findHeader([cells])) continue;
      rows.push(cells);
    }

    return parseBankStatementRows(rows);
  } finally {
    await loadingTask.destroy();
  }
}

async function parseBankStatement(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Request body must be a JSON object.' };
  }

  let rows;

  if (typeof body.csv === 'string') {
    const parsed = parseCsvRows(body.csv.replace(/^\uFEFF/, ''));
    if (!parsed.valid) return parsed;
    rows = parsed.rows;
  } else if (typeof body.xlsx === 'string') {
    if (
      body.xlsx.length > Math.ceil((MAX_FILE_BYTES * 4) / 3) ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(body.xlsx)
    ) {
      return { valid: false, error: 'Choose a valid Excel bank statement smaller than 8 MB.' };
    }

    const buffer = Buffer.from(body.xlsx, 'base64');
    if (!buffer.length || buffer.length > MAX_FILE_BYTES) {
      return { valid: false, error: 'Choose an Excel bank statement smaller than 8 MB.' };
    }

    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(buffer);
    } catch (error) {
      return { valid: false, error: `Could not read the Excel file: ${error.message}` };
    }
    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      return { valid: false, error: 'The Excel file does not contain a worksheet.' };
    }
    rows = [];
    worksheet.eachRow({ includeEmpty: false }, (row) => {
      rows.push(row.values.slice(1).map(cellToText));
    });
  } else if (typeof body.pdf === 'string') {
    if (
      body.pdf.length > Math.ceil((MAX_FILE_BYTES * 4) / 3) ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(body.pdf)
    ) {
      return { valid: false, error: 'Choose a valid PDF bank statement smaller than 8 MB.' };
    }

    const buffer = Buffer.from(body.pdf, 'base64');
    if (
      !buffer.length ||
      buffer.length > MAX_FILE_BYTES ||
      !buffer.subarray(0, 1024).includes(Buffer.from('%PDF-'))
    ) {
      return { valid: false, error: 'Choose a valid PDF bank statement smaller than 8 MB.' };
    }

    try {
      return await parsePdfStatement(buffer);
    } catch (error) {
      return { valid: false, error: `Could not read the PDF file: ${error.message}` };
    }
  } else {
    return { valid: false, error: 'Provide a bank statement as CSV, Excel (.xlsx), or PDF.' };
  }

  return parseBankStatementRows(rows);
}

module.exports = { parseBankStatement };
