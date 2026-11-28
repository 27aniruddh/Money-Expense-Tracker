const CATEGORY_META = {
  Groceries: { color: '#3A7D5C', tint: '#EAF4EE' },
  'Dining & Coffee': { color: '#C86546', tint: '#FAEDE8' },
  'Housing & Utilities': { color: '#466380', tint: '#EBF0F5' },
  Transport: { color: '#D29632', tint: '#FBF3E4' },
  Shopping: { color: '#8A567C', tint: '#F4ECF2' },
  'Health & Wellness': { color: '#2B8A88', tint: '#E8F4F4' },
  Entertainment: { color: '#D56767', tint: '#FBECEC' },
  Other: { color: '#7C7469', tint: '#F1EFEA' }
};

const CATEGORIES = Object.keys(CATEGORY_META);
const PAYMENT_METHODS = ['UPI', 'Cash', 'Card', 'Bank Transfer'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const state = {
  monthlyBudget: 35000,
  currentMonth: '',
  selectedYear: String(new Date().getFullYear()),
  selectedHistoryMonth: '',
  summary: null,
  expenses: [],
  filteredTotal: 0,
  hoveredCategory: null,
  confirmDeleteId: null,
  filters: {
    preset: 'current-month',
    category: '',
    paymentMethod: '',
    startDate: '',
    endDate: '',
    search: '',
    sort: 'date_desc'
  }
};

const els = {
  headerTodayTotal: document.getElementById('headerTodayTotal'),
  openAddModalBtn: document.getElementById('openAddModalBtn'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeToggleLabel: document.getElementById('themeToggleLabel'),
  themeToggleMoonIcon: document.getElementById('themeToggleMoonIcon'),
  themeToggleSunIcon: document.getElementById('themeToggleSunIcon'),
  currentMonthHeading: document.getElementById('currentMonthHeading'),
  currentMonthTotal: document.getElementById('currentMonthTotal'),
  monthDeltaBadge: document.getElementById('monthDeltaBadge'),
  budgetStatusText: document.getElementById('budgetStatusText'),
  budgetFill: document.getElementById('budgetFill'),
  editBudgetBtn: document.getElementById('editBudgetBtn'),
  budgetInlineForm: document.getElementById('budgetInlineForm'),
  budgetInput: document.getElementById('budgetInput'),
  cancelBudgetBtn: document.getElementById('cancelBudgetBtn'),
  yearlyCardHeading: document.getElementById('yearlyCardHeading'),
  yearlyCountBadge: document.getElementById('yearlyCountBadge'),
  yearlyTotalValue: document.getElementById('yearlyTotalValue'),
  yearlyAvgMeta: document.getElementById('yearlyAvgMeta'),
  topCategoryDot: document.getElementById('topCategoryDot'),
  topCategoryName: document.getElementById('topCategoryName'),
  topCategoryMeta: document.getElementById('topCategoryMeta'),
  filteredCountBadge: document.getElementById('filteredCountBadge'),
  filteredTotalValue: document.getElementById('filteredTotalValue'),
  dailyAvgMeta: document.getElementById('dailyAvgMeta'),
  prevYearBtn: document.getElementById('prevYearBtn'),
  nextYearBtn: document.getElementById('nextYearBtn'),
  selectedYearLabel: document.getElementById('selectedYearLabel'),
  historyBudgetLabel: document.getElementById('historyBudgetLabel'),
  selectedMonthBudget: document.getElementById('selectedMonthBudget'),
  selectedMonthBudgetLabel: document.getElementById('selectedMonthBudgetLabel'),
  selectedMonthBudgetAmount: document.getElementById('selectedMonthBudgetAmount'),
  yearlyBarsGrid: document.getElementById('yearlyBarsGrid'),
  chartTitle: document.getElementById('chartTitle'),
  chartSvgWrap: document.getElementById('chartSvgWrap'),
  circleChartSvg: document.getElementById('circleChartSvg'),
  centerCaption: document.getElementById('centerCaption'),
  centerAmount: document.getElementById('centerAmount'),
  centerMeta: document.getElementById('centerMeta'),
  chartEmptyState: document.getElementById('chartEmptyState'),
  chartEmptyCopy: document.getElementById('chartEmptyCopy'),
  chartAddFirstBtn: document.getElementById('chartAddFirstBtn'),
  chartActiveFilterBar: document.getElementById('chartActiveFilterBar'),
  chartActiveCategoryName: document.getElementById('chartActiveCategoryName'),
  clearChartFilterBtn: document.getElementById('clearChartFilterBtn'),
  chartLegend: document.getElementById('chartLegend'),
  chartTooltip: document.getElementById('chartTooltip'),
  presetChips: document.querySelectorAll('.preset-chip'),
  searchInput: document.getElementById('searchInput'),
  categoryFilter: document.getElementById('categoryFilter'),
  paymentFilter: document.getElementById('paymentFilter'),
  startDateFilter: document.getElementById('startDateFilter'),
  endDateFilter: document.getElementById('endDateFilter'),
  sortSelect: document.getElementById('sortSelect'),
  filterResultSummary: document.getElementById('filterResultSummary'),
  resetFiltersBtn: document.getElementById('resetFiltersBtn'),
  deleteMonthInput: document.getElementById('deleteMonthInput'),
  deleteMonthBtn: document.getElementById('deleteMonthBtn'),
  importCsvBtn: document.getElementById('importCsvBtn'),
  importCsvInput: document.getElementById('importCsvInput'),
  exportCsvBtn: document.getElementById('exportCsvBtn'),
  expenseList: document.getElementById('expenseList'),
  ledgerEmptyState: document.getElementById('ledgerEmptyState'),
  ledgerEmptyTitle: document.getElementById('ledgerEmptyTitle'),
  ledgerEmptyCopy: document.getElementById('ledgerEmptyCopy'),
  emptyResetBtn: document.getElementById('emptyResetBtn'),
  emptyAddBtn: document.getElementById('emptyAddBtn'),
  modalBackdrop: document.getElementById('expenseModalBackdrop'),
  modalTitle: document.getElementById('modalTitle'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  cancelModalBtn: document.getElementById('cancelModalBtn'),
  expenseForm: document.getElementById('expenseForm'),
  expenseIdInput: document.getElementById('expenseIdInput'),
  quickTemplatesWrap: document.getElementById('quickTemplatesWrap'),
  quickTemplates: document.getElementById('quickTemplates'),
  amountInput: document.getElementById('amountInput'),
  dateInput: document.getElementById('dateInput'),
  categoryPicker: document.getElementById('categoryPicker'),
  categoryInput: document.getElementById('categoryInput'),
  paymentPicker: document.getElementById('paymentPicker'),
  paymentInput: document.getElementById('paymentInput'),
  descriptionInput: document.getElementById('descriptionInput'),
  formErrorText: document.getElementById('formErrorText'),
  saveExpenseBtn: document.getElementById('saveExpenseBtn'),
  toast: document.getElementById('toast')
};

const THEME_STORAGE_KEY = 'money-tracker-theme';

function setTheme(theme, persist = true) {
  const isNight = theme === 'night';
  document.documentElement.dataset.theme = isNight ? 'night' : 'day';
  els.themeToggleBtn.setAttribute('aria-pressed', String(isNight));
  els.themeToggleBtn.setAttribute(
    'aria-label',
    `Switch to ${isNight ? 'day' : 'night'} mode`
  );
  els.themeToggleLabel.textContent = isNight ? 'Day mode' : 'Night mode';
  els.themeToggleMoonIcon.classList.toggle('hidden', isNight);
  els.themeToggleSunIcon.classList.toggle('hidden', !isNight);
  if (persist) {
    localStorage.setItem(THEME_STORAGE_KEY, isNight ? 'night' : 'day');
  }
}

function initializeTheme() {
  setTheme(localStorage.getItem(THEME_STORAGE_KEY) === 'night' ? 'night' : 'day', false);
}

function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysISO(daysDelta) {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysDelta);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function monthBoundsFromKey(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  const first = `${y}-${String(m).padStart(2, '0')}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const last = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { first, last };
}

function currentMonthBoundsISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return monthBoundsFromKey(`${y}-${m}`);
}

function formatMonthLabel(monthKey) {
  if (!monthKey) return 'This month';
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric'
  });
}

function formatShortDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function formatRupees(value) {
  const num = Number(value) || 0;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatRemainingBudget(total, budget = state.monthlyBudget) {
  if (budget <= 0) return 'No limit set';
  const remaining = budget - total;
  return remaining >= 0
    ? formatRupees(remaining)
    : `${formatRupees(Math.abs(remaining))} over limit`;
}

function formatCompactRupees(value) {
  const num = Number(value) || 0;
  if (num === 0) return '₹0';
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}k`;
  return `₹${Math.round(num)}`;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

let toastTimer = null;
function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, 2600);
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const importDetail =
      url === '/api/expenses/import' &&
      Array.isArray(data.errors) &&
      data.errors.length
        ? ` ${data.errors[0]}${data.errors.length > 1 ? ` (+${data.errors.length - 1} more invalid rows)` : ''}`
        : '';
    throw new Error(`${data.error || 'Request failed'}${importDetail}`);
  }
  return data;
}

function applyPresetDates(preset) {
  state.filters.preset = preset;
  state.selectedHistoryMonth = '';
  const today = todayISO();
  const year = String(new Date().getFullYear());

  if (preset === 'current-month') {
    const { first, last } = currentMonthBoundsISO();
    state.filters.startDate = first;
    state.filters.endDate = last;
  } else if (preset === 'today') {
    state.filters.startDate = today;
    state.filters.endDate = today;
  } else if (preset === 'last-7') {
    state.filters.startDate = addDaysISO(-6);
    state.filters.endDate = today;
  } else if (preset === 'this-year') {
    state.filters.startDate = `${year}-01-01`;
    state.filters.endDate = `${year}-12-31`;
  } else if (preset === 'all') {
    state.filters.startDate = '';
    state.filters.endDate = '';
  }

  els.startDateFilter.value = state.filters.startDate;
  els.endDateFilter.value = state.filters.endDate;
  els.presetChips.forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.preset === preset);
  });
}

