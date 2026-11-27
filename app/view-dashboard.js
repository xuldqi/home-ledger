// Dashboard: the month at a glance — income, spending, balance and savings
// rate; six months of cash flow; where this month's money went; how the
// budgets are doing; and the most recent entries.

import {
  load, currentMonth, monthLabel, shiftMonth, monthTotals, lastMonths, money,
  CATEGORY_COLORS,
} from './store.js';
import { cashFlowChart, donut } from './charts.js';

let month = currentMonth();

export function render(app) {
  const s = load();
  const t = monthTotals(month);
  const rate = t.income > 0 ? Math.round((t.balance / t.income) * 100) : 0;
  const prevKey = shiftMonth(month, -1);
  const prev = monthTotals(prevKey);
  const prevName = monthLabel(prevKey).split(' ')[0];
  const prevRate = prev.income > 0 ? Math.round((prev.balance / prev.income) * 100) : 0;
  const hasPrev = prev.income > 0 || prev.spending > 0;
  // Signed % change of `now` against `before`; '' when there is nothing to compare.
  const delta = (now, before) => (before > 0 ? `${now >= before ? '+' : '−'}${Math.abs(Math.round(((now - before) / before) * 100))}%` : '');
  // Month pace, only meaningful for the month still in progress: how much of
  // the total budget a steady spend would have used by today, and what is
  // still safe to spend per remaining day.
  const isCurrent = month === currentMonth();
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dayOfMonth = now.getDate();
  const paceFrac = dayOfMonth / daysInMonth;
  const totalBudget = Object.values(s.budgets).reduce((a, v) => a + v, 0);
  const paceExpected = totalBudget * paceFrac;
  const paceDiff = t.spending - paceExpected;
  const daysLeft = daysInMonth - dayOfMonth;
  const safePerDay = totalBudget > 0 && daysLeft > 0 ? (totalBudget - t.spending) / daysLeft : 0;
  const flow = lastMonths(month, 6).map((k) => {
    const mt = monthTotals(k);
    return { label: new Date(`${k}-02`).toLocaleDateString('en-US', { month: 'short' }), income: mt.income, spending: mt.spending };
  });
  const catParts = Object.entries(t.byCategory)
    .sort((a, b) => b[1] - a[1])
    .map(([cat, v]) => ({ label: cat, value: Math.round(v), color: CATEGORY_COLORS[cat] || '#8a93a5' }));
  const budgetRows = Object.entries(s.budgets).map(([cat, budget]) => {
    const spent = t.byCategory[cat] || 0;
    return { cat, budget, spent, pct: budget > 0 ? spent / budget : 0 };
  }).sort((a, b) => b.pct - a.pct).slice(0, 4);
  const recent = [...s.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);

  app.innerHTML = `
    <h1>Your household budget</h1>
    <p class="lede">One place for the whole month: what came in, what went out, what is left —
    and whether the budgets you set are holding.</p>
    <div class="month-switch">
      <button id="prev" aria-label="Previous month">←</button>
      <span class="month-name">${monthLabel(month)}</span>
      <button id="next" aria-label="Next month">→</button>
    </div>
    <div class="kpis">
      <div class="kpi"><div class="kpi-label">Income</div><div class="kpi-value">${money(t.income)}</div><div class="kpi-sub">${s.transactions.filter((x) => x.type === 'in' && x.date.startsWith(month)).length} payments in${hasPrev && delta(t.income, prev.income) ? ` · <span class="delta ${t.income >= prev.income ? 'good' : 'bad'}">${delta(t.income, prev.income)} vs ${prevName}</span>` : ''}</div></div>
      <div class="kpi"><div class="kpi-label">Spending</div><div class="kpi-value">${money(t.spending)}</div><div class="kpi-sub">${s.transactions.filter((x) => x.type === 'out' && x.date.startsWith(month)).length} purchases and bills${hasPrev && delta(t.spending, prev.spending) ? ` · <span class="delta ${t.spending <= prev.spending ? 'good' : 'bad'}">${delta(t.spending, prev.spending)} vs ${prevName}</span>` : ''}</div></div>
      <div class="kpi ${t.balance >= 0 ? 'good' : 'bad'}"><div class="kpi-label">Balance</div><div class="kpi-value">${money(t.balance)}</div><div class="kpi-sub">${hasPrev ? `Last month kept ${money(prev.balance)}` : t.balance >= 0 ? 'Kept this month' : 'Over income this month'}</div></div>
      <div class="kpi ${rate >= 10 ? 'good' : ''}"><div class="kpi-label">Savings rate</div><div class="kpi-value">${rate}%</div><div class="kpi-sub">${hasPrev ? `<span class="delta ${rate >= prevRate ? 'good' : 'bad'}">${rate >= prevRate ? '+' : '−'}${Math.abs(rate - prevRate)} pts vs ${prevName}</span>` : 'Share of income not spent'}</div></div>
    </div>

    ${isCurrent && totalBudget > 0 ? `
    <div class="card">
      <div class="pace-head">
        <h3>Pace check — day ${dayOfMonth} of ${daysInMonth}</h3>
        <span class="pace-verdict ${paceDiff > 0 ? 'bad' : 'good'}">${paceDiff > 0 ? `${money(paceDiff)} ahead of a steady pace` : `${money(-paceDiff)} under a steady pace`}</span>
      </div>
      <p class="card-sub">The tick marks where spending would sit if the month's budget were used evenly, day by day.</p>
      <div class="progress-track" style="height:12px">
        <div class="progress-fill ${t.spending > totalBudget ? 'over' : paceDiff > 0 ? 'warn' : ''}" style="width:${Math.min(100, (t.spending / totalBudget) * 100)}%"></div>
        <span class="pace-tick" style="left:${paceFrac * 100}%"></span>
      </div>
      <div class="pace-nums">
        <span><strong>${money(t.spending)}</strong> spent of the ${money(totalBudget)} total budget</span>
        <span>${totalBudget - t.spending >= 0
          ? (daysLeft > 0 ? `Safe to spend: about <strong>${money(Math.max(0, Math.round(safePerDay)))}</strong> a day for the ${daysLeft} day${daysLeft > 1 ? 's' : ''} left` : 'Last day of the month — the budget held.')
          : `<strong>${money(t.spending - totalBudget)}</strong> over the total budget, with ${daysLeft} day${daysLeft === 1 ? '' : 's'} still to go`}</span>
      </div>
    </div>` : ''}

    <div class="card">
      <h3>Cash flow — the last six months</h3>
      <p class="card-sub">Income against spending, month by month. The amber line is what each month kept — a healthy household keeps it above zero and the green bar taller.</p>
      <canvas id="flow"></canvas>
      <div class="legend">
        <span><span class="swatch" style="background:#2e7d4f"></span>Income</span>
        <span><span class="swatch" style="background:#c2486b"></span>Spending</span>
        <span><span class="swatch line" style="background:#b97e10"></span>Net kept</span>
      </div>
    </div>

    <div class="two-col">
      <div class="card">
        <h3>Where ${monthLabel(month).split(' ')[0]}'s money went</h3>
        <p class="card-sub">Spending by category.</p>
        <canvas id="cats"></canvas>
        <div class="legend">${catParts.map((p) => `<span><span class="swatch" style="background:${p.color}"></span>${p.label} ${money(p.value)}${t.spending > 0 ? ` · ${Math.round((p.value / t.spending) * 100)}%` : ''}</span>`).join('')}</div>
      </div>
      <div class="card">
        <h3>Budgets under pressure</h3>
        <p class="card-sub">The categories closest to their monthly limit.${isCurrent ? ' The tick is today\'s steady pace.' : ''} <a href="#/budgets">All budgets →</a></p>
        ${budgetRows.map((b) => `
          <div class="progress-row">
            <div class="progress-head"><span class="name">${b.cat}</span>
            <span class="nums"><strong>${money(b.spent)}</strong> of ${money(b.budget)}</span></div>
            <div class="progress-track"><div class="progress-fill ${b.pct > 1 ? 'over' : b.pct > 0.85 ? 'warn' : ''}" style="width:${Math.min(100, b.pct * 100)}%"></div>${isCurrent ? `<span class="pace-tick" style="left:${paceFrac * 100}%"></span>` : ''}</div>
            ${b.pct > 1 ? `<div class="progress-note over">${Math.round(b.pct * 100)}% used · over by ${money(b.spent - b.budget)}</div>` : `<div class="progress-note">${Math.round(b.pct * 100)}% used · ${money(b.budget - b.spent)} left</div>`}
          </div>`).join('') || '<p class="card-sub">No budgets set yet.</p>'}
      </div>
    </div>

    <h2>Most recent entries</h2>
    <div class="table-wrap"><table class="data">
      <thead><tr><th>Date</th><th>Note</th><th>Category</th><th class="num">Amount</th></tr></thead>
      <tbody>${recent.map((x) => `
        <tr><td>${x.date}</td><td>${x.note}</td>
        <td><span class="chip" style="background:${CATEGORY_COLORS[x.category] || '#8a93a5'}">${x.category}</span></td>
        <td class="num ${x.type === 'in' ? 'amount-in' : 'amount-out'}">${x.type === 'in' ? '+' : '−'}${money(x.amount)}</td></tr>`).join('')}
      </tbody></table></div>
    <p style="margin-top:12px"><a href="#/transactions">Add or manage entries →</a></p>`;

  app.querySelector('#prev').addEventListener('click', () => { month = shiftMonth(month, -1); render(app); });
  app.querySelector('#next').addEventListener('click', () => { month = shiftMonth(month, 1); render(app); });
  cashFlowChart(app.querySelector('#flow'), flow);
  donut(app.querySelector('#cats'), catParts, money(t.spending), 'spent');
}
