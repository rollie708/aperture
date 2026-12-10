/* ════════════════════════════════════════════════════════════════════════
   15. IDEAS   cards that show their working
   ════════════════════════════════════════════════════════════════════════ */
function gapSpark(a, W = 280, H = 84) {                                       // ratio, mean, and the light between them
  const v = a.ratio, m = a.mid, all = [...v, ...m].filter(ok), lo = Math.min(...all), hi = Math.max(...all), n = v.length, X = i => i / (n - 1) * (W - 6), Y = y => 6 + (hi - y) / (hi - lo || 1) * (H - 12); let f = '', b = '';
  v.forEach((y, i) => { if (!ok(m[i])) return; f += (f ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(y).toFixed(1); b = 'L' + X(i).toFixed(1) + ' ' + Y(m[i]).toFixed(1) + b; });
  const p = pathOf(v, X, Y), el = h('div', { class: 'gs', 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${f}${b}Z" fill="${INK.up}" opacity=".24"/><path d="${pathOf(m, X, Y)}" fill="none" stroke="${INK.mean}" stroke-width="1.2" vector-effect="non-scaling-stroke"/><path class="gl" d="${p}" fill="none" stroke="${INK.long}" stroke-width="6" opacity=".14" vector-effect="non-scaling-stroke"/><path class="ln" pathLength="1" d="${p}" fill="none" stroke="${INK.ink}" stroke-width="1.7" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
  return el;
}
const IdeasPage = PAGES.ideas = {
  title: 'Ideas', type: 'all', sig: '',
  mount(root) {
    this.list = h('div', { class: 'cards' }); this.filter = h('div', { class: 'ifil' }); this.sig = '';
    root.append(h('div', { class: 'idw' }, h('div', { class: 'ph' }, h('div', null, h('h1', null, 'Ideas'), live(h('p', { class: 'lede' }), () => Ideas.read()), live(h('p', { class: 'fine' }), () => `${Ideas.pool} of ${Ideas.scanned} markets have the volume, spread and history to be screened. Updated ${fmt.ago(Ideas.at)} ago.`))), this.filter, this.list));
    this.draw(); this.off = [bus.on('ideas', () => this.draw())];
  },
  unmount() { this.off.forEach(f => f()); },
  tick() {},
  draw() {
    const all = Ideas.list, n = t => all.filter(i => i.type === t).length, L = this.type === 'all' ? all : all.filter(i => i.type === this.type), sig = this.type + '|' + L.map(i => i.id + i.head).join();
    if (sig === this.sig) return; this.sig = sig; const focus = this.filter.contains(document.activeElement);
    fill(this.filter, seg([['all', `All ${all.length}`], ...Object.entries(IDEA_TYPES).map(([k, t]) => [k, `${t.plural} ${n(k)}`])], this.type, v => { this.type = v; this.draw(); }, 'Idea type'), this.type !== 'all' ? h('span', { class: 'dim' }, 'Rule: ' + IDEA_TYPES[this.type].rule + '.') : null); if (focus) $('[aria-checked=true]', this.filter)?.focus();
    fill(this.list, L.length ? L.map((i, k) => this.card(i, k)) : empty('finder', 'Nothing passes this screen', IDEA_TYPES[this.type] ? `The rule is: ${IDEA_TYPES[this.type].rule}. Markets move, so check again later or look at the other screens.` : 'No market pair meets any of the rules right now.', btn('Show all ideas', () => { this.type = 'all'; this.draw(); })));
  },
  card(i, k) {
    const a = i.a, good = i.evidence.filter(e => e[3]).length, S = (t, v, c) => h('div', null, h('span', { class: 'k' }, t), h('b', { class: 'num', 'data-tone': c || null }, v));
    return h('article', { class: 'card idea af', 'data-id': i.id, 'data-type': i.type, style: `--i:${Math.min(k, 12)}` },
      h('div', { class: 'ic-h' }, miniIris(i.legs, a.nowZ, 44), h('div', null, h('h2', null, i.name), h('span', { class: 'dim' }, IDEA_TYPES[i.type].name + (i.sector ? ' in ' + lcName(i.sector) : '')))), h('p', { class: 'sig' }, i.head), gapSpark(a),
      h('div', { class: 'ic-s' }, S('30-day return', fmt.pct(a.perf30), tone(a.perf30)), S('Worst day', fmt.pct(a.worst), tone(a.worst)), S('Correlation', fmt.n(a.corr, 2))),
      h('button', { type: 'button', class: 'chk', onclick: () => this.detail(i) }, h('span', { class: 'pips', 'aria-hidden': 'true' }, i.evidence.map(e => h('i', { class: e[3] ? 'y' : '' }))), `${good} of ${i.evidence.length} checks pass`, h('span', { class: 'grow' }), 'Evidence'),
      btn('Load into builder', () => Desk.load(i.legs, i.mode, i), 'full go', { 'aria-label': 'Load ' + i.name + ' into the builder' }));
  },
  detail(i) {
    const a = i.a, host = h('div', { class: 'ichart' }); let chart;
    const m = modal(i.name, h('div', { class: 'acc idd' }, h('p', { class: 'thesis' }, i.thesis), host, h('p', { class: 'fine' }, 'Basket ratio over 90 days, its 30-day mean, and bands of 1σ and 2σ. The amber area is the gap.'), btn('Load into builder', () => { m.close(); Desk.load(i.legs, i.mode, i); }, 'pri full'),
      h('section', null, h('h3', null, 'Why it is on the list'), h('div', { class: 'ev' }, i.evidence.map(([k, v, rule, good]) => h('div', { class: good ? 'y' : 'n' }, icon(good ? 'ok' : 'warn', 15), h('span', null, k, h('small', null, rule)), h('b', { class: 'num' }, v))))), h('section', null, h('h3', null, 'What can go wrong'), h('p', null, i.risk)),
      h('section', null, h('div', { class: 'stats two' }, stat('30-day return', () => [fmt.pct(a.perf30), tone(a.perf30)], 'What the basket would have returned over the last 30 days, before costs. Statistical pairs are usually negative here: that is the stretch they bet on closing.'), stat('Worst day in 90', () => [fmt.pct(a.worst), tone(a.worst)]), stat('Max drawdown', () => [fmt.pct(a.mdd), tone(a.mdd)]), stat('Funding a year', () => [fmt.pct(a.funding), tone(a.funding)]), stat('Beta to BTC', () => fmt.sn(a.betaBtc, 2)), stat('Thinnest leg', () => fmt.big(i.thin) + ' a day', '24-hour volume of the least traded leg. It limits how much you can put on.'))),
      h('section', null, h('h3', null, 'Legs'), h('table', { class: 't' }, h('tbody', null, i.legs.map(g => h('tr', null, h('td', null, sideTag(g.side)), h('td', null, h('b', null, g.sym), ' ', h('span', { class: 'dim' }, Market.get(g.sym)?.name)), h('td', { class: 'r num' }, fmt.n(g.w * 100, 1) + '%')))))), h('p', { class: 'fine' }, `Weighted by ${i.mode === 'risk' ? 'risk parity' : 'equal halves'}. Screens describe the past. They are not advice.`)), { sheet: true, onclose: () => { chart.destroy(); off(); } });
    chart = new LineChart(host, { yFmt: fmt.ratio, plain: true, right: 60, ticks: 4, tip: (k, d) => [['Ratio', fmt.ratio(d.lines[1].v[k]), INK.long], ['Mean', fmt.ratio(d.lines[0].v[k]), INK.mean], ['The gap', fmt.sn(d.z[k], 2) + 'σ', INK.up]] });
    const plot = () => { const x = Quant.analyze(i.legs); if (x) chart.set(ratioChart(x, i.name)); }; chart.play(); plot(); const off = bus.on('tick', plot);
  },
};
/* The chart that appears wherever a ratio does. */
function ratioChart(a, name, cut = x => x) { return { title: name + ' ratio', x: cut(a.days), z: cut(a.z), gap: { a: cut(a.ratio), b: cut(a.mid) }, lines: [{ name: 'Mean', color: INK.mean, v: cut(a.mid), w: 1.4, quiet: true }, { name: 'Ratio', color: INK.ink, glow: INK.long, v: cut(a.ratio), tag: true }], bands: [{ hi: cut(a.up2), lo: cut(a.dn2), fill: INK.band }, { hi: cut(a.up1), lo: cut(a.dn1), fill: INK.band }] }; }

/* ════════════════════════════════════════════════════════════════════════
   16. MARKETS
   ════════════════════════════════════════════════════════════════════════ */
const MCOLS = [
  ['sym', 'Market', m => m.sym], ['px', 'Price', m => m.px], ['chg24', '24h', m => m.chg24], ['d7', '7d', m => Market.chg(m, 7)], ['d30', '30d', m => Market.chg(m, 30)], ['sp', '30 days', null],
  ['fund', 'Funding a year', m => Market.fundingAnn(m), 'What longs pay per year at the current rate. Negative means longs are paid.'], ['oi', 'Open interest', m => m.oi, 'One side of the market, in dollars.'], ['vol24', '24h volume', m => m.vol24],
  ['vol', 'Volatility', m => m.vol, 'Annualised, from the last 30 full days.'], ['corrBtc', 'ρ BTC', m => m.corrBtc, 'Correlation with Bitcoin over 30 days.'], ['mz', '24h σ', m => Market.moveZ(m), 'Today’s move measured against the market’s own normal day. Beyond 2 is unusual.'],
];
const MarketsPage = PAGES.markets = {
  title: 'Markets', f: { q: '', cls: 'all', sort: 'vol24', dir: -1, group: 'sector', sec: null },
  mount(root) {
    const f = this.f; this.body = h('tbody');
    this.hd = h('tr', null, MCOLS.map(([k, t, get, tip]) => h('th', { class: k === 'sym' ? '' : k === 'sp' ? '' : 'r', 'data-k': k }, get ? h('button', { type: 'button', 'data-tip': tip || null, onclick: () => { f.dir = f.sort === k ? -f.dir : k === 'sym' ? 1 : -1; f.sort = k; this.draw(); } }, t) : t)), h('th', null, h('span', { class: 'sr' }, 'Trade')));
    this.tiles = h('div', { class: 'tiles', role: 'group', 'aria-label': 'Filter by sector' });
    root.append(h('section', { class: 'mkp' }, h('div', { class: 'ph' }, h('div', null, h('h1', null, 'Markets'), live(h('p', { class: 'lede' }), () => `${Market.list.length} perpetuals trade on Lighter’s Robinhood Chain exchange, with ${fmt.big(sum(Market.list.map(m => m.vol24)))} traded in 24 hours and ${fmt.big(sum(Market.list.map(m => m.oi)))} open on each side.`))), this.tiles,
      h('div', { class: 'mfil' }, h('div', { class: 'srch' }, icon('search'), h('input', { type: 'search', placeholder: 'Find a market or sector', 'aria-label': 'Find a market or sector', value: f.q, oninput: e => { f.q = e.target.value; this.draw(); } }), h('kbd', null, '/')), seg(CLASSES.map(c => [c.id, c.name]), f.cls, v => { f.cls = v; this.draw(); }, 'Type'), seg([['sector', 'By sector'], ['flat', 'One list']], f.group, v => { f.group = v; this.draw(); }, 'Grouping')),
      h('div', { class: 'pane scrollx mkwrap' }, h('table', { class: 't mkt' }, h('thead', null, this.hd), this.body))));
    this.drawTiles(); this.draw(); this.n = 0; this.off = [bus.on('universe', () => { this.drawTiles(); this.draw(); })];
  },
  unmount() { this.off.forEach(f => f()); },
  tick() {},
  drawTiles() {
    const f = this.f; fill(this.tiles, SECTORS.map((s, i) => { const L = Market.list.filter(m => m.sector === s); if (!L.length) return null; const idx = []; for (let k = HIST - 31; k < HIST; k++) { const v = L.map(m => Math.log(m.c[k] / m.c[HIST - 31])).filter(ok); idx.push(v.length ? mean(v) : NaN); }
      const r = () => mean(L.map(m => Market.chg(m, 7)).filter(ok)); return h('button', { type: 'button', class: 'card tile af', 'aria-pressed': f.sec === s.id, style: `--i:${i}`, onclick: () => { f.sec = f.sec === s.id ? null : s.id; this.drawTiles(); this.draw(); } }, h('span', null, s.name), num(() => [fmt.pct(r()), tone(r())], 'tv'), h('small', null, plural(L.length, 'market') + ', 7 days'), spark(idx, 132, 30, { fill: true })); }));
  },
  row(m) {
    const p = d => num(() => { const v = Market.chg(m, d); return [fmt.pct(v), tone(v)]; });
    return h('tr', { class: 'click', onclick: e => { if (!e.target.closest('button')) openMarket(m.sym); } }, h('td', null, h('button', { type: 'button', class: 'mname', onclick: () => openMarket(m.sym) }, h('b', null, m.sym), h('small', null, m.name))), h('td', { class: 'r' }, num(() => fmt.px(m.px, m.pd), '', { flash: true })), h('td', { class: 'r' }, num(() => [fmt.pct(m.chg24), tone(m.chg24)])), h('td', { class: 'r' }, p(7)), h('td', { class: 'r' }, p(30)), h('td', null, spark([...m.c.slice(-31)], 92, 26, { fill: true })),
      h('td', { class: 'r' }, num(() => fmt.pct(Market.fundingAnn(m)))), h('td', { class: 'r' }, num(() => fmt.big(m.oi))), h('td', { class: 'r' }, num(() => fmt.big(m.vol24))), h('td', { class: 'r' }, num(() => fmt.upct(m.vol, 0))), h('td', { class: 'r' }, num(() => fmt.n(m.corrBtc, 2))), h('td', { class: 'r' }, num(() => { const z = Market.moveZ(m); return [fmt.sn(z, 1), Math.abs(z) >= 2 ? tone(z) : '']; })),
      h('td', { class: 'r' }, h('span', { class: 'ls' }, h('button', { type: 'button', class: 'lb', 'aria-label': 'Add long ' + m.sym, onclick: () => this.add(m.sym, 1) }, 'Long'), h('button', { type: 'button', class: 'sb', 'aria-label': 'Add short ' + m.sym, onclick: () => this.add(m.sym, -1) }, 'Short'))));
  },
  add(sym, side) { addLeg(sym, side); },
  draw() {
    const f = this.f, q = f.q.trim().toUpperCase(), get = MCOLS.find(c => c[0] === f.sort)[2];
    const cmp = (a, b) => { const x = get(a), y = get(b); return typeof x === 'string' ? x.localeCompare(y) * f.dir : ((ok(x) ? x : -1e99) - (ok(y) ? y : -1e99)) * f.dir; };
    const list = Market.list.filter(m => (!f.sec || m.sector.id === f.sec) && (f.cls === 'all' || m.cls === f.cls) && (!q || m.sym.includes(q) || m.name.toUpperCase().includes(q) || m.sector.name.toUpperCase().includes(q))).sort(cmp);
    $$('[data-k]', this.hd).forEach(t => t.setAttribute('aria-sort', t.dataset.k === f.sort ? (f.dir > 0 ? 'ascending' : 'descending') : 'none'));
    if (!list.length) return fill(this.body, h('tr', null, h('td', { colspan: 13 }, empty('finder', 'No market matches', f.q ? `Nothing on Lighter matches “${f.q}” with these filters.` : 'No market fits both filters.', btn('Clear filters', () => { Object.assign(f, { q: '', cls: 'all', sec: null }); App.remount(); })))));
    const avg = (L, fn) => mean(L.map(fn).filter(ok));
    fill(this.body, f.group === 'flat' ? list.map(m => this.row(m)) : SECTORS.map(s => { const L = list.filter(m => m.sector === s); return L.length ? [h('tr', { class: 'grp' }, h('th', { scope: 'rowgroup', colspan: 2 }, s.name, h('span', { class: 'dim' }, ' ' + L.length)), ...[m => m.chg24, m => Market.chg(m, 7), m => Market.chg(m, 30)].map(fn => h('td', { class: 'r' }, num(() => { const v = avg(L, fn); return [fmt.pct(v), tone(v)]; }))), h('td', { class: 'dim' }, 'Average'), h('td', { class: 'r' }, num(() => fmt.pct(avg(L, Market.fundingAnn)))), h('td', { class: 'r' }, num(() => fmt.big(sum(L.map(m => m.oi))))), h('td', { class: 'r' }, num(() => fmt.big(sum(L.map(m => m.vol24))))), h('td', { class: 'r' }, num(() => fmt.upct(avg(L, m => m.vol), 0))), h('td', { class: 'r' }, num(() => fmt.n(avg(L, m => m.corrBtc), 2))), h('td', { colspan: 2 })), L.map(m => this.row(m))] : null; }));
  },
};
/* Adding from anywhere but the desk says what happened and offers the way back. */
function addLeg(sym, side) {
  const had = Desk.b.legs.find(g => g.sym === sym);
  if (had && had.side === side) return toast(sym + ' is already in the basket', `It is ${side > 0 ? 'long' : 'short'} at ${fmt.n(had.w * 100, 1)}%. Open the desk to change it.`);
  const n = Desk.b.legs.length; Desk.toggle(sym, side); if (n >= 6 && !had) return;
  toast(`${sym} added ${side > 0 ? 'long' : 'short'}`, `${Quant.name(Desk.b.legs)}. ${plural(Desk.b.legs.length, 'leg')} on the desk.`, 'good');
}

/* One market, with the hedges that track it best. */
function openMarket(sym) {
  const m = Market.get(sym); if (!m) return; $('dialog.mk-sheet')?.remove();
  const host = h('div', { class: 'ichart' }); let range = 90, chart;
  const peers = Market.list.filter(x => x !== m && x.days > 25 && x.vol24 > 50000).map(x => ({ x, c: Quant.corr(sym, x.sym) })).filter(p => ok(p.c)).sort((a, b) => b.c - a.c).slice(0, 6);
  const plot = () => { const v = [...m.c.slice(-(range + 1))], f = Math.max(0, v.findIndex(ok)), c = v[v.length - 1] >= v[f] ? INK.up : INK.dn; chart.set({ title: m.name + ' price', x: Market.days.slice(-(range + 1)).slice(f), lines: [{ name: 'Close', color: c, glow: true, v: v.slice(f), tag: true, area: true }] }); };
  const s = modal(`${m.sym}, ${m.name}`, h('div', { class: 'acc' },
    h('div', { class: 'mkh' }, num(() => fmt.px(m.px, m.pd), 'hero', { flash: true }), num(() => [fmt.pct(m.chg24, 2) + ' in 24h', tone(m.chg24)]), h('span', { class: 'grow' }), seg([[30, '30d'], [90, '90d']], range, v => { range = +v; chart.play(); plot(); }, 'Range', 'sm')), host,
    h('div', { class: 'row fillrow' }, btn('Add long', () => { addLeg(sym, 1); }, 'long'), btn('Add short', () => { addLeg(sym, -1); }, 'short')),
    h('div', { class: 'stats two' }, stat('Sector', () => m.sector.name), stat('Funding a year', () => fmt.pct(Market.fundingAnn(m)), 'What longs pay per year at the current rate.'), stat('24h volume', () => fmt.big(m.vol24)), stat('Open interest', () => fmt.big(m.oi), 'One side, in dollars.'), stat('Quoted spread', () => fmt.bps(m.spread)), stat('Normal daily move', () => fmt.upct(m.sdDay)), stat('Beta to BTC', () => fmt.n(m.betaBtc, 2)), stat('Max leverage', () => Math.floor(1 / m.minImf + 1e-9) + '×')),
    h('section', null, h('h3', null, 'Closest hedges'), peers.length ? h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Market'), h('th', { class: 'r' }, 'Correlation'), h('th', { class: 'r' }, 'Ratio z-score'), h('th', null))), h('tbody', null, peers.map(p => { const z = Quant.analyze([{ sym, side: 1, w: .5 }, { sym: p.x.sym, side: -1, w: .5 }])?.nowZ; return h('tr', null, h('td', null, h('b', null, p.x.sym), ' ', h('span', { class: 'dim' }, p.x.name)), h('td', { class: 'r num' }, fmt.n(p.c, 2)), h('td', { class: 'r num' }, fmt.sn(z, 1)), h('td', { class: 'r' }, btn('Pair', () => { s.close(); Desk.load([{ sym, side: z > 0 ? -1 : 1, w: .5 }, { sym: p.x.sym, side: z > 0 ? 1 : -1, w: .5 }], 'risk'); }, 'sm', { 'data-tip': `${z > 0 ? 'Short' : 'Long'} ${sym}, ${z > 0 ? 'long' : 'short'} ${p.x.sym}` }))); }))) : h('p', { class: 'dim' }, 'This market is too new to compare. Correlations need about two weeks of history.'))), { sheet: true, cls: 'mk-sheet', onclose: () => { chart.destroy(); off(); } });
  chart = new LineChart(host, { yFmt: v => fmt.px(v, v >= 1000 ? 0 : v >= 10 ? 2 : Math.min(m.pd, 5)), right: 66, ticks: 4 }); chart.play(); plot(); const off = bus.on('tick', plot);
}

/* ════════════════════════════════════════════════════════════════════════
   17. PORTFOLIO
   ════════════════════════════════════════════════════════════════════════ */
/* Where the ratio is on its way from stop to target. */
function runway(p) {
  const el = h('div', { class: 'run' }), dot = h('i', { class: 'now' }), trail = h('i', { class: 'trail' }), e = h('i', { class: 'ent' });
  el.append(h('div', { class: 'rail' }, trail, e, dot), h('div', { class: 'rl' }, h('span', null, p.stop ? 'Stop ' + fmt.ratio(p.stop) : 'No stop'), live(h('b', { class: 'num' }), () => {
    const r = Acct.ratio(p), span = Math.max(p.target ? p.target / p.entryRatio - 1 : 0, p.stop ? 1 - p.stop / p.entryRatio : 0, Math.abs(r / p.entryRatio - 1) * 1.15, 0.03), lo = p.stop || p.entryRatio * (1 - span), hi = p.target || p.entryRatio * (1 + span), at = v => clamp((v - lo) / (hi - lo), 0, 1) * 100, a = at(p.entryRatio), b = at(r), up = r >= p.entryRatio;
    e.style.left = a + '%'; dot.style.left = b + '%'; trail.style.left = Math.min(a, b) + '%'; trail.style.width = Math.abs(a - b) + '%'; el.dataset.dir = up ? 'up' : 'dn'; return fmt.ratio(r) + '  ' + fmt.pct(r / p.entryRatio - 1, 2);
  }), h('span', null, p.target ? 'Target ' + fmt.ratio(p.target) : 'No target'))); return el;
}
function gauge(get, label) {                                                  // health ring
  const C = 2 * Math.PI * 17, el = h('div', { class: 'gauge' }); el.innerHTML = `<svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true"><circle cx="22" cy="22" r="17"/><circle class="v" cx="22" cy="22" r="17" transform="rotate(-90 22 22)" stroke-dasharray="0 ${C}"/></svg>`; const v = $('.v', el);
  el.append(live(h('b', { class: 'num' }), () => { const x = get(); v.setAttribute('stroke-dasharray', `${x.score / 100 * C} ${C}`); el.dataset.level = x.score >= 70 ? 'good' : x.score >= 45 ? 'mid' : 'bad'; return String(x.score); }), h('small', null, live(h('span'), () => get().label))); if (label) el.title = label; return el;
}
const Portfolio = PAGES.portfolio = {
  title: 'Portfolio', openId: null, charts: [], mode: 'equity', first: true,
  mount(root) { this.root = root; this.first = true; this.draw(); this.off = [bus.on('positions', () => this.draw()), bus.on('account', () => { if (!Acct.s.positions.length || !$('.pf')) this.draw(); }), bus.on('universe', () => this.draw())]; },
  unmount() { this.off.forEach(f => f()); this.kill(); },
  kill() { this.charts.forEach(c => c.destroy()); this.charts = []; this.eq = this.pc = null; },
  tick() { if (!$('.pf')) return; this.r = Acct.risk(); this.drawEquity(); this.drawPos(); if (++this.n % 5 === 0) this.drawRisk(); },
  draw() {
    const y = this.root.scrollTop; this.kill(); this.n = 0; const s = Acct.s, from = this.first ? 0 : undefined; this.first = false;
    if (!s.positions.length && !s.closed.length && !s.equity.length) {
      const next = { connect: ['Connect wallet', () => openAccount()], network: ['Switch network', () => openAccount()], deposit: ['Deposit USDG', () => openAccount('deposit')], enable: ['Enable trading', () => openAccount()], ready: ['Build a basket', () => App.go('desk')] }[Acct.stage()];
      return fill(this.root, h('section', { class: 'pane center' }, empty('bench', 'No baskets yet', 'Once you open a basket, this page tracks its P&L, weight drift, exits and risk, next to the rest of your account.', btn(next[0], next[1], 'pri'), btn('Load a sample portfolio', () => { Acct.loadSample(); toast('Sample portfolio loaded', 'Three baskets entered at past closes, in a paper account.', 'good'); })), h('p', { class: 'fine' }, 'The sample uses 20,000 paper USDG and real past prices. You can close or reset it at any time.')));
    }
    this.r = Acct.risk(); const S = (l, f, t, c) => stat(l, () => f(this.r), t, c);
    this.eqHost = h('div', { class: 'eqchart' }); this.riskBox = h('div', { class: 'riskbox' }); this.eqLede = h('span', { class: 'dim' });
    fill(this.root, h('div', { class: 'pf' },
      h('section', { class: 'pane pfh' }, h('div', { class: 'eqb' }, h('h1', null, 'Total equity'), count(() => Acct.equity(), v => fmt.usd(v), { cls: 'hero xl', from }), count(openPnl, v => fmt.susd(v) + ' unrealised', { tone, from: from ?? openPnl(), cls: 'un' })),
        h('div', { class: 'stats' }, S('Gross exposure', r => fmt.usd(r.gross, 0), 'All legs added together, long and short.'), S('Net exposure', r => fmt.usd(r.netUsd, 0), 'Longs minus shorts. Near zero is dollar neutral.'), S('Leverage', r => fmt.n(Acct.equity() > 0 ? r.gross / Acct.equity() : 0, 2) + '×', 'Gross exposure over equity.'), S('Margin in use', () => fmt.upct(Acct.equity() > 0 ? Acct.marginUsed() / Acct.equity() : 0, 0)), S('Net beta to BTC', r => [fmt.susd(r.betaBtc, 0), ''], 'The Bitcoin position that would move like your whole book.'), S('Net beta to SPY', r => [fmt.susd(r.betaSpy, 0), ''], 'The S&P 500 position that would move like your whole book.'), S('1-day value at risk', r => [fmt.usd(r.var95, 0), tone(r.var95)], 'On 19 days out of 20 over the last 90, this book would have lost less than this.'), S('Drawdown', r => [fmt.pct(r.ddNow), tone(r.ddNow)], 'How far profit sits below its highest recorded point, as a share of capital. Deposits and withdrawals do not count.'))),
      h('section', { class: 'pane pfe' }, h('div', { class: 'sh' }, h('h2', null, 'Equity'), this.eqLede, h('span', { class: 'grow' }), seg([['equity', 'Balance'], ['profit', 'Profit', 'Equity minus net deposits, so moving money in or out does not show as a gain or loss.']], this.mode, v => { this.mode = v; this.eq.play(); this.drawEquity(); }, 'Equity chart', 'sm')), this.eqHost), h('section', { class: 'pane pfr' }, this.riskBox),
      h('div', { class: 'pfp' }, h('div', { class: 'sh' }, h('h2', null, 'Open baskets'), h('div', { class: 'row tight' }, btn('New basket', () => { Desk.clear(); App.go('desk'); }, 'sm'), s.positions.length ? btn('Close all', () => confirmCloseAll(), 'sm') : null)), s.positions.length ? h('div', { class: 'books' }, s.positions.map((p, i) => this.book(p, i))) : h('section', { class: 'pane' }, empty('bench', 'Nothing open', 'Your past baskets are below. Start the next one from the desk or pick an idea.', btn('Build a basket', () => App.go('desk'), 'pri'), btn('See ideas', () => App.go('ideas'))))),
      s.closed.length ? h('section', { class: 'pane pfc' }, h('div', { class: 'sh' }, h('h2', null, 'Closed baskets'), num(() => { const t = sum(s.closed.map(c => c.pnl)), w = s.closed.filter(c => c.pnl > 0).length; return `${fmt.susd(t)} in total, ${w} of ${s.closed.length} made money`; }, 'dim')), h('div', { class: 'scrollx' }, h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Basket'), h('th', null, 'Closed'), h('th', null, 'Reason'), h('th', { class: 'r' }, 'Held'), h('th', { class: 'r' }, 'Size'), h('th', { class: 'r' }, 'Ratio move'), h('th', { class: 'r' }, 'Result after fees'))), h('tbody', null, s.closed.slice(0, 25).map(c => h('tr', null, h('td', null, c.name), h('td', { class: 'num dim' }, fmt.stamp(c.closedAt)), h('td', null, c.reason), h('td', { class: 'r num' }, fmt.ago(Date.now() - (c.closedAt - c.openedAt))), h('td', { class: 'r num' }, fmt.usd(c.gross, 0)), h('td', { class: 'r num' }, fmt.pct(c.exitRatio / c.entryRatio - 1, 2)), h('td', { class: 'r num', 'data-tone': tone(c.pnl) }, fmt.susd(c.pnl)))))))) : null));
    this.eq = new LineChart(this.eqHost, { yFmt: v => fmt.usd(v, 0), xFmt: t => fmt.day(t), tipTitle: fmt.stamp, right: 70, ticks: 4 }); this.charts.push(this.eq); if (from === 0) this.eq.play(); this.drawEquity(); this.drawRisk(); if (this.openId) this.expand(this.openId, true); this.root.scrollTop = y;
  },
  drawEquity() {
    const net = this.mode === 'profit', e = Acct.s.equity, pts = [...e, { t: Date.now(), v: Acct.equity(), f: Acct.s.flows }]; if (!this.eq) return;
    const days = (pts[pts.length - 1].t - pts[0].t) / DAY; this.eq.o.xFmt = days > 2 ? fmt.day : t => fmt.time(t).slice(0, 5); this.eqLede.textContent = pts.length > 1 ? `Since ${fmt.stamp(pts[0].t)}` : '';
    const v = pts.map(p => net ? p.v - (p.f || 0) : p.v), c = net && v[v.length - 1] < 0 ? INK.dn : INK.up; this.eq.o.yFmt = x => net ? fmt.susd(x, Math.abs(x) < 20 ? 2 : 0) : fmt.usd(x, 0); this.eq.set({ title: net ? 'Account profit' : 'Account equity', x: pts.map(p => p.t), zero: net, include: net ? [0] : [], lines: [{ name: net ? 'Profit' : 'Equity', color: c, glow: true, v, tag: true, area: net ? { base: 0 } : true }] });
  },
  drawRisk() {
    const r = this.r, P = Acct.s.positions; if (!P.length) return fill(this.riskBox, h('div', { class: 'sh' }, h('h2', null, 'Risk')), h('p', { class: 'dim' }, 'No open risk. Stress tests and sector exposure appear here once a basket is open.'));
    const secs = {}; Object.entries(r.net).forEach(([s, v]) => { const n = sectorOf(s).name; secs[n] = (secs[n] || 0) + v; }); const S = Object.entries(secs).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])), mx = Math.max(...S.map(x => Math.abs(x[1])), 1), eq = Acct.equity();
    const st = [['BTC falls 10%', -0.1 * r.betaBtc, 'Every leg moves by its 60-day beta to Bitcoin.'], ['SPY falls 5%', -0.05 * r.betaSpy, 'Every leg moves by its 60-day beta to the S&P 500 ETF.'], [`Replay ${fmt.day(r.worst.t)}`, r.worst.v, 'The worst day in the last 90 for today’s book.'], ['Every hedge breaks', r.sdLegs, 'Each leg moves one normal day against you at the same time.']];
    fill(this.riskBox, h('div', { class: 'sh' }, h('h2', null, 'Stress tests'), h('span', { class: 'dim' }, 'estimated one-day P&L')), h('div', { class: 'kvs' }, st.map(([k, v, t]) => h('div', { class: 'kv' }, h('span', { 'data-tip': t, tabindex: 0 }, k), h('span', null, h('b', { class: 'num', 'data-tone': tone(v) }, fmt.susd(v, 0)), h('em', { class: 'num dim' }, fmt.pct(v / eq)))))),
      h('div', { class: 'sh' }, h('h2', null, 'Net exposure by sector')), h('div', { class: 'dbars' }, S.slice(0, 7).map(([n, v]) => h('div', { class: 'db' }, h('span', null, n), h('span', { class: 'dtrack' }, h('i', { class: v >= 0 ? 'p' : 'q', style: `width:${Math.abs(v) / mx * 50}%` })), h('b', { class: 'num' }, fmt.susd(v, 0))))));
  },
  book(p, i) {
    const warn = () => Acct.drift(p) >= CONFIG.risk.driftWarn, body = fold(h('div', { class: 'pd' }), false);
    const el = h('article', { class: 'card book', 'data-id': p.id, style: `--i:${i}` }, h('div', { class: 'bk', onclick: e => { if (!e.target.closest('button')) this.expand(p.id); } },
      h('button', { type: 'button', class: 'bkn', 'aria-expanded': 'false', onclick: () => this.expand(p.id) }, miniIris(p.legs, Quant.analyze(p.legs.map(l => ({ ...l, w: l.tw })))?.nowZ, 46), h('span', null, h('b', null, p.name), h('small', null, `${p.sample ? 'Sample, held' : 'Held'} ${fmt.ago(p.openedAt)}, ${p.lev}×, `, num(() => fmt.usd(Acct.gross(p), 0)))), icon('chev', 16)),
      h('div', { class: 'bkp' }, count(() => Acct.pnl(p), v => fmt.susd(v), { cls: 'pl', tone }), num(() => fmt.pct(Acct.pnl(p) / p.entryGross, 2) + ' of size', 'dim')), runway(p),
      live(h('div', { class: 'bkd' }), () => h('span', { class: warn() ? 'wr' : '' }, h('b', { class: 'num' }, fmt.n(Acct.drift(p) * 100, 1) + ' pts'), h('small', null, warn() ? 'Drifted, rebalance' : 'Drift, on target'))), gauge(() => Acct.health(p)),
      h('div', { class: 'row tight' }, btn('Rebalance', () => confirmRebalance(p), 'sm'), btn('Close', () => confirmClose(p), 'sm close'))), body); body.card = el; el.fold = body; return el;
  },
  expand(id, keep) {
    const same = this.openId === id && !keep; $$('.book').forEach(b => { b.fold.set(false); b.classList.remove('on'); $('[aria-expanded]', b).setAttribute('aria-expanded', 'false'); });
    if (this.pc) { const c = this.pc; this.charts = this.charts.filter(x => x !== c); this.pc = null; setTimeout(() => c.destroy(), 320); } this.openId = null; if (same) return;
    const p = Acct.s.positions.find(x => x.id === id), b = $(`.book[data-id="${id}"]`); if (!p || !b) return; this.openId = id; b.classList.add('on'); $('[aria-expanded]', b).setAttribute('aria-expanded', 'true');
    const host = h('div', { class: 'pchart' }), col = legColors(p.legs), lev = k => h('div', { class: 'ex' }, h('label', { for: 'e-' + k }, k === 'target' ? 'Target ratio' : 'Stop ratio'), h('div', { class: 'field' }, h('input', { id: 'e-' + k, type: 'text', inputmode: 'decimal', placeholder: 'None', value: p[k] ? String(+p[k].toPrecision(6)) : '' }))), err = h('p', { class: 'err', role: 'alert' });
    const saveEx = () => { const t = parseFloat($('#e-target').value), s = parseFloat($('#e-stop').value), r = Acct.ratio(p); if (ok(t) && t <= r) { err.textContent = `The target has to be above the ratio now, ${fmt.ratio(r)}.`; return; } if (ok(s) && s >= r) { err.textContent = `The stop has to be below the ratio now, ${fmt.ratio(r)}.`; return; } Acct.setExits(p.id, ok(t) ? t : null, ok(s) && s > 0 ? s : null); toast('Exits updated', `${p.name}: target ${ok(t) ? fmt.ratio(t) : 'none'}, stop ${ok(s) ? fmt.ratio(s) : 'none'}.`, 'good'); };
    fill($('.pd', b), h('div', null, h('h3', null, 'P&L since entry'), host),
      h('div', null, h('h3', null, 'Weights now against target'), h('div', { class: 'wl2' }, p.legs.map((l, i) => { const bar = h('i', { style: 'background:' + col[i] }); return h('div', { class: 'wr' }, h('span', null, sideTag(l.side), ' ', h('b', null, l.sym)), h('span', { class: 'wt' }, bar, h('u', { style: `left:${l.tw * 100}%` })), num(() => { const w = Acct.weights(p)[i]; bar.style.width = w * 100 + '%'; return fmt.n(w * 100, 1) + '%'; }), h('span', { class: 'num dim' }, 'target ' + fmt.n(l.tw * 100, 1) + '%'), num(() => [fmt.susd(Acct.legPnl(l)), tone(Acct.legPnl(l))], 'r')); })),
        h('h3', null, 'Exits'), h('div', { class: 'exits' }, lev('target'), lev('stop'), btn('Save exits', saveEx)), err, h('p', { class: 'fine' }, 'Exits trigger while this page is open.')),
      h('div', null, h('h3', null, 'Health, four parts of 25'), live(h('div', { class: 'hl' }), () => h('div', null, Acct.health(p).parts.map(q => h('div', { class: 'hp' }, h('span', null, q.k, h('small', null, q.note)), h('span', { class: 'ht' }, h('i', { style: `width:${q.v / 25 * 100}%` })), h('b', { class: 'num' }, Math.round(q.v)))))),
        h('div', { class: 'kvs' }, kvRow('Entry ratio', fmt.ratio(p.entryRatio)), h('div', { class: 'kv' }, h('span', null, 'Funding so far'), num(() => [fmt.susd(p.funding), tone(Math.abs(p.funding) < 0.005 ? 0 : p.funding)])), h('div', { class: 'kv' }, h('span', null, 'Realised from rebalances'), num(() => fmt.susd(p.realized))), h('div', { class: 'kv' }, h('span', null, 'Fees paid'), num(() => fmt.usd(p.fees))), h('div', { class: 'kv' }, h('span', null, 'Margin held'), num(() => fmt.usd(Acct.margin(p))))))); paint(); b.fold.set(true);
    this.pc = new LineChart(host, { yFmt: v => fmt.susd(v, Math.abs(v) < 20 ? 2 : 0), xFmt: t => Date.now() - p.openedAt > 2 * DAY ? fmt.day(t) : fmt.time(t).slice(0, 5), tipTitle: fmt.stamp, right: 66, ticks: 4 }); this.charts.push(this.pc); if (!keep) this.pc.play(); this.drawPos();
  },
  drawPos() { const p = Acct.s.positions.find(x => x.id === this.openId); if (!p || !this.pc) return; const H = Acct.history(p), v = H.map(x => x.v), c = v[v.length - 1] >= 0 ? INK.up : INK.dn; this.pc.set({ title: p.name + ' P&L', x: H.map(x => x.t), zero: true, include: [0], lines: [{ name: 'P&L', color: c, glow: true, v, tag: true, area: { base: 0 } }] }); },
};
function confirmRebalance(p) {
  const cut = Acct.trims(p); if (!cut.length) return toast('Weights are on target', `${p.name} has drifted ${fmt.n(Acct.drift(p) * 100, 1)} points. There is nothing worth trimming.`);
  const w = Acct.weights(p), cost = sum(cut.map(c => c.usd * (Quant.slippageBps(c.m, c.usd) + CONFIG.fees.tiers[Acct.s.tier].takerBps + CONFIG.fees.apertureBps) / 1e4));
  const m = modal('Rebalance ' + p.name, h('div', null, h('p', null, 'This trims the overweight legs back to target. It only reduces positions, so exposure goes down, never up.'), h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Leg'), h('th', { class: 'r' }, 'Now'), h('th', { class: 'r' }, 'Target'), h('th', { class: 'r' }, 'Trim'))), h('tbody', null, p.legs.map((l, i) => { const c = cut.find(x => x.l === l); return h('tr', null, h('td', null, sideTag(l.side), ' ', h('b', null, l.sym)), h('td', { class: 'r num' }, fmt.n(w[i] * 100, 1) + '%'), h('td', { class: 'r num' }, fmt.n(l.tw * 100, 1) + '%'), h('td', { class: 'r num' }, c ? fmt.usd(c.usd) : 'Keep')); }))), h('div', { class: 'kvs' }, kvRow('Estimated cost', fmt.usd(cost))),
    h('div', { class: 'dlg-a' }, btn('Cancel', () => m.close()), btn('Rebalance', e => busy(e.currentTarget, 'Trimming', async () => { const r = await Acct.rebalance(p.id); m.close(); r.ok ? toast('Basket rebalanced', `${plural(r.n, 'leg')} trimmed. ${fmt.susd(r.pnl)} realised.`, 'good') : toast('Not rebalanced', r.error, 'warn'); }), 'pri'))), { cls: 'small' });
}

/* ════════════════════════════════════════════════════════════════════════
   18. ANALYTICS
   ════════════════════════════════════════════════════════════════════════ */
const PRESETS = { cross: ['Cross-asset', 'BTC ETH SOL SPY QQQ NVDA TSLA COIN XAU XAG USO OPENAI'], majors: ['Crypto', 'BTC ETH SOL XRP HYPE ZEC NEAR SUI LIT AAVE UNI LINK'], tech: ['Big tech', 'AAPL MSFT GOOGL AMZN META TSLA NVDA ORCL PLTR SPCX'], semis: ['Semis', 'NVDA AMD INTC MU TSM SKHY SMCI SOXL CRWV'], macro: ['Macro', 'SPY QQQ XAU XAG SLV USO BTC OPENAI'], basket: ['My basket', ''] };
const Analytics = PAGES.analytics = {
  title: 'Analytics', a: 'NVDA', b: 'AMD', set: 'cross', win: 30, syms: null, range: 90, fcls: 'all', rs: 30,
  mount(root) {
    this.hm = h('div', { class: 'hmwrap' }); this.picks = h('div', { class: 'chips' }); this.rhost = h('div', { class: 'rchart' }); this.rs0 = h('div'); this.fb = h('div', { class: 'dbars fund' }); this.rsb = h('div', { class: 'rsb' }); this.rst = h('div', { class: 'stats' });
    if (!this.syms) this.preset('cross', true);
    const sel = k => h('select', { id: 'r' + k, 'aria-label': k === 'a' ? 'Numerator' : 'Denominator', onchange: e => { this[k] = e.target.value; this.drawRatio(); } }, Market.list.slice().sort((x, y) => x.sym.localeCompare(y.sym)).map(m => h('option', { value: m.sym, selected: m.sym === this[k] }, m.sym)));
    this.sa = sel('a'); this.sb = sel('b');
    root.append(h('div', { class: 'an' }, h('div', { class: 'ph' }, h('div', null, h('h1', null, 'Analytics'), h('p', { class: 'lede' }, 'Find what moves together, what has pulled apart, and what it costs to hold. Select any cell in the heatmap to chart that pair.'))),
      h('section', { class: 'pane ahm' }, h('div', { class: 'sh' }, h('h2', null, 'Correlation'), seg([[30, '30d'], [90, '90d']], this.win, v => { this.win = +v; this.drawHeat(); }, 'Window', 'sm')), this.presetSeg = seg(Object.entries(PRESETS).map(([k, p]) => [k, p[0]]), this.set, v => { this.preset(v); }, 'Markets in the heatmap', 'sm'), this.picks, this.hm, h('div', { class: 'scale' }, h('span', null, MINUS + '1 moves apart'), h('i'), h('span', null, '+1 moves together'))),
      h('section', { class: 'pane arc' }, h('div', { class: 'sh' }, h('h2', null, 'Ratio'), h('div', { class: 'row tight' }, this.sa, h('span', { class: 'dim' }, 'over'), this.sb, iconBtn('flip', 'Swap the two', () => { [this.a, this.b] = [this.b, this.a]; this.sa.value = this.a; this.sb.value = this.b; this.drawRatio(); }), seg([[30, '30d'], [90, '90d']], this.range, v => { this.range = +v; this.rc?.play(); this.drawRatio(); }, 'Range', 'sm'))), this.rhost, this.rs0, this.rst),
      h('section', { class: 'pane afu' }, h('div', { class: 'sh' }, h('h2', { 'data-tip': 'Annualised from the current hourly rate. Positive: longs pay shorts. Negative: shorts pay longs.', tabindex: 0 }, 'Funding'), seg(CLASSES.map(c => [c.id, c.name]), this.fcls, v => { this.fcls = v; this.drawFund(); }, 'Type', 'sm')), h('p', { class: 'dim' }, 'Annualised. Longs pay when positive, and get paid when negative.'), this.fb),
      h('section', { class: 'pane ars' }, h('div', { class: 'sh' }, h('h2', { 'data-tip': 'Each sector’s equal-weight return minus the average of all markets.', tabindex: 0 }, 'Sector strength'), seg([[7, '7d'], [30, '30d']], this.rs, v => { this.rs = +v; this.drawRS(); }, 'Window', 'sm')), h('p', { class: 'dim' }, 'Return against the average market. Positive means the sector is outperforming.'), this.rsb)));
    this.drawHeat(); this.drawRatio(); this.drawFund(); this.drawRS(); this.n = 0;
    this.off = [bus.on('universe', () => App.remount())];
  },
  unmount() { this.off.forEach(f => f()); this.rc?.destroy(); this.rc = null; this.hmKey = null; },
  tick() { this.drawRatio(true); if (++this.n % 5 === 0) { this.drawFund(); this.drawRS(); if (!this.hm.matches(':hover') && !this.hm.contains(document.activeElement)) this.drawHeat(); } },
  preset(k, quiet) {
    let s = (PRESETS[k][1] || '').split(' ').filter(Boolean); if (k === 'basket') { s = Desk.b.legs.map(g => g.sym); if (s.length < 2) { toast('Your basket is empty', 'Add two legs on the desk to compare them here.', 'warn'); this.presetSeg.setValue(this.set); return; } }
    this.set = k; this.syms = s.filter(x => Market.get(x)); if (!quiet) this.drawHeat();
  },
  drawHeat() {
    const S = this.syms.filter(s => Market.get(s)), n = S.length, win = this.win;
    const add0 = h('select', { 'aria-label': 'Add a market to the heatmap', onchange: e => { if (e.target.value) { this.syms.push(e.target.value); this.drawHeat(); } } }, h('option', { value: '' }, n >= 16 ? 'Sixteen is the limit' : 'Add a market'), n < 16 ? Market.list.filter(m => !S.includes(m.sym) && m.days > 14).sort((a, b) => a.sym.localeCompare(b.sym)).map(m => h('option', { value: m.sym }, m.sym + ', ' + m.name)) : null);
    fill(this.picks, S.map(s => h('button', { type: 'button', class: 'chip', 'aria-label': 'Remove ' + s, onclick: () => { if (n <= 2) return toast('Keep at least two markets', 'A correlation needs a pair.', 'warn'); this.syms = this.syms.filter(x => x !== s); this.drawHeat(); } }, s, icon('x', 11))), add0);
    const g = h('div', { class: 'hm' + (this.hmKey !== S.join() + win ? ' fresh' : ''), style: `--n:${n}`, role: 'grid', 'aria-label': `Correlation over ${win} days` }); g.append(h('span')); S.forEach(s => g.append(h('span', { class: 'hd' }, s)));
    S.forEach((r, i) => { g.append(h('span', { class: 'hd l' }, r)); S.forEach((c, j) => { if (i === j) return g.append(h('span', { class: 'cell self' })); const v = Quant.corr(r, c, win); g.append(h('button', { type: 'button', class: 'cell num', style: `background:${divColor(v)};--k:${i + j}`, 'data-a': r, 'data-b': c, 'aria-label': `${r} and ${c}, ${fmt.n(v, 2)}. Chart this pair`, onclick: () => { this.a = r; this.b = c; this.sa.value = r; this.sb.value = c; this.drawRatio(); if (innerWidth < 1100) this.rhost.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' }); } }, fmt.n(v, 2))); }); });
    g.addEventListener('pointermove', e => { const t = e.target.closest('[data-a]'); $$('.lit', g).forEach(x => x.classList.remove('lit')); if (!t) return Tip.hide(); const { a, b } = t.dataset, v = Quant.corr(a, b, win), z = Quant.analyze([{ sym: a, side: 1, w: .5 }, { sym: b, side: -1, w: .5 }])?.nowZ; const ix = [...g.children].indexOf(t), row = Math.floor(ix / (n + 1)), cl = ix % (n + 1); g.children[row * (n + 1)].classList.add('lit'); g.children[cl].classList.add('lit'); Tip.show(e.clientX, e.clientY, Tip.rows(`${a} and ${b}`, [['Correlation', fmt.n(v, 2), divColor(v)], ['Ratio z-score', fmt.sn(z, 1) + 'σ'], ['Select to chart', '']])); });
    g.addEventListener('pointerleave', () => { Tip.hide(); $$('.lit', g).forEach(x => x.classList.remove('lit')); }); this.hmKey = S.join() + win; fill(this.hm, g);
  },
  drawRatio(soft) {
    const legs = [{ sym: this.a, side: 1, w: .5 }, { sym: this.b, side: -1, w: .5 }], same = this.a === this.b, a = same ? null : Quant.analyze(legs); this.cur = a;
    if (!a) { this.rhost.hidden = true; fill(this.rst); return fill(this.rs0, empty('finder', 'Pick two different markets', 'A market divided by itself is always one.')); }
    this.rhost.hidden = false; if (!this.rc) this.rc = new LineChart(this.rhost, { yFmt: fmt.ratio, plain: true, right: 64, tip: (i, d) => [['Ratio', fmt.ratio(d.lines[1].v[i]), INK.long], ['30-day mean', fmt.ratio(d.lines[0].v[i]), INK.mean], ['The gap', fmt.sn(d.z[i], 2) + 'σ', INK.up]] });
    const cut = x => x.slice(-Math.min(this.range + 1, x.length)); if (!soft) this.rc.play(); this.rc.set(ratioChart(a, `${this.a} over ${this.b}`, cut));
    if (soft) return; const g = f => () => this.cur ? f(this.cur) : DASH, z = a.nowZ, cheapA = z < 0;
    fill(this.rs0, h('div', { class: 'rcta' }, h('p', null, !ok(z) ? 'These two have too little shared history for a mean.' : Math.abs(z) < 0.5 ? `${this.a} and ${this.b} are trading close to their usual ratio.` : `${this.a} is ${fmt.n(Math.abs(z), 1)}σ ${cheapA ? 'cheap' : 'rich'} to ${this.b}. A bet on the ratio returning to its mean goes long ${cheapA ? this.a : this.b} and short ${cheapA ? this.b : this.a}.`), btn('Load into builder', () => Desk.load([{ sym: cheapA || !ok(z) ? this.a : this.b, side: 1, w: .5 }, { sym: cheapA || !ok(z) ? this.b : this.a, side: -1, w: .5 }], 'equal'), 'pri')));
    fill(this.rst, stat('Z-score', g(a => fmt.sn(a.nowZ, 2) + 'σ')), stat('Correlation', g(a => fmt.n(a.corr, 2)), '30 days of daily returns.'), stat('Beta, first on second', () => fmt.n(pairStats(Market.get(this.a).r, Market.get(this.b).r, 60).beta, 2), 'How much the first market moves for a 1% move in the second.'), stat('Half-life', g(a => ok(a.halfLife) && a.halfLife < 60 ? fmt.n(a.halfLife, 1) + ' days' : 'Trending'), 'Time the ratio has taken to close half of a gap to its mean.'));
  },
  drawFund() {
    const L = Market.list.filter(m => (this.fcls === 'all' || m.cls === this.fcls) && m.vol24 >= 50000).map(m => ({ m, f: Market.fundingAnn(m) })).sort((a, b) => b.f - a.f), top = L.length > 18 ? [...L.slice(0, 9), ...L.slice(-9)] : L;
    const cap = Math.max(0.12, ...top.map(x => Math.abs(x.f)).filter(x => x < 0.6));
    fill(this.fb, top.map(({ m, f }, i) => [L.length > 18 && i === 9 ? h('div', { class: 'dgap' }, `${L.length - 18} markets in between`) : null, h('div', { class: 'db' }, h('button', { type: 'button', class: 'lnk', onclick: () => openMarket(m.sym) }, m.sym), h('span', { class: 'dtrack' }, h('i', { class: (f >= 0 ? 'p' : 'q') + (Math.abs(f) > cap ? ' clip' : ''), style: `width:${Math.min(1, Math.abs(f) / cap) * 50}%` })), h('b', { class: 'num' }, fmt.pct(f, Math.abs(f) >= 1 ? 0 : 1)))]), top.some(x => Math.abs(x.f) > cap) ? h('p', { class: 'fine' }, `Bars are capped at ${fmt.upct(cap, 0)}. Striped bars run past the edge, and the label has the full rate.`) : null);
  },
  drawRS() {
    const d = this.rs, idx = L => { const v = []; for (let i = HIST - 1 - d; i < HIST; i++) v.push(mean(L.map(m => Math.log(m.c[i] / m.c[HIST - 1 - d])).filter(ok))); return v; }, all = idx(Market.list), rows = SECTORS.map(s => { const L = Market.list.filter(m => m.sector === s); if (!L.length) return null; const v = idx(L).map((x, i) => x - all[i]); return { s, v, x: Math.exp(v[v.length - 1]) - 1, r: mean(L.map(m => Market.chg(m, d)).filter(ok)) }; }).filter(r => r && ok(r.x)).sort((a, b) => b.x - a.x), mx = Math.max(...rows.map(r => Math.abs(r.x)), 0.01);
    fill(this.rsb, h('div', { class: 'rsr rsh' }, h('span', null, 'Sector'), h('span', null, 'Trend'), h('span', null, 'Against average'), h('span', { class: 'r' }, 'Relative'), h('span', { class: 'r' }, 'Own return')), rows.map(r => h('div', { class: 'rsr' }, h('span', null, r.s.name), spark(r.v, 88, 22, { color: r.x >= 0 ? INK.up : INK.dn, base: 0 }), h('span', { class: 'dtrack' }, h('i', { class: r.x >= 0 ? 'p' : 'q', style: `width:${Math.abs(r.x) / mx * 50}%` })), h('b', { class: 'num r', 'data-tone': tone(r.x) }, fmt.pct(r.x)), h('span', { class: 'num r dim' }, fmt.pct(r.r)))));
  },
};
