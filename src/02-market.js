/* ════════════════════════════════════════════════════════════════════════
   3. MARKET DATA
   One store, two feeds. SnapshotFeed replays a recording of Lighter taken on
   10 December 2026 and adds simulated ticks. LighterFeed reads Lighter's
   public API (no key needed) and takes over as soon as it answers.

   Every market keeps daily closes on one shared day axis, so index i is the
   same UTC day for all of them. Days before a listing are NaN. The last slot
   is today and always equals the current price.
   ════════════════════════════════════════════════════════════════════════ */
const HIST = CONFIG.lighter.historyDays + 1;

const Market = {
  map: new Map(), list: [], days: [],
  status: { mode: 'connecting', source: 'snapshot', at: 0, recordedAt: 0, booting: true, error: null, histLoaded: 0, histTotal: 0 },

  get(sym) { return this.map.get(sym); },
  px(sym) { return this.map.get(sym)?.px ?? NaN; },

  upsert(raw) {
    let m = this.map.get(raw.sym);
    if (!m) {
      const s = sectorOf(raw.sym);
      m = { sym: raw.sym, name: NAMES[raw.sym] || raw.sym, sector: s, cls: s.cls, c: new Float64Array(HIST).fill(NaN), r: new Float64Array(HIST).fill(NaN), spread: 10, f8h: 0 };
      this.map.set(raw.sym, m);
    }
    Object.assign(m, raw);
    if (ok(m.px)) m.c[HIST - 1] = m.px;
    return m;
  },

  setDays(last) { this.days = Array.from({ length: HIST }, (_, i) => last - (HIST - 1 - i) * DAY); },

  setHistory(m, closes) {               // closes: Float64Array on the shared axis
    m.c = closes; m.c[HIST - 1] = m.px;
    this.refresh(m);
  },

  /* Everything derived from closes. Cheap enough to run for all markets every few seconds. */
  refresh(m) {
    const c = m.c, r = m.r;
    m.first = c.findIndex(ok); if (m.first < 0) m.first = HIST - 1;
    for (let i = 1; i < HIST; i++) r[i] = ok(c[i]) && ok(c[i - 1]) ? Math.log(c[i] / c[i - 1]) : NaN;
    m.days = HIST - m.first;
    const hist = [...r.slice(HIST - 31, HIST - 1)].filter(ok);      // last 30 full days, today excluded
    m.sdDay = hist.length >= 10 ? Math.max(sd(hist), 1e-5) : 0.04;
    m.vol = m.sdDay * Math.sqrt(365);
    const b = this.map.get('BTC'), s = this.map.get('SPY');
    if (b) { const x = pairStats(r, b.r, CONFIG.risk.corrWindow); m.corrBtc = x.corr; m.betaBtc = pairStats(r, b.r, CONFIG.risk.betaWindow).beta; }
    if (s) m.betaSpy = pairStats(r, s.r, CONFIG.risk.betaWindow).beta;
  },
  refreshAll() {
    this.list = [...this.map.values()].filter(m => ok(m.px)).sort((a, b) => (b.vol24 || 0) - (a.vol24 || 0));
    // BTC and SPY first: every beta depends on their returns.
    for (const s of ['BTC', 'SPY']) if (this.map.has(s)) this.refresh(this.map.get(s));
    this.list.forEach(m => this.refresh(m));
  },

  chg(m, d) { const p = m.c[HIST - 1 - d]; return ok(p) ? m.px / p - 1 : NaN; },
  moveZ(m) { return Math.log(1 + m.chg24) / m.sdDay; },
  fundingAnn(m) { return m.f8h * 3 * 365; },                         // what a long pays per year
  mid(m) { return m.px; },

  setPx(m, px) { if (!ok(px) || px <= 0) return; m.px = px; m.c[HIST - 1] = px; },
  rollDay(now) {                                                     // UTC midnight while the app is open
    const today = Math.floor(now / DAY) * DAY;
    while (this.days[HIST - 1] < today) {
      this.days.shift(); this.days.push(this.days[HIST - 2] + DAY);
      this.map.forEach(m => { m.c.copyWithin(0, 1); m.c[HIST - 1] = m.px; });
    }
  },
};

