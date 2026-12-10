/* ════════════════════════════════════════════════════════════════════════
   10. CHARTS   small SVG kit, no dependencies
   Two separate ideas get two separate pairs of colour. Direction: cyan is long,
   blue is short. Outcome: amber is gain, rose is loss. Every pair stays apart
   for the common kinds of colour blindness, and signs always repeat it.
   ════════════════════════════════════════════════════════════════════════ */
const INK = { up: '#ffbe4a', dn: '#ff6b8e', long: '#1fe0ff', short: '#6f7bff', ink: '#e6fbff', mean: '#8f9aff', dim: '#aab2c8', faint: '#7f88a3', line: 'rgba(150,170,255,.08)', line2: 'rgba(150,170,255,.2)', panel: '#0c0c12', band: 'rgba(111,123,255,.07)', gap: 'rgba(255,190,74,.2)' };
/* Up to six legs: long legs step through cyans, short legs through blues. */
const SHADES = { up: ['#1fe0ff', '#8af1ff', '#12a9cc', '#5fe9ff', '#b9f7ff', '#0fc4e6'], dn: ['#6f7bff', '#a6aeff', '#4a55d6', '#8b95ff', '#c3c8ff', '#5b67ec'] };
function legColors(legs) { let u = 0, d = 0; return legs.map(g => g.side > 0 ? SHADES.up[u++ % 6] : SHADES.dn[d++ % 6]); }

/* ── shared tooltip ── */
const Tip = {
  el: null,
  show(x, y, node) {
    const t = this.el ||= document.body.appendChild(h('div', { class: 'tip', role: 'tooltip' }));
    const host = $('dialog[open]') || document.body; if (t.parentNode !== host) host.append(t);
    fill(t, node); t.classList.add('on');
    const r = t.getBoundingClientRect(), pad = 12;
    let l = x + 14, p = y + 16;
    if (l + r.width > innerWidth - pad) l = x - r.width - 14;
    if (p + r.height > innerHeight - pad) p = y - r.height - 12;
    t.style.transform = `translate(${Math.max(pad, l)}px, ${Math.max(pad, p)}px)`;
  },
  hide() { this.el?.classList.remove('on'); },
  rows(title, rows) {
    return [title && h('div', { class: 'tip-t' }, title), rows.map(([label, value, color, tn]) =>
      h('div', { class: 'tip-r' }, h('span', { class: 'tip-k' }, color && h('i', { style: 'background:' + color }), label), h('b', { class: 'num', 'data-tone': tn || null }, value)))];
  },
};
/* data-tip="text" on anything gives it a definition on hover and on focus. */
function bindTips() {
  let on = null;
  const enter = e => { const t = e.target.closest?.('[data-tip]'); if (t === on) return; on = t; if (!t) return Tip.hide(); const r = t.getBoundingClientRect(); Tip.show(r.left - 8, r.bottom - 8, h('div', { class: 'tip-p' }, t.dataset.tip)); };
  document.addEventListener('pointerover', e => { if (e.target.closest?.('[data-tip]') || on) enter(e); });
  document.addEventListener('focusin', e => { if (e.target.matches?.(':focus-visible') && (e.target.closest?.('[data-tip]') || on)) enter(e); });
  document.addEventListener('focusout', () => { if (on) { on = null; Tip.hide(); } });
  addEventListener('scroll', () => { if (on) { on = null; Tip.hide(); } }, true);
}

function niceTicks(lo, hi, n) {
  const span = hi - lo || 1, raw = span / Math.max(1, n), mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(s => s >= raw) || mag * 10;
  const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-6 ? 0 : v);
  return out;
}
const pathOf = (v, X, Y) => { let d = '', pen = false; v.forEach((y, i) => { if (!ok(y)) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(y).toFixed(1); pen = true; }); return d; };

/* ── line chart ──
   set({ x:[time], lines:[{name,color,v,w,dash,area,tag}], bands:[{hi,lo,fill}],
         levels:[{id,v,label,color,drag}], marks:[{i,label}] })
   Right-hand axis, crosshair tooltip on pointer and arrow keys, draggable levels. */
