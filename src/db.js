const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const {
  CATEGORIES,
  PAYMENT_METHODS,
  CURRENCY_SYMBOL,
  MONTH_RE,
  YEAR_RE,
  isValidDateString
} = require('./validators');

function getTodayDateString(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentMonthKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function getPreviousMonthKey(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  const prev = new Date(y, m - 2, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
}

function createDatabase(dbPath) {
  const dir = path.dirname(dbPath);
  if (dbPath !== ':memory:' && !fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount REAL NOT NULL CHECK (amount > 0),
      category TEXT NOT NULL,
      date TEXT NOT NULL,
      description TEXT NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'UPI',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
    CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Safe migration if upgrading an older DB file without payment_method column
  const columns = db.prepare('PRAGMA table_info(expenses)').all();
  if (!columns.some((col) => col.name === 'payment_method')) {
    db.exec("ALTER TABLE expenses ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'UPI'");
  }

  initDefaultsAndSeed(db);
  return db;
}

function initDefaultsAndSeed(db) {
  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );
  insertSetting.run('monthlyBudget', '35000');

  const seededRow = db
    .prepare("SELECT value FROM settings WHERE key = 'seeded_inr_v2'")
    .get();
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM expenses').get();

  if (!seededRow && countRow.count === 0) {
    const now = new Date();
    const y = now.getFullYear();
    const currentMonthNum = now.getMonth() + 1;
    const m = String(currentMonthNum).padStart(2, '0');
    const currentDay = now.getDate();

    const clampDay = (day) =>
      `${y}-${m}-${String(Math.min(day, Math.max(currentDay, 1))).padStart(2, '0')}`;

    // Current month realistic INR expenses
    const sampleExpenses = [
      {
        amount: 680,
        category: 'Groceries',
        date: clampDay(currentDay),
        description: 'Fresh vegetables, milk & fruits from local market',
        paymentMethod: 'UPI'
      },
      {
        amount: 140,
        category: 'Dining & Coffee',
        date: clampDay(currentDay),
        description: 'Filter coffee & masala dosa breakfast',
        paymentMethod: 'UPI'
      },
      {
        amount: 16500,
        category: 'Housing & Utilities',
        date: `${y}-${m}-02`,
        description: 'Monthly house rent & maintenance',
        paymentMethod: 'Bank Transfer'
      },
      {
        amount: 1480,
        category: 'Housing & Utilities',
        date: `${y}-${m}-06`,
        description: 'Electricity bill & fiber broadband',
        paymentMethod: 'UPI'
      },
      {
        amount: 850,
        category: 'Transport',
        date: clampDay(Math.max(1, currentDay - 2)),
        description: 'Metro card recharge & auto rides',
        paymentMethod: 'UPI'
      },
      {
        amount: 2150,
        category: 'Groceries',
        date: clampDay(Math.max(1, currentDay - 5)),
        description: 'Monthly staples, rice, dal & cooking oil',
        paymentMethod: 'Card'
      },
      {
        amount: 1899,
        category: 'Shopping',
        date: clampDay(Math.max(1, currentDay - 4)),
        description: 'Cotton kurta & desk notebook set',
        paymentMethod: 'Card'
      },
      {
        amount: 920,
        category: 'Health & Wellness',
        date: clampDay(Math.max(1, currentDay - 6)),
        description: 'Pharmacy essentials & multivitamins',
        paymentMethod: 'UPI'
      },
      {
        amount: 640,
        category: 'Entertainment',
        date: clampDay(Math.max(1, currentDay - 3)),
        description: 'Weekend movie tickets & popcorn',
        paymentMethod: 'Card'
      },
      {
        amount: 760,
        category: 'Dining & Coffee',
        date: clampDay(Math.max(1, currentDay - 7)),
        description: 'Dinner with friends at neighbourhood kitchen',
        paymentMethod: 'UPI'
      },
      {
        amount: 350,
        category: 'Other',
        date: clampDay(Math.max(1, currentDay - 8)),
        description: 'Courier parcel & stationery',
        paymentMethod: 'Cash'
      }
    ];

    // Add 11-month trailing history across the past year for yearly & monthly comparison
    const historyTemplates = [
      { category: 'Housing & Utilities', base: 17600, desc: 'Monthly rent & utility bills', pm: 'Bank Transfer', day: '02' },
      { category: 'Groceries', base: 3400, desc: 'Monthly groceries & fresh produce', pm: 'UPI', day: '11' },
      { category: 'Dining & Coffee', base: 1850, desc: 'Cafes, lunches & weekend meals', pm: 'UPI', day: '16' },
      { category: 'Transport', base: 1150, desc: 'Fuel, metro & cab commutes', pm: 'UPI', day: '19' },
      { category: 'Shopping', base: 1600, desc: 'Household & personal items', pm: 'Card', day: '22' },
      { category: 'Health & Wellness', base: 780, desc: 'Medical & fitness check-in', pm: 'UPI', day: '25' }
    ];

    for (let offset = 1; offset <= 11; offset++) {
      const histDate = new Date(y, currentMonthNum - 1 - offset, 1);
      const hy = histDate.getFullYear();
      const hm = String(histDate.getMonth() + 1).padStart(2, '0');
      const seasonalFactor = 0.88 + ((offset * 7) % 5) * 0.06;

      for (const tpl of historyTemplates) {
        if (tpl.category === 'Shopping' && offset % 2 === 0) continue;
        const amount = Math.round((tpl.base * (tpl.category === 'Housing & Utilities' ? 1 : seasonalFactor)) / 10) * 10;
        sampleExpenses.push({
          amount,
          category: tpl.category,
          date: `${hy}-${hm}-${tpl.day}`,
          description: tpl.desc,
          paymentMethod: tpl.pm
        });
      }
    }

    const insert = db.prepare(
      'INSERT INTO expenses (amount, category, date, description, payment_method) VALUES (?, ?, ?, ?, ?)'
    );
    db.exec('BEGIN');
    try {
      for (const item of sampleExpenses) {
        insert.run(item.amount, item.category, item.date, item.description, item.paymentMethod);
      }
      insertSetting.run('seeded_inr_v2', 'true');
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  } else if (!seededRow) {
    insertSetting.run('seeded_inr_v2', 'true');
  }
}

function listExpenses(db, filters = {}) {
  const clauses = [];
  const params = [];

  if (filters.category && CATEGORIES.includes(filters.category)) {
    clauses.push('category = ?');
    params.push(filters.category);
  }

  if (filters.paymentMethod && PAYMENT_METHODS.includes(filters.paymentMethod)) {
    clauses.push('payment_method = ?');
    params.push(filters.paymentMethod);
  }

  if (filters.month && MONTH_RE.test(filters.month)) {
    clauses.push("substr(date, 1, 7) = ?");
    params.push(filters.month);
  }

  if (filters.year && YEAR_RE.test(filters.year)) {
    clauses.push("substr(date, 1, 4) = ?");
    params.push(filters.year);
  }

  if (filters.startDate && isValidDateString(filters.startDate)) {
    clauses.push('date >= ?');
    params.push(filters.startDate);
  }

  if (filters.endDate && isValidDateString(filters.endDate)) {
    clauses.push('date <= ?');
    params.push(filters.endDate);
  }

  if (filters.search && typeof filters.search === 'string' && filters.search.trim()) {
    clauses.push('(LOWER(description) LIKE ? OR LOWER(category) LIKE ? OR LOWER(payment_method) LIKE ?)');
    const q = `%${filters.search.trim().toLowerCase()}%`;
    params.push(q, q, q);
  }

  const sortMap = {
    date_desc: 'date DESC, id DESC',
    date_asc: 'date ASC, id ASC',
    amount_desc: 'amount DESC, date DESC, id DESC',
    amount_asc: 'amount ASC, date DESC, id DESC'
  };
  const orderBy = sortMap[filters.sort] || sortMap.date_desc;
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

  const rows = db
    .prepare(
      `SELECT id, amount, category, date, description, payment_method AS paymentMethod, created_at, updated_at
       FROM expenses ${where}
       ORDER BY ${orderBy}`
    )
    .all(...params);

  const filteredTotal = rows.reduce((sum, r) => sum + Number(r.amount), 0);

  return {
    expenses: rows,
    filteredTotal: Math.round(filteredTotal * 100) / 100,
    count: rows.length
  };
}

function getDashboardSummary(db, options = {}) {
  const now = new Date();
  const today = getTodayDateString(now);
  const currentMonth = getCurrentMonthKey(now);
  const currentYear = String(now.getFullYear());
  const selectedYear =
    options.year && YEAR_RE.test(options.year) ? options.year : currentYear;
  const selectedMonth =
    options.month && MONTH_RE.test(options.month) ? options.month : currentMonth;
  const prevMonth = getPreviousMonthKey(currentMonth);

  const monthBreakdownStmt = db.prepare(`
    SELECT category,
           ROUND(SUM(amount), 2) AS total,
           COUNT(*) AS count
    FROM expenses
    WHERE substr(date, 1, 7) = ?
    GROUP BY category
    ORDER BY total DESC
  `);

  const currentMonthBreakdown = monthBreakdownStmt.all(currentMonth);
  const currentMonthTotal =
    Math.round(
      currentMonthBreakdown.reduce((sum, r) => sum + Number(r.total), 0) * 100
    ) / 100;
  const currentMonthCount = currentMonthBreakdown.reduce(
    (sum, r) => sum + Number(r.count),
    0
  );
  const selectedMonthBreakdown =
    selectedMonth === currentMonth
      ? currentMonthBreakdown
      : monthBreakdownStmt.all(selectedMonth);
  const selectedMonthTotal =
    Math.round(
      selectedMonthBreakdown.reduce((sum, r) => sum + Number(r.total), 0) * 100
    ) / 100;
  const selectedMonthCount = selectedMonthBreakdown.reduce(
    (sum, r) => sum + Number(r.count),
    0
  );

  const todayRow = db
    .prepare(
      `SELECT COALESCE(ROUND(SUM(amount), 2), 0) AS total, COUNT(*) AS count
       FROM expenses WHERE date = ?`
    )
    .get(today);

  const prevMonthRow = db
    .prepare(
      `SELECT COALESCE(ROUND(SUM(amount), 2), 0) AS total, COUNT(*) AS count
       FROM expenses WHERE substr(date, 1, 7) = ?`
    )
    .get(prevMonth);

  // 12-month history for selectedYear (Jan..Dec)
  const monthlyRowsForYear = db
    .prepare(
      `SELECT substr(date, 1, 7) AS month,
              ROUND(SUM(amount), 2) AS total,
              COUNT(*) AS count
       FROM expenses
       WHERE substr(date, 1, 4) = ?
       GROUP BY substr(date, 1, 7)`
    )
    .all(selectedYear);

  const monthMap = new Map(
    monthlyRowsForYear.map((r) => [r.month, { total: Number(r.total), count: Number(r.count) }])
  );

  const yearlyMonthlyHistory = [];
  for (let m = 1; m <= 12; m++) {
    const key = `${selectedYear}-${String(m).padStart(2, '0')}`;
    const found = monthMap.get(key) || { total: 0, count: 0 };
    yearlyMonthlyHistory.push({
      month: key,
      monthIndex: m,
      total: found.total,
      count: found.count
    });
  }

  const selectedYearTotal =
    Math.round(
      yearlyMonthlyHistory.reduce((sum, item) => sum + item.total, 0) * 100
    ) / 100;
  const selectedYearCount = yearlyMonthlyHistory.reduce(
    (sum, item) => sum + item.count,
    0
  );
  const activeMonthsInYear = yearlyMonthlyHistory.filter((m) => m.total > 0).length;
  const selectedYearMonthlyAvg =
    activeMonthsInYear > 0
      ? Math.round((selectedYearTotal / activeMonthsInYear) * 100) / 100
      : 0;

  // Rolling last 12 months total (for true 1-year trailing overview)
  const rollingStartDate = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const rollingStartMonth = getCurrentMonthKey(rollingStartDate);
  const rollingYearRow = db
    .prepare(
      `SELECT COALESCE(ROUND(SUM(amount), 2), 0) AS total, COUNT(*) AS count
       FROM expenses
       WHERE substr(date, 1, 7) >= ? AND substr(date, 1, 7) <= ?`
    )
    .get(rollingStartMonth, currentMonth);

  const yearBoundsRow = db
    .prepare(
      `SELECT MIN(substr(date, 1, 4)) AS minYear, MAX(substr(date, 1, 4)) AS maxYear FROM expenses`
    )
    .get();

  const settingsRows = db.prepare('SELECT key, value FROM settings').all();
  const settingsMap = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));

  return {
    currency: CURRENCY_SYMBOL,
    today,
    todayTotal: Number(todayRow.total || 0),
    todayCount: Number(todayRow.count || 0),
    currentMonth,
    selectedMonth,
    currentYear,
    selectedYear,
    prevMonth,
    currentMonthTotal,
    currentMonthCount,
    currentMonthBreakdown,
    selectedMonthTotal,
    selectedMonthCount,
    selectedMonthBreakdown,
    prevMonthTotal: Number(prevMonthRow.total || 0),
    selectedYearTotal,
    selectedYearCount,
    selectedYearMonthlyAvg,
    yearlyMonthlyHistory,
    rollingYearTotal: Number(rollingYearRow.total || 0),
    rollingYearCount: Number(rollingYearRow.count || 0),
    minYear: yearBoundsRow.minYear || currentYear,
    maxYear: yearBoundsRow.maxYear || currentYear,
    settings: {
      currency: CURRENCY_SYMBOL,
      monthlyBudget: Number(settingsMap.monthlyBudget || 35000)
    }
  };
}

function createExpense(db, data) {
  const result = db
    .prepare(
      'INSERT INTO expenses (amount, category, date, description, payment_method) VALUES (?, ?, ?, ?, ?)'
    )
    .run(
      data.amount,
      data.category,
      data.date,
      data.description,
      data.paymentMethod || 'UPI'
    );

  return db
    .prepare(
      'SELECT id, amount, category, date, description, payment_method AS paymentMethod, created_at, updated_at FROM expenses WHERE id = ?'
    )
    .get(result.lastInsertRowid);
}

function importExpenses(db, expenses) {
  const insert = db.prepare(
    'INSERT INTO expenses (amount, category, date, description, payment_method) VALUES (?, ?, ?, ?, ?)'
  );
  db.exec('BEGIN');
  try {
    for (const expense of expenses) {
      insert.run(
        expense.amount,
        expense.category,
        expense.date,
        expense.description,
        expense.paymentMethod || 'UPI'
      );
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return expenses.length;
}

function updateExpense(db, id, data) {
  const result = db
    .prepare(
      `UPDATE expenses
       SET amount = ?, category = ?, date = ?, description = ?, payment_method = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      data.amount,
      data.category,
      data.date,
      data.description,
      data.paymentMethod || 'UPI',
      id
    );

  if (result.changes === 0) return null;

  return db
    .prepare(
      'SELECT id, amount, category, date, description, payment_method AS paymentMethod, created_at, updated_at FROM expenses WHERE id = ?'
    )
    .get(id);
}

function deleteExpense(db, id) {
  const result = db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
  return result.changes > 0;
}

function deleteExpensesByMonth(db, month) {
  const result = db.prepare('DELETE FROM expenses WHERE substr(date, 1, 7) = ?').run(month);
  return result.changes;
}

function updateSettings(db, updates) {
  const upsert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  if (updates.monthlyBudget !== undefined) {
    upsert.run('monthlyBudget', String(updates.monthlyBudget));
  }

  const rows = db.prepare('SELECT key, value FROM settings').all();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    currency: CURRENCY_SYMBOL,
    monthlyBudget: Number(map.monthlyBudget || 35000)
  };
}

module.exports = {
  createDatabase,
  listExpenses,
  getDashboardSummary,
  createExpense,
  importExpenses,
  updateExpense,
  deleteExpense,
  deleteExpensesByMonth,
  updateSettings,
  getCurrentMonthKey
};