function populateControls() {
  for (const cat of CATEGORIES) {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    els.categoryFilter.appendChild(opt);
  }

  for (const pm of PAYMENT_METHODS) {
    const opt = document.createElement('option');
    opt.value = pm;
    opt.textContent = pm;
    els.paymentFilter.appendChild(opt);
  }

  els.categoryPicker.innerHTML = '';
  for (const cat of CATEGORIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'category-pill';
    btn.dataset.category = cat;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', 'false');
    btn.innerHTML = `<span class="category-pill-dot" style="background:${CATEGORY_META[cat].color}"></span><span>${escapeHtml(cat)}</span>`;
    btn.addEventListener('click', () => selectModalCategory(cat));
    els.categoryPicker.appendChild(btn);
  }

  els.paymentPicker.innerHTML = '';
  for (const pm of PAYMENT_METHODS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'payment-pill';
    btn.dataset.payment = pm;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', 'false');
    btn.textContent = pm;
    btn.addEventListener('click', () => selectModalPayment(pm));
    els.paymentPicker.appendChild(btn);
  }
}

function selectModalCategory(category) {
  els.categoryInput.value = category;
  els.categoryPicker.querySelectorAll('.category-pill').forEach((pill) => {
    const active = pill.dataset.category === category;
    pill.classList.toggle('active', active);
    pill.setAttribute('aria-checked', String(active));
  });
}