class LineChart {
  constructor(host, o = {}) {
    this.host = host; this.o = { yFmt: v => fmt.n(v, 2), xFmt: fmt.day, right: 62, bottom: 22, top: 10, left: 8, ticks: 5, ...o };
    host.classList.add('chart'); host.tabIndex = 0; host.setAttribute('role', 'img');
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); host.replaceChildren(this.svg);
    this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(host);
    host.addEventListener('pointermove', e => this.move(e));
    host.addEventListener('pointerleave', () => { if (!this.dragging) this.out(); });
    host.addEventListener('blur', () => this.out());
    host.addEventListener('pointerdown', e => this.down(e));
    host.addEventListener('keydown', e => {
      if (!this.d || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); e.stopPropagation();
      const n = this.d.x.length; this.hi = clamp((this.hi ?? n - 1) + (e.key === 'ArrowLeft' ? -1 : 1), 0, n - 1); this.cross(true);
    });
  }
  set(d) { this.d = d; if (d.title) this.host.setAttribute('aria-label', d.title); if (!this.dragging) this.draw(); }
  play() { this.t0 = performance.now(); return this; }                // draw the next render in from the left
  draw() {
    const { host, o, d } = this; if (!d) return;
    const W = host.clientWidth, H = host.clientHeight; if (W < 40 || H < 40) return;
    const n = d.x.length; this.W = W; this.H = H;
    if (n < 2) { this.svg.innerHTML = ''; return; }
    let lo = Infinity, hi = -Infinity; const eat = v => { if (ok(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } };
    d.lines.forEach(l => l.v.forEach(eat)); (d.bands || []).forEach(b => { b.hi.forEach(eat); b.lo.forEach(eat); });
    const core = hi - lo; (d.levels || []).forEach(l => { if (ok(l.v) && l.v < hi + core * 1.2 && l.v > lo - core * 1.2) eat(l.v); });
    (d.include || []).forEach(eat);
    if (!(hi > lo)) { hi = lo + Math.abs(lo || 1) * 0.01; lo -= Math.abs(lo || 1) * 0.01; }
    const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
    const X = this.X = i => o.left + i / (n - 1) * (W - o.left - o.right), Y = this.Y = v => o.top + (hi - v) / (hi - lo) * (H - o.top - o.bottom);
    this.inv = y => hi - (y - o.top) / (H - o.top - o.bottom) * (hi - lo);
    const R = W - o.right; let s = '';
    const ticks = niceTicks(lo, hi, Math.max(2, Math.min(o.ticks, Math.floor(H / 44))));
    const st = ticks[1] - ticks[0], dec = ok(st) ? Math.max(0, -Math.floor(Math.log10(st) + 1e-9) + (/25/.test(st.toPrecision(2)) ? 1 : 0)) : 2, yTick = o.plain ? v => fmt.n(v, dec) : o.yFmt;
    ticks.forEach(t => { const y = Y(t); if (y < o.top - 1 || y > H - o.bottom + 1) return; s += `<line x1="${o.left}" x2="${R}" y1="${y}" y2="${y}" stroke="${d.zero && t === 0 ? INK.line2 : INK.line}"/>@@T${y}|${esc(yTick(t))}@@`; });
    const nx = Math.max(2, Math.floor((R - o.left) / 96)), seen = new Set();
    for (let k = 0; k < nx; k++) { const i = Math.round(k * (n - 1) / (nx - 1)); const lab = o.xFmt(d.x[i], d); if (seen.has(lab)) continue; seen.add(lab); s += `<text x="${X(i)}" y="${H - 6}" class="ax" text-anchor="${k === 0 ? 'start' : k === nx - 1 ? 'end' : 'middle'}">${esc(lab)}</text>`; }
    const age = performance.now() - (this.t0 || 0), live1 = age < 1000 && !reduceMotion(); s += `<g ${live1 ? `class="draw" style="animation-delay:-${Math.round(age)}ms"` : ''}>`;
    (d.bands || []).forEach(b => {
      let up = '', dn = ''; b.hi.forEach((v, i) => { if (ok(v) && ok(b.lo[i])) { up += (up ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); dn = 'L' + X(i).toFixed(1) + ' ' + Y(b.lo[i]).toFixed(1) + dn; } });
      if (up) s += `<path d="${up}${dn}Z" fill="${b.fill}"/>`;
    });
    if (d.gap) { let a = '', b = ''; d.gap.a.forEach((v, i) => { const w = d.gap.b[i]; if (!ok(v) || !ok(w)) return; a += (a ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); b = 'L' + X(i).toFixed(1) + ' ' + Y(w).toFixed(1) + b; }); if (a) s += `<path d="${a}${b}Z" fill="${INK.gap}"/>`; }
    d.lines.forEach(l => {
      const p = pathOf(l.v, X, Y); if (!p) return;
      if (l.area) { const a = l.v.findIndex(ok), z = l.v.length - 1 - [...l.v].reverse().findIndex(ok), base = Y(clamp(l.area === true ? lo : l.area.base, lo, hi)); s += `<path d="${p}L${X(z)} ${base}L${X(a)} ${base}Z" fill="${l.color}" opacity=".12"/>`; }
      if (l.glow) s += `<path d="${p}" fill="none" stroke="${l.glow === true ? l.color : l.glow}" stroke-width="9" opacity=".1" stroke-linejoin="round"/><path d="${p}" fill="none" stroke="${l.glow === true ? l.color : l.glow}" stroke-width="5" opacity=".2" stroke-linejoin="round"/>`;
      s += `<path d="${p}" fill="none" stroke="${l.color}" stroke-width="${l.w || 2}" stroke-linejoin="round" stroke-linecap="round" ${l.dash ? `stroke-dasharray="${l.dash}"` : ''} ${l.o ? `opacity="${l.o}"` : ''}/>`;
    });
    s += '</g>';
    (d.marks || []).forEach(m => { const x = X(m.i); s += `<line x1="${x}" x2="${x}" y1="${o.top}" y2="${H - o.bottom}" stroke="${INK.line2}"/><text x="${x + 5}" y="${o.top + 9}" class="ax">${esc(m.label)}</text>`; });
    /* axis tags, nudged apart so they never sit on top of each other */
    const tags = []; let ping = null;
    d.lines.forEach(l => { if (!l.tag) return; const i = l.v.length - 1 - [...l.v].reverse().findIndex(ok), y = Y(l.v[i]); tags.push({ y, t: typeof l.tag === 'string' ? l.tag : o.yFmt(l.v[i]), c: l.color, solid: l.solid !== false }); if (!ping || l.glow) ping = [X(i), y, l.color, l.v[i]]; s += `<circle cx="${X(i)}" cy="${y}" r="4" fill="${l.color}" stroke="${INK.panel}" stroke-width="2"/>`; });
    (d.levels || []).forEach(l => { if (!ok(l.v)) return; const y = Y(l.v); if (y < o.top - 2 || y > H - o.bottom + 2) return; s += `<line x1="${o.left}" x2="${R}" y1="${y}" y2="${y}" stroke="${l.color}" stroke-width="1" stroke-dasharray="5 4"/><text x="${o.left + 4}" y="${y - 5}" class="lv" fill="${INK.dim}">${esc(l.label)}</text>`; if (l.drag) s += `<rect x="${o.left}" y="${y - 7}" width="${R - o.left}" height="14" fill="transparent" class="grab" data-level="${l.id}"/>`; tags.push({ y, t: o.yFmt(l.v), c: l.color, solid: false }); });
    tags.sort((a, b) => a.y - b.y); tags.forEach((t, i) => { t.ty = i ? Math.max(t.y, tags[i - 1].ty + 19) : t.y; });
    const over = tags.length ? tags[tags.length - 1].ty - (H - o.bottom - 2) : 0; if (over > 0) for (let i = tags.length - 1; i >= 0; i--) tags[i].ty = Math.min(tags[i].ty, (i === tags.length - 1 ? H - o.bottom - 2 : tags[i + 1].ty - 19));
    s = s.replace(/@@T([-\d.e]+)\|(.*?)@@/g, (_, y, t) => tags.some(q => Math.abs(q.ty - y) < 15) ? '' : `<text x="${R + 8}" y="${+y + 4}" class="ax">${t}</text>`);   // no axis label under a tag
    tags.forEach(t => { s += `<g transform="translate(${R + 3},${t.ty})"><rect x="0" y="-9" width="${o.right - 5}" height="18" rx="5" fill="${t.solid ? t.c : INK.panel}" stroke="${t.c}"/><text x="5" y="4" class="tag" fill="${t.solid ? '#07070a' : INK.ink}">${esc(t.t)}</text></g>`; });
    this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`); this.svg.setAttribute('width', W); this.svg.setAttribute('height', H);
    this.svg.innerHTML = s + '<g class="cross"></g>'; if (ping && !d.still) this.beat(ping);
    if (this.hi != null) this.cross(false);
  }
  /* The pulse on the latest value is an HTML element, so it never repaints the chart. */
  beat([x, y, c, v]) {
    if (v === this.bv || reduceMotion()) return; this.bv = v; const p = this.dot ||= this.host.appendChild(h('i', { class: 'ping' })); p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.background = c;
    p.animate({ transform: ['translate(-50%,-50%) scale(1)', 'translate(-50%,-50%) scale(3.8)'], opacity: [0.6, 0] }, { duration: 900, easing: 'ease-out' });
  }
  move(e) {
    if (!this.d || !this.X) return; const r = this.host.getBoundingClientRect(), x = e.clientX - r.left, n = this.d.x.length, o = this.o;
    this.mx = e.clientX; this.my = e.clientY;
    if (this.dragging) return;
    this.hi = clamp(Math.round((x - o.left) / (this.W - o.left - o.right) * (n - 1)), 0, n - 1); this.cross(true);
  }
  cross(tip) {
    const g = $('.cross', this.svg); if (!g) return; const i = Math.min(this.hi, this.d.x.length - 1), x = this.X(i); let s = `<line x1="${x}" x2="${x}" y1="${this.o.top}" y2="${this.H - this.o.bottom}" stroke="${INK.faint}" opacity=".6"/>`;
    this.d.lines.forEach(l => { if (ok(l.v[i]) && !l.quiet) s += `<circle cx="${x}" cy="${this.Y(l.v[i])}" r="3.5" fill="${l.color}" stroke="${INK.panel}" stroke-width="2"/>`; });
    g.innerHTML = s;
    if (!tip) return;
    const rows = this.o.tip ? this.o.tip(i, this.d) : this.d.lines.filter(l => ok(l.v[i])).map(l => [l.name, this.o.yFmt(l.v[i]), l.color]);
    const r = this.host.getBoundingClientRect(), mx = document.activeElement === this.host && this.mx == null ? r.left + x : this.mx ?? r.left + x, my = this.my ?? r.top + 30;
    Tip.show(mx, my, Tip.rows((this.o.tipTitle || this.o.xFmt)(this.d.x[i], this.d), rows));
  }
  out() { this.hi = null; this.mx = this.my = null; const g = $('.cross', this.svg); if (g) g.innerHTML = ''; Tip.hide(); }
  down(e) {
    const id = e.target.dataset?.level; if (!id) return; e.preventDefault(); this.out(); this.dragging = true; this.host.setPointerCapture(e.pointerId);
    const lev = this.d.levels.find(l => l.id === id);
    const mv = ev => { const r = this.host.getBoundingClientRect(); lev.v = this.inv(clamp(ev.clientY - r.top, this.o.top, this.H - this.o.bottom)); this.draw(); this.o.onDrag?.(id, lev.v, false); };
    const up = () => { this.host.removeEventListener('pointermove', mv); this.host.removeEventListener('pointerup', up); this.host.removeEventListener('pointercancel', up); this.dragging = false; this.o.onDrag?.(id, lev.v, true); };
    this.host.addEventListener('pointermove', mv); this.host.addEventListener('pointerup', up); this.host.addEventListener('pointercancel', up);
  }
  destroy() { this.ro.disconnect(); }
}

function spark(v, w = 96, h0 = 26, opt = {}) {
  const a = v.filter(ok), box = h('span', { class: 'spark', 'aria-hidden': 'true', style: `width:${w}px;height:${h0}px` }); if (a.length < 2) return box;
  const lo = Math.min(...a), hi = Math.max(...a), X = i => 2 + i / (a.length - 1) * (w - 7), Y = y => 3 + (hi - y) / (hi - lo || 1) * (h0 - 6);
  const c = opt.color || (a[a.length - 1] >= a[0] ? INK.up : INK.dn), p = pathOf(a, X, Y);
  const gid = opt.fill ? `<path d="${p}L${X(a.length - 1)} ${h0}L${X(0)} ${h0}Z" fill="${c}" opacity=".1"/>` : '';
  const base = opt.base != null && opt.base >= lo && opt.base <= hi ? `<line x1="0" x2="${w}" y1="${Y(opt.base)}" y2="${Y(opt.base)}" stroke="${INK.line2}"/>` : '';
  box.innerHTML = `<svg width="${w}" height="${h0}">${base}${gid}<path d="${p}" fill="none" stroke="${opt.quiet ? INK.faint : c}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="${X(a.length - 1)}" cy="${Y(a[a.length - 1])}" r="2.2" fill="${c}"/></svg>`;
  return box;
}

/* ── diverging scale for correlation, −1 rose to +1 cyan through neutral ── */
function divColor(v) {
  if (!ok(v)) return '#12121a';
  const mid = [22, 23, 34], end = v > 0 ? [8, 128, 158] : [196, 62, 102], t = Math.abs(clamp(v, -1, 1)) ** 1.15;
  return `rgb(${mid.map((m, i) => Math.round(m + (end[i] - m) * t)).join(',')})`;
}


/* ════════════════════════════════════════════════════════════════════════
   11. THE LENS   the product's signature
   Twelve blades are shared between the legs by weight, cyan for long and blue
   for short. The opening widens as the ratio leaves its 30-day mean: almost shut
   at 0σ, wide open at 3σ. What comes through the gap is amber light, because the
   gap is what you trade.
   ════════════════════════════════════════════════════════════════════════ */
function bladeColors(legs, n = 12) {
  if (!legs.length) return Array(n).fill('#39405e');
  const col = legColors(legs), list = legs.map((g, i) => ({ w: g.w ?? g.tw, c: col[i], s: g.side })).sort((a, b) => b.s - a.s), t = sum(list.map(x => x.w)) || 1;
  const raw = list.map(x => Math.max(1, x.w / t * n)), fl = raw.map(Math.floor); let left = n - sum(fl);
  const ord = raw.map((r, i) => [r - fl[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0; k = (k + 1) % ord.length) { fl[ord[k][1]]++; left--; }
  while (left < 0) { fl[fl.indexOf(Math.max(...fl))]--; left++; }
  return list.flatMap((x, i) => Array(fl[i]).fill(x.c));
}
const openingOf = z => ok(z) ? clamp(Math.abs(z) / 3, 0, 1) : 0;
/* Blade outlines for an iris of radius R open to radius r. Used by the small SVG dials and the intro. */
function irisPaths(R, r, n, ph) {
  const P = i => { const a = ph + i * 2 * Math.PI / n; return [r * Math.cos(a), r * Math.sin(a)]; };
  const Q = i => { const [x, y] = P(i), [u, v] = P(i + 1), L = Math.hypot(u - x, v - y) || 1, ax = (u - x) / L, ay = (v - y) / L, b = x * ax + y * ay, t = -b + Math.sqrt(Math.max(0, b * b - (x * x + y * y) + R * R)); return [x + ax * t, y + ay * t]; };
  return Array.from({ length: n }, (_, i) => { const a = P(i + 1), b = Q(i), c = Q(i + 1), f = v => v.map(q => q.toFixed(2)); return { d: `M${f(a)}L${f(b)}A${R} ${R} 0 0 1 ${f(c)}Z`, tip: a, end: b }; });
}
function miniIris(legs, z, size = 34) {
  const o = openingOf(z), R = size / 2 - 1, col = bladeColors(legs), el = h('span', { class: 'mini', style: `width:${size}px;height:${size}px`, 'aria-hidden': 'true' }), r = R * (0.1 + 0.52 * o);
  el.innerHTML = `<svg viewBox="${-size / 2} ${-size / 2} ${size} ${size}" width="${size}" height="${size}"><circle r="${(r * 1.5).toFixed(1)}" fill="url(#amberCore)" opacity="${(0.35 + 0.65 * o).toFixed(2)}"/>${irisPaths(R, r, 12, -Math.PI / 2 + (1 - o) * 0.9).map((b, i) => `<path d="${b.d}" fill="${col[i]}" fill-opacity="${i % 2 ? 0.5 : 0.8}" stroke="#0a0a10" stroke-width="1"/>`).join('')}</svg>`;
  return el;
}

const LENS_GLSL = `precision highp float;uniform vec2 uRes;uniform float uOpen,uT,uFlash,uLive;uniform vec3 uC[12];
const float TAU=6.2831853,R=.76,RB=1.02;
void main(){
  vec2 p=(gl_FragCoord.xy*2.-uRes)/uRes.y;float rr=length(p),px=2./uRes.y,ap=mix(.045,.43,uOpen),rot=.35+(1.-uOpen)*1.1;
  vec3 amber=vec3(1.,.71,.25),col=vec3(0.),tint=vec3(.12,.2,.4);float cov=0.,inner=1e3,wsum=0.;
  for(int i=0;i<12;i++){
    float a=rot+float(i)*TAU/12.,b=a+TAU/12.;vec2 n=vec2(cos(a),sin(a)),m=vec2(cos(b),sin(b)),c=-n*(RB-ap),e=-m*(RB-ap);
    float d=length(p-c)-RB,dn=length(p-e)-RB;inner=min(inner,-d);
    float w=exp(-5.*acos(clamp(dot(normalize(p+1e-5),n),-1.,1.)));tint+=uC[i]*w;wsum+=w;
    float on=smoothstep(-px,px,d)*(1.-smoothstep(-px,px,dn));if(on<=0.)continue;
    vec2 q=normalize(p-c);float sw=atan(q.y,q.x)-a;
    float steel=.5+.5*cos(sw*9.+a*2.+uT*.18),sp=pow(max(0.,cos(sw*2.4-.5+.25*sin(uT*.35+a))),18.);
    float shade=smoothstep(0.,.2,-dn),edge=max(d,0.);
    vec3 k=uC[i],v=mix(vec3(.018,.021,.04),vec3(.075,.085,.15),steel)*(.3+.7*shade);
    v+=k*(.085+.24*sp)*shade;v+=k*exp(-edge*70.)*1.35;v+=k*exp(-edge*11.)*.26;
    v+=mix(k,vec3(1.),.35)*exp(dn*120.)*.35;
    v+=amber*exp(-edge*9.)*(1.-exp(-edge*38.))*(.04+.3*uOpen)*uLive;
    col=mix(col,v,on);cov=max(cov,on);
  }
  tint/=max(wsum,.001);
  if(cov<1.){
    float g=exp(-rr*rr/(.03+ap*ap*.8)),ang=atan(p.y,p.x),ray=sin(ang*3.+uT*.35)*sin(ang*7.-uT*.22);
    vec3 l=mix(vec3(.62,.27,.04),amber,g)*(.62+.5*g)+vec3(1.,.9,.7)*pow(g,3.2)*.55+amber*ray*.05*(1.-g);
    l*=(.55+.6*uOpen)*(1.+.035*sin(uT*1.7));l=mix(vec3(.05,.06,.1),l,uLive);l*=.45+.55*smoothstep(0.,.05,inner);
    col=mix(l,col,cov);
  }
  float in1=1.-smoothstep(R-px,R+px,rr);col*=1.-.55*smoothstep(R-.16,R,rr);
  float ring=smoothstep(R-.012,R,rr)*(1.-smoothstep(R+.03,R+.034,rr));
  vec3 rim=mix(vec3(.10,.115,.19),tint*.75,.28+.3*pow(max(0.,dot(normalize(p+1e-5),normalize(vec2(-.5,.8)))),3.));
  float halo=exp(-max(0.,rr-R)*9.5)*(1.-in1)*(1.-smoothstep(.84,1.,rr));
  vec3 outc=tint*halo*.34+amber*halo*uOpen*.22*uLive;
  col=col*in1+rim*ring+outc;float al=max(in1,max(ring,halo*.5));
  col+=(vec3(1.,.86,.6)*exp(-rr*rr*3.)*1.6+amber*halo)*uFlash;al=max(al,uFlash*exp(-rr*rr*2.2)*(1.-smoothstep(.8,1.,rr)));
  float m=max(col.r,max(col.g,col.b));if(m>1.)col=mix(col/m,vec3(1.),min(.85,(m-1.)*.42));
  gl_FragColor=vec4(col*al,al);
}`;

class Lens {
  constructor(size = 236) {
    this.size = size; this.open = 0; this.to = 0; this.flash = 0; this.cols = bladeColors([]); this.on = 0;
    this.cv = h('canvas', { 'aria-hidden': 'true' });
    const ticks = []; for (let z = -3; z <= 3.01; z += 0.5) { const a = (z / 3 * 120 - 90) * Math.PI / 180, big = Number.isInteger(z), p = r => `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`; ticks.push(`<path d="M${p(99)}L${p(big ? 106 : 103)}" class="${big ? 'b' : ''}"/>`); if (big) { const q = p(113).split(' '); ticks.push(`<text x="${q[0]}" y="${+q[1] + 3.4}">${Math.abs(z)}</text>`); } }
    this.ring = h('div', { class: 'lens-s' }); this.ring.innerHTML = `<svg viewBox="-120 -120 240 240">${ticks.join('')}<g class="needle"><path d="M0 -97L4 -106L-4 -106Z"/></g></svg>`; this.needle = $('.needle', this.ring);
    this.el = h('div', { class: 'lens', style: `--s:${size}px`, role: 'img' }, this.cv, this.ring);
    if (!this.gl()) { this.cv.remove(); this.soft = h('div', { class: 'lens-f' }); this.el.prepend(this.soft); }
  }
  gl() {
    const g = this.g = this.cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' }); if (!g) return false;
    const mk = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) { console.warn(g.getShaderInfoLog(o)); return null; } return o; };
    const v = mk(g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'), f = mk(g.FRAGMENT_SHADER, LENS_GLSL); if (!v || !f) return false;
    const p = g.createProgram(); g.attachShader(p, v); g.attachShader(p, f); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return false; g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'a'); g.vertexAttribPointer(g.getAttribLocation(p, 'a'), 2, g.FLOAT, false, 0, 0);
    this.u = Object.fromEntries(['uRes', 'uOpen', 'uT', 'uFlash', 'uLive', 'uC'].map(n => [n, g.getUniformLocation(p, n)]));
    this.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (this.dead) return; cancelAnimationFrame(this.raf); this.raf = 0; this.g = null; this.cv.remove(); this.soft = h('div', { class: 'lens-f' }); this.el.prepend(this.soft); this.run(); });
    return true;
  }
  set(legs, z) {
    this.legs = legs; this.z = z; this.on = legs.length ? 1 : 0; this.cols = bladeColors(legs); this.to = openingOf(z);
    this.el.setAttribute('aria-label', ok(z) ? `The ratio is ${fmt.sn(z, 1)} standard deviations from its 30-day mean` : 'No basket yet'); this.needle.style.transform = `rotate(${clamp(ok(z) ? z : 0, -3, 3) / 3 * 120}deg)`; this.ring.classList.toggle('on', ok(z));
    this.run();
  }
  fire() { if (!reduceMotion()) { this.shot = performance.now(); this.run(); } }
  run() { if (this.raf) return; this.last = performance.now(); const loop = t => { this.raf = 0; if (!this.el.isConnected && this.was) return; this.was = this.el.isConnected; const calm = !this.shot && Math.abs(this.to - this.open) < .002; if (!calm || t - this.last > 30) this.draw(t); if (!reduceMotion() || Math.abs(this.to - this.open) > .002) this.raf = requestAnimationFrame(loop); }; this.raf = requestAnimationFrame(loop); }
  draw(t) {
    const dt = clamp(t - (this.last || t), 0, 50); this.last = t; let target = this.to, flash = 0;
    if (this.shot) { const k = t - this.shot; if (k < 130) target = -.1; else if (k < 560) flash = Math.max(0, 1 - (k - 130) / 420); else this.shot = 0; }          // shutter: snap shut, flash, reopen
    this.open = reduceMotion() ? target : this.open + (target - this.open) * (1 - Math.exp(-dt / (this.shot && t - this.shot < 130 ? 26 : 150)));
    const g = this.g; if (!g) { if (this.soft && Math.abs((this.drawn ?? -1) - this.open) > .01) { this.drawn = this.open; const S = this.size, R = S * .38, r = R * (.06 + .5 * clamp(this.open, 0, 1)); this.soft.innerHTML = `<svg viewBox="${-S / 2} ${-S / 2} ${S} ${S}"><circle r="${r * 1.5}" fill="url(#amberCore)"/>${irisPaths(R, r, 12, .35).map((b, i) => `<path d="${b.d}" fill="${this.cols[i]}" fill-opacity="${i % 2 ? .35 : .55}" stroke="#07070a" stroke-width="2"/>`).join('')}</svg>`; } return; }
    const px = Math.round(this.size * Math.min(2, devicePixelRatio || 1)); if (this.cv.width !== px) { this.cv.width = this.cv.height = px; g.viewport(0, 0, px, px); }
    const c = new Float32Array(36); this.cols.forEach((h0, i) => { const v = parseInt(h0.slice(1), 16); c[i * 3] = (v >> 16) / 255; c[i * 3 + 1] = (v >> 8 & 255) / 255; c[i * 3 + 2] = (v & 255) / 255; });
    g.uniform2f(this.u.uRes, px, px); g.uniform1f(this.u.uOpen, clamp(this.open, 0, 1)); g.uniform1f(this.u.uT, reduceMotion() ? 2 : t / 1000 % 6283); g.uniform1f(this.u.uFlash, flash); g.uniform1f(this.u.uLive, this.on); g.uniform3fv(this.u.uC, c); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLES, 0, 3);
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.raf = 1; this.g?.getExtension('WEBGL_lose_context')?.loseContext?.(); this.g = null; }
}