/* ── Recorded snapshot ── Daily log returns are packed as base-36 pairs,
   newest last: value = (parseInt(pair, 36) - 648) / 1000. */
const SnapshotFeed = {
  timer: null,
  load() {
    Market.status.recordedAt = SNAPSHOT.at;
    Market.setDays(Math.floor(SNAPSHOT.at / DAY) * DAY);
    for (const line of SNAPSHOT.rows.trim().split('\n')) {
      const [id, sym, px, chg, vol, oi, f, , minImf, mmf, pd, szd, spread, packed] = line.split('|');
      const p = +px;
      const m = Market.upsert({
        id: +id, sym, px: p, base: p, chg24: +chg / 100, vol24: +vol * 1e3, oi: +oi * 1e3, f8h: +f / 1e6,
        minImf: +minImf / 1e4, mmf: +mmf / 1e4, pd: +pd, szd: +szd, spread: +spread, x: 0,
      });
      m.open24 = p / (1 + m.chg24);
      const c = new Float64Array(HIST).fill(NaN);
      c[HIST - 1] = p;
      for (let k = packed.length / 2 - 1, i = HIST - 2; k >= 0 && i >= 0; k--, i--) {
        c[i] = c[i + 1] / Math.exp((parseInt(packed.substr(k * 2, 2), 36) - 648) / 1000);
      }
      m.c = c;
    }
    Market.refreshAll();
  },
  /* A one-second random walk: a shared shock per asset class plus each market's own
     noise, pulled gently back to the recorded price so the recording stays recognisable. */
  start() {
    this.stop();
    const g = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
    this.timer = setInterval(() => {
      const f = { crypto: g(), equity: g(), macro: g(), preipo: g(), other: g() };
      const all = g();
      Market.list.forEach(m => {
        const k = m.sdDay / Math.sqrt(86400) * 3;
        m.x = m.x * 0.9995 + k * (0.45 * all + 0.5 * f[m.cls] + 0.74 * g());
        Market.setPx(m, +(m.base * Math.exp(m.x)).toFixed(m.pd));
        m.chg24 = m.px / m.open24 - 1;
      });
      Market.status.at = Date.now();
      bus.emit('tick');
    }, 1000);
  },
  stop() { clearInterval(this.timer); this.timer = null; },
};

