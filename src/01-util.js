/* ════════════════════════════════════════════════════════════════════════
   2. UTILITIES   formatting, statistics, DOM
   ════════════════════════════════════════════════════════════════════════ */
const DAY = 864e5, HOUR = 36e5;
const MINUS = '−', DASH = '–';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ok = v => Number.isFinite(v);
const sum = a => a.reduce((x, y) => x + y, 0);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uid = () => Math.random().toString(36).slice(2, 9);

const fmt = {
  n(v, d = 2) {
    if (!ok(v)) return DASH;
    const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    return (v < 0 && Number(Math.abs(v).toFixed(d)) !== 0 ? MINUS : '') + s;
  },
  sn(v, d = 2) { return ok(v) ? (v > 0 && Number(v.toFixed(d)) !== 0 ? '+' : '') + fmt.n(v, d) : DASH; },
  pct(v, d = 1) { return ok(v) ? fmt.sn(v * 100, d) + '%' : DASH; },
  upct(v, d = 1) { return ok(v) ? fmt.n(v * 100, d) + '%' : DASH; },
  px(v, d = 2) { return fmt.n(v, d); },
  usd(v, d = 2) { return ok(v) ? (v < 0 && Number(Math.abs(v).toFixed(d)) !== 0 ? MINUS : '') + '$' + fmt.n(Math.abs(v), d) : DASH; },
  susd(v, d = 2) { return ok(v) ? (v > 0 && Number(v.toFixed(d)) !== 0 ? '+' : '') + fmt.usd(v, d) : DASH; },
  big(v) {
    if (!ok(v)) return DASH;
    const a = Math.abs(v), s = v < 0 ? MINUS : '';
    if (a >= 1e9) return s + '$' + (a / 1e9).toFixed(a >= 1e10 ? 1 : 2) + 'B';
    if (a >= 1e6) return s + '$' + (a / 1e6).toFixed(a >= 1e8 ? 0 : 1) + 'M';
    if (a >= 1e3) return s + '$' + (a / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'K';
    return s + '$' + a.toFixed(0);
  },
  bps(v) { return ok(v) ? (v < 10 ? v.toFixed(1) : Math.round(v).toString()) + ' bps' : DASH; },
  ratio(v) { return !ok(v) ? DASH : fmt.n(v, v >= 1000 ? 1 : v >= 100 ? 2 : v >= 10 ? 3 : v >= 1 ? 4 : v >= 0.01 ? 5 : 7); },
  day(t) { return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); },
  date(t) { return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); },
  time(t) { return new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); },
  stamp(t) { return fmt.day(t) + ', ' + new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); },
  ago(t) {
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    return s < 60 ? s + 's' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h ' + Math.floor(s % 3600 / 60) + 'm' : Math.floor(s / 86400) + 'd';
  },
  addr(a) { return a ? a.slice(0, 6) + '…' + a.slice(-4) : ''; },
};
const tone = v => !ok(v) || Math.abs(v) < 1e-9 ? '' : v > 0 ? 'up' : 'dn';
const lcName = s => /^[A-Z][a-z-]/.test(s) && !/^(DeFi|Pre-IPO)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

