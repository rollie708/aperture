/* ════════════════════════════════════════════════════════════════════════
   8. EXECUTION ADAPTER
   The UI only ever calls these methods. PaperExecution fills orders against
   the current price and spread. To trade for real, write an object with the
   same methods that signs with Lighter's WASM signer and posts the batch, then
   assign it to Exec. The README at the top of the file has the steps.

     deposit(amount)            -> { ok, error? }
     withdraw(amount)           -> { ok, error? }
     createKey()                -> { pub }
     sendBatch(orders, onFill)  -> [{ ok, price, units, fee, error? }]
   ════════════════════════════════════════════════════════════════════════ */

/* Orders in the integer format Lighter's sendTxBatch expects, before signing. */
function lighterOrders(rows, { reduceOnly = false, limitBps = CONFIG.risk.slippageLimitBps } = {}) {
  return rows.map((r, i) => ({
    market_index: r.m.id, symbol: r.m.sym, client_order_index: (Date.now() % 1e11) * 10 + i,
    base_amount: Math.round(r.units * 10 ** r.m.szd),
    price: Math.round(r.m.px * (1 + r.side * limitBps / 1e4) * 10 ** r.m.pd),    // worst price accepted
    is_ask: r.side > 0 ? 0 : 1, order_type: 1, time_in_force: 0, reduce_only: reduceOnly ? 1 : 0, trigger_price: 0,
  }));
}

const PaperExecution = {
  name: 'Paper',
  async deposit(amount) { await sleep(1100); return { ok: true, amount }; },
  async withdraw(amount) { await sleep(1300); return { ok: true, amount }; },
  async createKey() {
    await sleep(900);
    const b = new Uint8Array(40); (window.crypto || {}).getRandomValues?.(b);
    return { pub: '0x' + [...b].map(x => x.toString(16).padStart(2, '0')).join('') };
  },
  /* Lighter runs a batch in order and each order succeeds or fails alone, so this does too. */
  async sendBatch(orders, onFill) {
    const out = [];
    await sleep(CONFIG.paper.latencyMs);
    for (let i = 0; i < orders.length; i++) {
      const o = orders[i], m = Market.get(o.symbol), side = o.is_ask ? -1 : 1;
      const units = o.base_amount / 10 ** m.szd, slip = Quant.slippageBps(m, units * m.px), price = m.px * (1 + side * slip / 1e4), worst = o.price / 10 ** m.pd;
      const passed = side > 0 ? price <= worst * (1 + 1e-9) : price >= worst * (1 - 1e-9);
      const fee = units * price * (CONFIG.fees.tiers[Acct.s.tier].takerBps + CONFIG.fees.apertureBps) / 1e4;
      const r = passed ? { ok: true, price, units, fee, slip } : { ok: false, error: `${m.sym} would have filled ${fmt.bps(slip)} away, past the ${fmt.bps(Acct.s.slipLimit)} limit` };
      out.push(r); onFill?.(i, r);
      await sleep(160);
    }
    return out;
  },
};
let Exec = PaperExecution;

/* ════════════════════════════════════════════════════════════════════════
   9. ACCOUNT AND POSITIONS
   ════════════════════════════════════════════════════════════════════════ */
