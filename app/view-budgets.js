// Budgets: one monthly limit per spending category. Each row shows what has
// been spent in the chosen month against the limit, with a bar that turns
// amber near the limit and red over it. Limits are edited inline and saved
// with the Save button on the row; a limit of 0 removes the budget.

import {
  load, setBudget, currentMonth, monthLabel, shiftMonth, monthTotals, money,
  EXPENSE_CATEGORIES,
} from './store.js';

let month = currentMonth();

export function render(app) {
  const s = load();
  const t = monthTotals(month);
  // Pace for the month still in progress: the share of the month gone by.
  const isCurrent = month === currentMonth();
  const nowD = new Date();
  const daysInMonth = new Date(nowD.getFullYear(), nowD.getMonth() + 1, 0).getDate();
  const paceFrac = nowD.getDate() / daysInMonth;
  const rows = EXPENSE_CATEGORIES.map((cat) => {
    const budget = s.budgets[cat] || 0;
    const spent = t.byCategory[cat] || 0;
    return { cat, budget, spent, pct: budget > 0 ? spent / budget : 0 };
  });
  const totalBudget = rows.reduce((a, r) => a + r.budget, 0);
  const totalSpent = rows.reduce((a, r) => a + r.spent, 0);

  app.innerHTML = `
    <h1>Monthly budgets</h1>
    <p class="lede">A limit per category keeps the month honest. Set what each part of life
    may cost, then watch the bars — they fill as the month's entries come in.</p>
    <div class="month-switch">
      <button id="prev" aria-label="Previous month">←</button>
      <span class="month-name">${monthLabel(month)}</span>
      <button id="next" aria-label="Next month">→</button>
    </div>

    <div class="kpis" style="grid-template-columns:repeat(3,1fr)">
      <div class="kpi"><div class="kpi-label">Total budget</div><div class="kpi-value">${money(totalBudget)}</div><div class="kpi-sub">Across ${rows.filter((r) => r.budget > 0).length} categories</div></div>
      <div class="kpi"><div class="kpi-label">Spent so far</div><div class="kpi-value">${money(totalSpent)}</div><div class="kpi-sub">In ${monthLabel(month)}</div></div>
      <div class="kpi ${totalSpent > totalBudget ? 'bad' : 'good'}"><div class="kpi-label">Headroom</div><div class="kpi-value">${money(totalBudget - totalSpent)}</div><div class="kpi-sub">${totalSpent > totalBudget ? 'Over the total budget' : 'Still inside the total budget'}</div></div>
    </div>

    <div class="card">
      ${rows.map((r) => `
        <div class="progress-row">
          <div class="progress-head">
            <span class="name">${r.cat}</span>
            <span class="nums"><strong>${money(r.spent)}</strong> spent${r.budget ? ` of ${money(r.budget)} · ${Math.round(r.pct * 100)}%` : ' · no budget set'}</span>
          </div>
          <div class="progress-track"><div class="progress-fill ${r.pct > 1 ? 'over' : r.pct > 0.85 ? 'warn' : ''}" style="width:${r.budget ? Math.min(100, r.pct * 100) : 0}%"></div>${isCurrent && r.budget ? `<span class="pace-tick" style="left:${paceFrac * 100}%"></span>` : ''}</div>
          <div style="display:flex;gap:8px;align-items:center;margin-top:7px">
            <label style="font-size:13px;color:var(--ink-soft)">Monthly limit $
              <input type="number" min="0" step="10" value="${r.budget || ''}" placeholder="0"
                data-budget-input="${r.cat}" style="width:110px;padding:6px 8px;font-size:14px;border:1px solid var(--line);border-radius:8px">
            </label>
            <button class="btn small secondary" data-budget-save="${r.cat}">Save</button>
            ${r.budget && r.pct > 1 ? `<span class="progress-note over">Over by ${money(r.spent - r.budget)}</span>`
              : r.budget ? `<span class="progress-note">${money(r.budget - r.spent)} left this month</span>` : ''}
          </div>
        </div>`).join('')}
    </div>
    <div class="note">Budgets apply to every month — set them once for a typical month.
    A category with no limit still appears here so nothing is invisible.${isCurrent ? `
    This month, the dark tick on each bar marks a steady pace at day ${nowD.getDate()} of ${daysInMonth}:
    a bar that has passed its tick is spending faster than the month is passing.` : ''}</div>`;

  app.querySelector('#prev').addEventListener('click', () => { month = shiftMonth(month, -1); render(app); });
  app.querySelector('#next').addEventListener('click', () => { month = shiftMonth(month, 1); render(app); });
  app.querySelectorAll('[data-budget-save]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = app.querySelector(`[data-budget-input="${btn.dataset.budgetSave}"]`);
      const v = parseFloat(input.value);
      setBudget(btn.dataset.budgetSave, Number.isFinite(v) ? v : 0);
      render(app);
    });
  });
}
