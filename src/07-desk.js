/* ════════════════════════════════════════════════════════════════════════
   14. DESK   pick markets, shape the basket, trade it
   ════════════════════════════════════════════════════════════════════════ */
const Desk = PAGES.desk = {
  title: 'Desk',
  b: { legs: [], mode: 'equal', gross: 5000, lev: 2, target: '', stop: '', origin: null, range: 90, view: 'ratio' },
  f: { q: '', cls: 'all', sort: 'vol24', dir: -1 },
  touched: false, a: null,

  /* ── state changes ── */
  load(legs, mode = 'equal', idea) {
    this.b.legs = legs.map(g => ({ sym: g.sym, side: g.side, w: g.w })); this.b.mode = mode; this.b.target = ''; this.b.stop = '';
    this.b.origin = idea ? { type: idea.type, head: idea.head, thesis: idea.thesis } : null;
    this.touched = true; this.change(); App.go('desk');
    if (idea) toast('Loaded into the builder', idea.name, 'good');
  },
  clear() { this.b.legs = []; this.b.origin = null; this.b.target = this.b.stop = ''; this.touched = true; this.change(); },
  toggle(sym, side) {
    const L = this.b.legs, i = L.findIndex(g => g.sym === sym);
    if (i >= 0 && L[i].side === side) L.splice(i, 1);
    else if (i >= 0) L[i].side = side;
    else if (L.length >= CONFIG.risk.maxLegs) return toast('That is six legs already', 'Remove one before adding ' + sym + '.', 'warn');
    else { const w = 1 / (L.length + 1); L.forEach(g => { g.w *= 1 - w; }); L.push({ sym, side, w }); }
    this.b.origin = null; this.touched = true; this.change();
  },
  flip() { if (!this.b.legs.length) return; this.b.legs.forEach(g => { g.side *= -1; }); this.b.origin = null; this.touched = true; this.change(); },
  setMode(m) { this.b.mode = m; this.change(); },
  setWeight(i, w) {                                                   // the other legs scale so the total stays at 100%
    const L = this.b.legs, n = L.length; w = clamp(w, 0.01, 1 - 0.01 * (n - 1));
    const rest = sum(L.map((g, k) => k === i ? 0 : g.w)); L.forEach((g, k) => { g.w = k === i ? w : Math.max(0.01, g.w * (1 - w) / rest); });
    const t = sum(L.map(g => g.w)); L.forEach(g => { g.w /= t; });
    this.b.mode = 'custom'; this.touched = true;
  },
  reweigh() { const L = this.b.legs; if (L.length && this.b.mode !== 'custom') Quant.weights(L, this.b.mode).forEach((w, i) => { L[i].w = w; }); },
  save() { store.set('desk', { ...this.b }); },
  restore() {
    const s = store.get('desk');
    if (s?.legs?.length && s.legs.every(g => Market.get(g.sym))) { Object.assign(this.b, s); this.touched = true; } else this.suggest();
    this.reweigh();
  },
  suggest() { const i = Ideas.list[0]; if (!i || this.touched) return; this.b.legs = i.legs.map(g => ({ ...g })); this.b.mode = i.mode; this.b.origin = { type: i.type, head: i.head, thesis: i.thesis }; },
  link() { return location.href.split('#')[0] + '#desk/' + this.b.legs.map(g => (g.side < 0 ? '-' : '') + g.sym + ':' + Math.round(g.w * 1000) / 10).join(','); },
  fromLink(arg) {
    const legs = decodeURIComponent(arg).split(',').slice(0, 6).map(x => { const m = x.match(/^(-?)([A-Za-z0-9]+)(?::([\d.]+))?$/); return m && Market.get(m[2].toUpperCase()) ? { sym: m[2].toUpperCase(), side: m[1] ? -1 : 1, w: +(m[3] || 1) } : null; }).filter((g, i, a) => g && g.w > 0 && a.findIndex(q => q?.sym === g.sym) === i);
    history.replaceState(null, '', '#desk'); if (legs.length < 2) return toast('That basket link did not load', 'It needs at least two markets that trade on Lighter.', 'warn');
    const t = sum(legs.map(g => g.w)); legs.forEach(g => { g.w /= t; }); Object.assign(this.b, { legs, mode: 'custom', origin: null, target: '', stop: '' }); this.touched = true; this.change();
  },
  change() { this.reweigh(); this.save(); if (App.page === 'desk') this.render(); },

  /* ── page ── */
  mount(root) {
    this.el = { sel: h('section', { class: 'pane sel', 'aria-label': 'Markets' }), mid: h('section', { class: 'pane mid', 'aria-label': 'Basket' }), tix: h('section', { class: 'pane tix', 'aria-label': 'Ticket' }) };
    root.append(this.el.sel, this.el.mid, this.el.tix);
    this.drawSelector(); this.buildMid(); this.buildTicket(); this.render();
    this.off = [bus.on('account', () => this.costs()), bus.on('tier', () => this.costs()), bus.on('positions', () => this.drawBlotter()), bus.on('universe', () => { this.drawRows(); this.render(); })];
  },
  unmount() { this.off.forEach(f => f()); this.chart?.destroy(); this.chart = null; this.lens?.destroy(); this.lens = null; },
  tick() { this.a = this.b.legs.length ? Quant.analyze(this.b.legs) : null; this.lens?.set(this.b.legs, this.a?.nowZ); this.drawChart(); this.costs(); },
  focusSearch() { $('.sel input')?.focus(); },

  /* ── market selector ── */
  drawSelector() {
    const q = h('input', { type: 'search', placeholder: 'Find a market', 'aria-label': 'Find a market', value: this.f.q, oninput: e => { this.f.q = e.target.value; this.drawRows(); } });
    const cols = [['sym', 'Market'], ['px', 'Price'], ['f8h', 'Funding', 'What longs pay per year at the current rate. Negative means longs are paid.'], ['oi', 'OI', 'Open interest, one side, in dollars.'], ['corrBtc', 'ρ BTC', 'Correlation with Bitcoin over 30 days.']];
    this.headRow = h('div', { class: 'mr mh', role: 'row' }, cols.map(([k, t, tip]) => h('button', { type: 'button', role: 'columnheader', 'data-k': k, class: k === 'sym' ? '' : 'r', 'data-tip': tip || null, onclick: () => this.sortBy(k) }, t)), h('span', { class: 'sr' }, 'Add'));
    this.headRow.children[1].replaceWith(h('span', { class: 'r h2s' }, h('button', { type: 'button', 'data-k': 'px', onclick: () => this.sortBy('px') }, 'Price'), h('button', { type: 'button', 'data-k': 'chg24', onclick: () => this.sortBy('chg24') }, '24h')));
    this.rows = h('div', { class: 'mrows', role: 'rowgroup' });
    fill(this.el.sel, h('div', { class: 'p-h' }, h('div', { class: 'srch' }, icon('search'), q, h('kbd', null, '/')), seg(CLASSES.map(c => [c.id, c.name]), this.f.cls, v => { this.f.cls = v; this.drawRows(); }, 'Filter by type', 'wide')), h('div', { class: 'mtable', role: 'table', 'aria-label': 'Markets on Lighter' }, this.headRow, this.rows));
    this.drawRows();
  },
  sortBy(k) { const f = this.f; f.dir = f.sort === k ? -f.dir : k === 'sym' ? 1 : -1; f.sort = k; this.drawRows(); },
  drawRows() {
    const f = this.f, q = f.q.trim().toUpperCase();
    const list = Market.list.filter(m => (f.cls === 'all' || m.cls === f.cls) && (!q || m.sym.includes(q) || m.name.toUpperCase().includes(q) || m.sector.name.toUpperCase().includes(q)));
    list.sort((a, b) => f.sort === 'sym' ? a.sym.localeCompare(b.sym) * f.dir : ((ok(a[f.sort]) ? a[f.sort] : -1e99) - (ok(b[f.sort]) ? b[f.sort] : -1e99)) * f.dir);
    $$('[data-k]', this.headRow).forEach(b => { b.setAttribute('aria-sort', b.dataset.k === f.sort ? (f.dir > 0 ? 'ascending' : 'descending') : 'none'); });
    fill(this.rows, list.length ? list.map(m => h('div', { class: 'mr', role: 'row', 'data-sym': m.sym },
      h('button', { type: 'button', class: 'mname', onclick: () => openMarket(m.sym), 'aria-label': m.name + ' details' }, h('b', null, m.sym), h('small', null, m.name)),
      h('span', { class: 'r pc' }, num(() => fmt.px(m.px, m.pd), '', { flash: true }), num(() => [fmt.pct(m.chg24), tone(m.chg24)])), num(() => fmt.pct(Market.fundingAnn(m), Math.abs(Market.fundingAnn(m)) >= 1 ? 0 : 1), 'r dim'), num(() => fmt.big(m.oi), 'r dim'), num(() => fmt.n(m.corrBtc, 2), 'r dim'),
      h('span', { class: 'ls' }, h('button', { type: 'button', class: 'lb', 'data-s': 1, 'aria-label': 'Long ' + m.sym, onclick: () => this.toggle(m.sym, 1) }, 'L'), h('button', { type: 'button', class: 'sb', 'data-s': -1, 'aria-label': 'Short ' + m.sym, onclick: () => this.toggle(m.sym, -1) }, 'S'))))
      : empty('finder', 'No market matches', `Nothing on Lighter matches “${f.q}”.`, btn('Clear search', () => { f.q = ''; f.cls = 'all'; this.drawSelector(); })));
    this.markRows();
  },
  markRows() { if (!this.rows) return; $$('.mr', this.rows).forEach(r => { const g = this.b.legs.find(x => x.sym === r.dataset.sym); r.classList.toggle('on', !!g); $$('[data-s]', r).forEach(b => b.setAttribute('aria-pressed', !!g && g.side === +b.dataset.s)); }); },

  /* ── centre: the basket ── */
  buildMid() {
    this.lens = new Lens(236); this.head = h('div', { class: 'bh' }); this.host = h('div', { class: 'bchart' }); this.evi = h('div', { class: 'evi' }); this.blot = h('div', { class: 'blot' }); this.legend = h('div', { class: 'legend' });
    const views = [['ratio', 'Ratio', 'Long side over short side, with bands one and two deviations around the 30-day mean.'], ['z', 'Z-score'], ['perf', 'Return', 'What holding this basket would have returned, as a share of gross size.'], ['dd', 'Drawdown'], ['legs', 'Legs', 'Each leg on its own, rebased to zero at the start.']];
    this.bar = h('div', { class: 'cbar' }, seg(views, this.b.view, v => { this.b.view = v; this.save(); this.drawChart(true); }, 'Chart'), h('span', { class: 'grow' }), seg([[30, '30d'], [90, '90d']], this.b.range, v => { this.b.range = +v; this.save(); this.drawChart(true); }, 'Range'));
    this.none = h('div', { class: 'nobasket' });
    fill(this.el.mid, this.head, this.bar, this.legend, this.host, this.evi, this.none, this.blot);
    this.drawBlotter();
  },
  render() {
    const b = this.b; this.a = b.legs.length ? Quant.analyze(b.legs) : null;
    const on = !!this.a; [this.head, this.bar, this.legend, this.host, this.evi].forEach(e => { e.hidden = !on; }); this.none.hidden = on;
    if (!on) fill(this.none, empty('lens', 'Build a basket', 'Pick at least one market to go long and one to go short. Use L and S in the market list, or start from an idea.', btn('See live ideas', () => App.go('ideas'), 'pri'), btn('Load the top idea', () => { const i = Ideas.list[0]; i ? this.load(i.legs, i.mode, i) : toast('No ideas right now', 'Nothing on the board passes the screens. Try again in a minute.'); })));
    else { this.drawHead(); this.drawChart(true); this.drawEvidence(); }
    if (!on) this.lens?.set([], NaN); this.drawLegs(); this.costs(); this.markRows();
  },
  sentence() {
    const a = this.a, z = a.nowZ; if (!a.two) return 'Every leg is on the same side, so this is a directional position. Add a market to the other side to hedge it.';
    const s = !ok(z) ? 'These markets have not traded together long enough to judge.' : Math.abs(z) < 0.5 ? 'The gap is nearly closed. There is little stretch to trade right now.' : z < 0 ? 'The long side is cheap to the short side.' : 'The long side has already run ahead of the short side.';
    return s + (a.corr >= 0.6 ? ' The two sides usually move together, so most market direction is hedged.' : ok(a.corr) ? ' The two sides are loosely linked, so expect the hedge to slip.' : '');
  },
  drawHead() {
    const g = f => () => { const a = this.a; return a ? f(a) : DASH; }, b = this.b; this.lens.set(b.legs, this.a.nowZ);
    const signal = g(a => ok(a.nowZ) ? (a.nowZ < 0 ? 'below its 30-day mean' : 'above its 30-day mean') : 'not enough shared history yet');
    fill(this.head,
      h('div', { class: 'bh-t' }, h('div', { class: 'bh-l' }, b.origin ? h('div', { class: 'from' }, tag(IDEA_TYPES[b.origin.type].name), b.origin.head) : null, h('h1', null, Quant.name(b.legs)),
        h('div', { class: 'zh' }, count(() => this.a?.nowZ, v => fmt.sn(v, 1), { cls: 'zn', from: 0 }), h('span', { class: 'zs' }, 'σ'), live(h('span', { class: 'zl' }), signal)), live(h('p', { class: 'say' }), () => this.a ? this.sentence() : '')),
        h('div', { class: 'lensw', 'data-tip': 'The lens. Blades are your legs, sized by weight: cyan long, blue short. It opens as the ratio moves away from its 30-day mean, and the light is the gap you trade.', tabindex: 0 }, this.lens.el)),
      h('div', { class: 'stats' },
        stat('Basket ratio', g(a => fmt.ratio(a.nowRatio)), 'Long side price divided by short side price. With more than two legs it is indexed to 100 at the start of the chart.'),
        stat('Side correlation', g(a => fmt.n(a.corr, 2)), 'Correlation between the long side and the short side over 30 days. Closer to 1 means a cleaner hedge.'),
        stat('30-day return', g(a => [fmt.pct(a.perf30), tone(a.perf30)]), 'What the basket would have made, held for 30 days, as a share of gross size and before costs.'),
        stat('Worst day', g(a => [fmt.pct(a.worst), tone(a.worst)]), 'The worst single day in the last 90 days at these weights.'),
        stat('Max drawdown', g(a => [fmt.pct(a.mdd), tone(a.mdd)]), 'The deepest fall from a peak over the last 90 days, as a share of gross size.'),
        stat('Funding a year', g(a => [fmt.pct(a.funding), tone(a.funding)]), 'Net funding at current rates. Positive means the basket is paid.'),
        stat('Beta to BTC', g(a => fmt.sn(a.betaBtc, 2)), 'How much of a Bitcoin move reaches the basket. Near zero is market neutral.'),
        stat('Half-life', g(a => ok(a.halfLife) && a.halfLife < 60 ? fmt.n(a.halfLife, 1) + ' days' : 'Trending'), 'How long the ratio has taken to close half of a gap to its mean, over 60 days.')));
  },
  makeChart() {
    this.chart = new LineChart(this.host, {
      yFmt: v => this.yFmt(v), tip: (i, d) => d.tip(i),
      onDrag: (id, v, done) => { const r = this.a.nowRatio, p = (v / r - 1) * 100; if (id === 'target') this.b.target = Math.max(0.1, p).toFixed(1); else this.b.stop = Math.max(0.1, -p).toFixed(1); const inp = $('#x-' + id); if (inp) inp.value = this.b[id]; this.exitNote(); if (done) { this.save(); this.drawChart(); this.costs(); } },
    });
  },
  yFmt(v) { const k = this.b.view; return k === 'ratio' ? fmt.ratio(v) : k === 'z' ? fmt.sn(v, 1) + 'σ' : fmt.pct(v, 1); },
  drawChart(legend) {
    if (!this.a || App.page !== 'desk') return; if (!this.chart) this.makeChart();
    this.chart.o.plain = this.b.view === 'ratio';
    const a = this.a, b = this.b, cut = x => x.slice(-Math.min(b.range + 1, x.length)), x = cut(a.days), name = Quant.name(b.legs); let d, lg = [];
    if (b.view === 'ratio') {
      const up2 = cut(a.up2), dn2 = cut(a.dn2), up1 = cut(a.up1), dn1 = cut(a.dn1), v = cut(a.ratio), mid = cut(a.mid), z = cut(a.z), lv = this.levels();
      d = { x, gap: { a: v, b: mid }, lines: [{ name: '30-day mean', color: INK.mean, v: mid, w: 1.4, quiet: true }, { name: 'Ratio', color: INK.ink, glow: INK.long, v, tag: true }], bands: [{ hi: up2, lo: dn2, fill: INK.band }, { hi: up1, lo: dn1, fill: INK.band }], levels: [lv.target && { id: 'target', v: lv.target, label: 'Target', color: INK.up, drag: true }, lv.stop && { id: 'stop', v: lv.stop, label: 'Stop', color: INK.dn, drag: true }].filter(Boolean), tip: i => [['Ratio', fmt.ratio(v[i]), INK.long], ['30-day mean', fmt.ratio(mid[i]), INK.mean], ['The gap', fmt.sn(z[i], 2) + 'σ', INK.up]] };
      lg = [['Ratio', INK.long], ['30-day mean', INK.mean], ['The gap', INK.gap, 1], ['1σ and 2σ bands', 'rgba(111,123,255,.22)', 1]];
    } else if (b.view === 'z') {
      const z = cut(a.z), flat = k => z.map(() => k);
      d = { x, zero: true, include: [-2.4, 2.4], gap: { a: z, b: flat(0) }, lines: [{ name: 'Z-score', color: INK.ink, glow: INK.long, v: z, tag: true }], bands: [{ hi: flat(2), lo: flat(-2), fill: INK.band }], levels: [{ v: 2, label: '2σ above', color: INK.mean }, { v: -2, label: '2σ below', color: INK.mean }], tip: i => [['Z-score', fmt.sn(z[i], 2) + 'σ', INK.long]] };
      lg = [['Z-score', INK.long], ['Distance from the mean', INK.gap, 1]];
    } else if (b.view === 'perf') {
      const r = cut(a.held), v = r.map(y => y - r[0]), c = v[v.length - 1] >= 0 ? INK.up : INK.dn;
      d = { x, zero: true, include: [0], lines: [{ name: 'Return', color: c, glow: true, v, tag: true, area: { base: 0 } }], tip: i => [['Return on gross', fmt.pct(v[i]), c]] }; lg = [['Return on gross size, held from the left edge', c]];
    } else if (b.view === 'dd') {
      const v = cut(a.dd); d = { x, zero: true, include: [0], lines: [{ name: 'Drawdown', color: INK.dn, glow: true, v, tag: true, area: { base: 0 } }], tip: i => [['Below peak', fmt.pct(v[i]), INK.dn]] }; lg = [['Fall from the running peak', INK.dn]];
    } else {
      const col = legColors(b.legs), n = x.length, L = b.legs.map((g, k) => { const c = [...Market.get(g.sym).c.slice(-n)], base = c.find(ok); return { name: g.sym, color: col[k], v: c.map(y => y / base - 1), glow: true, tag: g.sym, solid: false }; });
      d = { x, zero: true, include: [0], lines: L, tip: i => L.map((l, k) => [(b.legs[k].side > 0 ? 'Long ' : 'Short ') + l.name, fmt.pct(l.v[i]), l.color]) }; lg = L.map((l, k) => [(b.legs[k].side > 0 ? 'Long ' : 'Short ') + l.name, l.color]);
    }
    d.title = `${name}, ${b.view} over ${x.length - 1} days`; if (legend) this.chart.play(); this.chart.set(d);
    if (legend) fill(this.legend, lg.map(([t, c, box]) => h('span', null, h('i', { class: box ? 'box' : '', style: 'background:' + c }), t)));
  },
  drawEvidence() {
    const b = this.b, L = b.legs, mx = h('div', { class: 'cmx', style: `--n:${L.length}`, role: 'table', 'aria-label': 'Correlation between legs' });
    mx.append(h('span')); L.forEach(g => mx.append(h('span', { class: 'hd' }, g.sym.slice(0, 6))));
    L.forEach((r, i) => { mx.append(h('span', { class: 'hd l' }, r.sym.slice(0, 6))); L.forEach((c, j) => { const v = i === j ? 1 : Quant.corr(r.sym, c.sym); mx.append(h('span', { class: 'cell num' + (i === j ? ' self' : ''), style: i === j ? null : 'background:' + divColor(v) }, i === j ? '' : fmt.n(v, 2))); }); });
    const row = g => { const m = Market.get(g.sym), c = () => g.side * g.w * Market.chg(m, Math.min(30, m.days - 1)); return h('tr', null, h('td', null, h('button', { type: 'button', class: 'side ' + (g.side > 0 ? 'l' : 's'), 'aria-label': `${g.side > 0 ? 'Long' : 'Short'} ${g.sym}, details`, onclick: () => openMarket(g.sym) }, (g.side > 0 ? '+ ' : MINUS + ' ') + g.sym)), h('td', { class: 'r' }, num(() => { const v = Market.chg(m, Math.min(30, m.days - 1)); return [fmt.pct(v), tone(v)]; })), h('td', { class: 'r' }, num(() => [fmt.pct(c()), tone(c())])), h('td', { class: 'r' }, num(() => fmt.upct(m.sdDay))), h('td', { class: 'r' }, num(() => { const v = -g.side * Market.fundingAnn(m); return [fmt.pct(v), tone(v)]; }))); };
    this.evi.classList.toggle('many', L.length > 3);
    fill(this.evi, h('div', null, h('h3', { 'data-tip': 'Correlation of daily returns over 30 days. Blue moves together, gold moves apart.', tabindex: 0 }, 'Correlation between legs'), mx),
      h('div', { class: 'scrollx' }, h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Leg'), h('th', { class: 'r' }, '30d move'), h('th', { class: 'r', 'data-tip': 'What this leg added to the 30-day basket return.' }, 'Added'), h('th', { class: 'r' }, 'Daily vol'), h('th', { class: 'r', 'data-tip': 'Positive means this leg is paid.' }, 'Funding'))), h('tbody', null, L.map(row)))));
  },
  drawBlotter() {
    if (!this.blot) return; const P = Acct.s.positions;
    fill(this.blot, h('div', { class: 'blot-h' }, h('h3', null, 'Open baskets'), P.length ? h('a', { class: 'lnk', href: '#portfolio' }, 'Manage in Portfolio') : null),
      P.length ? h('div', { class: 'scrollx' }, h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Basket'), h('th', { class: 'r' }, 'Size'), h('th', { class: 'r' }, 'Ratio'), h('th', { class: 'r' }, 'P&L'), h('th', { class: 'r' }, 'Health'), h('th', null, h('span', { class: 'sr' }, 'Close')))), h('tbody', null, P.slice(0, 5).map(p => h('tr', null, h('td', null, p.name), h('td', { class: 'r' }, num(() => fmt.usd(Acct.gross(p), 0))), h('td', { class: 'r' }, num(() => fmt.pct(Acct.ratio(p) / p.entryRatio - 1, 2))), h('td', { class: 'r' }, num(() => [fmt.susd(Acct.pnl(p)), tone(Acct.pnl(p))])), h('td', { class: 'r' }, num(() => String(Acct.health(p).score))), h('td', { class: 'r' }, btn('Close', () => confirmClose(p), 'sm')))))))
        : h('p', { class: 'dim' }, 'Nothing open. Baskets you open show up here with live P&L.'));
  },

  /* ── right: the ticket ── */
  buildTicket() {
    const b = this.b;
    this.legBox = h('div', { class: 'legs' }); this.wbar = h('div', { class: 'wbar' });
    this.modeSeg = seg([['equal', 'Equal', 'Half on each side, split evenly between legs.'], ['risk', 'Risk parity', 'Sized by inverse volatility, so each side carries the same risk.'], ['custom', 'Custom', 'Set each weight yourself. The others adjust to keep the total at 100%.']], b.mode, v => this.setMode(v), 'Weighting', 'wide');
    const size = h('input', { id: 'size', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: fmt.n(b.gross, 0), oninput: e => { b.gross = parseFloat(e.target.value.replace(/[^\d.]/g, '')) || 0; this.save(); this.costs(); }, onblur: e => { e.target.value = b.gross ? fmt.n(b.gross, b.gross % 1 ? 2 : 0) : ''; } });
    this.size = size;
    const pctBtn = p => btn(p === 1 ? 'Max' : p * 100 + '%', () => this.useMargin(p), 'sm', { 'data-tip': `Use ${p * 100}% of your free margin` });
    const lev = [1, 2, 3, 5, 10]; this.levSeg = seg(lev.map(x => [x, x + '×']), b.lev, v => { b.lev = +v; this.save(); this.costs(); }, 'Leverage', 'wide');
    const ex = (id, sign, label) => h('div', { class: 'ex' }, h('label', { for: 'x-' + id }, label), h('div', { class: 'field' }, h('span', null, sign), h('input', { id: 'x-' + id, type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'None', value: b[id], oninput: e => { b[id] = e.target.value.replace(/[^\d.]/g, ''); this.save(); this.exitNote(); this.drawChart(); this.costs(); } }), h('span', null, '%')), h('small', { id: 'n-' + id, class: 'num' }));
    this.cost = h('div', { class: 'kvs costs' }); this.msg = h('div', { class: 'tmsg', role: 'status' }); this.go = h('button', { type: 'button', class: 'btn pri full big', onclick: () => this.act() });
    fill(this.el.tix,
      h('div', { class: 'tscroll' },
        h('div', { class: 'p-h t' }, h('h2', null, 'Ticket'), h('div', { class: 'row tight' }, iconBtn('flip', 'Flip long and short', () => this.flip()), iconBtn('link', 'Copy a link to this basket', async () => { if (b.legs.length < 2) return toast('Nothing to link yet', 'Add at least two legs first.', 'warn'); try { await navigator.clipboard.writeText(this.link()); toast('Link copied', 'Anyone who opens it gets the same legs and weights.', 'good'); } catch { toast('Copy this link', this.link()); } }), btn('Clear', () => this.clear(), 'sm'))),
        this.wbar, this.legBox, h('div', { class: 'tsec' }, h('span', { class: 'lab' }, 'Weighting'), this.modeSeg),
        h('div', { class: 'tsec' }, h('label', { class: 'lab', for: 'size' }, 'Gross size', h('span', { class: 'dim' }, 'all legs together')), h('div', { class: 'field big' }, h('span', null, '$'), size, h('span', { class: 'dim' }, 'USDG')), h('div', { class: 'quick' }, [0.25, 0.5, 0.75, 1].map(pctBtn))),
        h('div', { class: 'tsec' }, h('span', { class: 'lab' }, 'Leverage', live(h('span', { class: 'dim' }), () => b.legs.length ? 'up to ' + Quant.maxLeverage(b.legs) + '× for these legs' : '')), this.levSeg),
        h('div', { class: 'tsec exits' }, h('span', { class: 'lab', 'data-tip': 'Closes the whole basket when the ratio moves this far from entry. Leave blank to manage it yourself.', tabindex: 0 }, 'Exit on ratio', h('span', { class: 'dim' }, 'optional')), ex('target', '+', 'Target'), ex('stop', MINUS, 'Stop')),
        h('div', { class: 'tsec' }, h('span', { class: 'lab' }, 'Costs and margin'), this.cost)),
      h('div', { class: 'tfoot' }, this.msg, this.go));
  },
  useMargin(p) {
    if (Acct.stage() !== 'ready') return openAccount();
    const L = this.b.legs; if (!L.length) return; const per = Quant.ticket(L, 1e6, this.b.lev, Acct.s.tier), need = (per.margin + per.slipUsd + per.lighterFee + per.apertureFee) / per.notional;
    this.b.gross = Math.max(0, Math.floor(Acct.free() * p * 0.99 / need)); this.size.value = fmt.n(this.b.gross, 0); this.save(); this.costs();
  },
  drawLegs() {
    const b = this.b, L = b.legs, col = legColors(L); this.modeSeg?.setValue(b.mode); this.levSeg?.setValue(b.lev);
    ['target', 'stop'].forEach(k => { const i = $('#x-' + k); if (i && document.activeElement !== i) i.value = b[k]; });
    const bars = () => { fill(this.wbar, L.map((g, i) => h('i', { style: `flex:${g.w};background:${col[i]}` }))); };
    const sync = () => { $$('.leg', this.legBox).forEach((e, i) => { $('.w', e).value = fmt.n(L[i].w * 100, 1); $('input[type=range]', e).value = L[i].w * 100; $('input[type=range]', e).style.setProperty('--v', L[i].w * 100 + '%'); }); bars(); this.modeSeg.setValue('custom'); };
    fill(this.legBox, L.map((g, i) => h('div', { class: 'leg ' + (g.side > 0 ? 'l' : 's'), style: `--c:${col[i]}` },
      h('button', { type: 'button', class: 'side ' + (g.side > 0 ? 'l' : 's'), 'aria-label': `${g.sym} is ${g.side > 0 ? 'long' : 'short'}. Switch side`, 'data-tip': 'Switch side', onclick: () => this.toggle(g.sym, -g.side) }, g.side > 0 ? 'Long' : 'Short'),
      h('div', { class: 'ln' }, h('b', null, g.sym), num(() => fmt.px(Market.px(g.sym), Market.get(g.sym)?.pd), 'dim')),
      h('div', { class: 'field w0' }, h('input', { class: 'w num', type: 'text', inputmode: 'decimal', value: fmt.n(g.w * 100, 1), 'aria-label': g.sym + ' weight, percent', disabled: L.length < 2, onchange: e => { const v = parseFloat(e.target.value); if (ok(v)) this.setWeight(i, v / 100); this.change(); }, onkeydown: e => e.key === 'Enter' && e.target.blur() }), h('span', null, '%')),
      iconBtn('x', 'Remove ' + g.sym, () => this.toggle(g.sym, g.side)),
      h('input', { type: 'range', min: 1, max: 99, step: 0.5, value: g.w * 100, style: `--v:${g.w * 100}%`, 'aria-label': g.sym + ' weight', disabled: L.length < 2, oninput: e => { this.setWeight(i, +e.target.value / 100); sync(); this.a = Quant.analyze(L); this.lens?.set(L, this.a?.nowZ); this.drawChart(); this.costs(); paint(); }, onchange: () => this.change() }))),
      L.length < CONFIG.risk.maxLegs ? h('button', { type: 'button', class: 'addleg', onclick: () => { if (innerWidth < 900) $('.sel').scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' }); this.focusSearch(); } }, icon('plus', 14), L.length ? `Add a leg (${L.length} of 6)` : 'Add your first leg') : null);
    bars(); this.exitNote();
  },
  levels() { const r = this.a?.nowRatio, t = parseFloat(this.b.target), s = parseFloat(this.b.stop); return { target: r && t > 0 ? r * (1 + t / 100) : null, stop: r && s > 0 && s < 100 ? r * (1 - s / 100) : null }; },
  exitNote() {
    const lv = this.levels(), a = this.a, half = a?.two ? 0.5 : 1;
    [['target', 1], ['stop', -1]].forEach(([k]) => { const n = $('#n-' + k); if (!n) return; n.textContent = lv[k] && a ? `${fmt.ratio(lv[k])}, about ${fmt.susd(Math.log(lv[k] / a.nowRatio) * half * this.b.gross, 0)}` : ''; });
  },
  costs() {
    if (!this.cost || App.page !== 'desk') return; const b = this.b, L = b.legs, t = L.length ? Quant.ticket(L, b.gross, b.lev, Acct.s.tier) : null, tier = CONFIG.fees.tiers[Acct.s.tier];
    this.t = t; this.exitNote();
    if (!this.costRows) {
      const r = (k, f, tip) => h('div', { class: 'kv' }, h('span', { 'data-tip': tip, tabindex: 0 }, typeof k === 'function' ? live(h('span'), k) : k), num(f)), T = f => () => this.t ? f(this.t) : DASH;
      this.costRows = [
        r(() => `Lighter fee, ${CONFIG.fees.tiers[Acct.s.tier].name}`, T(t => fmt.usd(t.lighterFee)), 'Taker fee for your Lighter account type. Change the type in the account panel.'),
        r('Aperture fee', T(t => fmt.usd(t.apertureFee)), 'Aperture’s own fee. It is always listed, including when it is zero.'),
        r('Estimated slippage', T(t => `${fmt.usd(t.slipUsd)} (${fmt.bps(t.slipBps)})`), 'Half the quoted spread plus an impact estimate from your size, daily volume and volatility.'),
        r('Funding a day', T(t => [fmt.susd(t.fundingDay), tone(t.fundingDay)]), 'At current rates. Positive means you are paid. Rates reset every hour.'),
        r('Margin required', T(t => fmt.usd(t.margin)), 'Margin locked while the basket is open.'),
        r('Free margin after', T(t => Acct.s.connected ? (v => [fmt.usd(v), v < 0 ? 'dn' : ''])(Acct.free() - t.margin - t.slipUsd - t.lighterFee - t.apertureFee) : DASH), 'What is left to trade or withdraw.')];
    }
    if (this.cost.firstChild !== this.costRows[0]) fill(this.cost, this.costRows);
    const c = this.check(t); this.state = c; const key = c.label + '|' + (c.msg || '') + '|' + c.kind;
    if (key !== this.lastCta || !this.go.childNodes.length) { this.lastCta = key; fill(this.go, c.label); this.go.disabled = c.kind === 'block'; fill(this.msg, c.msg ? h('div', { class: 'note ' + (c.kind === 'block' && L.length > 1 ? 'warn' : '') }, icon(c.kind === 'block' && L.length > 1 ? 'warn' : 'info'), h('div', null, h('p', null, c.msg), c.fix ? btn(c.fix[0], c.fix[1], 'sm') : null)) : null); }
  },
  /* One place decides what the main button says and why. */
  check(t) {
    const b = this.b, L = b.legs, st = Acct.stage(), lv = this.levels();
    if (!L.length) return { kind: 'block', label: 'Open basket', msg: 'Add two to six markets to build a basket.' };
    if (L.length < 2) return { kind: 'block', label: 'Open basket', msg: 'Add at least one more leg.' };
    if (st === 'connect') return { kind: 'account', label: 'Connect wallet to trade' };
    if (st === 'network') return { kind: 'account', label: 'Switch to Robinhood Chain' };
    if (st === 'deposit') return { kind: 'account', label: 'Deposit USDG to trade' };
    if (st === 'enable') return { kind: 'account', label: 'Enable trading' };
    if (Market.status.booting) return { kind: 'block', label: 'Waiting for live prices', msg: 'Lighter is answering. This takes a few seconds.' };
    if (!(b.gross > 0)) return { kind: 'block', label: 'Open basket', msg: 'Enter a gross size.' };
    const small = t.rows.find(r => r.usd < CONFIG.risk.minLegUsd); if (small) { const need = Math.ceil(CONFIG.risk.minLegUsd * 1.05 / Math.min(...L.map(g => g.w))); return { kind: 'block', label: 'Open basket', msg: `${small.sym} would be ${fmt.usd(small.usd)}. Lighter’s minimum is $10 a leg.`, fix: [`Use ${fmt.usd(need, 0)}`, () => { b.gross = need; this.size.value = fmt.n(need, 0); this.save(); this.costs(); }] }; }
    const mx = Quant.maxLeverage(L); if (b.lev > mx) { const best = [1, 2, 3, 5, 10].filter(x => x <= mx).pop(); return { kind: 'block', label: 'Open basket', msg: `These legs allow up to ${mx}× leverage.`, fix: [`Use ${best}×`, () => { b.lev = best; this.levSeg.setValue(best); this.save(); this.costs(); }] }; }
    if (parseFloat(b.stop) >= 100) return { kind: 'block', label: 'Open basket', msg: 'A stop has to be less than 100%.' };
    const need = t.margin + t.slipUsd + t.lighterFee + t.apertureFee; if (need > Acct.free()) return { kind: 'block', label: 'Open basket', msg: `This needs ${fmt.usd(need)} of margin and you have ${fmt.usd(Acct.free())} free.`, fix: Acct.free() > 20 ? ['Use the most I can', () => this.useMargin(1)] : ['Deposit USDG', () => openAccount('deposit')] };
    const slip = t.rows.filter(r => r.slip > Acct.s.slipLimit * 0.95).sort((x, y) => y.slip - x.slip)[0]; if (slip) return { kind: 'block', label: 'Open basket', msg: `${slip.sym} would slip about ${fmt.bps(slip.slip)}, past your ${fmt.bps(Acct.s.slipLimit)} limit. Trade a smaller size, or raise the limit in the account panel.`, fix: ['Account settings', () => openAccount()] };
    return { kind: 'go', label: `Open basket, ${fmt.usd(t.notional, 0)}`, lv };
  },
  act() { if (this.state.kind === 'account') openAccount(); else if (this.state.kind === 'go') confirmOpen(); },
};

/* ── confirm, send, report ── */
function confirmOpen() {
  const b = Desk.b, legs = b.legs.map(g => ({ ...g })), name = Quant.name(legs), t = Quant.ticket(legs, b.gross, b.lev, Acct.s.tier), lv = Desk.levels(), a = Desk.a;
  const rows = t.rows.map(r => ({ r, st: h('td', { class: 'r' }, h('span', { class: 'dim' }, 'Ready')) }));
  const go = btn(`Open basket, ${fmt.usd(t.notional, 0)}`, () => send(), 'pri');
  const cancel = btn('Cancel', () => m.close());
  const note = h('div');
  const m = modal('Open ' + name, h('div', null,
    h('div', { class: 'scrollx' }, h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Side'), h('th', null, 'Market'), h('th', { class: 'r' }, 'Amount'), h('th', { class: 'r' }, 'Value'), h('th', { class: 'r' }, 'Expected fill'), h('th', { class: 'r' }, 'Slippage'), h('th', { class: 'r' }, 'Status'))),
      h('tbody', null, rows.map(({ r, st }) => h('tr', null, h('td', null, sideTag(r.side)), h('td', null, h('b', null, r.sym), ' ', h('span', { class: 'dim' }, fmt.n(r.w * 100, 1) + '%')), h('td', { class: 'r num' }, fmt.n(r.units, Math.min(r.m.szd, 4))), h('td', { class: 'r num' }, fmt.usd(r.usd)), h('td', { class: 'r num' }, fmt.px(r.fill, r.m.pd)), h('td', { class: 'r num' }, fmt.bps(r.slip)), st))))),
    h('div', { class: 'cols' },
      h('div', { class: 'kvs' }, kvRow(`Lighter fee, ${CONFIG.fees.tiers[Acct.s.tier].name}`, fmt.usd(t.lighterFee)), kvRow('Aperture fee', fmt.usd(t.apertureFee)), kvRow('Estimated slippage', fmt.usd(t.slipUsd)), kvRow('Total cost to open', fmt.usd(t.lighterFee + t.apertureFee + t.slipUsd), 'strong')),
      h('div', { class: 'kvs' }, kvRow('Margin at ' + b.lev + '×', fmt.usd(t.margin)), kvRow('Funding a day', fmt.susd(t.fundingDay)), kvRow('Target ratio', lv.target ? `${fmt.ratio(lv.target)} (+${b.target}%)` : 'None'), kvRow('Stop ratio', lv.stop ? `${fmt.ratio(lv.stop)} (${MINUS}${b.stop}%)` : 'None'))),
    h('p', { class: 'dim' }, `A repeat of this basket’s worst day in 90 days would cost about ${fmt.usd(Math.abs(a.worst) * t.notional, 0)}. Legs are sent together in one batch. If any leg is rejected, the filled ones are closed again straight away.`),
    lv.target || lv.stop ? h('p', { class: 'dim' }, 'Ratio exits are watched by this page, so they only trigger while Aperture is open in a tab.') : null,
    h('details', null, h('summary', null, 'See the exact order batch'), h('pre', { tabindex: 0 }, JSON.stringify(lighterOrders(t.rows, { limitBps: Acct.s.slipLimit }), null, 1))),
    note, h('div', { class: 'dlg-a' }, h('span', { class: 'dim grow' }, 'Paper trade. Nothing is sent on-chain.'), cancel, go)), { cls: 'wide' });
  async function send() {
    m.lock(true); cancel.disabled = true; rows.forEach(x => fill(x.st, h('span', { class: 'spin' }), 'Sending'));
    const r = await busy(go, 'Sending ' + plural(rows.length, 'order'), () => Acct.open({ legs, gross: b.gross, lev: b.lev, target: lv.target, stop: lv.stop, mode: b.mode, origin: b.origin?.type }, (i, f) => fill(rows[i].st, f.ok ? h('span', { 'data-tone': 'up' }, 'Filled ' + fmt.px(f.price, t.rows[i].m.pd)) : h('span', { class: 'critical' }, 'Rejected'))));
    m.lock(false);
    if (r.ok) { await sleep(350); m.close(); await sleep(reduceMotion() ? 0 : 230); Desk.lens?.fire(); toast('Basket opened', `${r.p.name}, ${fmt.usd(r.p.entryGross, 0)}. Follow it in Portfolio.`, 'good'); }
    else { cancel.disabled = false; fill(note, h('div', { class: 'note warn' }, icon('warn'), h('div', null, h('b', null, 'The basket did not open'), h('p', null, r.error)))); toast('Basket not opened', r.error, 'bad'); }
  }
}
function confirmClose(p) {
  const cost = sum(p.legs.map(l => { const m = Market.get(l.sym), u = Acct.legUsd(l); return m ? u * (Quant.slippageBps(m, u) + CONFIG.fees.tiers[Acct.s.tier].takerBps + CONFIG.fees.apertureBps) / 1e4 : 0; }));
  const m = modal('Close ' + p.name, h('div', null, h('p', null, `All ${p.legs.length} legs close together with reduce-only orders.`), h('div', { class: 'kvs' }, h('div', { class: 'kv' }, h('span', null, 'P&L now'), num(() => [fmt.susd(Acct.pnl(p)), tone(Acct.pnl(p))])), kvRow('Estimated cost to close', fmt.usd(cost)), h('div', { class: 'kv strong' }, h('span', null, 'You would lock in about'), num(() => { const v = Acct.pnl(p) - cost; return [fmt.susd(v), tone(v)]; }))),
    h('div', { class: 'dlg-a' }, btn('Keep it open', () => m.close()), btn('Close basket', e => busy(e.currentTarget, 'Closing', async () => { const r = await Acct.close(p.id); m.close(); r.ok ? toast('Basket closed', `${p.name} closed for ${fmt.susd(r.pnl)} after fees.`, 'good') : toast('Basket not closed', r.error, 'bad'); }), 'pri'))), { cls: 'small' });
}
function confirmCloseAll() {
  const n = Acct.s.positions.length; if (!n) return toast('Nothing to close', 'You have no open baskets.');
  confirmBox(`Close ${plural(n, 'basket')}?`, `This closes every leg of every basket at the current price. Unrealised P&L is ${fmt.susd(sum(Acct.s.positions.map(p => Acct.pnl(p))))} before closing costs.`, 'Close all', async () => { let t = 0, bad = 0; for (const p of [...Acct.s.positions]) { const r = await Acct.close(p.id); r.ok ? t += r.pnl : bad++; } bad ? toast('Some baskets are still open', `${plural(bad, 'basket')} could not be closed. Try again in a moment.`, 'bad') : toast('All baskets closed', `Total result ${fmt.susd(t)} after fees.`, 'good'); });
}
