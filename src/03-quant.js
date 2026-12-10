/* ════════════════════════════════════════════════════════════════════════
   4. BASKET MATHS
   legs = [{ sym, side: +1 long | -1 short, w }] where w is the share of gross
   notional and all w add up to 1.

   Basket ratio   long side price divided by short side price. With one leg on
                  each side it is the plain price ratio. With more, each side is
                  a weighted geometric average and the ratio starts at 100.
   Return         sum of side x weight x leg return, as a share of gross.
   ════════════════════════════════════════════════════════════════════════ */
const Quant = {
  isPair: legs => legs.length === 2 && legs[0].side !== legs[1].side,

  /* log of the basket ratio for a price lookup, before scaling */
  rawLog(legs, price) {
    let L = 0, S = 0, wl = 0, ws = 0;
    for (const g of legs) (g.side > 0 ? wl += g.w : ws += g.w);
    for (const g of legs) {
      const lp = Math.log(price(g.sym));
      if (g.side > 0) L += lp * (wl ? g.w / wl : 0); else S += lp * (ws ? g.w / ws : 0);
    }
    return L - S;
  },

  /* Equal: each side gets half, split evenly. Risk: inverse volatility inside each side,
     then the two sides are sized to carry the same volatility. */
  weights(legs, mode) {
    const L = legs.filter(g => g.side > 0), S = legs.filter(g => g.side < 0), both = L.length && S.length;
    const out = new Map();
    const inside = side => {
      const v = side.map(g => mode === 'risk' ? 1 / (Market.get(g.sym)?.sdDay || 0.04) : 1), t = sum(v);
      return side.map((g, i) => v[i] / t);
    };
    const l = inside(L), s = inside(S);
    let gl = L.length ? 1 : 0, gs = S.length ? 1 : 0;
    if (both) {
      if (mode === 'risk') {
        const vl = this.sideVol(L, l), vs = this.sideVol(S, s);
        gl = vs / (vl + vs); gs = 1 - gl;
      } else gl = gs = 0.5;
    }
    L.forEach((g, i) => out.set(g.sym, l[i] * gl));
    S.forEach((g, i) => out.set(g.sym, s[i] * gs));
    return legs.map(g => out.get(g.sym));
  },
  sideVol(side, w) {
    const r = [];
    for (let i = HIST - 31; i < HIST - 1; i++) {
      const x = sum(side.map((g, k) => w[k] * (Market.get(g.sym)?.r[i] ?? NaN)));
      if (ok(x)) r.push(x);
    }
    return r.length > 9 ? Math.max(sd(r), 1e-5) : 0.04;
  },

  /* The full read on a basket over its shared history. */
  analyze(legs, scale) {
    const ms = legs.map(g => Market.get(g.sym));
    if (!legs.length || ms.some(m => !m)) return null;
    const start = Math.max(...ms.map(m => m.first)), n = HIST - start;
    const pair = this.isPair(legs), win = CONFIG.risk.zWindow;
    const lograt = [], ret = [], held = [], rl = [], rs = [];
    const wl = sum(legs.filter(g => g.side > 0).map(g => g.w)) || 1, ws = sum(legs.filter(g => g.side < 0).map(g => g.w)) || 1;
    const from = Math.max(start, HIST - 91);                          // 90 days is the widest view the desk shows
    const p0 = ms.map(m => m.c[from]);
    for (let i = from; i < HIST; i++) {
      lograt.push(this.rawLog(legs, s => Market.get(s).c[i]));
      let r = 0, v = 1, a = 0, b = 0;
      legs.forEach((g, k) => {
        const x = i > from ? ms[k].c[i] / ms[k].c[i - 1] - 1 : NaN;
        r += g.side * g.w * x; v += g.side * g.w * (ms[k].c[i] / p0[k] - 1);
        const lr = i > from ? ms[k].r[i] : NaN;
        if (g.side > 0) a += g.w / wl * lr; else b += g.w / ws * lr;
      });
      ret.push(r); held.push(v); rl.push(a); rs.push(b);
    }
    const k = scale ?? (pair ? 1 : 100 / Math.exp(lograt[0]));
    const ratio = lograt.map(x => Math.exp(x) * k);
    const mid = [], dev = [], z = [];
    lograt.forEach((x, i) => {
      const w = lograt.slice(Math.max(0, i - win + 1), i + 1), enough = w.length >= 10;
      const m = enough ? mean(w) : NaN, s = enough ? sd(w) : NaN;
      mid.push(m); dev.push(s); z.push(s > 1e-9 ? (x - m) / s : NaN);
    });
    const band = q => mid.map((m, i) => Math.exp(m + q * dev[i]) * k);
    const last = a => a[a.length - 1];
    const clean = ret.filter(ok);
    let worst = { v: NaN, i: -1 };
    ret.forEach((r, i) => { if (ok(r) && !(r >= worst.v)) worst = { v: r, i }; });
    let peak = -Infinity, mdd = 0; const dd = held.map(v => { peak = Math.max(peak, v); const d = v - peak; mdd = Math.min(mdd, d); return d; });
    const perf = d => {
      const i = HIST - 1 - Math.min(d, HIST - 1 - start);
      return sum(legs.map((g, q) => g.side * g.w * (ms[q].px / ms[q].c[i] - 1)));
    };
    const full = new Float64Array(HIST).fill(NaN); ret.forEach((r, i) => { full[from + i] = r; });
    const two = legs.some(g => g.side > 0) && legs.some(g => g.side < 0);
    const pairs = [];
    for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) pairs.push(pairStats(ms[i].r, ms[j].r, CONFIG.risk.corrWindow).corr);
    const good = pairs.filter(ok);
    const rlA = new Float64Array(HIST).fill(NaN), rsA = new Float64Array(HIST).fill(NaN);
    rl.forEach((v, i) => { rlA[from + i] = v; }); rs.forEach((v, i) => { rsA[from + i] = v; });
    const btc = Market.get('BTC'), spy = Market.get('SPY');
    const last30 = clean.slice(-30);
    return {
      from, n, days: Market.days.slice(from), ratio, z, mid: band(0), up1: band(1), dn1: band(-1), up2: band(2), dn2: band(-2), held, dd, ret, scale: k, pair, two,
      nowRatio: last(ratio), nowZ: last(z), mean: last(mid) && Math.exp(last(mid)) * k, dev: last(dev),
      perf30: perf(30), perf7: perf(7), perf90: perf(90), perfDays: Math.min(30, HIST - 1 - start),
      worst: worst.v, worstDay: worst.i >= 0 ? Market.days[from + worst.i] : NaN, mdd,
      vol: last30.length > 9 ? sd(last30) * Math.sqrt(365) : NaN, sdDay: last30.length > 9 ? sd(last30) : NaN,
      corr: two ? pairStats(rlA, rsA, CONFIG.risk.corrWindow).corr : (good.length ? mean(good) : NaN),
      betaBtc: btc ? sum(legs.map((g, i) => g.side * g.w * (ms[i].betaBtc || 0))) : NaN,
      betaSpy: spy ? sum(legs.map((g, i) => g.side * g.w * (ms[i].betaSpy || 0))) : NaN,
      funding: -sum(legs.map((g, i) => g.side * g.w * Market.fundingAnn(ms[i]))),      // positive means the basket is paid
      net: sum(legs.map(g => g.side * g.w)),
      halfLife: halfLife(lograt.slice(-60)),
      reversion: this.reversion(z),
    };
  },

  /* How often a stretch beyond 1.5 sigma came back inside 0.5 sigma within 10 days. */
  reversion(z) {
    let tries = 0, hits = 0;
    for (let i = 1; i < z.length - 1; i++) {
      if (!(Math.abs(z[i]) >= 1.5) || Math.abs(z[i - 1]) >= 1.5) continue;
      const end = Math.min(z.length, i + 11);
      let back = false;
      for (let j = i + 1; j < end; j++) if (Math.abs(z[j]) <= 0.5 || z[j] * z[i] < 0) { back = true; break; }
      if (!back && end === z.length && end - i < 11) continue;        // still open, do not score it
      tries++; if (back) hits++;
    }
    return { tries, hits };
  },

  corr: (a, b, win = CONFIG.risk.corrWindow) => a === b ? 1 : pairStats(Market.get(a).r, Market.get(b).r, win).corr,

  /* Expected cost of crossing the book: half the quoted spread plus square-root impact. */
  slippageBps(m, usd) {
    const impact = CONFIG.risk.impactCoef * m.sdDay * 1e4 * Math.sqrt(Math.max(usd, 0) / Math.max(m.vol24 || 0, 1000));
    return m.spread / 2 + Math.min(impact, 800);
  },
  maxLeverage(legs) { return Math.max(1, Math.min(20, ...legs.map(g => Math.floor(1 / (Market.get(g.sym)?.minImf || 0.1) + 1e-9)))); },

  /* Everything the ticket shows before a trade. */
  ticket(legs, gross, lev, tier) {
    const t = CONFIG.fees.tiers[tier] || CONFIG.fees.tiers.standard;
    const rows = legs.map(g => {
      const m = Market.get(g.sym), usd = gross * g.w;
      const units = +(Math.floor(usd / m.px * 10 ** m.szd + 1e-9) / 10 ** m.szd).toFixed(m.szd), n = units * m.px, slip = this.slippageBps(m, n);
      return { ...g, m, units, usd: n, slip, fill: m.px * (1 + g.side * slip / 1e4), margin: n * Math.max(1 / lev, m.minImf) };
    });
    const notional = sum(rows.map(r => r.usd));
    const slipUsd = sum(rows.map(r => r.usd * r.slip / 1e4));
    return {
      rows, notional, margin: sum(rows.map(r => r.margin)), slipUsd, slipBps: notional ? slipUsd / notional * 1e4 : 0,
      lighterFee: notional * t.takerBps / 1e4, apertureFee: notional * CONFIG.fees.apertureBps / 1e4,
      fundingDay: -sum(rows.map(r => r.side * r.usd * r.m.f8h * 3)),
    };
  },

  name(legs) {
    const L = legs.filter(g => g.side > 0).map(g => g.sym), S = legs.filter(g => g.side < 0).map(g => g.sym);
    const j = a => a.length <= 3 ? a.join(' + ') : a.slice(0, 2).join(' + ') + ' + ' + (a.length - 2) + ' more';
    return L.length && S.length ? j(L) + ' vs ' + j(S) : (L.length ? 'Long ' + j(L) : S.length ? 'Short ' + j(S) : 'New basket');
  },
};

