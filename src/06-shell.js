/* ════════════════════════════════════════════════════════════════════════
   12. UI PRIMITIVES AND SHELL
   ════════════════════════════════════════════════════════════════════════ */
const ICONS = {
  desk: 'M3 5h6M13 5h4M3 10h2M9 10h8M3 15h8M15 15h2M11 3v4M7 8v4M13 13v4', ideas: 'M10 2.5v2.2M4.2 5l1.5 1.5M15.8 5l-1.5 1.5M2.5 10.5h2M15.5 10.5h2M7.4 14.2a4.2 4.2 0 1 1 5.2 0c-.5.4-.7.8-.7 1.3h-3.8c0-.5-.2-.9-.7-1.3ZM8.4 17.8h3.2',
  markets: 'M3 4.5h14M3 8.2h14M3 11.8h14M3 15.5h14M7.5 4.5v11', portfolio: 'M10 3 3 6.6l7 3.6 7-3.6L10 3ZM3 10l7 3.6 7-3.6M3 13.4 10 17l7-3.6', analytics: 'M3 3h4v4H3zM8.2 8.2h3.6v3.6H8.2zM13 13h4v4h-4zM13 3h4v4h-4zM3 13h4v4H3z',
  search: 'M9 3.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11ZM13.2 13.2 17 17', x: 'M5 5l10 10M15 5 5 15', plus: 'M10 4v12M4 10h12', flip: 'M6 3v13M6 16l-3-3M6 16l3-3M14 17V4M14 4l-3 3M14 4l3 3', link: 'M8.5 11.5 11.5 8.5M9 6l1.6-1.6a3.2 3.2 0 0 1 4.6 4.6L13.6 10.6M11 14l-1.6 1.6a3.2 3.2 0 0 1-4.6-4.6L6.4 9.4',
  chev: 'M5 8l5 5 5-5', back: 'M12 4.5 6.5 10l5.5 5.5', info: 'M10 2.8a7.2 7.2 0 1 1 0 14.4 7.2 7.2 0 0 1 0-14.4ZM10 9v4.5M10 6.4v.2', ok: 'M4 10.5 8 14.5 16 6', warn: 'M10 3.2 17.6 16.5H2.4L10 3.2ZM10 8.2v4M10 14.2v.2', wallet: 'M3 6.5h13a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9a2 2 0 0 1 2-2h9M13.4 11.5h.2', copy: 'M7 7h9v9H7zM4 13V4h9', out: 'M8 4H4v12h12v-4M11 4h5v5M16 4l-7 7', kbd: 'M2.5 5.5h15v9h-15zM5.5 8.5h.1M8.5 8.5h.1M11.5 8.5h.1M14.5 8.5h.1M6.5 11.5h7', phone: 'M6 2.5h8v15H6zM9 15h2', shield: 'M10 2.8 16 5v5c0 3.6-2.5 6-6 7.2C6.5 16 4 13.6 4 10V5l6-2.2ZM7.5 10l1.8 1.8L12.7 8.4', net: 'M10 2.8a7.2 7.2 0 1 1 0 14.4 7.2 7.2 0 0 1 0-14.4ZM3 10h14M10 2.8c4 4 4 10.4 0 14.4M10 2.8c-4 4-4 10.4 0 14.4',
};
const icon = (n, s = 16) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 20 20'); e.setAttribute('width', s); e.setAttribute('height', s); e.setAttribute('class', 'ic'); e.setAttribute('aria-hidden', 'true'); e.innerHTML = `<path d="${ICONS[n]}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`; return e; };
const btn = (label, onclick, cls = '', attrs = {}) => h('button', { type: 'button', class: 'btn ' + cls, onclick, ...attrs }, label);
const linkBtn = (label, href, cls = '') => h('a', { class: 'btn ' + cls, href, target: '_blank', rel: 'noopener noreferrer' }, label);
const iconBtn = (n, label, onclick, cls = '') => h('button', { type: 'button', class: 'ibtn ' + cls, onclick, 'aria-label': label, 'data-tip': label }, icon(n));