function selectModalPayment(method) {
  els.paymentInput.value = method;
  els.paymentPicker.querySelectorAll('.payment-pill').forEach((pill) => {
    const active = pill.dataset.payment === method;
    pill.classList.toggle('active', active);
    pill.setAttribute('aria-checked', String(active));
  });
}

async function refreshAll() {
  const params = new URLSearchParams();
  if (state.filters.category) params.set('category', state.filters.category);
  if (state.filters.paymentMethod) params.set('paymentMethod', state.filters.paymentMethod);
  if (state.filters.startDate) params.set('startDate', state.filters.startDate);
  if (state.filters.endDate) params.set('endDate', state.filters.endDate);
  if (state.filters.search.trim()) params.set('search', state.filters.search.trim());
  if (state.filters.sort) params.set('sort', state.filters.sort);

  const [summary, ledger] = await Promise.all([
    apiFetch(
      `/api/summary?year=${encodeURIComponent(state.selectedYear)}&month=${encodeURIComponent(
        state.selectedHistoryMonth
      )}`
    ),
    apiFetch(`/api/expenses?${params.toString()}`)
  ]);

  state.summary = summary;
  state.currentMonth = summary.currentMonth;
  state.selectedYear = summary.selectedYear;
  state.monthlyBudget = Number(summary.settings.monthlyBudget || 35000);
  state.expenses = ledger.expenses;
  state.filteredTotal = ledger.filteredTotal;

  renderSummaryCards();
  renderYearlyHistory();
  renderCircleChart();
  renderExpenseList();
}

function renderSummaryCards() {
  const s = state.summary;
  if (!s) return;

  els.headerTodayTotal.textContent = formatRupees(s.todayTotal);

  const monthLabel = formatMonthLabel(s.currentMonth);
  els.currentMonthHeading.textContent = monthLabel;
  els.currentMonthTotal.textContent = formatRupees(s.currentMonthTotal);
  els.monthDeltaBadge.textContent = `${s.currentMonthCount} ${s.currentMonthCount === 1 ? 'entry' : 'entries'}`;

  // Budget bar
  if (state.monthlyBudget > 0) {
    const pct = Math.min(100, Math.round((s.currentMonthTotal / state.monthlyBudget) * 100));
    const remaining = state.monthlyBudget - s.currentMonthTotal;
    els.budgetFill.style.width = `${pct}%`;
    els.budgetFill.classList.toggle('warn', pct >= 80 && pct <= 100);
    els.budgetFill.classList.toggle('over', s.currentMonthTotal > state.monthlyBudget);

    if (remaining >= 0) {
      els.budgetStatusText.textContent = `${formatRupees(remaining)} left of ${formatRupees(state.monthlyBudget)}`;
    } else {
      els.budgetStatusText.textContent = `${formatRupees(Math.abs(remaining))} over ${formatRupees(state.monthlyBudget)}`;
    }
  } else {
    els.budgetFill.style.width = '0%';
    els.budgetFill.classList.remove('warn', 'over');
    els.budgetStatusText.textContent = 'No monthly limit set';
  }

  // Yearly summary card
  els.yearlyCardHeading.textContent = `Year ${s.selectedYear} total`;
  els.yearlyCountBadge.textContent = `${s.selectedYearCount} ${s.selectedYearCount === 1 ? 'entry' : 'entries'}`;
  els.yearlyTotalValue.textContent = formatRupees(s.selectedYearTotal);
  els.yearlyAvgMeta.textContent = `Avg ${formatCompactRupees(s.selectedYearMonthlyAvg)}/mo · Last 12 mo: ${formatCompactRupees(s.rollingYearTotal)}`;

  // Top category
  const breakdown = s.currentMonthBreakdown || [];
  if (breakdown.length > 0) {
    const top = breakdown[0];
    const share = s.currentMonthTotal > 0 ? Math.round((top.total / s.currentMonthTotal) * 100) : 0;
    const color = (CATEGORY_META[top.category] || CATEGORY_META.Other).color;
    els.topCategoryDot.style.backgroundColor = color;
    els.topCategoryName.textContent = top.category;
    els.topCategoryMeta.textContent = `${formatRupees(top.total)} (${share}% of ${monthLabel.split(' ')[0]})`;
  } else {
    els.topCategoryDot.style.backgroundColor = '#d3cab9';
    els.topCategoryName.textContent = '—';
    els.topCategoryMeta.textContent = 'No expenses logged this month yet';
  }

  // Filtered view & daily average
  els.filteredCountBadge.textContent = `${state.expenses.length} ${state.expenses.length === 1 ? 'item' : 'items'}`;
  els.filteredTotalValue.textContent = formatRupees(state.filteredTotal);

  const dayOfMonth = Math.max(1, new Date().getDate());
  const dailyAvg = s.currentMonthTotal / dayOfMonth;
  els.dailyAvgMeta.textContent = `Daily avg this month: ${formatRupees(dailyAvg)}`;
}

