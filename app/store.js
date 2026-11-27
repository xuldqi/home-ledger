// HomeLedger's data store: the household's transactions, budgets and goals,
// kept in localStorage so the site works with no server and no account.
// On first run it seeds a realistic sample household (six months of entries,
// clearly labelled as sample data in the footer of the app) so every page has
// something real to show; the household can clear it from the Insights page.
//
// Shape:
//   state = {
//     transactions: [{id, date: 'YYYY-MM-DD', type: 'in'|'out', category, note, amount}],
//     budgets: { [category]: monthlyAmount },
//     goals: [{id, name, target, saved}],
//     seeded: true|false,
//   }

const KEY = 'homeledger-v1';

export const EXPENSE_CATEGORIES = [
  'Housing', 'Groceries', 'Dining', 'Transport', 'Utilities',
  'Healthcare', 'Education', 'Entertainment', 'Shopping', 'Travel', 'Other',
];
export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Interest', 'Other income'];

export const CATEGORY_COLORS = {
  Housing: '#2456a6', Groceries: '#2e7d4f', Dining: '#e07b39', Transport: '#7a5fb5',
  Utilities: '#c9920e', Healthcare: '#c2486b', Education: '#2a9d8f', Entertainment: '#e05252',
  Shopping: '#5b8e7d', Travel: '#4a6fa5', Other: '#8a93a5',
  Salary: '#2e7d4f', Freelance: '#2a9d8f', Interest: '#c9920e', 'Other income': '#8a93a5',
};

let state = null;

export function monthKey(date) {
  return date.slice(0, 7); // 'YYYY-MM'
}

export function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function money(n) {
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n % 1 ? 2 : 0 });
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: keep in memory */ }
}

export function load() {
  if (state) return state;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { state = JSON.parse(raw); return state; }
  } catch { /* fall through to seed */ }
  state = seed();
  save();
  return state;
}

export function addTransaction(tx) {
  state.transactions.push({ ...tx, id: `t${Date.now().toString(36)}${state.transactions.length}` });
  save();
}

export function deleteTransaction(id) {
  state.transactions = state.transactions.filter((t) => t.id !== id);
  save();
}

export function setBudget(category, amount) {
  if (amount > 0) state.budgets[category] = amount;
  else delete state.budgets[category];
  save();
}

export function addGoal(name, target) {
  state.goals.push({ id: `g${Date.now().toString(36)}${state.goals.length}`, name, target, saved: 0 });
  save();
}

export function contribute(goalId, amount) {
  const g = state.goals.find((x) => x.id === goalId);
  if (g) { g.saved = Math.max(0, Math.min(g.target, g.saved + amount)); save(); }
}

export function deleteGoal(goalId) {
  state.goals = state.goals.filter((g) => g.id !== goalId);
  save();
}

export function clearAll() {
  state = { transactions: [], budgets: {}, goals: [], seeded: false };
  save();
}

// Totals for one month: {income, spending, byCategory: {cat: amount}}.
export function monthTotals(key) {
  const byCategory = {};
  let income = 0, spending = 0;
  for (const t of state.transactions) {
    if (monthKey(t.date) !== key) continue;
    if (t.type === 'in') income += t.amount;
    else { spending += t.amount; byCategory[t.category] = (byCategory[t.category] || 0) + t.amount; }
  }
  return { income, spending, balance: income - spending, byCategory };
}

// The last n month keys ending at `endKey`, oldest first.
export function lastMonths(endKey, n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(shiftMonth(endKey, -i));
  return out;
}

// --- Seed -----------------------------------------------------------------
// A deterministic sample household: two salaries, rent, and the usual spread
// of spending, for the current month and the five before it. Variation between
// months comes from a fixed table, never from Math.random, so the sample is
// the same on every machine.

const SEED_SPENDING = [
  // [category, day, note, amount] — repeated each month with a per-month factor
  ['Housing', 1, 'Rent', 1850],
  ['Utilities', 12, 'Electricity, water and internet', 214],
  ['Groceries', 3, 'Weekly supermarket run', 168],
  ['Groceries', 10, 'Weekly supermarket run', 154],
  ['Groceries', 17, 'Weekly supermarket run', 171],
  ['Groceries', 24, 'Weekly supermarket run', 149],
  ['Dining', 6, 'Dinner with friends', 86],
  ['Dining', 15, 'Family lunch out', 64],
  ['Dining', 21, 'Takeaway night', 42],
  ['Transport', 5, 'Fuel', 78],
  ['Transport', 8, 'Transit passes', 96],
  ['Transport', 19, 'Fuel', 71],
  ['Healthcare', 14, 'Pharmacy', 38],
  ['Education', 2, 'School supplies and course fees', 240],
  ['Entertainment', 9, 'Streaming subscriptions', 32],
  ['Entertainment', 23, 'Cinema for two', 28],
  ['Shopping', 11, 'Clothes for the kids', 117],
  ['Shopping', 26, 'Household items', 58],
];
const MONTH_FACTORS = [0.94, 1.0, 1.06, 0.98, 1.12, 1.0]; // oldest → newest
const EXTRA_BY_MONTH = [
  [['Travel', 18, 'Weekend trip — train tickets', 212], ['Travel', 19, 'Weekend trip — hotel', 268]],
  [],
  [['Healthcare', 20, 'Dental check-up', 145]],
  [['Shopping', 16, 'New shoes', 89]],
  [['Dining', 27, 'Anniversary dinner', 128], ['Entertainment', 28, 'Concert tickets', 96]],
  [['Healthcare', 7, 'Prescriptions', 44]],
];

function seed() {
  const transactions = [];
  const thisMonth = currentMonth();
  const months = lastMonths(thisMonth, 6);
  months.forEach((key, mi) => {
    const [y, m] = key.split('-').map(Number);
    const day = (d) => `${key}-${String(Math.min(d, 28)).padStart(2, '0')}`;
    const factor = MONTH_FACTORS[mi];
    transactions.push(
      { id: `s${mi}a`, date: day(1), type: 'in', category: 'Salary', note: 'Salary — Alex', amount: 4250 },
      { id: `s${mi}b`, date: day(15), type: 'in', category: 'Salary', note: 'Salary — Sam', amount: 3180 },
    );
    if (mi % 2 === 1) {
      transactions.push({ id: `s${mi}c`, date: day(20), type: 'in', category: 'Freelance', note: 'Freelance design work', amount: 420 });
    }
    for (const [cat, d, note, amt] of SEED_SPENDING) {
      transactions.push({
        id: `s${mi}-${cat}-${d}`, date: day(d), type: 'out', category: cat, note,
        amount: Math.round(amt * factor * 100) / 100,
      });
    }
    for (const [cat, d, note, amt] of EXTRA_BY_MONTH[mi]) {
      transactions.push({ id: `s${mi}x${d}`, date: day(d), type: 'out', category: cat, note, amount: amt });
    }
    void y; void m;
  });
  return {
    transactions,
    budgets: {
      Housing: 1900, Groceries: 700, Dining: 350, Transport: 260, Utilities: 220,
      Healthcare: 200, Education: 300, Entertainment: 200, Shopping: 320, Travel: 250,
    },
    goals: [
      { id: 'g1', name: 'Emergency fund', target: 15000, saved: 8600 },
      { id: 'g2', name: 'Japan trip next spring', target: 4200, saved: 1750 },
      { id: 'g3', name: 'New laptop', target: 1800, saved: 1240 },
    ],
    seeded: true,
  };
}