/* ── opening sequence ── the app is revealed through a full-screen iris, once per visit */
function intro() {
  let seen; try { seen = sessionStorage.getItem('ap.in'); sessionStorage.setItem('ap.in', '1'); } catch { /* fine */ }
  if (seen || reduceMotion() || document.hidden) return;
  const cv = h('canvas', { id: 'intro', 'aria-hidden': 'true' }), W = innerWidth, H = innerHeight, g = cv.getContext('2d'); if (!g) return; cv.width = W; cv.height = H; document.body.append(cv);
  const R = Math.hypot(W, H) / 2 + 60, T = 1250, t0 = performance.now();
  const frame = t => {
    const k = clamp((t - t0) / T, 0, 1), e = k < .28 ? .018 * Math.sin(k / .28 * Math.PI / 2) : .018 + .982 * ((k - .28) / .72) ** 2.6, r = 4 + e * R * 1.08;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.translate(W / 2, H / 2);
    irisPaths(R, r, 9, -1.2 + e * 1.1).forEach((b, i) => {
      const p = new Path2D(b.d), a = Math.atan2(b.end[1], b.end[0]), s = g.createLinearGradient(b.tip[0], b.tip[1], b.end[0], b.end[1]), l = .5 + .5 * Math.cos(a * 2 - .6); s.addColorStop(0, `rgb(${16 + 16 * l},${18 + 20 * l},${32 + 34 * l})`); s.addColorStop(1, '#07070a'); g.fillStyle = s; g.fill(p);
      const q = g.createLinearGradient(b.tip[0], b.tip[1], b.end[0], b.end[1]), c = i % 2 ? '111,123,255' : '31,224,255'; q.addColorStop(0, 'rgba(255,200,110,.95)'); q.addColorStop(.12, `rgba(${c},.85)`); q.addColorStop(.75, `rgba(${c},0)`); g.strokeStyle = q; g.lineWidth = 1.6; g.beginPath(); g.moveTo(...b.tip); g.lineTo(...b.end); g.stroke();
    });
    if (k < .5) { const z = g.createRadialGradient(0, 0, 0, 0, 0, 260); z.addColorStop(0, `rgba(255,196,96,${.5 * (1 - k * 2)})`); z.addColorStop(1, 'rgba(255,180,80,0)'); g.fillStyle = z; g.fillRect(-260, -260, 520, 520); }
    if (k < 1) requestAnimationFrame(frame); else cv.remove();
  };
  requestAnimationFrame(frame); setTimeout(() => cv.remove(), T + 1500);
}