function renderYearlyHistory() {
  const s = state.summary;
  if (!s) return;

  els.selectedYearLabel.textContent = s.selectedYear;
  els.historyBudgetLabel.textContent = formatCompactRupees(state.monthlyBudget);

  const yearNum = Number(s.selectedYear);
  const minYear = Math.min(Number(s.minYear || yearNum), Number(s.currentYear) - 1);
  const maxYear = Math.max(Number(s.maxYear || yearNum), Number(s.currentYear));
  els.prevYearBtn.disabled = yearNum <= minYear - 2;
  els.nextYearBtn.disabled = yearNum >= maxYear;

  const history = s.yearlyMonthlyHistory || [];
  els.yearlyBarsGrid.classList.toggle('has-selection', Boolean(state.selectedHistoryMonth));
  const selectedMonth = s.selectedMonth || s.currentMonth;
  const remainingBudget = state.monthlyBudget - (s.selectedMonthTotal || 0);
  els.selectedMonthBudgetLabel.textContent = `${formatMonthLabel(selectedMonth)} remaining budget`;
  els.selectedMonthBudget.classList.toggle(
    'is-over',
    state.monthlyBudget > 0 && remainingBudget < 0
  );
  els.selectedMonthBudgetAmount.textContent = formatRemainingBudget(
    s.selectedMonthTotal || 0
  );

  const maxVal = Math.max(
    state.monthlyBudget > 0 ? state.monthlyBudget * 1.08 : 0,
    ...history.map((h) => h.total),
    1000
  );

  els.yearlyBarsGrid.innerHTML = '';

  if (state.monthlyBudget > 0) {
    const lineBottomPct = Math.min(100, Math.round((state.monthlyBudget / maxVal) * 100));
    const line = document.createElement('div');
    line.className = 'budget-threshold-line';
    // Bar track is 108px high inside 158px container, positioned above labels
    const trackPx = 108;
    const labelOffset = 24;
    line.style.bottom = `${labelOffset + (lineBottomPct / 100) * trackPx}px`;
    els.yearlyBarsGrid.appendChild(line);
  }

  history.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'month-bar-col';
    btn.setAttribute('role', 'listitem');
    const isCurrent = item.month === s.currentMonth;
    const isOver = state.monthlyBudget > 0 && item.total > state.monthlyBudget;
    const isSelected = state.selectedHistoryMonth === item.month;
    const remainingBudgetText = formatRemainingBudget(item.total);

    if (isCurrent) btn.classList.add('is-current');
    if (isOver) btn.classList.add('is-over');
    if (isSelected) btn.classList.add('is-selected');

    const heightPct = item.total > 0 ? Math.max(6, Math.round((item.total / maxVal) * 100)) : 0;
    const monthName = MONTH_SHORT[item.monthIndex - 1];
    btn.setAttribute(
      'aria-label',
      `${monthName} ${s.selectedYear}: ${formatRupees(item.total)} across ${item.count} entries, ${
        state.monthlyBudget > 0
          ? `${remainingBudgetText} remaining budget`
          : remainingBudgetText
      }`
    );
    btn.setAttribute('aria-pressed', String(isSelected));

    btn.innerHTML = `
      <span class="month-bar-val">${item.total > 0 ? formatCompactRupees(item.total) : '—'}</span>
      <div class="month-bar-track">
        <div class="month-bar-fill" style="height:${heightPct}%"></div>
      </div>
      <span class="month-bar-label">${monthName}</span>
    `;

    btn.addEventListener('mouseenter', (e) => {
      const budgetNote =
        state.monthlyBudget > 0
          ? `${Math.round((item.total / state.monthlyBudget) * 100)}% of limit`
          : `${item.count} entries`;
      els.chartTooltip.innerHTML = `
        <div class="tooltip-head">
          <span class="tooltip-dot" style="background:${isOver ? '#c86546' : isCurrent ? '#285948' : '#98b5aa'}"></span>
          <span>${monthName} ${s.selectedYear}</span>
        </div>
        <div class="tooltip-row">
          <span>Total</span>
          <strong>${formatRupees(item.total)}</strong>
        </div>
        <div class="tooltip-row">
          <span>Entries</span>
          <strong>${item.count} (${budgetNote})</strong>
        </div>
        <div class="tooltip-row">
          <span>Remaining budget</span>
          <strong>${formatRemainingBudget(item.total)}</strong>
        </div>
      `;
      els.chartTooltip.classList.remove('hidden');
      positionTooltip(e);
    });

    btn.addEventListener('mousemove', positionTooltip);
    btn.addEventListener('mouseleave', () => els.chartTooltip.classList.add('hidden'));

    btn.addEventListener('click', () => {
      if (state.selectedHistoryMonth === item.month) {
        applyPresetDates('current-month');
      } else {
        state.selectedHistoryMonth = item.month;
        state.filters.preset = 'custom';
        state.filters.category = '';
        els.categoryFilter.value = '';
        const { first, last } = monthBoundsFromKey(item.month);
        state.filters.startDate = first;
        state.filters.endDate = last;
        els.startDateFilter.value = first;
        els.endDateFilter.value = last;
        els.presetChips.forEach((chip) => {
          chip.classList.toggle('active', chip.dataset.preset === 'custom');
        });
      }
      refreshAll();
    });

    els.yearlyBarsGrid.appendChild(btn);
  });
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