/* Segmented control with a thumb that slides to the choice. Arrow keys move it. */
function seg(opts, value, onpick, label, cls = '') {
  const thumb = h('i', { class: 'thumb' }), el = h('div', { class: 'seg ' + cls, role: 'radiogroup', 'aria-label': label }, thumb), B = () => $$('button', el);
  const place = () => { const b = B().find(x => x.dataset.v === String(value)); if (b && b.offsetWidth) { thumb.style.width = b.offsetWidth + 'px'; thumb.style.transform = `translateX(${b.offsetLeft - thumb.offsetLeft}px)`; thumb.style.opacity = 1; } };
  const paintSeg = () => { B().forEach(b => { const on = b.dataset.v === String(value); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); place(); };
  opts.forEach(([v, t, tip]) => el.append(h('button', { type: 'button', role: 'radio', 'data-v': v, 'data-tip': tip || null, onclick: () => { if (String(value) === String(v)) return; value = v; paintSeg(); onpick(v); } }, t)));
  el.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const b = B(), t = b[(b.indexOf(document.activeElement) + d + b.length) % b.length]; t.focus(); t.click(); });
  el.setValue = v => { value = v; paintSeg(); }; new ResizeObserver(() => { thumb.style.transition = 'none'; place(); requestAnimationFrame(() => { thumb.style.transition = ''; }); }).observe(el);
  paintSeg(); return el;
}
const stat = (label, fn, tip, cls = '') => h('div', { class: 'stat ' + cls }, h('span', { class: 'k', 'data-tip': tip || null, tabindex: tip ? 0 : null }, label), num(fn, 'v'));
const tag = (text, cls = '') => h('span', { class: 'tag ' + cls }, text);
const sideTag = s => h('span', { class: 'side ' + (s > 0 ? 'l' : 's') }, s > 0 ? 'Long' : 'Short');
const empty = (kind, title, body, ...actions) => h('div', { class: 'empty' }, art(kind), h('h3', null, title), h('p', null, body), actions.length ? h('div', { class: 'row' }, actions) : null);
const kvRow = (k, v, cls = '') => h('div', { class: 'kv ' + cls }, h('span', null, k), h('span', { class: 'num' }, v));
/* Height animates both ways. Returns the wrapper; call .set(open). */
function fold(inner, open) { const el = h('div', { class: 'fold' + (open ? ' open' : '') }, h('div', null, inner)); el.set = v => el.classList.toggle('open', v); return el; }

/* ── toasts ── */
function toast(title, body, kind = '') {
  const box = $('#toasts'), life = kind === 'bad' || kind === 'warn' ? 9000 : 5000;
  const t = h('div', { class: 'toast ' + kind, style: `--life:${life}ms` }, icon(kind === 'warn' || kind === 'bad' ? 'warn' : kind === 'good' ? 'ok' : 'info'), h('div', null, h('b', null, title), body && h('p', null, body)), iconBtn('x', 'Dismiss', () => gone()), h('i', { class: 'life' }));
  const gone = () => { clearTimeout(tm); t.classList.add('off'); setTimeout(() => t.remove(), 260); };
  box.append(t); while (box.children.length > 4) box.firstChild.remove();
  /* An open window makes the rest of the page inert, so the toasts move inside it while it is open,
     where they can still be read aloud and dismissed. Popovers draw above everything either way. */
  const host = [...document.querySelectorAll('dialog[open]:not(.off)')].pop() || document.body; if (box.parentNode !== host) host.append(box);
  try { if (box.showPopover) { if (box.matches(':popover-open')) box.hidePopover(); box.showPopover(); } } catch { /* older browser: toasts sit under dialogs */ }
  let tm = setTimeout(gone, life); t.addEventListener('pointerenter', () => clearTimeout(tm)); t.addEventListener('pointerleave', () => { tm = setTimeout(gone, 2000); });
}

