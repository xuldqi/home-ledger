// Goals: named savings targets with a progress bar each. Add a contribution
// whenever money is put aside; the projection under each goal estimates when
// it completes at the household's recent average monthly balance.

import {
  load, addGoal, contribute, deleteGoal, monthTotals, lastMonths, currentMonth, money,
} from './store.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function render(app) {
  const s = load();
  const months = lastMonths(currentMonth(), 3);
  const avgBalance = months.reduce((a, k) => a + monthTotals(k).balance, 0) / months.length;
  const totalSaved = s.goals.reduce((a, g) => a + g.saved, 0);
  const totalTarget = s.goals.reduce((a, g) => a + g.target, 0);
  const totalPct = totalTarget > 0 ? totalSaved / totalTarget : 0;

  app.innerHTML = `
    <h1>Savings goals</h1>
    <p class="lede">Money with a job. Each goal tracks what has been put aside against its target,
    and the estimate under it assumes the household keeps saving at its recent pace
    (an average balance of ${money(Math.max(0, Math.round(avgBalance)))} a month over the last three months).</p>

    ${s.goals.length ? `
    <div class="card">
      <div class="progress-head"><span class="name">All goals together</span>
        <span class="nums"><strong>${money(totalSaved)}</strong> of ${money(totalTarget)} · ${Math.round(totalPct * 100)}% across ${s.goals.length} goal${s.goals.length > 1 ? 's' : ''}</span></div>
      <div class="progress-track" style="height:12px"><div class="progress-fill" style="width:${Math.min(100, totalPct * 100)}%"></div></div>
    </div>` : ''}

    ${s.goals.map((g) => {
      const pct = g.target > 0 ? g.saved / g.target : 0;
      const remaining = g.target - g.saved;
      const eta = remaining <= 0 ? 'Complete — well done.'
        : avgBalance > 0 ? `About ${Math.ceil(remaining / avgBalance)} month${Math.ceil(remaining / avgBalance) > 1 ? 's' : ''} to go at the recent pace.`
        : 'Add a monthly surplus to see a completion estimate.';
      return `
      <div class="card">
        <div class="progress-head"><span class="name" style="font-size:17px">${esc(g.name)}</span>
          <span class="nums"><strong>${money(g.saved)}</strong> of ${money(g.target)} · ${Math.round(pct * 100)}%</span></div>
        <div class="progress-track" style="height:14px"><div class="progress-fill" style="width:${Math.min(100, pct * 100)}%"></div></div>
        <div style="display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap">
          <label style="font-size:13.5px;color:var(--ink-soft)">Add $
            <input type="number" min="0" step="10" placeholder="0" data-add-input="${g.id}"
              style="width:100px;padding:6px 8px;font-size:14px;border:1px solid var(--line);border-radius:8px"></label>
          <button class="btn small" data-add="${g.id}">Put money aside</button>
          <button class="btn small danger" data-del-goal="${g.id}">Remove goal</button>
          <span class="progress-note" style="margin-left:auto">${eta}</span>
        </div>
      </div>`;
    }).join('') || '<div class="card"><p class="card-sub">No goals yet — add the first one below.</p></div>'}

    <div class="card">
      <h3>New goal</h3>
      <p class="card-sub">A holiday, a deposit, a replacement car — name it and give it a target.</p>
      <form class="entry-form" id="goal-form" style="grid-template-columns:2fr 1fr 1fr">
        <div><label for="g-name">Goal name</label><input id="g-name" type="text" required maxlength="60" placeholder="e.g. Emergency fund"></div>
        <div><label for="g-target">Target ($)</label><input id="g-target" type="number" min="1" step="10" required placeholder="5000"></div>
        <div><button class="btn" type="submit" style="width:100%">Add goal</button></div>
      </form>
    </div>`;

  app.querySelectorAll('[data-add]').forEach((btn) => btn.addEventListener('click', () => {
    const input = app.querySelector(`[data-add-input="${btn.dataset.add}"]`);
    const v = parseFloat(input.value);
    if (Number.isFinite(v) && v !== 0) { contribute(btn.dataset.add, v); render(app); }
  }));
  app.querySelectorAll('[data-del-goal]').forEach((btn) => btn.addEventListener('click', () => { deleteGoal(btn.dataset.delGoal); render(app); }));
  app.querySelector('#goal-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = app.querySelector('#g-name').value.trim();
    const target = parseFloat(app.querySelector('#g-target').value);
    if (name && target > 0) { addGoal(name, target); render(app); }
  });
}
