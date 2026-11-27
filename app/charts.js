// Canvas charts for HomeLedger: grouped bars (income vs spending by month) and
// a category donut. Both label their axes and values so a screenshot reads on
// its own, and both size to the element box at the device pixel ratio.

const INK = '#1d2a22';
const SOFT = '#68766d';
const GRID = '#e2e6dd';

function setup(canvas, height) {
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  canvas.style.height = `${height}px`;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.font = '12px system-ui, sans-serif';
  return { ctx, width, height };
}

const shortMoney = (n) => (n >= 1000 ? `$${(n / 1000).toFixed(n % 1000 ? 1 : 0)}k` : `$${Math.round(n)}`);

// rows: [{label, income, spending}] — two bars per month, a value label over
// each bar, and a line through the month's net (income − spending) so the
// screenshot shows at a glance whether the household kept money each month.
export function cashFlowChart(canvas, rows) {
  const { ctx, width, height } = setup(canvas, 250);
  const padL = 48, padR = 10, padT = 28, padB = 26;
  const max = Math.max(...rows.flatMap((r) => [r.income, r.spending])) * 1.15;
  const Y = (v) => padT + (1 - v / max) * (height - padT - padB);
  ctx.strokeStyle = GRID; ctx.fillStyle = SOFT;
  for (let i = 0; i <= 4; i++) {
    const v = (max * i) / 4;
    ctx.beginPath(); ctx.moveTo(padL, Y(v)); ctx.lineTo(width - padR, Y(v)); ctx.stroke();
    ctx.textAlign = 'right'; ctx.fillText(shortMoney(v), padL - 6, Y(v) + 4);
  }
  const slot = (width - padL - padR) / rows.length;
  const bw = Math.min(26, slot * 0.3);
  const netY = (v) => Math.min(height - padB - 3, Math.max(padT + 3, Y(v)));
  rows.forEach((r, i) => {
    const cx = padL + slot * i + slot / 2;
    ctx.fillStyle = '#2e7d4f';
    ctx.fillRect(cx - bw - 2, Y(r.income), bw, Y(0) - Y(r.income));
    ctx.fillStyle = '#c2486b';
    ctx.fillRect(cx + 2, Y(r.spending), bw, Y(0) - Y(r.spending));
    ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#1f5136';
    ctx.fillText(shortMoney(r.income), cx - bw / 2 - 2, Y(r.income) - 5);
    ctx.fillStyle = '#c2486b';
    ctx.fillText(shortMoney(r.spending), cx + bw / 2 + 2, Y(r.spending) - 5);
    ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = SOFT;
    ctx.fillText(r.label, cx, height - 8);
  });
  // Net line: one dot per month at income − spending, joined in amber.
  ctx.strokeStyle = '#b97e10'; ctx.lineWidth = 2; ctx.beginPath();
  rows.forEach((r, i) => {
    const cx = padL + slot * i + slot / 2;
    const y = netY(r.income - r.spending);
    if (i === 0) ctx.moveTo(cx, y); else ctx.lineTo(cx, y);
  });
  ctx.stroke();
  rows.forEach((r, i) => {
    const cx = padL + slot * i + slot / 2;
    ctx.beginPath(); ctx.arc(cx, netY(r.income - r.spending), 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#b97e10'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
  });
  ctx.lineWidth = 1;
}

// parts: [{label, value, color}] — donut with the total in the middle.
export function donut(canvas, parts, centerTop, centerBottom) {
  const size = 230;
  const { ctx, width } = setup(canvas, size);
  const cx = width / 2, cy = size / 2, r = Math.min(width, size) / 2 - 8, inner = r * 0.62;
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  let a = -Math.PI / 2;
  for (const p of parts) {
    const sweep = (p.value / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, a, a + sweep);
    ctx.arc(cx, cy, inner, a + sweep, a, true);
    ctx.closePath();
    ctx.fillStyle = p.color; ctx.fill();
    a += sweep;
  }
  ctx.fillStyle = INK; ctx.textAlign = 'center';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(centerTop, cx, cy - 2);
  ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = SOFT;
  ctx.fillText(centerBottom, cx, cy + 15);
}
