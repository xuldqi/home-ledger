// Router: one hash route per section, each view in its own module.
//   #/              dashboard      #/transactions  the ledger, add entries
//   #/budgets       monthly budgets by category
//   #/goals         savings goals  #/insights      patterns and totals
// window.__shotReady is false while a page renders and true once it is on
// screen, so a screenshot script knows when to capture.

import { load } from './store.js';

const routes = {
  '': ['dashboard', () => import('./view-dashboard.js')],
  transactions: ['transactions', () => import('./view-transactions.js')],
  budgets: ['budgets', () => import('./view-budgets.js')],
  goals: ['goals', () => import('./view-goals.js')],
  insights: ['insights', () => import('./view-insights.js')],
};

const app = document.getElementById('app');

async function render() {
  window.__shotReady = false;
  load();
  const key = location.hash.replace(/^#\//, '').split('/')[0];
  const [name, loadView] = routes[key] || routes[''];
  document.querySelectorAll('.site-nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.nav === name);
  });
  const mod = await loadView();
  app.innerHTML = '';
  mod.render(app);
  window.scrollTo(0, 0);
  requestAnimationFrame(() => requestAnimationFrame(() => { window.__shotReady = true; }));
}

window.addEventListener('hashchange', render);
render();
