const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const ExcelJS = require('exceljs');
const { createAppServer } = require('../server');
const { getCurrentMonthKey } = require('../src/db');

function request(port, method, path, body) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: payload
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload)
            }
          : {}
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            body: raw ? JSON.parse(raw) : null
          });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function makePdfStatementBase64(rows) {
  let content = 'BT /F1 10 Tf\n';
  const columnPositions = [40, 160, 390, 490];
  rows.forEach((row, rowIndex) => {
    row.forEach((value, columnIndex) => {
      if (!value) return;
      const escaped = value.replace(/[()\\]/g, '\\$&');
      content += `1 0 0 1 ${columnPositions[columnIndex]} ${750 - rowIndex * 20} Tm (${escaped}) Tj\n`;
    });
  });
  content += 'ET';

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, 'binary').toString('base64');
}

test('Money Tracker INR CRUD, 1-year history, and category/date filtering', async (t) => {
  const server = createAppServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  t.after(() => {
    server.close();
    server.db.close();
  });

  const currentMonth = getCurrentMonthKey();

  // 1. Summary loads INR currency, current month breakdown, and 12-month yearly history
  const initialSummary = await request(port, 'GET', '/api/summary');
  assert.equal(initialSummary.status, 200);
  assert.equal(initialSummary.body.currency, '₹');
  assert.equal(initialSummary.body.settings.currency, '₹');
  assert.equal(initialSummary.body.currentMonth, currentMonth);
  assert.equal(initialSummary.body.yearlyMonthlyHistory.length, 12);
  assert.ok(initialSummary.body.rollingYearTotal > 0);
  assert.ok(initialSummary.body.currentMonthTotal > 0);

  // 2. Create a new expense in ₹ with payment mode
  const created = await request(port, 'POST', '/api/expenses', {
    amount: 450,
    category: 'Groceries',
    paymentMethod: 'UPI',
    date: `${currentMonth}-15`,
    description: 'Organic market vegetables'
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.amount, 450);
  assert.equal(created.body.category, 'Groceries');
  assert.equal(created.body.paymentMethod, 'UPI');

  // 3. Edit the expense
  const updated = await request(port, 'PUT', `/api/expenses/${created.body.id}`, {
    amount: 520,
    category: 'Dining & Coffee',
    paymentMethod: 'Card',
    date: `${currentMonth}-16`,
    description: 'Updated dinner entry'
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.amount, 520);
  assert.equal(updated.body.category, 'Dining & Coffee');
  assert.equal(updated.body.paymentMethod, 'Card');

  // 4. Filter by category, mode, and date
  const filtered = await request(
    port,
    'GET',
    `/api/expenses?category=${encodeURIComponent('Dining & Coffee')}&paymentMethod=Card&startDate=${currentMonth}-16&endDate=${currentMonth}-16`
  );
  assert.equal(filtered.status, 200);
  assert.ok(filtered.body.expenses.some((e) => e.id === created.body.id));
  assert.ok(filtered.body.expenses.every((e) => e.category === 'Dining & Coffee'));

  // 5. Validation rejects invalid payload
  const invalid = await request(port, 'POST', '/api/expenses', {
    amount: -10,
    category: 'InvalidCat',
    date: 'not-a-date',
    description: ''
  });
  assert.equal(invalid.status, 400);

  // 6. Delete the expense
  const removed = await request(port, 'DELETE', `/api/expenses/${created.body.id}`);
  assert.equal(removed.status, 200);
  assert.equal(removed.body.deleted, true);

  // 7. Update monthly budget (currency remains ₹ only)
  const settings = await request(port, 'PUT', '/api/settings', {
    monthlyBudget: 42000
  });
  assert.equal(settings.status, 200);
  assert.equal(settings.body.currency, '₹');
  assert.equal(settings.body.monthlyBudget, 42000);
});

test("deleting a month removes only that month's expenses", async (t) => {
  const server = createAppServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  t.after(() => {
    server.close();
    server.db.close();
  });

  for (const [date, description] of [
    ['2098-02-01', 'February rent'],
    ['2098-02-28', 'February groceries'],
    ['2098-03-01', 'March coffee']
  ]) {
    const created = await request(port, 'POST', '/api/expenses', {
      amount: 25,
      category: 'Other',
      date,
      description
    });
    assert.equal(created.status, 201);
  }

  const deleted = await request(port, 'DELETE', '/api/expenses?month=2098-02');
  assert.equal(deleted.status, 200);
  assert.equal(deleted.body.month, '2098-02');
  assert.equal(deleted.body.deleted, 2);

  const february = await request(port, 'GET', '/api/expenses?month=2098-02');
  assert.equal(february.body.count, 0);
  const march = await request(port, 'GET', '/api/expenses?month=2098-03');
  assert.equal(march.body.count, 1);
  assert.equal(march.body.expenses[0].description, 'March coffee');

  const invalidMonth = await request(port, 'DELETE', '/api/expenses?month=2098-13');
  assert.equal(invalidMonth.status, 400);
});

test('CSV import adds validated expenses atomically', async (t) => {
  const server = createAppServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  t.after(() => {
    server.close();
    server.db.close();
  });

  const csv = [
    'Date,Category,Payment Mode,Description,Amount (INR)',
    '2026-10-12,Groceries,UPI,"Market, vegetables",1250.50',
    '13/10/2026,Dining & Coffee,Cash,Lunch,₹250'
  ].join('\n');
  const imported = await request(port, 'POST', '/api/expenses/import', { csv });
  assert.equal(imported.status, 201);
  assert.equal(imported.body.imported, 2);

  const listed = await request(port, 'GET', '/api/expenses?startDate=2026-10-12&endDate=2026-10-13');
  assert.equal(listed.status, 200);
  assert.deepEqual(
    listed.body.expenses.map(({ date, amount, description }) => ({ date, amount, description })),
    [
      { date: '2026-10-13', amount: 250, description: 'Lunch' },
      { date: '2026-10-12', amount: 1250.5, description: 'Market, vegetables' }
    ]
  );

  const selectedMonth = await request(port, 'GET', '/api/summary?year=2026&month=2026-10');
  assert.equal(selectedMonth.status, 200);
  assert.equal(selectedMonth.body.selectedMonth, '2026-10');
  const expectedOctober = server.db
    .prepare("SELECT ROUND(SUM(amount), 2) AS total, COUNT(*) AS count FROM expenses WHERE substr(date, 1, 7) = ?")
    .get('2026-10');
  assert.equal(selectedMonth.body.selectedMonthTotal, expectedOctober.total);
  assert.equal(selectedMonth.body.selectedMonthCount, expectedOctober.count);
  assert.ok(
    selectedMonth.body.selectedMonthBreakdown.some(
      (item) => item.category === 'Groceries' && item.total >= 1250.5
    )
  );

  const beforeInvalidImport = server.db.prepare('SELECT COUNT(*) AS count FROM expenses').get().count;
  const invalid = await request(port, 'POST', '/api/expenses/import', {
    csv: 'Date,Category,Description,Amount\n2026-10-14,Groceries,Valid,10\ninvalid,Other,Bad row,-1'
  });
  assert.equal(invalid.status, 400);
  assert.match(invalid.body.errors[0], /Row 3:/);
  assert.equal(server.db.prepare('SELECT COUNT(*) AS count FROM expenses').get().count, beforeInvalidImport);
});

test('bank statement imports debit rows from CSV and Excel and infers categories', async (t) => {
  const server = createAppServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  t.after(() => {
    server.close();
    server.db.close();
  });

  const csv = [
    'Date,Narration,Withdrawal,Deposit,Balance',
    '2026-03-05,UPI BigBasket groceries,1250.00,,5000',
    '2026-03-06,Netflix subscription,799.00,,4201',
    '2026-03-07,Salary credit,,50000,54201'
  ].join('\n');
  const csvImport = await request(port, 'POST', '/api/expenses/import-bank-statement', { csv });
  assert.equal(csvImport.status, 201);
  assert.equal(csvImport.body.imported, 2);
  assert.equal(csvImport.body.totalDebitAmount, 2049);
  assert.equal(csvImport.body.ignoredRows, 1);

  const grocery = await request(port, 'GET', '/api/expenses?search=BigBasket');
  assert.ok(grocery.body.expenses.some((expense) => expense.category === 'Groceries'));
  const subscription = await request(port, 'GET', '/api/expenses?search=Netflix');
  assert.ok(subscription.body.expenses.some((expense) => expense.category === 'Entertainment'));

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Transactions');
  worksheet.addRows([
    ['Transaction Date', 'Particulars', 'Debit Amount', 'Credit Amount'],
    ['2026-07-14', 'Amazon shopping', '1899.00', ''],
    ['2026-07-15', 'Salary credit', '', '50000']
  ]);
  const xlsx = Buffer.from(await workbook.xlsx.writeBuffer()).toString('base64');
  const excelImport = await request(port, 'POST', '/api/expenses/import-bank-statement', { xlsx });
  assert.equal(excelImport.status, 201);
  assert.equal(excelImport.body.imported, 1);
  assert.equal(excelImport.body.totalDebitAmount, 1899);
  assert.equal(excelImport.body.ignoredRows, 1);

  const shopping = await request(port, 'GET', '/api/expenses?search=Amazon');
  assert.ok(shopping.body.expenses.some((expense) => expense.category === 'Shopping'));

  const pdf = makePdfStatementBase64([
    ['Date', 'Narration', 'Withdrawal', 'Deposit'],
    ['2026-08-03', 'UPI Swiggy food', '450.00', ''],
    ['2026-08-04', 'Amazon shopping', '1899.00', ''],
    ['2026-08-05', 'Salary credit', '', '50000.00']
  ]);
  const pdfImport = await request(port, 'POST', '/api/expenses/import-bank-statement', { pdf });
  assert.equal(pdfImport.status, 201);
  assert.equal(pdfImport.body.imported, 2);
  assert.equal(pdfImport.body.totalDebitAmount, 2349);
  assert.equal(pdfImport.body.ignoredRows, 1);

  const pdfExpenses = await request(port, 'GET', '/api/expenses?startDate=2026-08-03&endDate=2026-08-05');
  assert.deepEqual(
    pdfExpenses.body.expenses.map(({ description, amount }) => ({ description, amount })),
    [
      { description: 'Amazon shopping', amount: 1899 },
      { description: 'UPI Swiggy food', amount: 450 }
    ]
  );
});
