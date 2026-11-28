const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');
const {
  createDatabase,
  listExpenses,
  getDashboardSummary,
  createExpense,
  importExpenses,
  updateExpense,
  deleteExpense,
  deleteExpensesByMonth,
  updateSettings
} = require('./src/db');
const {
  CATEGORIES,
  PAYMENT_METHODS,
  CURRENCY_SYMBOL,
  MONTH_RE,
  validateExpensePayload,
  validateSettingsPayload
} = require('./src/validators');
const { parseExpenseCsv } = require('./src/csv-import');
const { parseBankStatement } = require('./src/bank-statement-import');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      raw += chunk;
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res, publicDir) {
  const reqUrl = new URL(req.url, 'http://localhost');
  let relPath = decodeURIComponent(reqUrl.pathname);
  if (relPath === '/') relPath = '/index.html';

  const safePath = path.normalize(path.join(publicDir, relPath));
  if (!safePath.startsWith(publicDir)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  fs.readFile(safePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        sendJson(res, 404, { error: 'Not found' });
      } else {
        sendJson(res, 500, { error: 'Failed to read static file' });
      }
      return;
    }

    const ext = path.extname(safePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(content);
  });
}

function createAppServer(options = {}) {
  const dbPath =
    options.dbPath || path.join(__dirname, 'data', 'expenses.db');
  const publicDir =
    options.publicDir || path.join(__dirname, 'public');
  const db = createDatabase(dbPath);

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url, 'http://localhost');
    const pathname = reqUrl.pathname;

    try {
      if (pathname === '/api/health' && req.method === 'GET') {
        sendJson(res, 200, {
          ok: true,
          currency: CURRENCY_SYMBOL,
          categories: CATEGORIES,
          paymentMethods: PAYMENT_METHODS
        });
        return;
      }

      if (pathname === '/api/summary' && req.method === 'GET') {
        const year = reqUrl.searchParams.get('year') || undefined;
        const month = reqUrl.searchParams.get('month') || undefined;
        const summary = getDashboardSummary(db, { year, month });
        sendJson(res, 200, summary);
        return;
      }

      if (pathname === '/api/settings' && req.method === 'PUT') {
        const body = await readJsonBody(req);
        const validation = validateSettingsPayload(body);
        if (!validation.valid) {
          sendJson(res, 400, { error: validation.error });
          return;
        }
        const updated = updateSettings(db, validation.data);
        sendJson(res, 200, updated);
        return;
      }

      if (pathname === '/api/expenses' && req.method === 'GET') {
        const filters = {
          category: reqUrl.searchParams.get('category') || '',
          paymentMethod: reqUrl.searchParams.get('paymentMethod') || '',
          month: reqUrl.searchParams.get('month') || '',
          year: reqUrl.searchParams.get('year') || '',
          startDate: reqUrl.searchParams.get('startDate') || '',
          endDate: reqUrl.searchParams.get('endDate') || '',
          search: reqUrl.searchParams.get('search') || '',
          sort: reqUrl.searchParams.get('sort') || 'date_desc'
        };
        const result = listExpenses(db, filters);
        sendJson(res, 200, result);
        return;
      }

      if (pathname === '/api/expenses' && req.method === 'DELETE') {
        const month = reqUrl.searchParams.get('month') || '';
        const monthNumber = Number(month.slice(5, 7));
        if (!MONTH_RE.test(month) || monthNumber < 1 || monthNumber > 12) {
          sendJson(res, 400, { error: 'Provide a valid month in YYYY-MM format.' });
          return;
        }
        const deleted = deleteExpensesByMonth(db, month);
        sendJson(res, 200, { deleted, month });
        return;
      }

      if (pathname === '/api/expenses' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const validation = validateExpensePayload(body);
        if (!validation.valid) {
          sendJson(res, 400, { error: validation.errors.join(' '), errors: validation.errors });
          return;
        }
        const created = createExpense(db, validation.data);
        sendJson(res, 201, created);
        return;
      }

      if (pathname === '/api/expenses/import' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const parsed = parseExpenseCsv(body.csv);
        if (!parsed.valid) {
          sendJson(res, 400, {
            error: parsed.error,
            ...(parsed.errors ? { errors: parsed.errors } : {})
          });
          return;
        }
        const imported = importExpenses(db, parsed.data);
        sendJson(res, 201, { imported });
        return;
      }

      if (pathname === '/api/expenses/import-bank-statement' && req.method === 'POST') {
        const body = await readJsonBody(req, 12 * 1024 * 1024);
        const parsed = await parseBankStatement(body);
        if (!parsed.valid) {
          sendJson(res, 400, {
            error: parsed.error,
            ...(parsed.errors ? { errors: parsed.errors } : {})
          });
          return;
        }
        const imported = importExpenses(db, parsed.data);
        sendJson(res, 201, {
          imported,
          totalDebitAmount: parsed.totalDebitAmount,
          ignoredRows: parsed.ignoredRows
        });
        return;
      }

      const idMatch = pathname.match(/^\/api\/expenses\/(\d+)$/);
      if (idMatch) {
        const id = Number(idMatch[1]);
        if (req.method === 'PUT') {
          const body = await readJsonBody(req);
          const validation = validateExpensePayload(body);
          if (!validation.valid) {
            sendJson(res, 400, { error: validation.errors.join(' '), errors: validation.errors });
            return;
          }
          const updated = updateExpense(db, id, validation.data);
          if (!updated) {
            sendJson(res, 404, { error: 'Expense not found.' });
            return;
          }
          sendJson(res, 200, updated);
          return;
        }

        if (req.method === 'DELETE') {
          const deleted = deleteExpense(db, id);
          if (!deleted) {
            sendJson(res, 404, { error: 'Expense not found.' });
            return;
          }
          sendJson(res, 200, { deleted: true, id });
          return;
        }
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'API route not found.' });
        return;
      }

      if (req.method === 'GET') {
        serveStatic(req, res, publicDir);
        return;
      }

      sendJson(res, 405, { error: 'Method not allowed.' });
    } catch (err) {
      if (err.message === 'Invalid JSON' || err.message === 'Payload too large') {
        sendJson(res, 400, { error: err.message });
        return;
      }
      console.error('Server error:', err);
      sendJson(res, 500, { error: 'Internal server error.' });
    }
  });

  server.db = db;
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3456;
  const server = createAppServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`Money Tracker running at http://127.0.0.1:${port}`);
  });
}

module.exports = { createAppServer };