const Acct = {
  s: null,
  blank: () => ({
    connected: false, kind: null, address: null, wallet: null, walletId: null, rdns: null, icon: null, chainId: null, chainOk: false, key: null, tier: 'standard', slipLimit: CONFIG.risk.slippageLimitBps,
    walletUsdg: CONFIG.paper.walletUsdg, cash: 0, flows: 0, positions: [], closed: [], activity: [], equity: [], sample: false,
  }),
  load() {
    this.s = { ...this.blank(), ...(store.get('account') || {}) };
    this.s.positions = this.s.positions.filter(p => Array.isArray(p.legs) && p.legs.length);
  },
  save() { store.set('account', this.s); },
  log(text, amount) { this.s.activity.unshift({ t: Date.now(), text, amount }); this.s.activity.length = Math.min(this.s.activity.length, 60); },

  /* The single source of truth for what the user has to do next. */
  stage() {
    const s = this.s;
    if (!s.connected) return 'connect';
    if (s.kind !== 'demo' && !s.chainOk) return 'network';
    if (!s.key) return this.equity() >= 1 ? 'enable' : 'deposit';
    if (this.equity() < 1) return 'deposit';
    return 'ready';
  },

  /* ── valuation ── */
  legPnl: l => l.side * l.units * ((Market.px(l.sym) || l.last || l.entry) - l.entry),
  legUsd: l => l.units * (Market.px(l.sym) || l.last || l.entry),
  pnl(p) { return sum(p.legs.map(this.legPnl)) + p.funding; },
  gross(p) { return sum(p.legs.map(this.legUsd)); },
  margin(p) { return sum(p.legs.map(l => this.legUsd(l) * Math.max(1 / p.lev, Market.get(l.sym)?.minImf || 0.1))); },
  maint(p) { return sum(p.legs.map(l => this.legUsd(l) * (Market.get(l.sym)?.mmf || 0.05))); },
  equity() { return this.s.cash + sum(this.s.positions.map(p => this.pnl(p))); },
  marginUsed() { return sum(this.s.positions.map(p => this.margin(p))); },
  free() { return Math.max(0, this.equity() - this.marginUsed()); },
  maintTotal() { return sum(this.s.positions.map(p => this.maint(p))); },
  ratio(p) { return Math.exp(Quant.rawLog(p.legs.map(l => ({ ...l, w: l.tw })), s => Market.px(s) || p.legs.find(l => l.sym === s).last)) * p.scale; },
  weights(p) { const g = this.gross(p); return p.legs.map(l => this.legUsd(l) / g); },
  drift(p) { const w = this.weights(p); return Math.max(...p.legs.map((l, i) => Math.abs(w[i] - l.tw))); },

  /* Four equal parts, each 0 to 25. Shown in full wherever the score is. */
  health(p) {
    const g = this.gross(p), drift = this.drift(p), pnl = this.pnl(p) / g, r = this.ratio(p), eq = this.equity();
    const worst = Math.abs(p.worst || 0.05);
    const parts = [
      { k: 'Weights on target', v: 25 * (1 - clamp(drift / 0.1, 0, 1)), note: fmt.n(drift * 100, 1) + ' points of drift' },
      { k: 'Room to stop', v: p.stop ? 25 * clamp((r - p.stop) / (p.entryRatio - p.stop), 0, 1) : 12.5, note: p.stop ? fmt.pct(p.stop / r - 1) + ' from here' : 'No stop set, so half marks' },
      { k: 'Loss against a bad day', v: 25 * (1 - clamp(-pnl / (2 * worst), 0, 1)), note: fmt.pct(pnl) + ' of gross, worst day ' + fmt.pct(-worst) },
      { k: 'Margin buffer', v: 25 * clamp(1 - this.maintTotal() / Math.max(eq, 1e-9), 0, 1), note: fmt.upct(clamp(this.maintTotal() / Math.max(eq, 1e-9), 0, 9), 0) + ' of equity at maintenance' },
    ];
    const score = Math.round(sum(parts.map(x => x.v)));
    return { score, parts, label: score >= 70 ? 'Healthy' : score >= 45 ? 'Watch' : 'At risk' };
  },

  /* ── money in, money out ── */
  async deposit(v) {
    if (!(v >= 1)) return { ok: false, error: 'The minimum deposit is 1 USDG.' };
    if (v > this.s.walletUsdg + 1e-6) return { ok: false, error: `Your wallet holds ${fmt.usd(this.s.walletUsdg)}. Enter that or less.` };
    const r = await Exec.deposit(v); if (!r.ok) return r;
    this.s.walletUsdg -= v; this.s.cash += v; this.s.flows += v; this.log('Deposited USDG', v); this.mark(true); this.save(); bus.emit('account');
    return r;
  },
  async withdraw(v) {
    const max = this.free();
    if (!(v >= 1)) return { ok: false, error: 'The minimum withdrawal is 1 USDG.' };
    if (v > max + 0.005) return { ok: false, error: `You can withdraw up to ${fmt.usd(max)}. The rest is margin for open baskets.` };
    const r = await Exec.withdraw(v); if (!r.ok) return r;
    v = Math.min(v, this.free()); this.s.cash -= v; this.s.flows -= v; this.s.walletUsdg += v; this.log('Withdrew USDG', -v); this.mark(true); this.save(); bus.emit('account');
    return r;
  },
  /* A connected wallet signs a plain message, and the signature is checked against the
     address before the key counts. The demo wallet has nothing to sign with. */
  async enable(say = () => {}) {
    const k = await Exec.createKey(); let signed = false;
    if (this.s.kind !== 'demo') {
      say('sign');
      const msg = Wallet.keyMessage(k.pub), sig = await Wallet.sign(msg);
      say('verify'); signed = Wallet.verify(msg, sig);
      if (signed === 'mismatch') throw new Error('That signature came from a different address. Switch your wallet back to ' + fmt.addr(this.s.address) + ' and sign again.');
    }
    this.s.key = { pub: k.pub, at: Date.now(), signed }; this.log(signed ? 'Trading key created and signed' : 'Trading key created'); this.save(); bus.emit('account');
  },
  revoke() { this.s.key = null; this.log('Trading key revoked'); this.save(); bus.emit('account'); },
  connectDemo() {
    const b = new Uint8Array(20); (window.crypto || {}).getRandomValues?.(b);
    Object.assign(this.s, { connected: true, kind: 'demo', wallet: 'Demo wallet', walletId: 'demo', icon: null, chainId: CONFIG.chain.id, chainOk: true, address: '0x' + [...b].map(x => x.toString(16).padStart(2, '0')).join('') });
    this.log('Connected a demo wallet'); this.save(); bus.emit('account');
  },
  forget() { Object.assign(this.s, { connected: false, address: null, wallet: null, walletId: null, rdns: null, icon: null, kind: null, chainId: null, chainOk: false, key: null }); this.save(); bus.emit('account'); },
  reset() { store.del('account'); this.s = this.blank(); this.save(); bus.emit('account'); bus.emit('positions'); },

  /* ── trading ── */
  async open({ legs, gross, lev, target, stop, mode, origin }, onFill) {
    const t = Quant.ticket(legs, gross, lev, this.s.tier);
    const a = Quant.analyze(legs);
    const rows = t.rows.filter(r => r.units > 0);
    const res = await Exec.sendBatch(lighterOrders(rows, { limitBps: this.s.slipLimit }), onFill);
    const bad = res.find(r => !r.ok);
    if (bad) {                                                               // a half-filled hedge is a directional bet, so flatten it
      const done = rows.map((r, i) => ({ r, f: res[i] })).filter(x => x.f.ok);
      let cost = 0;
      if (done.length) {
        const back = await Exec.sendBatch(lighterOrders(done.map(x => ({ ...x.r, side: -x.r.side })), { reduceOnly: true, limitBps: 2000 }));
        back.forEach((b, i) => { const x = done[i]; cost += x.r.side * x.f.units * ((b.price || x.r.m.px) - x.f.price) - x.f.fee - (b.fee || 0); });
        this.s.cash += cost; this.log('Unwound a partly filled basket', cost); this.save(); bus.emit('account');
      }
      return { ok: false, error: bad.error + (done.length ? `. The filled legs were closed again for ${fmt.susd(cost)}.` : '.') };
    }
    const fees = sum(res.map(r => r.fee));
    const p = {
      id: uid(), name: Quant.name(legs), mode, lev, origin: origin || null, openedAt: Date.now(), scale: a.scale, worst: a.worst,
      legs: rows.map((r, i) => ({ sym: r.sym, side: r.side, tw: r.w, units: res[i].units, entry: res[i].price, last: r.m.px })),
      target: target || null, stop: stop || null, funding: 0, fees, realized: 0, points: [],
    };
    p.entryRatio = this.ratio(p);
    p.entryGross = this.gross(p);
    this.s.cash -= fees; this.s.positions.unshift(p);
    this.log('Opened ' + p.name, -fees); this.mark(true); this.save(); bus.emit('positions'); bus.emit('account');
    return { ok: true, p };
  },

  async close(id, reason = 'Closed', onFill) {
    const p = this.s.positions.find(x => x.id === id); if (!p || p.busy) return { ok: false, error: 'That basket is already closing.' };
    p.busy = true;
    const rows = p.legs.map(l => ({ m: Market.get(l.sym), side: -l.side, units: l.units }));
    if (rows.some(r => !r.m)) { p.busy = false; return { ok: false, error: 'A market in this basket is not in the current feed. Try again when it returns.' }; }
    const res = await Exec.sendBatch(lighterOrders(rows, { reduceOnly: true, limitBps: 2000 }), onFill);
    if (res.some(r => !r.ok)) { p.busy = false; return { ok: false, error: res.find(r => !r.ok).error }; }
    const fees = sum(res.map(r => r.fee));
    const pnl = sum(p.legs.map((l, i) => l.side * l.units * (res[i].price - l.entry))) + p.funding;
    this.s.cash += pnl - fees;
    this.s.positions = this.s.positions.filter(x => x !== p);
    const total = pnl - fees - p.fees + p.realized;
    this.s.closed.unshift({ id: p.id, name: p.name, legs: p.legs.map(l => ({ sym: l.sym, side: l.side })), openedAt: p.openedAt, closedAt: Date.now(), gross: p.entryGross, pnl: total, reason, entryRatio: p.entryRatio, exitRatio: this.ratio(p), sample: p.sample });
    this.s.closed.length = Math.min(this.s.closed.length, 100);
    this.log(reason === 'Closed' ? 'Closed ' + p.name : reason + ': ' + p.name, total);
    this.mark(true); this.save(); bus.emit('positions'); bus.emit('account');
    return { ok: true, pnl: total, p };
  },

  /* Trim the overweight legs down to the most underweight one. Never adds exposure. */
  trims(p) {
    const usd = p.legs.map(this.legUsd), g = Math.min(...p.legs.map((l, i) => usd[i] / l.tw));
    return p.legs.map((l, i) => { const m = Market.get(l.sym), cut = Math.max(0, usd[i] - l.tw * g), units = Math.floor(cut / m.px * 10 ** m.szd) / 10 ** m.szd; return { l, m, side: -l.side, units, usd: units * m.px }; }).filter(x => x.units > 0 && x.usd >= 1);
  },
  async rebalance(id) {
    const p = this.s.positions.find(x => x.id === id), cut = this.trims(p);
    if (!cut.length) return { ok: false, error: 'Weights are already on target.' };
    const res = await Exec.sendBatch(lighterOrders(cut, { reduceOnly: true, limitBps: 2000 }));
    let pnl = 0, fees = 0;
    cut.forEach((c, i) => { if (!res[i].ok) return; pnl += c.l.side * c.units * (res[i].price - c.l.entry); fees += res[i].fee; c.l.units = +(c.l.units - c.units).toFixed(c.m.szd); });
    p.realized += pnl - fees; this.s.cash += pnl - fees;
    this.log('Rebalanced ' + p.name, pnl - fees); this.mark(true); this.save(); bus.emit('positions'); bus.emit('account');
    return { ok: true, pnl: pnl - fees, n: cut.length };
  },
  setExits(id, target, stop) { const p = this.s.positions.find(x => x.id === id); p.target = target; p.stop = stop; this.log('Updated exits on ' + p.name); this.save(); bus.emit('positions'); },

  /* ── clock ── accrue funding, watch exits, record equity */
  lastTick: 0, lastMark: 0,
  tick() {
    const now = Date.now(), dt = this.lastTick ? Math.min(now - this.lastTick, 60000) : 0; this.lastTick = now;
    const hit = [];
    for (const p of this.s.positions) {
      for (const l of p.legs) { const m = Market.get(l.sym); if (!m) continue; l.last = m.px; p.funding -= l.side * l.units * m.px * m.f8h * dt / (8 * HOUR); }
      if (p.busy) continue;
      const r = this.ratio(p);
      if (p.target && r >= p.target) hit.push([p, 'Target reached']); else if (p.stop && r <= p.stop) hit.push([p, 'Stop reached']);
    }
    if (this.s.positions.length && this.equity() < this.maintTotal()) this.s.positions.filter(p => !p.busy).forEach(p => { if (!hit.some(x => x[0] === p)) hit.push([p, 'Liquidated']); });
    hit.forEach(([p, why]) => this.close(p.id, why).then(r => r.ok && toast(why, `${p.name} closed for ${fmt.susd(r.pnl)}.`, r.pnl >= 0 ? 'good' : 'warn')));
    this.mark();
  },
  mark(force) {
    const now = Date.now(); if (!force && now - this.lastMark < 15000) return; this.lastMark = now;
    if (this.s.cash || this.s.positions.length || this.s.equity.length) { this.s.equity.push({ t: now, v: this.equity(), f: this.s.flows }); if (this.s.equity.length > 800) this.s.equity.splice(1, 200); }
    this.s.positions.forEach(p => { p.points.push({ t: now, v: this.pnl(p) + p.realized - p.fees }); if (p.points.length > 400) p.points.splice(1, 100); });
    this.save();
  },

  /* Daily closes since entry, then the points recorded this session. */
  history(p) {
    const pts = [{ t: p.openedAt, v: -p.fees }];
    Market.days.forEach((d, i) => {
      const t = d + DAY - 1; if (t <= p.openedAt || i === HIST - 1) return;
      if (p.points.some(x => Math.abs(x.t - t) < DAY / 2)) return;                // a recorded point already covers this day
      const v = sum(p.legs.map(l => l.side * l.units * ((Market.get(l.sym)?.c[i] ?? NaN) - l.entry)));
      if (ok(v)) pts.push({ t, v: v - p.fees });
    });
    pts.push(...p.points.filter(x => x.t > p.openedAt)); pts.sort((a, b) => a.t - b.t);
    pts.push({ t: Date.now(), v: this.pnl(p) + p.realized - p.fees });
    return pts;
  },

  /* A worked example for an empty portfolio: three baskets entered at past closes. */
  loadSample() {
    if (!this.s.connected) this.connectDemo();
    if (!this.s.key) this.s.key = { pub: '0xsample', at: Date.now() };
    const book = [
      { back: 21, gross: 12000, lev: 3, legs: [['XAU', 1], ['XAG', -1]], mode: 'risk', t: 1.05, s: 0.95 },
      { back: 12, gross: 10000, lev: 2, legs: [['MSFT', 1], ['AMZN', 1], ['TSLA', -1], ['META', -1]], mode: 'equal', t: 1.08, s: 0.9 },
      { back: 6, gross: 8000, lev: 2, legs: [['HYPE', 1], ['SOL', -1]], mode: 'risk', t: 1.12, s: 0.9 },
    ];
    const start = 20000; this.s.cash += start; this.s.flows += start; this.s.walletUsdg = Math.max(0, this.s.walletUsdg - start); this.s.sample = true;
    book.forEach(b => {
      const i = HIST - 1 - b.back, legs = b.legs.map(([sym, side]) => ({ sym, side, w: 0 }));
      if (legs.some(l => !Market.get(l.sym) || !ok(Market.get(l.sym).c[i]))) return;
      Quant.weights(legs, b.mode).forEach((w, k) => { legs[k].w = w; });
      const a = Quant.analyze(legs), entry = Math.exp(Quant.rawLog(legs, s => Market.get(s).c[i])) * a.scale;
      this.s.positions.push({
        id: uid(), name: Quant.name(legs), mode: b.mode, lev: b.lev, openedAt: Market.days[i] + DAY - 1, scale: a.scale, worst: a.worst, sample: true, origin: 'Sample',
        legs: legs.map(l => { const m = Market.get(l.sym); return { sym: l.sym, side: l.side, tw: l.w, units: +(b.gross * l.w / m.c[i]).toFixed(m.szd), entry: m.c[i], last: m.px }; }),
        entryRatio: entry, entryGross: b.gross, target: entry * b.t, stop: entry * b.s, funding: 0, fees: 0, realized: 0, points: [],
      });
    });
    const first = HIST - 1 - 21; this.s.equity = [];
    for (let i = first; i < HIST - 1; i++) {
      const t = Market.days[i] + DAY - 1;
      this.s.equity.push({ t, f: start, v: start + sum(this.s.positions.filter(p => p.sample && p.openedAt <= t).map(p => sum(p.legs.map(l => l.side * l.units * (Market.get(l.sym).c[i] - l.entry))))) });
    }
    this.log('Loaded a sample portfolio'); this.mark(true); this.save(); bus.emit('account'); bus.emit('positions');
  },

  /* ── portfolio risk ── */
  net() {                                                                    // signed notional by market
    const m = {}; this.s.positions.forEach(p => p.legs.forEach(l => { m[l.sym] = (m[l.sym] || 0) + l.side * this.legUsd(l); })); return m;
  },
  risk() {
    const net = this.net(), syms = Object.keys(net).filter(s => Market.get(s)), gross = sum(this.s.positions.map(p => this.gross(p)));
    const days = [];
    for (let i = HIST - 91; i < HIST - 1; i++) {
      const v = sum(syms.map(s => { const m = Market.get(s); return net[s] * (ok(m.r[i]) ? Math.exp(m.r[i]) - 1 : 0); }));
      days.push({ t: Market.days[i], v });
    }
    const sorted = days.map(d => d.v).sort((a, b) => a - b), worst = days.reduce((a, b) => b.v < a.v ? b : a, days[0]);
    const b = k => sum(syms.map(s => net[s] * (Market.get(s)[k] || 0)));
    /* Drawdown ignores deposits and withdrawals: it is profit below its peak, over the capital in the account. */
    let peak = -Infinity, ddNow = 0; [...this.s.equity, { v: this.equity(), f: this.s.flows }].forEach(e => { const g = e.v - (e.f || 0); peak = Math.max(peak, g); const base = (e.f || 0) + peak; ddNow = base > 1 ? (g - peak) / base : 0; });
    return { net, gross, netUsd: sum(Object.values(net)), betaBtc: b('betaBtc'), betaSpy: b('betaSpy'), var95: sorted.length ? Math.min(0, sorted[Math.floor(sorted.length * 0.05)]) : 0, worst, ddNow, sdLegs: syms.length ? -sum(this.s.positions.map(p => sum(p.legs.map(l => this.legUsd(l) * (Market.get(l.sym)?.sdDay || 0))))) : 0 };
  },
};