/* ── dialogs ── native <dialog>, so focus trapping and Escape come for free */
function modal(title, body, { cls = '', onclose, sheet } = {}) {
  const d = h('dialog', { class: (sheet ? 'sheet ' : 'modal ') + cls, 'aria-label': title }); let locked = false, gone = false;
  const close = () => { if (locked || gone) return; gone = true; d.classList.add('off'); setTimeout(() => { const tb = $('#toasts', d); if (d.open) d.close(); if (tb) { document.body.append(tb); try { tb.children.length && tb.showPopover?.(); } catch {} } d.remove(); onclose?.(); }, reduceMotion() ? 0 : 190); };
  d.append(h('header', { class: 'dlg-h' }, h('h2', null, title), iconBtn('x', 'Close', close)), h('div', { class: 'dlg-b' }, body));
  d.addEventListener('cancel', e => { e.preventDefault(); close(); });
  d.addEventListener('pointerdown', e => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); } });
  document.body.append(d); d.showModal();
  return { el: d, body: $('.dlg-b', d), close, lock: v => { locked = v; $('.dlg-h .ibtn', d).disabled = v; } };
}
async function busy(b, label, fn) { const t = [...b.childNodes], w = b.offsetWidth; b.disabled = true; b.classList.add('wait'); b.style.minWidth = w + 'px'; fill(b, label); try { return await fn(); } finally { b.disabled = false; b.classList.remove('wait'); b.style.minWidth = ''; fill(b, t); } }
async function copy(text, done) { try { await navigator.clipboard.writeText(text); toast(done, text.length > 80 ? text.slice(0, 77) + '…' : text, 'good'); } catch { toast('Copy this yourself', text, 'warn'); } }

/* ── router ── the old page blurs out, the new one pulls into focus */
const PAGES = {};                                    // id -> { title, mount(root), tick?, unmount? }
const NAV = [['desk', 'Desk'], ['ideas', 'Ideas'], ['markets', 'Markets'], ['portfolio', 'Portfolio'], ['analytics', 'Analytics']];
const App = {
  page: null, ready: false,
  go(id) { if (location.hash !== '#' + id) location.hash = id; else this.route(); },
  route() {
    const [id, arg] = location.hash.slice(1).split('/'), to = PAGES[id] ? id : 'desk', root = $('#main');
    if (to === 'desk' && arg && this.ready) Desk.fromLink(arg); else if (arg && !this.ready) this.arg = arg;
    this.mark(to); clearTimeout(this.t);
    if (!this.ready) { this.want = to; root.className = 'page-' + to; return fill(root, skeleton(to)); }
    if (this.page === to) { root.classList.remove('out'); return; }
    if (!this.page || reduceMotion() || document.hidden) return this.swap(to);
    root.classList.add('out'); this.t = setTimeout(() => this.swap(to), 130);
  },
  swap(to) {
    PAGES[this.page]?.unmount?.(); this.page = to; Tip.hide(); const root = $('#main'); root.replaceChildren(); root.className = 'page-' + to + ' in'; root.scrollTop = 0; scrollTo(0, 0); PAGES[to].mount(root);
    let i = 0; $$('.pane, .card', root).slice(0, 14).forEach(p => p.style.setProperty('--i', i++)); clearTimeout(this.t2); this.t2 = setTimeout(() => root.classList.remove('in'), 1100);
  },
  mark(to) { $$('#nav a').forEach((a, i) => { if (a.getAttribute('href') === '#' + to) { a.setAttribute('aria-current', 'page'); $('#nav').style.setProperty('--at', i); } else a.removeAttribute('aria-current'); }); document.title = PAGES[to].title + ' | Aperture'; },
  start() { if (this.ready) return; this.ready = true; if (this.arg) { const a = this.arg; this.arg = null; Desk.fromLink(a); } this.page = null; this.swap(this.want || 'desk'); this.mark(this.page); paint(); },
  remount() { const y = $('#main').scrollTop, p = this.page; PAGES[p]?.unmount?.(); this.page = null; const root = $('#main'); root.replaceChildren(); this.page = p; PAGES[p].mount(root); root.scrollTop = y; },
};
/* Placeholder layouts while the first live prices load. They match the real page, so nothing jumps. */
function skeleton(page) {
  const b = (c = '', n = 1, st) => Array.from({ length: n }, (_, i) => h('i', { class: 'sk ' + c, style: (st || '') + `;animation-delay:${i * 70}ms` })), P = (c, ...k) => h('section', { class: 'pane ' + c, 'aria-hidden': 'true' }, k);
  const note = h('p', { class: 'sk-note', role: 'status' }, live(h('span'), () => Market.status.histTotal ? `Reading ${Market.status.histLoaded} of ${Market.status.histTotal} markets from Lighter` : 'Connecting to Lighter'));
  if (page === 'desk') return [P('sel', h('div', { class: 'skp' }, b('l'), b('row', 14))), P('mid', h('div', { class: 'skp' }, h('div', { class: 'skh' }, h('div', null, b('t'), b('l', 2), note), b('disc')), b('l', 2), b('block'))), P('tix', h('div', { class: 'skp' }, b('t'), b('row', 7), b('l')))];
  if (page === 'ideas') return h('div', { class: 'idw' }, h('div', { class: 'ph' }, h('div', null, b('t'), note)), h('div', { class: 'cards' }, Array.from({ length: 9 }, () => h('div', { class: 'card', 'aria-hidden': 'true' }, b('l'), b('block', 1, 'height:90px'), b('l', 2)))));
  return h('section', { class: 'pane skf' }, h('div', { class: 'skp' }, b('t'), note, b('row', 14)));
}