function buildSectorPath(cx, cy, outerR, innerR, startAngle, endAngle) {
  const sweep = endAngle - startAngle;
  const largeArc = sweep > 180 ? 1 : 0;
  const outerStart = polarToCartesian(cx, cy, outerR, startAngle);
  const outerEnd = polarToCartesian(cx, cy, outerR, endAngle);

  if (innerR <= 0) {
    return [
      `M ${cx} ${cy}`,
      `L ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
      `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
      'Z'
    ].join(' ');
  }

  const innerEnd = polarToCartesian(cx, cy, innerR, endAngle);
  const innerStart = polarToCartesian(cx, cy, innerR, startAngle);

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z'
  ].join(' ');
}

function renderCircleChart() {
  const s = state.summary;
  if (!s) return;

  const monthName = formatMonthLabel(s.selectedMonth);
  els.chartTitle.textContent = `${monthName} breakdown`;

  const breakdown = s.selectedMonthBreakdown || [];
  const total = s.selectedMonthTotal || 0;

  if (breakdown.length === 0 || total <= 0) {
    els.chartSvgWrap.classList.add('hidden');
    els.chartEmptyState.classList.remove('hidden');
    els.chartEmptyCopy.textContent = `No expenses recorded for ${monthName}.`;
    els.chartLegend.innerHTML = '';
    els.chartActiveFilterBar.classList.add('hidden');
    return;
  }

  els.chartSvgWrap.classList.remove('hidden');
  els.chartEmptyState.classList.add('hidden');

  els.circleChartSvg.innerHTML = '';

  const cx = 140;
  const cy = 140;
  const outerR = 114;
  const innerR = 70;

  let currentAngle = 0;

  breakdown.forEach((item, index) => {
    const fraction = item.total / total;
    const sliceAngle = breakdown.length === 1 ? 359.99 : Math.max(fraction * 360, 2);
    const startAngle = currentAngle;
    const endAngle = Math.min(360, currentAngle + sliceAngle);
    currentAngle = endAngle;

    const meta = CATEGORY_META[item.category] || CATEGORY_META.Other;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', buildSectorPath(cx, cy, outerR, innerR, startAngle, endAngle));
    path.setAttribute('fill', meta.color);
    path.setAttribute('stroke', 'var(--chart-separator)');
    path.setAttribute('stroke-width', breakdown.length === 1 ? '0' : '2.5');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('tabindex', '0');
    path.setAttribute('role', 'button');
    path.setAttribute(
      'aria-label',
      `${item.category}: ${formatRupees(item.total)}, ${Math.round(fraction * 100)}% of ${monthName}`
    );
    path.classList.add('chart-slice');
    path.dataset.category = item.category;
    path.dataset.index = String(index);

    path.addEventListener('mouseenter', (e) => handleSliceHover(item, fraction, e));
    path.addEventListener('mousemove', (e) => positionTooltip(e));
    path.addEventListener('mouseleave', clearSliceHover);
    path.addEventListener('focus', () => handleSliceHover(item, fraction));
    path.addEventListener('blur', clearSliceHover);
    path.addEventListener('click', () => toggleCategoryFilter(item.category));
    path.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleCategoryFilter(item.category);
      }
    });

    els.circleChartSvg.appendChild(path);
  });

  updateCenterReadout(null);

  if (state.filters.category) {
    els.chartActiveFilterBar.classList.remove('hidden');
    els.chartActiveCategoryName.textContent = state.filters.category;
  } else {
    els.chartActiveFilterBar.classList.add('hidden');
  }

  els.chartLegend.innerHTML = '';
  breakdown.forEach((item) => {
    const pct = Math.round((item.total / total) * 100);
    const meta = CATEGORY_META[item.category] || CATEGORY_META.Other;
    const li = document.createElement('li');
    li.className = 'legend-item';
    li.dataset.category = item.category;
    if (state.filters.category === item.category) {
      li.classList.add('is-selected');
    }
    li.innerHTML = `
      <span class="legend-swatch" style="background:${meta.color}"></span>
      <span class="legend-name">${escapeHtml(item.category)}</span>
      <span class="legend-pct">${pct}%</span>
      <span class="legend-amt">${formatRupees(item.total)}</span>
    `;
    li.addEventListener('mouseenter', () => handleSliceHover(item, item.total / total));
    li.addEventListener('mouseleave', clearSliceHover);
    li.addEventListener('click', () => toggleCategoryFilter(item.category));
    els.chartLegend.appendChild(li);
  });

  syncChartVisualStates();
}

function updateCenterReadout(hoveredItem) {
  const s = state.summary;
  if (!s) return;
  if (hoveredItem) {
    const pct = s.selectedMonthTotal > 0 ? Math.round((hoveredItem.total / s.selectedMonthTotal) * 100) : 0;
    els.centerCaption.textContent = hoveredItem.category;
    els.centerAmount.textContent = formatRupees(hoveredItem.total);
    els.centerMeta.textContent = `${pct}% · ${hoveredItem.count} ${hoveredItem.count === 1 ? 'entry' : 'entries'}`;
  } else {
    els.centerCaption.textContent = 'Month total';
    els.centerAmount.textContent = formatRupees(s.selectedMonthTotal);
    els.centerMeta.textContent = `${s.selectedMonthCount} ${s.selectedMonthCount === 1 ? 'entry' : 'entries'}`;
  }
}

function handleSliceHover(item, fraction, event) {
  state.hoveredCategory = item.category;
  syncChartVisualStates();
  updateCenterReadout(item);

  const meta = CATEGORY_META[item.category] || CATEGORY_META.Other;
  const pct = Math.round(fraction * 100);
  els.chartTooltip.innerHTML = `
    <div class="tooltip-head">
      <span class="tooltip-dot" style="background:${meta.color}"></span>
      <span>${escapeHtml(item.category)}</span>
    </div>
    <div class="tooltip-row">
      <span>Spent</span>
      <strong>${formatRupees(item.total)}</strong>
    </div>
    <div class="tooltip-row">
      <span>Share</span>
      <strong>${pct}% (${item.count})</strong>
    </div>
  `;
  if (event) {
    els.chartTooltip.classList.remove('hidden');
    positionTooltip(event);
  }
}