/* ── drawings for empty screens ── an optical bench, a shut lens and a viewfinder */
function art(kind) {
  const el = h('div', { class: 'art art-' + kind, 'aria-hidden': 'true' });
  if (kind === 'bench') el.innerHTML = `<svg viewBox="0 0 320 150" width="320" height="150"><defs><linearGradient id="beam" x1="0" x2="1"><stop offset="0" stop-color="#ffbe4a" stop-opacity="0"/><stop offset=".25" stop-color="#ffbe4a" stop-opacity=".34"/><stop offset="1" stop-color="#ffbe4a" stop-opacity=".6"/></linearGradient><linearGradient id="glA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1fe0ff" stop-opacity=".5"/><stop offset="1" stop-color="#1fe0ff" stop-opacity=".06"/></linearGradient><linearGradient id="glB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8f9aff" stop-opacity=".5"/><stop offset="1" stop-color="#6f7bff" stop-opacity=".06"/></linearGradient></defs><path class="bm" d="M0 45L86 45L168 58L272 75L168 92L86 105L0 105Z" fill="url(#beam)"/><path d="M86 20Q108 75 86 130Q64 75 86 20Z" fill="url(#glA)" stroke="#1fe0ff"/><path d="M160 34Q168 75 160 116L178 116Q170 75 178 34Z" fill="url(#glB)" stroke="#8f9aff"/><circle cx="272" cy="75" r="22" fill="url(#amberCore)" class="spot"/><circle cx="272" cy="75" r="3.5" fill="#fff3d8"/><path d="M10 138H310" stroke="rgba(150,170,255,.2)"/><path d="M86 134v8M169 134v8M272 134v8" stroke="#7f88a3"/></svg>`;
  else if (kind === 'finder') el.innerHTML = `<svg viewBox="0 0 200 130" width="200" height="130"><g fill="none" stroke="#1fe0ff" stroke-width="1.6" stroke-linecap="round" class="fr"><path d="M20 38V18H42M158 18H180V38M180 92V112H158M42 112H20V92"/></g><g fill="none" stroke="#7f88a3" class="cr"><circle cx="100" cy="65" r="17"/><path d="M100 40v12M100 78v12M75 65h12M113 65h12"/></g></svg>`;
  else { el.append(miniIris([{ side: 1, w: .5 }, { side: -1, w: .5 }], 0.25, 112)); }
  return el;
}