const feedText = () => {
  const s = Market.status, more = s.histLoaded < s.histTotal ? `, history ${s.histLoaded}/${s.histTotal}` : '';
  if (s.mode === 'live') return ['Live from Lighter' + more, 'live'];
  if (s.mode === 'polling') return ['Lighter, every 10 s' + more, ''];
  if (s.mode === 'connecting') return [s.histTotal ? `Loading history ${s.histLoaded}/${s.histTotal}` : 'Connecting to Lighter', ''];
  return ['Recorded prices', 'dn'];
};
const countdown = () => { const m = Math.max(0, Math.ceil((HOUR - Date.now() % HOUR) / 1000)); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const openPnl = () => sum(Acct.s.positions.map(p => Acct.pnl(p)));
const brand = (s = 30) => { const e = h('span', { class: 'brand', 'aria-hidden': 'true' }); e.innerHTML = `<svg viewBox="0 0 32 32" width="${s}" height="${s}"><path d="M3 3h22.5L3 20.5Z" fill="url(#bgA)"/><path d="M29 29H6.5L29 11.5Z" fill="url(#bgB)"/><path class="slit" d="M27.2 4.2 4.4 22" stroke="#ffbe4a" stroke-width="2.2" stroke-linecap="round" transform="translate(.2 2.9)"/></svg>`; return e; };

function buildShell() {
  const defs = h('div', { class: 'defs', 'aria-hidden': 'true' }); defs.innerHTML = `<svg width="0" height="0"><defs><radialGradient id="amberCore"><stop offset="0" stop-color="#fff0cf"/><stop offset=".32" stop-color="#ffbe4a"/><stop offset="1" stop-color="#ffbe4a" stop-opacity="0"/></radialGradient><linearGradient id="bgA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8af1ff"/><stop offset="1" stop-color="#12b4d8"/></linearGradient><linearGradient id="bgB" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#a6aeff"/><stop offset="1" stop-color="#4a55d6"/></linearGradient></defs></svg>`;
  const chip = h('button', { type: 'button', class: 'acct', id: 'acct', onclick: () => Acct.s.connected ? openAccount() : openConnect() });
  const paintAcct = () => {
    const s = Acct.s, bad = s.connected && !s.chainOk; chip.className = 'acct' + (s.connected ? '' : ' cta') + (bad ? ' bad' : '');
    fill(chip, s.connected ? [walletLogo(s, 22), h('span', { class: 'ac1' }, h('b', { class: 'num' }, fmt.addr(s.address)), h('small', null, h('i', { class: 'dot' + (bad ? ' bad' : '') }), s.kind === 'demo' ? 'Demo wallet' : bad ? 'Wrong network' : chainName(s.chainId))), Acct.equity() > 0.005 || s.key ? count(() => Acct.equity(), v => fmt.usd(v), { cls: 'eq' }) : null] : [icon('wallet'), 'Connect wallet']);
    chip.setAttribute('aria-label', s.connected ? `Account ${fmt.addr(s.address)} on ${chainName(s.chainId)}` : 'Connect wallet');
  };
  bus.on('account', paintAcct); paintAcct();
  const T = (sym, d) => h('button', { type: 'button', class: 'tk hide-m', onclick: () => openMarket(sym), 'aria-label': sym + ' details' }, h('span', { class: 'k' }, sym), num(() => App.ready ? fmt.px(Market.px(sym), d) : DASH, '', { flash: true }), num(() => { const c = App.ready ? Market.get(sym)?.chg24 : NaN; return [fmt.pct(c), tone(c)]; }));

  document.body.prepend(defs, h('div', { class: 'sky', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
    h('a', { class: 'skip', href: '#main', onclick: e => { e.preventDefault(); $('#main').focus(); } }, 'Skip to content'),
    h('nav', { id: 'rail', 'aria-label': 'Main' }, h('a', { class: 'logo', href: '#desk', 'aria-label': 'Aperture, go to the desk' }, brand()),
      h('div', { id: 'nav' }, h('i', { class: 'nav-i' }), NAV.map(([id, t]) => h('a', { href: '#' + id }, icon(id, 20), h('span', null, t), id === 'portfolio' ? live(h('em', { class: 'num' }), () => Acct.s.positions.length ? String(Acct.s.positions.length) : '') : null))),
      h('div', { class: 'rail-b' }, h('button', { type: 'button', class: 'ibtn', 'aria-label': 'Keyboard shortcuts', 'data-tip': 'Keyboard shortcuts', onclick: () => openHelp() }, icon('kbd', 18)))),
    h('header', { id: 'top' }, h('button', { type: 'button', class: 'find', onclick: () => Palette.open() }, icon('search'), h('span', null, 'Search, or type a pair like NVDA/AMD'), h('kbd', null, isMac ? '⌘K' : 'Ctrl K')),
      h('div', { class: 'top-r' }, T('BTC', 0), T('SPY', 2), h('div', { class: 'tk hide-l', 'data-tip': 'Funding on Lighter settles every hour, on the hour.', tabindex: 0 }, h('span', { class: 'k' }, 'Funding in'), num(countdown)),
        live(h('div', { class: 'tk hide-m' }), () => Acct.s.positions.length ? h('span', null, h('span', { class: 'k' }, 'Open P&L '), h('span', { class: 'num', 'data-tone': tone(openPnl()) }, fmt.susd(openPnl()))) : ''),
        h('button', { type: 'button', class: 'paper', 'data-tip': 'Prices come from Lighter. Deposits, orders and balances are simulated, and nothing is sent on-chain.', onclick: () => openSources() }, 'Paper trading'), chip)),
    h('main', { id: 'main', tabindex: -1 }),
    h('footer', { id: 'foot' }, h('button', { type: 'button', class: 'feed', onclick: () => openSources() }, live(h('i', { class: 'dot' }), () => ['', feedText()[1]]), live(h('span'), () => feedText()[0])),
      live(h('span', { class: 'num' }), () => Market.status.source === 'lighter' ? 'Updated ' + fmt.time(Market.status.at) : `Recorded ${fmt.stamp(Market.status.recordedAt)}, ticks simulated since`), live(h('span', { class: 'hide-m' }), () => Market.list.length + ' markets'), h('span', { class: 'grow' }),
      h('span', { class: 'hide-m' }, 'Non-custodial. Funds sit in your own Lighter account.'), h('button', { type: 'button', class: 'lnk', onclick: () => openSources() }, 'Data and fees')),
    h('div', { id: 'toasts', role: 'status', 'aria-live': 'polite', popover: 'manual' }));
  bus.on('status', () => paint());
  /* One listener drives every pointer-lit border and button. */
  let raf = 0, ev; addEventListener('pointermove', e => { ev = e; raf ||= requestAnimationFrame(() => { raf = 0; const t = ev.target.closest?.('.pane, .card, .btn.pri, .modal'); if (!t) return; const r = t.getBoundingClientRect(); t.style.setProperty('--mx', ev.clientX - r.left + 'px'); t.style.setProperty('--my', ev.clientY - r.top + 'px'); }); }, { passive: true });
}

/* ── data and fees ── */
function openSources() {
  const s = Market.status, row = (a, ...b) => h('div', { class: 'kv' }, h('span', null, a), h('span', null, b)), wrap = h('div', { class: 'prose' });
  const draw = () => fill(wrap,
    h('div', { class: 'kvs' }, row('Prices', live(h('span'), () => feedText()[0])), row('Last update', num(() => s.source === 'lighter' ? fmt.time(s.at) : 'Recorded ' + fmt.stamp(s.recordedAt))), row('Daily history', s.source === 'lighter' ? 'Lighter 1-day candles, up to 180 days' : 'Lighter 1-day closes, 90 days, recorded'), s.error ? row('Last error', s.error) : null),
    s.source !== 'lighter' && CONFIG.dataMode !== 'snapshot' ? h('div', { class: 'row' }, btn('Try Lighter again', e => busy(e.currentTarget, 'Connecting', async () => { const good = await Feed.goLive(); toast(good ? 'Live prices are on' : 'Still using recorded prices', good ? 'Every page now reads from Lighter.' : Market.status.error, good ? 'good' : 'warn'); draw(); }))) : null,
    h('h3', null, 'What is real and what is simulated'),
    h('p', null, 'Real: prices, spreads, funding, volume, open interest and history, from Lighter’s public API for Robinhood Chain. Your wallet connection, network switch, signature and on-chain balances are real too.'),
    h('p', null, 'Simulated: deposits, withdrawals and every order. Aperture never asks your wallet to send a transaction or approve a token. When Lighter cannot be reached, it replays a recording from ' + fmt.date(s.recordedAt) + ' with simulated movement, and says so at the bottom of the screen.'),
    h('h3', null, 'Fees'),
    h('div', { class: 'scrollx' }, h('table', { class: 't plain' }, h('thead', null, h('tr', null, h('th', null, 'Lighter account type'), h('th', { class: 'r' }, 'Taker fee'), h('th', null, 'Details'))), h('tbody', null, Object.values(CONFIG.fees.tiers).map(t => h('tr', null, h('td', null, t.name), h('td', { class: 'r num' }, fmt.n(t.takerBps / 100, 3) + '%'), h('td', { class: 'dim' }, t.note))), h('tr', null, h('td', null, 'Aperture fee'), h('td', { class: 'r num' }, fmt.n(CONFIG.fees.apertureBps / 100, 3) + '%'), h('td', { class: 'dim' }, 'Added to each order, shown before you confirm'))))),
    h('p', null, 'Funding passes between longs and shorts every hour. Slippage is an estimate: half the quoted spread plus a square-root impact term based on your size, daily volume and volatility.'),
    h('h3', null, 'How the numbers are defined'),
    h('dl', null, h('dt', null, 'Basket ratio'), h('dd', null, 'Long side price over short side price. With several legs, each side is a weighted geometric average and the ratio starts at 100.'), h('dt', null, 'Z-score'), h('dd', null, 'Distance of the ratio from its rolling 30-day mean, in standard deviations of the log ratio.'), h('dt', null, 'Beta'), h('dd', null, 'Sensitivity to BTC or SPY from 60 days of daily returns.'), h('dt', null, 'Open interest'), h('dd', null, 'One side of the market, in dollars.')),
    h('p', { class: 'dim' }, 'Past results do not predict future ones. Perpetual futures are leveraged, and you can lose your whole margin.'));
  draw(); modal('Data and fees', wrap, { cls: 'wide' });
}
function openHelp() {
  const k = (keys, what) => h('div', { class: 'kv' }, h('span', null, what), h('span', null, keys.map(x => h('kbd', null, x))));
  modal('Keyboard shortcuts', h('div', { class: 'kvs' }, k([isMac ? '⌘' : 'Ctrl', 'K'], 'Search and commands'), k(['1'], 'Desk'), k(['2'], 'Ideas'), k(['3'], 'Markets'), k(['4'], 'Portfolio'), k(['5'], 'Analytics'), k(['/'], 'Find a market on this page'), k(['A'], 'Account panel'), k(['F'], 'Flip sides on the desk'), k(['?'], 'This list'), k(['Esc'], 'Close whatever is open')), { cls: 'small' });
}
function confirmBox(title, body, yes, run) {
  const m = modal(title, h('div', null, h('p', null, body), h('div', { class: 'dlg-a' }, btn('Cancel', () => m.close()), btn(yes, e => busy(e.currentTarget, 'Working', async () => { await run(); m.close(); }), 'pri'))), { cls: 'small' });
}

/* ── command palette ── */
const Palette = {
  open() {
    if ($('dialog.pal')) return;
    const input = h('input', { type: 'text', placeholder: 'Market, pair, page or action', 'aria-label': 'Search', autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'pal-l' }), list = h('div', { id: 'pal-l', role: 'listbox' }, h('i', { class: 'pal-x' }));
    const d = h('dialog', { class: 'pal', 'aria-label': 'Search and commands' }, h('div', { class: 'pal-i' }, icon('search', 18), input), list, h('div', { class: 'pal-f' }, h('span', null, 'Type two symbols to build a pair. The first is long.'), h('span', null, h('kbd', null, '↑'), h('kbd', null, '↓'), ' to move ', h('kbd', null, 'Enter'), ' to run')));
    let items = [], at = 0, gone = false; const bar = $('.pal-x', list);
    const close = () => { if (gone) return; gone = true; d.classList.add('off'); setTimeout(() => { d.close(); d.remove(); }, reduceMotion() ? 0 : 140); };
    const run = it => { close(); setTimeout(it.run, reduceMotion() ? 0 : 150); };
    const draw = () => { items = this.search(input.value); at = 0; let group = ''; fill(list, bar, items.length ? items.map((it, i) => [it.group !== group ? h('div', { class: 'pal-g' }, group = it.group) : null, h('div', { class: 'pal-r', role: 'option', id: 'pal' + i, onclick: () => run(it), onpointermove: () => { if (at !== i) { at = i; mark(); } } }, it.node || h('span', null, it.label), it.hint && h('span', { class: 'dim num' }, it.hint))]) : h('div', { class: 'pal-n' }, art('finder'), `Nothing matches “${input.value}”. Try a ticker such as BTC, or a pair such as ETH/SOL.`)); mark(); };
    const mark = () => { const R = $$('.pal-r', list); R.forEach((r, i) => { r.setAttribute('aria-selected', i === at); if (i === at) { r.scrollIntoView({ block: 'nearest' }); bar.style.transform = `translateY(${r.offsetTop}px)`; bar.style.height = r.offsetHeight + 'px'; } }); bar.style.opacity = R.length ? 1 : 0; input.setAttribute('aria-activedescendant', 'pal' + at); };
    input.addEventListener('input', draw);
    input.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % (items.length || 1); mark(); } else if (e.key === 'Enter') { e.preventDefault(); items[at] && run(items[at]); } });
    d.addEventListener('cancel', e => { e.preventDefault(); close(); }); d.addEventListener('pointerdown', e => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientY > r.bottom || e.clientY < r.top || e.clientX < r.left || e.clientX > r.right) close(); } });
    document.body.append(d); d.showModal(); draw(); input.focus();
  },
  search(q) {
    q = q.trim(); const u = q.toUpperCase(), out = [], find = t => Market.get(t) || Market.list.find(m => m.sym.startsWith(t)) || Market.list.find(m => m.name.toUpperCase().startsWith(t));
    const pm = u.match(/^(?:LONG\s+)?([A-Z0-9]+)\s*(?:\/|,|\bVS\b|\bSHORT\b|\s)\s*(?:SHORT\s+)?([A-Z0-9]+)$/);
    if (pm) { const a = find(pm[1]), b = find(pm[2]); if (a && b && a !== b) { const legs = [{ sym: a.sym, side: 1, w: .5 }, { sym: b.sym, side: -1, w: .5 }], x = Quant.analyze(legs); out.push({ group: 'Pair', node: h('span', { class: 'row' }, miniIris(legs, x.nowZ, 26), `Long ${a.sym}, short ${b.sym}`), hint: `z ${fmt.sn(x.nowZ, 1)}   corr ${fmt.n(x.corr, 2)}`, run: () => Desk.load(legs, 'equal') }, { group: 'Pair', label: `Chart ${a.sym} over ${b.sym}`, run: () => { Analytics.a = a.sym; Analytics.b = b.sym; App.page === 'analytics' ? App.remount() : App.go('analytics'); } }); } }
    const score = t => { t = t.toUpperCase(); return !u ? 0 : t === u ? 100 : t.startsWith(u) ? 60 : t.includes(' ' + u) ? 40 : t.includes(u) ? 25 : -1; };
    const ms = Market.list.map(m => ({ m, s: Math.max(score(m.sym) + 5, score(m.name), score(m.sector.name) > 0 ? 10 : -1) })).filter(x => u ? x.s > 5 : true).sort((a, b) => b.s - a.s || b.m.vol24 - a.m.vol24).slice(0, u ? 7 : 5);
    const acts = [...NAV.map(([id, t]) => ({ group: 'Go to', label: t, run: () => App.go(id) })), { group: 'Actions', label: Acct.s.connected ? 'Open account panel' : 'Connect wallet', run: () => openAccount() }, ...(Acct.s.connected ? [{ group: 'Actions', label: 'Disconnect wallet', run: () => leaveWallet() }] : []), { group: 'Actions', label: 'Deposit USDG', run: () => openAccount('deposit') }, { group: 'Actions', label: 'Withdraw USDG', run: () => openAccount('withdraw') }, { group: 'Actions', label: 'Start a new basket', run: () => { Desk.clear(); App.go('desk'); } }, ...(Acct.s.positions.length ? [{ group: 'Actions', label: 'Close all baskets', run: () => confirmCloseAll() }] : []), { group: 'Actions', label: 'Data sources and fees', run: () => openSources() }, { group: 'Actions', label: 'Keyboard shortcuts', run: () => openHelp() }].filter(a => score(a.label) >= 0);
    const ids = u ? Ideas.list.filter(i => score(i.name) >= 0 || score(IDEA_TYPES[i.type].name) >= 0).slice(0, 4) : Ideas.list.slice(0, 2);
    out.push(...ms.map(({ m }) => ({ group: 'Markets', node: h('span', null, h('b', null, m.sym), ' ', h('span', { class: 'dim' }, m.name)), hint: fmt.px(m.px, m.pd) + '   ' + fmt.pct(m.chg24), run: () => openMarket(m.sym) })), ...ids.map(i => ({ group: 'Ideas', node: h('span', { class: 'row' }, miniIris(i.legs, i.a.nowZ, 24), i.name), hint: i.head, run: () => Desk.load(i.legs, i.mode, i) })), ...acts);
    return out;
  },
};