/* ════════════════════════════════════════════════════════════════════════
   5. IDEAS ENGINE
   Four screens over the live board. Each idea carries the numbers and the
   thresholds that put it on the list, so nothing has to be taken on trust.
   ════════════════════════════════════════════════════════════════════════ */
const IDEA_TYPES = {
  stat:  { name: 'Statistical pair',   plural: 'Statistical pairs',  rule: 'Correlation of 0.60 or more, ratio at least 1.5σ from its 30-day mean' },
  lead:  { name: 'Leader vs laggard',  plural: 'Leader vs laggard',  rule: 'Strongest against weakest in a sector over 7 days' },
  carry: { name: 'Funding carry',      plural: 'Funding carry',      rule: 'Correlation of 0.50 or more and at least 4% a year in net funding' },
  spike: { name: 'Spike',              plural: 'Spikes',             rule: '24-hour move of 2σ or more against the market’s own last 30 days' },
};

const Ideas = {
  list: [], at: 0, scanned: 0,

  eligible() {
    const c = CONFIG.ideas;
    return Market.list.filter(m => m.vol24 >= c.minVolume && m.days > c.minDays && m.spread <= c.maxSpreadBps && m.sym !== 'SGOV');
  },

  run() {
    const U = this.eligible(), out = [];
    this.scanned = Market.list.length; this.pool = U.length;
    const mk = (type, legs, mode, build) => {
      legs = legs.map(g => ({ ...g, w: 0 }));
      Quant.weights(legs, mode).forEach((w, i) => { legs[i].w = w; });
      const a = Quant.analyze(legs); if (!a) return;
      const extra = build(a, legs); if (!extra) return;
      out.push({
        id: type + ':' + legs.map(g => (g.side > 0 ? '+' : '-') + g.sym).join(''), type, legs, mode, a,
        name: Quant.name(legs), thin: Math.min(...legs.map(g => Market.get(g.sym).vol24)), ...extra,
      });
    };

    /* statistical pairs */
    const cand = [];
    for (let i = 0; i < U.length; i++) for (let j = i + 1; j < U.length; j++) {
      const p = U[i], q = U[j], c = Quant.corr(p.sym, q.sym);
      if (!(c >= 0.6)) continue;
      const l = []; for (let k = HIST - 30; k < HIST; k++) l.push(Math.log(p.c[k] / q.c[k]));
      const s = sd(l), z = (l[29] - mean(l)) / s;
      if (!(Math.abs(z) >= 1.5) || s < 0.012) continue;                // a spread this tight would not cover costs
      cand.push({ long: z < 0 ? p : q, short: z < 0 ? q : p, score: Math.abs(z) * c });
    }
    const used = {};
    cand.sort((a, b) => b.score - a.score).filter(x => {                // no market dominates the list
      used[x.long.sym] = (used[x.long.sym] || 0) + 1; used[x.short.sym] = (used[x.short.sym] || 0) + 1;
      return used[x.long.sym] <= 2 && used[x.short.sym] <= 2;
    }).slice(0, 8).forEach(x => mk('stat', [{ sym: x.long.sym, side: 1 }, { sym: x.short.sym, side: -1 }], 'equal', a => {
      const back = Math.log(a.mean / a.nowRatio) * 0.5;
      return {
        score: Math.abs(a.nowZ) * a.corr, head: fmt.n(Math.abs(a.nowZ), 1) + 'σ stretched',
        thesis: `${x.long.sym} is ${fmt.n(Math.abs(a.nowZ), 1)}σ cheap to ${x.short.sym} against their 30-day ratio, and the two usually move together (${fmt.n(a.corr, 2)}). A return to the mean would be worth about ${fmt.pct(back)} of gross.`,
        risk: ok(a.halfLife) && a.halfLife < 60 ? `Past gaps closed halfway in about ${fmt.n(a.halfLife, 0)} days. If the gap reflects news, it may not close at all.` : 'The ratio has been trending, with no measurable pull back to its mean. Treat the stretch as information, not a signal on its own.',
        evidence: [
          ['30-day correlation', fmt.n(a.corr, 2), '0.60 or more', a.corr >= 0.6],
          ['Distance from mean', fmt.n(Math.abs(a.nowZ), 2) + 'σ', '1.5σ or more', true],
          ['Half-life of the gap', ok(a.halfLife) && a.halfLife < 60 ? fmt.n(a.halfLife, 1) + ' days' : 'Not reverting', 'Under 15 days', a.halfLife < 15],
          ['Past stretches that closed in 10 days', a.reversion.tries ? a.reversion.hits + ' of ' + a.reversion.tries : 'None on record', 'More than half', a.reversion.tries > 0 && a.reversion.hits / a.reversion.tries > 0.5],
        ],
      };
    }));

    /* leader vs laggard: two a side where the sector is deep enough */
    SECTORS.filter(s => s.id !== 'index').forEach(s => {                // an ETF against its own 3x version is leverage, not leadership
      const set = U.filter(m => m.sector === s).map(m => ({ m, r: Market.chg(m, 7) })).filter(x => ok(x.r)).sort((a, b) => b.r - a.r);
      if (set.length < 3) return;
      const k = set.length >= 6 ? 2 : 1, top = set.slice(0, k), bot = set.slice(-k);
      const gap = mean(top.map(x => x.r)) - mean(bot.map(x => x.r));
      if (gap < 0.04) return;
      mk('lead', [...top.map(x => ({ sym: x.m.sym, side: 1 })), ...bot.map(x => ({ sym: x.m.sym, side: -1 }))], 'risk', a => ({
        score: gap / (a.sdDay * Math.sqrt(7) || 1), head: fmt.pct(gap) + ' gap in 7 days', sector: s.name,
        thesis: `${top.map(x => x.m.sym).join(' and ')} led ${lcName(s.name)} by ${fmt.pct(gap).replace('+', '')} over ${bot.map(x => x.m.sym).join(' and ')} this week. The basket backs that spread to keep running, with sector direction largely hedged.`,
        risk: `This is momentum. After a ${fmt.pct(gap).replace('+', '')} week the spread can snap back as fast as it opened, and the basket’s worst day was ${fmt.pct(a.worst)}.`,
        evidence: [
          ['7-day gap, leaders minus laggards', fmt.pct(gap), '4% or more', true],
          ['Sector breadth', set.length + ' liquid markets', '3 or more', true],
          ['Gap against a normal week', fmt.n(gap / (a.sdDay * Math.sqrt(7)), 1) + 'σ', 'Under 3σ, or it is extended', gap / (a.sdDay * Math.sqrt(7)) < 3],
          ['Net funding', fmt.pct(a.funding) + ' a year', 'Zero or better', a.funding >= 0],
        ],
      }));
    });

    /* carry */
    const car = [];
    for (let i = 0; i < U.length; i++) for (let j = i + 1; j < U.length; j++) {
      const p = U[i], q = U[j], fp = Market.fundingAnn(p), fq = Market.fundingAnn(q), net = Math.abs(fp - fq) / 2;
      if (net < 0.04) continue;
      const c = Quant.corr(p.sym, q.sym); if (!(c >= 0.5)) continue;
      car.push({ long: fp < fq ? p : q, short: fp < fq ? q : p, net, c, score: net * c * c });
    }
    const usedC = {};
    car.sort((a, b) => b.score - a.score).filter(x => {
      usedC[x.long.sym] = (usedC[x.long.sym] || 0) + 1; usedC[x.short.sym] = (usedC[x.short.sym] || 0) + 1;
      return usedC[x.long.sym] <= 2 && usedC[x.short.sym] <= 2;
    }).slice(0, 8).forEach(x => mk('carry', [{ sym: x.long.sym, side: 1 }, { sym: x.short.sym, side: -1 }], 'risk', a => {
      if (a.funding < 0.03) return null;
      const be = Math.abs(a.worst) / (a.funding / 365);
      return {
        score: a.funding * a.corr * 10, head: fmt.pct(a.funding) + ' a year',
        thesis: `At today’s rates this pair collects ${fmt.pct(a.funding).replace('+', '')} a year in funding: ${x.short.sym} longs pay ${fmt.upct(Market.fundingAnn(x.short))} and ${x.long.sym} longs ${Market.fundingAnn(x.long) < 0 ? 'receive' : 'pay'} ${fmt.upct(Math.abs(Market.fundingAnn(x.long)))}. The legs move together (${fmt.n(a.corr, 2)}), so price risk is partly hedged.`,
        risk: `Funding resets every hour and can flip. One repeat of the worst day (${fmt.pct(a.worst)}) would erase about ${fmt.n(be, 0)} days of carry.`,
        evidence: [
          ['Net funding, annualised', fmt.pct(a.funding), '4% or more before weighting', a.funding >= 0.04],
          ['30-day correlation', fmt.n(a.corr, 2), '0.50 or more', a.corr >= 0.5],
          ['Carry days to cover the worst day', fmt.n(be, 0) + ' days', 'Under 60 days', be < 60],
          ['Price move over 30 days', fmt.pct(a.perf30), 'Smaller than 5% either way', Math.abs(a.perf30) < 0.05],
        ],
      };
    }));

    /* spikes, faded against the closest liquid relative that did not spike as hard */
    const seen = new Set();
    U.map(m => ({ m, z: Market.moveZ(m) })).filter(x => Math.abs(x.z) >= 2).sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).forEach(({ m, z }) => {
      const h1 = U.filter(q => q !== m && !(Market.moveZ(q) / z > 0.85)).map(q => ({ q, c: Quant.corr(m.sym, q.sym) }))
        .filter(x => x.c > 0.3 && x.c < 0.985).sort((a, b) => b.c - a.c)[0];      // above 0.985 it is the same asset twice
      if (!h1 || seen.size >= 8) return;
      const key = [m.sym, h1.q.sym].sort().join(); if (seen.has(key)) return; seen.add(key);
      const up = z > 0;
      mk('spike', [{ sym: m.sym, side: up ? -1 : 1 }, { sym: h1.q.sym, side: up ? 1 : -1 }], 'risk', a => ({
        score: Math.abs(z), head: fmt.sn(z, 1) + 'σ in 24 hours',
        thesis: `${m.sym} moved ${fmt.pct(m.chg24)} in 24 hours, ${fmt.n(Math.abs(z), 1)} times its normal day. This ${up ? 'fades the jump' : 'buys the drop'} and hedges with ${h1.q.sym}, its closest liquid relative that moved less (correlation ${fmt.n(h1.c, 2)}).`,
        risk: 'Spikes often have a cause. Check the news first, and flip the sides in the builder if you would rather follow the move than fade it.',
        evidence: [
          ['24-hour move', fmt.pct(m.chg24), '2σ or more', true],
          ['Normal daily move', fmt.upct(m.sdDay), '30 days, today excluded', true],
          ['Hedge correlation', fmt.n(h1.c, 2), '0.50 or more', h1.c >= 0.5],
          ['Hedge move, same 24 hours', fmt.pct(h1.q.chg24), 'Smaller than the spike', Math.abs(h1.q.chg24) < Math.abs(m.chg24)],
        ],
      }));
    });

    /* best of each screen first, then the second best of each, and so on */
    const order = { stat: 0, lead: 1, carry: 2, spike: 3 }, rank = {};
    out.sort((a, b) => b.score - a.score).forEach(i => { i.rank = rank[i.type] = (rank[i.type] || 0) + 1; });
    this.list = out.sort((a, b) => a.rank - b.rank || order[a.type] - order[b.type]);
    this.at = Date.now();
    bus.emit('ideas');
  },

  /* One line on the state of the board, written from the data. */
  read() {
    const b = Market.get('BTC'), s = Market.get('SPY');
    const secs = SECTORS.map(x => ({ x, r: mean(Market.list.filter(m => m.sector === x).map(m => Market.chg(m, 7)).filter(ok)) })).filter(x => ok(x.r)).sort((a, c) => c.r - a.r);
    const w = Market.list.map(m => Market.chg(m, 7)).filter(ok), up = w.filter(x => x > 0).length;
    return `BTC is ${fmt.pct(b?.chg24)} on the day and SPY ${fmt.pct(s?.chg24)}. ${up} of ${w.length} markets rose over 7 days. ${secs[0].x.name} held up best at ${fmt.pct(secs[0].r)}; ${secs[secs.length - 1].x.name} fared worst at ${fmt.pct(secs[secs.length - 1].r)}.`;
  },
};