function positionTooltip(event) {
  const pad = 14;
  const rect = els.chartTooltip.getBoundingClientRect();
  let x = event.clientX + pad;
  let y = event.clientY - rect.height - pad;
  if (x + rect.width > window.innerWidth - 10) {
    x = event.clientX - rect.width - pad;
  }
  if (y < 10) {
    y = event.clientY + pad;
  }
  els.chartTooltip.style.left = `${x}px`;
  els.chartTooltip.style.top = `${y}px`;
}

function clearSliceHover() {
  state.hoveredCategory = null;
  els.chartTooltip.classList.add('hidden');
  syncChartVisualStates();
  updateCenterReadout(null);
}

function syncChartVisualStates() {
  const activeFocus = state.hoveredCategory || state.filters.category || null;
  els.circleChartSvg.querySelectorAll('.chart-slice').forEach((slice) => {
    const cat = slice.dataset.category;
    slice.classList.toggle('is-hovered', state.hoveredCategory === cat);
    slice.classList.toggle('is-selected', state.filters.category === cat);
    slice.classList.toggle('is-dimmed', Boolean(activeFocus && activeFocus !== cat));
  });

  els.chartLegend.querySelectorAll('.legend-item').forEach((item) => {
    const cat = item.dataset.category;
    item.classList.toggle('is-hovered', state.hoveredCategory === cat);
    item.classList.toggle('is-selected', state.filters.category === cat);
  });
}

function toggleCategoryFilter(category) {
  state.filters.category = state.filters.category === category ? '' : category;
  els.categoryFilter.value = state.filters.category;
  refreshAll();
}

function hasCustomFilters() {
  const { first, last } = currentMonthBoundsISO();
  return Boolean(
    state.filters.category ||
      state.filters.paymentMethod ||
      state.filters.search.trim() ||
      state.filters.startDate !== first ||
      state.filters.endDate !== last ||
      state.filters.sort !== 'date_desc'
  );
}

function renderExpenseList() {
  const count = state.expenses.length;
  els.filterResultSummary.textContent = `${count} ${count === 1 ? 'expense' : 'expenses'} · Total ${formatRupees(state.filteredTotal)}`;
  els.resetFiltersBtn.classList.toggle('hidden', !hasCustomFilters());

  els.expenseList.innerHTML = '';

  if (count === 0) {
    els.ledgerEmptyState.classList.remove('hidden');
    const filtered = Boolean(
      state.filters.category ||
        state.filters.paymentMethod ||
        state.filters.search.trim() ||
        state.filters.startDate ||
        state.filters.endDate
    );
    els.ledgerEmptyTitle.textContent = filtered ? 'No matching expenses' : 'No expenses yet';
    els.ledgerEmptyCopy.textContent = filtered
      ? 'No entries matched your current category, mode, or date filter.'
      : 'Start logging your daily rupee spending to build your monthly & yearly history.';
    els.emptyResetBtn.classList.toggle('hidden', !filtered);
    return;
  }

  els.ledgerEmptyState.classList.add('hidden');

  for (const exp of state.expenses) {
    const meta = CATEGORY_META[exp.category] || CATEGORY_META.Other;
    const li = document.createElement('li');
    li.className = 'expense-item';

    const isConfirming = state.confirmDeleteId === exp.id;
    const actionsHtml = isConfirming
      ? `
        <div class="inline-confirm">
          <span>Delete?</span>
          <button type="button" class="btn btn-sm btn-danger-solid" data-action="confirm-delete" data-id="${exp.id}">Yes</button>
          <button type="button" class="btn btn-sm btn-ghost" data-action="cancel-delete" data-id="${exp.id}">No</button>
        </div>
      `
      : `
        <button type="button" class="icon-btn" data-action="edit" data-id="${exp.id}" title="Edit expense" aria-label="Edit ${escapeHtml(exp.description)}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
            <path d="M12 20H21M16.5 3.5A2.12 2.12 0 0 1 19.5 6.5L7 19L3 20L4 16L16.5 3.5Z" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
        <button type="button" class="icon-btn danger" data-action="ask-delete" data-id="${exp.id}" title="Delete expense" aria-label="Delete ${escapeHtml(exp.description)}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
            <path d="M3 6H21M8 6V4C8 3.45 8.45 3 9 3H15C15.55 3 16 3.45 16 4V6M19 6L18.1 19.1A2 2 0 0 1 16.1 21H7.9A2 2 0 0 1 5.9 19.1L5 6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      `;

    li.innerHTML = `
      <span class="expense-cat-dot" style="background:${meta.color}" aria-hidden="true"></span>
      <div class="expense-main">
        <div class="expense-desc">${escapeHtml(exp.description)}</div>
        <div class="expense-meta">
          <span class="category-tag" style="background:${meta.tint};color:${meta.color}">${escapeHtml(exp.category)}</span>
          <span class="mode-badge">${escapeHtml(exp.paymentMethod || 'UPI')}</span>
          <span class="mono">${formatShortDate(exp.date)}</span>
        </div>
      </div>
      <div class="expense-amount">${formatRupees(exp.amount)}</div>
      <div class="expense-actions">${actionsHtml}</div>
    `;

    els.expenseList.appendChild(li);
  }
}

