// Transactions: the ledger. Add an entry with the form (spending or income,
// amount, category, date, note), filter the list by month, category or type,
// and delete mistakes. Totals update with the filters.

import {
  load, addTransaction, deleteTransaction, monthLabel, money,
  EXPENSE_CATEGORIES, INCOME_CATEGORIES, CATEGORY_COLORS,
} from './store.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let formType = 'out';
let fMonth = 'all', fCategory = 'all', fType = 'all';

export function render(app) {
  const s = load();
  const months = [...new Set(s.transactions.map((t) => t.date.slice(0, 7)))].sort().reverse();
  const allCats = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
  let list = [...s.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  if (fMonth !== 'all') list = list.filter((t) => t.date.startsWith(fMonth));
  if (fCategory !== 'all') list = list.filter((t) => t.category === fCategory);
  if (fType !== 'all') list = list.filter((t) => t.type === fType);
  const totIn = list.filter((t) => t.type === 'in').reduce((a, t) => a + t.amount, 0);
  const totOut = list.filter((t) => t.type === 'out').reduce((a, t) => a + t.amount, 0);
  const today = new Date().toISOString().slice(0, 10);
  const cats = formType === 'out' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  app.innerHTML = `
    <h1>Transactions</h1>
    <p class="lede">Every payment in and out. Add entries as they happen — ten seconds each —
    and the dashboard, budgets and insights stay true on their own.</p>

    <div class="card">
      <h3>Add an entry</h3>
      <p class="card-sub">Pick spending or income, then the details.</p>
      <form class="entry-form" id="add-form">
        <div><label>Type</label>
          <div class="type-toggle">
            <button type="button" id="t-out" class="${formType === 'out' ? 'on-out' : ''}">Spending</button>
            <button type="button" id="t-in" class="${formType === 'in' ? 'on-in' : ''}">Income</button>
          </div></div>
        <div><label for="f-amount">Amount ($)</label><input id="f-amount" type="number" min="0.01" step="0.01" required placeholder="0.00"></div>
        <div><label for="f-cat">Category</label><select id="f-cat">${cats.map((c) => `<option>${c}</option>`).join('')}</select></div>
        <div><label for="f-date">Date</label><input id="f-date" type="date" value="${today}" required></div>
        <div><label for="f-note">Note</label><input id="f-note" type="text" placeholder="What was it for?" maxlength="80"></div>
        <div><button class="btn" type="submit" style="width:100%">Add entry</button></div>
      </form>
    </div>

    <div class="filters">
      <select id="flt-month" aria-label="Filter by month">
        <option value="all">All months</option>
        ${months.map((m) => `<option value="${m}" ${fMonth === m ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}
      </select>
      <select id="flt-cat" aria-label="Filter by category">
        <option value="all">All categories</option>
        ${allCats.map((c) => `<option ${fCategory === c ? 'selected' : ''}>${c}</option>`).join('')}
      </select>
      <select id="flt-type" aria-label="Filter by type">
        <option value="all" ${fType === 'all' ? 'selected' : ''}>Income and spending</option>
        <option value="out" ${fType === 'out' ? 'selected' : ''}>Spending only</option>
        <option value="in" ${fType === 'in' ? 'selected' : ''}>Income only</option>
      </select>
    </div>

    <div class="table-wrap"><table class="data">
      <thead><tr><th>Date</th><th>Note</th><th>Category</th><th class="num">Amount</th><th></th></tr></thead>
      <tbody>${list.map((t) => `
        <tr><td>${t.date}</td><td>${esc(t.note)}</td>
        <td><span class="chip" style="background:${CATEGORY_COLORS[t.category] || '#8a93a5'}">${t.category}</span></td>
        <td class="num ${t.type === 'in' ? 'amount-in' : 'amount-out'}">${t.type === 'in' ? '+' : '−'}${money(t.amount)}</td>
        <td class="num"><button class="btn small danger" data-del="${t.id}">Delete</button></td></tr>`).join('')
        || '<tr><td colspan="5" class="empty">No entries match these filters yet.</td></tr>'}
      </tbody>
      <tfoot><tr><td colspan="3">${list.length} entries · in ${money(totIn)} · out ${money(totOut)}</td>
      <td class="num">${money(totIn - totOut)}</td><td></td></tr></tfoot>
    </table></div>`;

  app.querySelector('#t-out').addEventListener('click', () => { formType = 'out'; render(app); });
  app.querySelector('#t-in').addEventListener('click', () => { formType = 'in'; render(app); });
  app.querySelector('#add-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseFloat(app.querySelector('#f-amount').value);
    if (!(amount > 0)) return;
    addTransaction({
      date: app.querySelector('#f-date').value || today,
      type: formType,
      category: app.querySelector('#f-cat').value,
      note: app.querySelector('#f-note').value.trim() || app.querySelector('#f-cat').value,
      amount: Math.round(amount * 100) / 100,
    });
    render(app);
  });
  app.querySelector('#flt-month').addEventListener('change', (e) => { fMonth = e.target.value; render(app); });
  app.querySelector('#flt-cat').addEventListener('change', (e) => { fCategory = e.target.value; render(app); });
  app.querySelector('#flt-type').addEventListener('change', (e) => { fType = e.target.value; render(app); });
  app.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { deleteTransaction(b.dataset.del); render(app); }));
}