/* ── statistics ── */
const mean = a => a.length ? sum(a) / a.length : NaN;
const sd = a => { if (a.length < 2) return NaN; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
/* Pearson correlation and OLS beta over the last `win` days where both series exist. */
function pairStats(a, b, win, end = a.length) {
  let n = 0, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
  for (let i = Math.max(0, end - win); i < end; i++) {
    const x = a[i], y = b[i];
    if (!ok(x) || !ok(y)) continue;
    n++; sa += x; sb += y; saa += x * x; sbb += y * y; sab += x * y;
  }
  if (n < 12) return { corr: NaN, beta: NaN, n };
  const cov = sab - sa * sb / n, va = saa - sa * sa / n, vb = sbb - sb * sb / n;
  return { corr: va > 0 && vb > 0 ? cov / Math.sqrt(va * vb) : NaN, beta: vb > 0 ? cov / vb : NaN, n };
}
/* Ornstein-Uhlenbeck half-life in days, from regressing each change on the prior level. */
function halfLife(y) {
  const a = y.filter(ok); if (a.length < 25) return NaN;
  const x = a.slice(0, -1), d = x.map((v, i) => a[i + 1] - v);
  const mx = mean(x), md = mean(d);
  let sxy = 0, sxx = 0;
  x.forEach((v, i) => { sxy += (v - mx) * (d[i] - md); sxx += (v - mx) ** 2; });
  const b = sxy / sxx;
  return b < 0 && b > -1 ? -Math.LN2 / Math.log(1 + b) : b <= -1 ? 0.5 : Infinity;
}

/* ── DOM ── All text goes through textContent, so market names coming from an
   API can never inject markup. */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const k in props || {}) {
    const v = props[k];
    if (k.startsWith('aria-') && typeof v === 'boolean') { el.setAttribute(k, String(v)); continue; }
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') { if (typeof v === 'string') el.style.cssText = v; else for (const p in v) el.style.setProperty(p, v[p]); }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
}
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fill = (el, ...kids) => { el.replaceChildren(); return add(el, kids); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── live bindings ── live(el, fn) keeps one element in step with the market.
   fn returns text, or [text, tone]. paint() runs once a second, only writes
   what changed, and drops elements that have left the page. */
const lives = new Set();
function live(el, fn, opt = {}) {
  const rec = { el, fn, flash: opt.flash, last: undefined, seen: false, age: 0 };
  lives.add(rec); updateLive(rec, true);
  return el;
}
function updateLive(rec, first) {
  let v; try { v = rec.fn(); } catch (e) { v = DASH; }
  if (v === undefined) return;
  const [t, c] = Array.isArray(v) ? v : [v, undefined];
  if (t === rec.last && c === rec.lastTone) return;
  const prev = rec.last;
  rec.last = t; rec.lastTone = c;
  if (t instanceof Node) rec.el.replaceChildren(t); else rec.el.textContent = t;
  if (c !== undefined) rec.el.dataset.tone = c;
  /* Opacity runs on the compositor, so a screen full of ticking prices costs nothing to repaint. */
  if (rec.flash && !first && prev !== undefined && !reduceMotion() && rec.vis) rec.el.animate({ opacity: [0.35, 1] }, { duration: 420, easing: 'ease-out' });
}
const onScreen = el => { const r = el.getBoundingClientRect(); return r.bottom > 60 && r.top < innerHeight - 30 && r.width > 0; };
function paint() {
  for (const r of lives) if (r.flash) r.vis = r.el.isConnected && onScreen(r.el);      // every measurement first, so writing never forces a second layout
  for (const r of lives) {
    if (!r.el.isConnected) { if (r.seen || ++r.age > 20) lives.delete(r); continue; }
    r.seen = true; updateLive(r);
  }
}
/* A number that counts to its new value instead of jumping. Used for balances and P&L. */
function count(get, format, { cls = '', tone: tn, from } = {}) {
  const el = h('span', { class: 'num ' + cls }); let shown = from, goal, raf = 0;
  const put = v => { shown = v; el.textContent = format(v); };
  return live(el, () => {
    const v = get(); if (tn) el.dataset.tone = tn(v);
    if (v === goal) return undefined; goal = v; cancelAnimationFrame(raf);
    if (!ok(v)) { el.textContent = DASH; shown = undefined; return undefined; }
    if (!ok(shown) || reduceMotion() || document.hidden) { put(v); return undefined; }
    const a = shown, t0 = performance.now(), D = Math.abs(v - a) > Math.abs(v) * 0.02 ? 900 : 450;
    const step = t => { const k = clamp((t - t0) / D, 0, 1), e = 1 - (1 - k) ** 4; put(k < 1 ? a + (v - a) * e : v); if (k < 1 && (el.isConnected || k < 0.1)) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return undefined;
  });
}
const num = (fn, cls = '', opt) => live(h('span', { class: 'num ' + cls }), fn, opt);

/* ── tiny event bus ── */
const bus = {
  m: {},
  on(e, f) { (this.m[e] ||= new Set()).add(f); return () => this.m[e].delete(f); },
  emit(e, d) { this.m[e]?.forEach(f => f(d)); },
};

/* ── storage ── Can be missing or throw in private windows, so never rely on it. */
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(CONFIG.storageKey + '.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(CONFIG.storageKey + '.' + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(CONFIG.storageKey + '.' + k); } catch { /* unavailable */ } },
};