function openExpenseModal(expense = null) {
  els.formErrorText.classList.add('hidden');
  els.formErrorText.textContent = '';

  if (expense) {
    els.modalTitle.textContent = 'Edit expense';
    els.saveExpenseBtn.textContent = 'Update expense';
    els.quickTemplatesWrap.classList.add('hidden');
    els.expenseIdInput.value = String(expense.id);
    els.amountInput.value = Number(expense.amount).toFixed(2);
    els.dateInput.value = expense.date;
    els.descriptionInput.value = expense.description;
    selectModalCategory(expense.category);
    selectModalPayment(expense.paymentMethod || 'UPI');
  } else {
    els.modalTitle.textContent = 'Log expense';
    els.saveExpenseBtn.textContent = 'Save expense';
    els.quickTemplatesWrap.classList.remove('hidden');
    els.expenseIdInput.value = '';
    els.amountInput.value = '';
    els.dateInput.value = todayISO();
    els.descriptionInput.value = '';
    selectModalCategory(state.filters.category || CATEGORIES[0]);
    selectModalPayment(state.filters.paymentMethod || 'UPI');
  }

  els.modalBackdrop.classList.remove('hidden');
  setTimeout(() => els.amountInput.focus(), 20);
}

function closeExpenseModal() {
  els.modalBackdrop.classList.add('hidden');
}

