const CATEGORIES = [
  'Groceries',
  'Dining & Coffee',
  'Housing & Utilities',
  'Transport',
  'Shopping',
  'Health & Wellness',
  'Entertainment',
  'Other'
];

const PAYMENT_METHODS = ['UPI', 'Cash', 'Card', 'Bank Transfer'];
const CURRENCY_SYMBOL = '₹';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;
const YEAR_RE = /^\d{4}$/;

function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function validateExpensePayload(body) {
  const errors = [];
  if (!body || typeof body !== 'object') {
    return { valid: false, errors: ['Request body must be a JSON object.'] };
  }

  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
    errors.push('Amount must be a positive number in ₹.');
  }

  const category = typeof body.category === 'string' ? body.category.trim() : '';
  if (!CATEGORIES.includes(category)) {
    errors.push(`Category must be one of: ${CATEGORIES.join(', ')}.`);
  }

  const date = typeof body.date === 'string' ? body.date.trim() : '';
  if (!isValidDateString(date)) {
    errors.push('Date must be a valid YYYY-MM-DD date.');
  }

  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (!description || description.length > 160) {
    errors.push('Description is required and must be 160 characters or fewer.');
  }

  let paymentMethod = 'UPI';
  if (body.paymentMethod !== undefined && body.paymentMethod !== '') {
    const pm = typeof body.paymentMethod === 'string' ? body.paymentMethod.trim() : '';
    if (!PAYMENT_METHODS.includes(pm)) {
      errors.push(`Payment method must be one of: ${PAYMENT_METHODS.join(', ')}.`);
    } else {
      paymentMethod = pm;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      amount: Math.round(amount * 100) / 100,
      category,
      date,
      description,
      paymentMethod
    }
  };
}

function validateSettingsPayload(body) {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Request body must be a JSON object.' };
  }
  const updates = {};

  if (body.monthlyBudget !== undefined) {
    const budget = Number(body.monthlyBudget);
    if (!Number.isFinite(budget) || budget < 0 || budget > 100000000) {
      return { valid: false, error: 'Monthly budget must be 0 or a positive number.' };
    }
    updates.monthlyBudget = Math.round(budget * 100) / 100;
  }

  return { valid: true, data: updates };
}

module.exports = {
  CATEGORIES,
  PAYMENT_METHODS,
  CURRENCY_SYMBOL,
  MONTH_RE,
  YEAR_RE,
  isValidDateString,
  validateExpensePayload,
  validateSettingsPayload
};