/* ── Lighter public API ── Read only. No key, no cookies. */
const LighterFeed = {
  sock: null, poll: null, retry: 0, ping: null, dirty: false,

  /* Lighter limits bursts. When one request is told to slow down, all of them wait. */
  cool: 0,
  async json(path, retries = 0) {
    for (let k = 0; ; k++) {
      if (this.cool > Date.now()) await sleep(this.cool - Date.now() + Math.random() * 400);
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), 9000);
      try {
        const res = await fetch(CONFIG.lighter.rest + path, { signal: ac.signal, credentials: 'omit' });
        if (res.status === 429 && k < retries) { this.cool = Math.max(this.cool, Date.now() + 4000 * (k + 1)); continue; }
        if (!res.ok) throw new Error(res.status === 429 ? 'Lighter is limiting requests. Wait a minute and try again.' : 'Lighter answered ' + res.status);
        return await res.json();
      } finally { clearTimeout(t); }
    }
  },

  async board() {
    const [d, f] = await Promise.all([this.json('/orderBookDetails'), this.json('/funding-rates')]);
    const rate = {};
    (f.funding_rates || []).forEach(x => { if (x.exchange === 'lighter') rate[x.market_id] = x.rate; });   // per 8 hours
    return (d.order_book_details || []).filter(m => m.status === 'active' && (m.market_type || 'perp') === 'perp').map(m => {
      const px = +m.mark_price || +m.last_trade_price;
      return {
        id: m.market_id, sym: String(m.symbol), px, chg24: m.daily_price_change / 100, vol24: +m.daily_quote_token_volume,
        oi: m.open_interest * px, f8h: rate[m.market_id] ?? 0, minImf: m.min_initial_margin_fraction / 1e4,
        mmf: m.maintenance_margin_fraction / 1e4, pd: m.price_decimals, szd: m.size_decimals,
      };
    });
  },

  async start() {
    const st = Market.status;
    st.mode = 'connecting'; bus.emit('status');
    try {
      const rows = (await this.board()).sort((a, b) => b.vol24 - a.vol24);
      if (!rows.length) throw new Error('Lighter returned no markets');
      const today = Math.floor(Date.now() / DAY) * DAY, cached = store.get('hist'), hist = {};
      const days = Array.from({ length: HIST }, (_, i) => today - (HIST - 1 - i) * DAY);
      if (cached?.day === today) for (const k in cached.c) hist[k] = Float64Array.from(cached.c[k], v => v ?? NaN);

      /* What is on screen first: both benchmarks, the builder, open baskets and the most
         traded markets. Aperture goes live on those and fills in the rest behind. */
      const must = new Set(['BTC', 'SPY', ...Desk.b.legs.map(g => g.sym), ...Acct.s.positions.flatMap(p => p.legs.map(l => l.sym)), ...rows.slice(0, 24).map(r => r.sym)]);
      const want = rows.filter(r => !hist[r.sym]), now = want.filter(r => must.has(r.sym)), later = want.filter(r => !must.has(r.sym));
      st.histTotal = rows.length; st.histLoaded = rows.length - want.length;
      await this.load(now, days, hist);
      if (now.filter(r => hist[r.sym]).length < now.length / 2) throw new Error('Lighter price history did not load');

      SnapshotFeed.stop();
      Market.days = days;
      const keep = new Set(rows.map(r => r.sym));
      [...Market.map.keys()].forEach(s => { if (!keep.has(s)) Market.map.delete(s); });
      rows.forEach(r => { const m = Market.upsert(r); m.c = hist[r.sym] || new Float64Array(HIST).fill(NaN); m.c[HIST - 1] = m.px; });
      Market.refreshAll();
      st.source = 'lighter'; st.mode = 'polling'; st.at = Date.now(); st.error = null;
      bus.emit('status'); bus.emit('universe', { first: true }); bus.emit('tick');
      this.socket(); this.startPoll();
      this.load(later, days, hist).then(() => {
        later.forEach(r => { const m = Market.get(r.sym), c = hist[r.sym]; if (!m || !c) return; const i = Market.days.indexOf(days[HIST - 1]); if (i >= 0 && i < HIST - 1) return; m.c = c; m.c[HIST - 1] = m.px; });
        Market.refreshAll();
        store.set('hist', { day: today, c: Object.fromEntries(Object.entries(hist).filter(e => e[1]).map(([k, v]) => [k, Array.from(v, x => ok(x) ? x : null)])) });
        st.histLoaded = st.histTotal; bus.emit('status'); if (later.length) bus.emit('universe', {});
      });
      return true;
    } catch (e) {
      st.error = e.name === 'AbortError' ? 'Lighter did not answer in time' : e instanceof TypeError ? 'Could not reach Lighter. Check your connection.' : e.message;
      st.source = 'snapshot'; st.mode = 'snapshot';
      bus.emit('status');
      return false;
    }
  },

  async load(list, days, hist) {
    const q = list.slice(), st = Market.status;
    await Promise.all(Array.from({ length: CONFIG.lighter.candleConcurrency }, async () => {
      while (q.length) { const m = q.shift(); try { hist[m.sym] = await this.candles(m.id, days); } catch { /* shown as a dash until the next visit */ } st.histLoaded++; bus.emit('status'); }
    }));
  },

  async candles(id, days) {
    const to = Date.now(), from = days[0];
    const j = await this.json(`/candles?market_id=${id}&resolution=1d&start_timestamp=${from}&end_timestamp=${to}&count_back=${HIST}`, 6);
    const c = new Float64Array(HIST).fill(NaN), list = j.c || j.candles || [];
    list.forEach(k => { const i = Math.round((k.t - days[0]) / DAY); if (i >= 0 && i < HIST) c[i] = +k.c; });
    for (let i = 1, on = false; i < HIST; i++) { if (ok(c[i])) on = true; else if (on || ok(c[i - 1])) c[i] = c[i - 1]; }  // carry over quiet days
    return c;
  },

  socket() {
    if (this.sock || !('WebSocket' in window)) return;
    const st = Market.status, ws = this.sock = new WebSocket(CONFIG.lighter.ws);
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'subscribe', channel: 'market_stats/all' }));
      this.ping = setInterval(() => ws.readyState === 1 && ws.send('{"type":"ping"}'), 45000);
    };
    ws.onmessage = e => {
      let j; try { j = JSON.parse(e.data); } catch { return; }
      if (j.type === 'ping') return ws.send('{"type":"pong"}');
      if (!j.market_stats) return;
      const many = j.market_stats.symbol ? [j.market_stats] : Object.values(j.market_stats);
      many.forEach(s => {
        const m = Market.get(s.symbol); if (!m) return;
        const bid = +s.best_bid_price, ask = +s.best_ask_price, mid = +s.mid_price || +s.mark_price || +s.last_trade_price;
        Market.setPx(m, mid);
        if (bid > 0 && ask > bid) m.spread = (ask - bid) / ((ask + bid) / 2) * 1e4;
        if (s.daily_price_change != null) m.chg24 = s.daily_price_change / 100;
        if (s.daily_quote_token_volume != null) m.vol24 = +s.daily_quote_token_volume;
        if (+s.open_interest > 0) m.oi = +s.open_interest;                                  // quote units, one side
        const f = s.current_funding_rate ?? s.funding_rate;
        if (f != null) m.f8h = +f / 100 * 8;                                                // socket quotes percent per hour
      });
      this.retry = 0; st.at = Date.now();
      if (st.mode !== 'live') { st.mode = 'live'; bus.emit('status'); }
      this.dirty = true;
    };
    ws.onclose = () => {
      clearInterval(this.ping); this.sock = null;
      if (st.source !== 'lighter') return;
      st.mode = 'polling'; bus.emit('status');
      setTimeout(() => this.socket(), Math.min(30000, 1500 * 2 ** this.retry++));
    };
    ws.onerror = () => ws.close();
  },

  /* REST polling covers the gaps while the socket is down, and drives the tick. */
  startPoll() {
    clearInterval(this.poll);
    let n = 0;
    this.poll = setInterval(async () => {
      Market.rollDay(Date.now());
      if (this.dirty) { this.dirty = false; bus.emit('tick'); return; }
      if (Market.status.mode === 'live' && Date.now() - Market.status.at > 20000) this.sock?.close();
      if (Market.status.mode !== 'live' && ++n % Math.round(CONFIG.lighter.pollMs / 1000) === 0) {
        try {
          (await this.board()).forEach(r => { const m = Market.get(r.sym); if (m) { Object.assign(m, r); Market.setPx(m, r.px); } });
          Market.status.at = Date.now(); bus.emit('tick');
        } catch { bus.emit('status'); }
      }
    }, 1000);
  },
};

const Feed = {
  async boot() {
    SnapshotFeed.load();
    Market.status.at = Date.now();
    if (CONFIG.dataMode === 'snapshot') { Market.status.mode = 'snapshot'; Market.status.booting = false; }
    SnapshotFeed.start();
    if (CONFIG.dataMode !== 'snapshot') this.goLive();
  },
  async goLive() {
    clearTimeout(this.again);
    if (Market.status.source === 'lighter') return true;
    const done = await LighterFeed.start();
    Market.status.booting = false; bus.emit('tier'); bus.emit('settled');
    if (!done) { if (!SnapshotFeed.timer) SnapshotFeed.start(); this.again = setTimeout(() => this.goLive(), 60000); }
    return done;
  },
};