function exportVisibleCsv() {
  if (state.expenses.length === 0) {
    showToast('No expenses in the current view to export.');
    return;
  }
  const header = ['Date', 'Category', 'Payment Mode', 'Description', 'Amount (INR)'];
  const rows = state.expenses.map((e) => [
    e.date,
    `"${String(e.category).replace(/"/g, '""')}"`,
    `"${String(e.paymentMethod || 'UPI').replace(/"/g, '""')}"`,
    `"${String(e.description).replace(/"/g, '""')}"`,
    Number(e.amount).toFixed(2)
  ]);
  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `money-tracker-expenses-${todayISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast('Exported visible expenses as CSV.');
}

async function importExpensesCsv(file) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith('.csv') || file.size > 750000) {
    showToast('Choose a CSV file smaller than 750 KB.');
    return;
  }

  els.importCsvBtn.disabled = true;
  try {
    const result = await apiFetch('/api/expenses/import', {
      method: 'POST',
      body: JSON.stringify({ csv: await file.text() })
    });
    await refreshAllExpensesAfterImport();
    showToast(`Imported ${result.imported} expenses. Showing all entries.`);
  } catch (err) {
    showToast(`CSV import failed: ${err.message}`);
  } finally {
    els.importCsvBtn.disabled = false;
    els.importCsvInput.value = '';
  }
}

function refreshAllExpensesAfterImport() {
  state.filters.category = '';
  state.filters.paymentMethod = '';
  state.filters.search = '';
  state.filters.sort = 'date_desc';
  state.selectedYear = String(new Date().getFullYear());
  els.categoryFilter.value = '';
  els.paymentFilter.value = '';
  els.searchInput.value = '';
  els.sortSelect.value = 'date_desc';
  applyPresetDates('all');
  return refreshAll();
}

function bindEvents() {
  els.themeToggleBtn.addEventListener('click', () => {
    setTheme(document.documentElement.dataset.theme === 'night' ? 'day' : 'night');
  });

  els.editBudgetBtn.addEventListener('click', () => {
    els.budgetInput.value = state.monthlyBudget > 0 ? String(state.monthlyBudget) : '';
    els.budgetInlineForm.classList.remove('hidden');
    els.budgetInput.focus();
  });

  els.cancelBudgetBtn.addEventListener('click', () => {
    els.budgetInlineForm.classList.add('hidden');
  });

  els.budgetInlineForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = Number(els.budgetInput.value || 0);
    if (!Number.isFinite(val) || val < 0) {
      showToast('Please enter a valid monthly limit in ₹.');
      return;
    }
    await apiFetch('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ monthlyBudget: val })
    });
    els.budgetInlineForm.classList.add('hidden');
    await refreshAll();
    showToast('Monthly limit updated.');
  });

  els.prevYearBtn.addEventListener('click', () => {
    state.selectedYear = String(Number(state.selectedYear) - 1);
    refreshAll();
  });

  els.nextYearBtn.addEventListener('click', () => {
    state.selectedYear = String(Number(state.selectedYear) + 1);
    refreshAll();
  });

  els.clearChartFilterBtn.addEventListener('click', () => {
    state.filters.category = '';
    els.categoryFilter.value = '';
    refreshAll();
  });

  els.presetChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const preset = chip.dataset.preset;
      if (preset === 'custom') {
        state.filters.preset = 'custom';
        state.selectedHistoryMonth = '';
        els.presetChips.forEach((c) => c.classList.toggle('active', c.dataset.preset === 'custom'));
        els.startDateFilter.focus();
        return;
      }
      applyPresetDates(preset);
      refreshAll();
    });
  });

  els.categoryFilter.addEventListener('change', () => {
    state.filters.category = els.categoryFilter.value;
    refreshAll();
  });

  els.paymentFilter.addEventListener('change', () => {
    state.filters.paymentMethod = els.paymentFilter.value;
    refreshAll();
  });

  const handleDateChange = () => {
    state.filters.startDate = els.startDateFilter.value;
    state.filters.endDate = els.endDateFilter.value;
    state.filters.preset = 'custom';
    state.selectedHistoryMonth = '';
    els.presetChips.forEach((c) => c.classList.toggle('active', c.dataset.preset === 'custom'));
    refreshAll();
  };

  els.startDateFilter.addEventListener('change', handleDateChange);
  els.endDateFilter.addEventListener('change', handleDateChange);

  els.sortSelect.addEventListener('change', () => {
    state.filters.sort = els.sortSelect.value;
    refreshAll();
  });

  let searchTimer = null;
  els.searchInput.addEventListener('input', () => {
    state.filters.search = els.searchInput.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      refreshAll();
    }, 180);
  });

  const resetAllFilters = () => {
    state.filters.category = '';
    state.filters.paymentMethod = '';
    state.filters.search = '';
    state.filters.sort = 'date_desc';
    state.selectedYear = String(new Date().getFullYear());
    els.categoryFilter.value = '';
    els.paymentFilter.value = '';
    els.searchInput.value = '';
    els.sortSelect.value = 'date_desc';
    applyPresetDates('current-month');
    refreshAll();
  };

  els.resetFiltersBtn.addEventListener('click', resetAllFilters);
  els.emptyResetBtn.addEventListener('click', resetAllFilters);
  els.deleteMonthBtn.addEventListener('click', async () => {
    const month = els.deleteMonthInput.value;
    if (!month) {
      showToast('Choose a month to delete.');
      return;
    }

    const monthLabel = formatMonthLabel(month);
    if (!window.confirm(`Permanently delete all expenses for ${monthLabel}?`)) return;

    els.deleteMonthBtn.disabled = true;
    try {
      const result = await apiFetch(`/api/expenses?month=${encodeURIComponent(month)}`, {
        method: 'DELETE'
      });
      await refreshAll();
      const expenseLabel = result.deleted === 1 ? 'expense' : 'expenses';
      showToast(
        result.deleted
          ? `Deleted ${result.deleted} ${expenseLabel} for ${monthLabel}.`
          : `No expenses found for ${monthLabel}.`
      );
    } catch (err) {
      showToast(`Could not delete month expenses: ${err.message}`);
    } finally {
      els.deleteMonthBtn.disabled = false;
    }
  });
  els.importCsvBtn.addEventListener('click', () => els.importCsvInput.click());
  els.importCsvInput.addEventListener('change', () => {
    importExpensesCsv(els.importCsvInput.files[0]);
  });
  els.exportCsvBtn.addEventListener('click', exportVisibleCsv);

  els.quickTemplates.addEventListener('click', (e) => {
    const btn = e.target.closest('.quick-chip');
    if (!btn) return;
    els.amountInput.value = btn.dataset.amount;
    els.descriptionInput.value = btn.dataset.desc;
    selectModalCategory(btn.dataset.cat);
    els.amountInput.focus();
  });

  els.openAddModalBtn.addEventListener('click', () => openExpenseModal());
  els.chartAddFirstBtn.addEventListener('click', () => openExpenseModal());
  els.emptyAddBtn.addEventListener('click', () => openExpenseModal());
  els.closeModalBtn.addEventListener('click', closeExpenseModal);
  els.cancelModalBtn.addEventListener('click', closeExpenseModal);

  els.modalBackdrop.addEventListener('click', (e) => {
    if (e.target === els.modalBackdrop) closeExpenseModal();
  });

  window.addEventListener(
    'scroll',
    () => {
      els.chartTooltip.classList.add('hidden');
    },
    true
  );

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.modalBackdrop.classList.contains('hidden')) {
      closeExpenseModal();
      return;
    }
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (
      e.key.toLowerCase() === 'n' &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      !isTyping &&
      els.modalBackdrop.classList.contains('hidden')
    ) {
      e.preventDefault();
      openExpenseModal();
    } else if (
      e.key === '/' &&
      !isTyping &&
      els.modalBackdrop.classList.contains('hidden')
    ) {
      e.preventDefault();
      els.searchInput.focus();
    }
  });

  els.expenseForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = els.expenseIdInput.value ? Number(els.expenseIdInput.value) : null;
    const payload = {
      amount: Number(els.amountInput.value),
      category: els.categoryInput.value,
      paymentMethod: els.paymentInput.value || 'UPI',
      date: els.dateInput.value,
      description: els.descriptionInput.value.trim()
    };

    try {
      if (id) {
        await apiFetch(`/api/expenses/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        showToast('Expense updated.');
      } else {
        await apiFetch('/api/expenses', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        showToast('Expense saved.');
      }
      closeExpenseModal();
      await refreshAll();
    } catch (err) {
      els.formErrorText.textContent = err.message;
      els.formErrorText.classList.remove('hidden');
    }
  });

  els.expenseList.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = Number(btn.dataset.id);

    if (action === 'edit') {
      const expense = state.expenses.find((item) => item.id === id);
      if (expense) openExpenseModal(expense);
      return;
    }

    if (action === 'ask-delete') {
      state.confirmDeleteId = id;
      renderExpenseList();
      return;
    }

    if (action === 'cancel-delete') {
      state.confirmDeleteId = null;
      renderExpenseList();
      return;
    }

    if (action === 'confirm-delete') {
      await apiFetch(`/api/expenses/${id}`, { method: 'DELETE' });
      state.confirmDeleteId = null;
      await refreshAll();
      showToast('Expense deleted.');
    }
  });
}

(async function init() {
  initializeTheme();
  populateControls();
  els.deleteMonthInput.value = todayISO().slice(0, 7);
  applyPresetDates('current-month');
  bindEvents();
  try {
    await refreshAll();
  } catch (err) {
    showToast(`Failed to load expenses: ${err.message}`);
  }
})();
