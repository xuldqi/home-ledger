// Insights: the patterns behind the numbers — six months side by side, the
// categories that dominate spending, the biggest single outlay, and the daily
// burn rate. Also home to the data tools: export the ledger as CSV, and clear
// the sample household to start fresh.

import {
  load, clearAll, currentMonth, monthLabel, monthTotals, lastMonths, shiftMonth, money,
  CATEGORY_COLORS,
} from './store.js';

export function render(app) {
  const s = load();
  const cur = currentMonth();
  const months = lastMonths(cur, 6);
  const totals = months.map((k) => ({ key: k, ...monthTotals(k) }));
  const catTotals = {};
  let biggest = null;
  for (const t of s.transactions) {
    if (t.type !== 'out') continue;
    catTotals[t.category] = (catTotals[t.category] || 0) + t.amount;
    if (!biggest || t.amount > biggest.amount) biggest = t;
  }
  const grandOut = Object.values(catTotals).reduce((a, v) => a + v, 0) || 1;
  const topCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const daysElapsed = new Date().getDate();
  const curTotals = monthTotals(cur);
  const dailyAvg = curTotals.spending / Math.max(1, daysElapsed);
  const avgRate = (() => {
    const withIncome = totals.filter((t) => t.income > 0);
    if (!withIncome.length) return 0;
    return Math.round((withIncome.reduce((a, t) => a + t.balance / t.income, 0) / withIncome.length) * 100);
  })();
  // The category whose spending moved most against last month — the habit
  // change most worth a look. Only categories with a real base last month
  // count, so a $5 blip cannot headline.
  const prevTotals = monthTotals(shiftMonth(cur, -1));
  const prevName = monthLabel(shiftMonth(cur, -1)).split(' ')[0];
  const curName = monthLabel(cur).split(' ')[0];
  let mover = null;
  for (const [cat, before] of Object.entries(prevTotals.byCategory)) {
    if (before < 40) continue;
    const nowAmt = curTotals.byCategory[cat] || 0;
    const change = (nowAmt - before) / before;
    if (!mover || Math.abs(change) > Math.abs(mover.change)) mover = { cat, before, nowAmt, change };
  }
  const avgRow = {
    income: totals.reduce((a, t) => a + t.income, 0) / totals.length,
    spending: totals.reduce((a, t) => a + t.spending, 0) / totals.length,
    balance: totals.reduce((a, t) => a + t.balance, 0) / totals.length,
  };

  app.innerHTML = `
    <h1>Insights</h1>
    <p class="lede">Six months side by side, and what they say about the household's habits.</p>

    <div class="kpis" style="grid-template-columns:repeat(3,1fr)">
      <div class="kpi"><div class="kpi-label">Average savings rate</div><div class="kpi-value">${avgRate}%</div><div class="kpi-sub">Across the last six months</div></div>
      <div class="kpi"><div class="kpi-label">Spending per day, ${monthLabel(cur).split(' ')[0]}</div><div class="kpi-value">${money(Math.round(dailyAvg))}</div><div class="kpi-sub">${money(curTotals.spending)} over ${daysElapsed} days so far</div></div>
      <div class="kpi"><div class="kpi-label">Biggest single expense</div><div class="kpi-value">${biggest ? money(biggest.amount) : '—'}</div><div class="kpi-sub">${biggest ? `${biggest.note} · ${biggest.date}` : 'No expenses recorded'}</div></div>
    </div>

    ${mover ? `<div class="note">Biggest change this month: <strong>${mover.cat}</strong> is
    ${mover.change >= 0 ? 'up' : 'down'} ${Math.abs(Math.round(mover.change * 100))}% on ${prevName} —
    ${money(Math.round(mover.nowAmt))} in ${curName} against ${money(Math.round(mover.before))} last month.</div>` : ''}

    <h2>Six months side by side</h2>
    <div class="table-wrap"><table class="data">
      <thead><tr><th>Month</th><th class="num">Income</th><th class="num">Spending</th><th class="num">Balance</th><th class="num">Savings rate</th></tr></thead>
      <tbody>${totals.map((t) => `
        <tr><td>${monthLabel(t.key)}</td><td class="num">${money(t.income)}</td><td class="num">${money(t.spending)}</td>
        <td class="num" style="color:${t.balance >= 0 ? 'var(--green)' : 'var(--red)'};font-weight:600">${money(t.balance)}</td>
        <td class="num">${t.income > 0 ? Math.round((t.balance / t.income) * 100) : 0}%</td></tr>`).join('')}
      </tbody>
      <tfoot><tr><td>Monthly average</td><td class="num">${money(Math.round(avgRow.income))}</td><td class="num">${money(Math.round(avgRow.spending))}</td>
        <td class="num">${money(Math.round(avgRow.balance))}</td><td class="num">${avgRate}%</td></tr></tfoot>
    </table></div>

    <h2>Where the money goes, all six months</h2>
    <div class="card">
      ${topCats.map(([cat, v]) => `
        <div class="progress-row">
          <div class="progress-head"><span class="name"><span class="chip" style="background:${CATEGORY_COLORS[cat] || '#8a93a5'}">${cat}</span></span>
          <span class="nums"><strong>${money(Math.round(v))}</strong> · ${Math.round((v / grandOut) * 100)}% of all spending</span></div>
          <div class="progress-track"><div class="progress-fill" style="width:${Math.round((v / grandOut) * 100)}%;background:${CATEGORY_COLORS[cat] || '#8a93a5'}"></div></div>
        </div>`).join('')}
      <p class="card-sub" style="margin-top:10px">Housing is usually the fixed anchor of a household budget; the categories below it are where choices live.</p>
    </div>

    <h2>Your data</h2>
    <div class="card">
      <p class="card-sub">Everything lives in this browser's local storage — nothing is uploaded, ever.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn secondary" id="export">Download the ledger as CSV</button>
        ${s.seeded ? '<button class="btn danger" id="clear">Clear the sample data and start fresh</button>' : '<button class="btn danger" id="clear">Delete all my data</button>'}
      </div>
    </div>`;

  app.querySelector('#export').addEventListener('click', () => {
    const rows = [['date', 'type', 'category', 'note', 'amount'],
      ...[...s.transactions].sort((a, b) => a.date.localeCompare(b.date))
        .map((t) => [t.date, t.type === 'in' ? 'income' : 'spending', t.category, `"${String(t.note).replace(/"/g, '""')}"`, t.amount.toFixed(2)])];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'homeledger-transactions.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  });
  app.querySelector('#clear').addEventListener('click', () => { clearAll(); render(app); });
}
