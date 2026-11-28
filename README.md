# Money Expenses Monitoring

<p align="center">
  <strong>Know where every rupee goes.</strong><br>
  A local-first personal expense dashboard built with Node.js, SQLite, and vanilla JavaScript.
</p>

## A clearer view of your spending

Money Expenses Monitoring helps you record everyday spending, understand monthly patterns, and keep an eye on your budget. Expenses are stored locally in SQLite, while the dashboard turns them into useful totals, category comparisons, and interactive history.

## Explore the website

### Dashboard and yearly history

See the current month's total, yearly spending, top category, daily average, and budget progress together. Select a month in the 12-month chart to inspect its remaining budget and category breakdown.

<p align="center">
  <img src="assets/Screenshot 2026-11-28 113249.png" alt="Dashboard cards and interactive monthly spending history" width="100%">
</p>

### Category breakdown and expense ledger

Compare categories in the interactive donut chart, then select a category to filter the ledger. Search descriptions, filter by category, payment mode, or date range, and sort entries to find a transaction quickly.

<p align="center">
  <img src="assets/Screenshot 2026-11-28 113537.png" alt="Monthly category chart, expense filters, and editable expense ledger" width="100%">
</p>

## SQLite data storage

The app stores expense records and settings in the local SQLite file `data/expenses.db`. No separate database server is required. The screenshot below shows the database opened in a SQLite viewer.

<p align="center">
  <img src="assets/sqlite-database.png" alt="SQLite viewer showing the expenses, settings, and sqlite_sequence tables" width="100%">
</p>

| Table | Stored data |
| --- | --- |
| `expenses` | Expense ID, amount, category, date, description, payment method, and created/updated timestamps. |
| `settings` | App settings, including the monthly budget. |
| `sqlite_sequence` | SQLite-managed sequence values for auto-incrementing expense IDs. |

The screenshot shows the included demo database at capture time; the rows change as expenses are added, edited, or deleted. Open `data/expenses.db` with a SQLite viewer or DB Browser for SQLite to inspect the records. SQLite may create `-wal` and `-shm` sidecar files while the app is running; these are temporary runtime files, not separate databases.

## Features

| Area | What you can do |
| --- | --- |
| Expense management | Add, edit, and delete entries individually or delete all expenses for a selected month. |
| Dashboard | Review monthly and yearly totals, entry counts, top category, daily pace, and budget progress. |
| Spending history | Compare all 12 months of a year and drill into a month's category breakdown. |
| Filters and search | Filter by category, payment mode, date presets or a custom range; search descriptions and sort results. |
| Budget tracking | Set a monthly limit and see the remaining amount or how far spending is over budget. |
| Import and export | Export filtered expenses to CSV and import expense CSV files. |
| Display | Switch between day and night themes. The theme preference is saved in your browser. |
| Persistence | Store expenses and settings in a local SQLite database. |

### Expense details

Each record includes:

- **Amount** in Indian rupees (INR), with input validation.
- **Category**, such as Groceries, Transport, Housing & Utilities, or Dining & Coffee.
- **Date** of the expense.
- **Description** to make the transaction easy to recognize.
- **Payment method**: UPI, Cash, Card, or Bank Transfer.

Quick-fill presets make common daily entries faster to add. The ledger also includes inline delete confirmation and keyboard shortcuts for adding an expense and searching.

## Run locally

**Requirements:** Node.js 22.5 or newer.

```bash
npm install
node server.js
```

Open [http://127.0.0.1:3456](http://127.0.0.1:3456).

The app creates `data/expenses.db` automatically when needed. This repository includes a demo database for trying the dashboard; back it up before making direct database edits.

## Run tests

```bash
node --test tests/api.test.js
```

## Built with

- Node.js HTTP server and the built-in `node:sqlite` module
- SQLite for local persistence
- HTML, CSS, and vanilla JavaScript for the responsive interface
- ExcelJS for reading Excel bank statements
- PDF.js for extracting transactions from text-based PDF bank statements
