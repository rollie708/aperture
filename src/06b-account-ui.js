/* ════════════════════════════════════════════════════════════════════════
   13. CONNECT WINDOW AND ACCOUNT PANEL
   ════════════════════════════════════════════════════════════════════════ */
/* The wallet's own icon when it gave us one, its published file otherwise, and an
   initial if neither will load. */
function walletLogo(w, size = 36) {
  const known = WALLETS.find(x => x.id === (w.walletId || w.id)), src = w.icon || (known?.logo ? CONFIG.logos + known.logo : null), name = w.wallet || w.name || 'Wallet';
  const box = h('span', { class: 'wlogo', style: `--w:${size}px` }), letter = () => fill(box, h('span', { class: 'mono' }, name[0]));
  if (w.walletId === 'demo' || w.id === 'demo') { box.append(miniIris([{ side: 1, w: .5 }, { side: -1, w: .5 }], 1.6, size)); return box; }
  if (!src) { letter(); return box; }
  const im = h('img', { src, width: size, height: size, alt: '', decoding: 'async', referrerpolicy: 'no-referrer' }); im.addEventListener('error', letter, { once: true }); box.append(im); return box;
}

let cx = null;
/* The connect window: a grid of wallets with the installed ones first, and a short note on
   what a wallet is. Choosing a wallet turns the window into that wallet's steps, and the
   back arrow returns to the grid. With `next`, the account panel opens once connected. */
function openConnect({ next = false } = {}) {
  if (cx) return;
  const framed = (() => { try { return window.self !== window.top; } catch { return true; } })(), local = location.protocol === 'file:', web = /^https?:$/.test(location.protocol), phone = onPhone();
  const url = () => location.href.split('#')[0], WC = WALLETS.find(x => x.id === 'walletconnect'), DEMO = { id: 'demo', name: 'Demo wallet' };
  const cap = h('p', { class: 'cx-cap', 'aria-live': 'polite' }), grid = h('div', { class: 'wg enter', role: 'group', 'aria-label': 'Wallets' }), stage = h('div', { class: 'cx-s' }), off = [];
  const what = h('section', { class: 'cx-what' }, h('h3', null, 'What is a wallet?'), h('p', null, 'An app that holds the keys to your crypto. Here it is also your sign-in: connecting shares only your address, and nothing moves unless you approve it in the wallet.'),
    h('div', { class: 'acts' }, btn('Get a wallet', () => getAll(), 'out'), linkBtn(['Learn more', icon('out', 14)], 'https://ethereum.org/en/wallets/', 'out')));
  const home = h('div', { class: 'cx-home' }, cap, grid, what);
  let run = 0, hint, drawn = '', lastStep = '', queued = 0;
  const m = modal('Connect a Wallet', h('div', { class: 'cx' }, home, stage), { cls: 'connect', onclose: () => { run++; clearTimeout(hint); cancelAnimationFrame(queued); off.forEach(f => f()); cx = null; } }); cx = m;
  const backB = iconBtn('back', 'All wallets', () => toHome(true), 'cx-back'); backB.hidden = true; $('.dlg-h', m.el).prepend(backB);
  off.push(bus.on('wallets', () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; drawGrid(); }); }));

  /* ── the grid ── */
  const note = w => w.ready ? [h('i', { class: 'dot live' }), 'Detected'] : w.id === 'demo' ? 'Paper only' : w.id === 'walletconnect' ? (phone ? 'Any wallet app' : 'Scan a code') : phone && w.open && web ? 'Open app' : '';
  function drawGrid() {
    const inst = Wallet.installed().map(w => ({ ...w, ready: true })), all = [...inst, ...Wallet.missing(inst), DEMO], key = all.map(w => w.id + (w.ready ? '+' : '') + w.name).join('|');
    if (key === drawn) return; drawn = key; const had = grid.contains(document.activeElement) && document.activeElement.dataset.w;
    fill(grid, all.map((w, i) => h('button', { type: 'button', class: 'wtile' + (w.ready ? ' ready' : ''), 'data-w': w.id, style: `--i:${i}`, onclick: () => w.id === 'demo' ? demo() : pick(w) }, walletLogo(w, 60), h('b', null, w.name), h('span', { class: 'wn' }, note(w)))));
    if (had) $$('.wtile', grid).find(b => b.dataset.w === had)?.focus();
    const n = inst.length, blind = !n && (local || framed);
    fill(cap, n ? [h('i', { class: 'dot live' }), `${n === 1 ? 'One wallet' : n + ' wallets'} found in this browser`]
      : blind ? [icon('warn', 14), h('span', null, local ? 'Opened from a file, so browser wallets cannot see this page. ' : 'Shown inside a preview, so browser wallets cannot see this page. ', h('button', { type: 'button', class: 'lnk', onclick: () => blocked() }, 'How to fix'))]
      : phone ? 'Tap a wallet to open Aperture inside its app.' : 'No wallet found in this browser. Pick one to install, or scan a code with your phone.');
    cap.classList.toggle('warn', blind);
  }
  grid.addEventListener('keydown', e => {
    const t = $$('.wtile', grid), i = t.indexOf(document.activeElement); if (i < 0) return;
    const cols = t.filter(b => b.offsetTop === t[0].offsetTop).length, j = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols, Home: 0, End: t.length - 1 }[e.key];
    if (j == null) return; e.preventDefault(); t[Math.max(0, Math.min(t.length - 1, j))].focus();
  });

  /* ── one wallet's steps ── */
  const show = (...k) => { clearTimeout(hint); lastStep = ''; if (!m.el.classList.contains('flow')) stage.style.minHeight = Math.min(home.offsetHeight, innerHeight * .78) + 'px'; m.el.classList.add('flow'); backB.hidden = false; fill(stage, h('div', { class: 'cx-v' }, k)); };
  function toHome(focus) { run++; clearTimeout(hint); lastStep = ''; m.el.classList.remove('flow'); backB.hidden = true; fill(stage); grid.classList.remove('enter'); drawn = ''; drawGrid(); if (focus) $('.wtile', grid)?.focus(); }
  const ring = (w, st = '') => { const el = h('div', { class: 'ring ' + st }); el.innerHTML = `<svg viewBox="-70 -70 140 140">${irisPaths(66, 43, 12, 0).map((b, i) => `<path d="${b.d}" style="--d:${i}" fill="${i < 6 ? INK.long : INK.short}"/>`).join('')}</svg>`; el.append(walletLogo(w, 58)); return el; };
  const PROG = { wallet: [['approve', 'Share your address'], ['network', 'Switch to Robinhood Chain']], wc: [['load', 'Open a private channel'], ['qr', 'Approve in your wallet'], ['network', 'Switch to Robinhood Chain']] };
  const prog = (kind, at) => { const L = PROG[kind], j = L.findIndex(x => x[0] === at); return h('ol', { class: 'prog' }, L.map(([, t], i) => { const st = i < j ? 'done' : i === j ? 'now' : ''; return h('li', { class: st, 'aria-current': st === 'now' ? 'step' : null }, h('i', null, st === 'done' ? icon('ok', 12) : i + 1), t); })); };
  const tell = why => /declined/.test(why) ? toast('Connection declined', why, 'warn') : toast('Not connected', why, 'bad');

  function steps(w, step, wc) {
    if (lastStep === w.id + step) return;
    const T = { approve: [`Approve in ${w.name}`, 'Your wallet is asking to share your address with this page.'], load: ['Starting WalletConnect', 'Setting up a private channel to your phone.'], network: ['Switch to Robinhood Chain', `${w.name} will ask to change network. If the chain is new to it, it will ask to add it first.`] }[step];
    show(ring(w, 'work'), h('h3', null, T[0]), h('p', null, T[1]), prog(wc ? 'wc' : 'wallet', step), h('p', { class: 'fine nudge', hidden: true })); lastStep = w.id + step;
    hint = setTimeout(() => { const n = $('.nudge', stage); if (n) { n.hidden = false; n.textContent = step === 'load' ? 'Still waiting for WalletConnect to answer.' : phone ? `Nothing opened? Switch to the ${w.name} app. The request may be waiting there.` : `Nothing opened? Click the ${w.name} icon in your browser toolbar. The request may be waiting there.`; } }, 7000);
  }
  function blocked() {
    const cmd = 'python3 -m http.server 8080';
    show(art('finder'), h('h3', null, framed ? 'Wallets cannot reach a preview' : 'Wallets cannot reach a local file'), h('p', null, framed ? 'This page is running inside another app’s frame, and browser wallets stay out of those. Open it in its own browser tab from a web address.' : 'Browser wallets only talk to pages that come from a web address, and this one was opened from your disk.'),
      h('ol', { class: 'fix' }, h('li', null, h('b', null, 'Put it online. '), 'Upload the file to any static host, or drag it onto ', h('a', { class: 'lnk', href: 'https://app.netlify.com/drop', target: '_blank', rel: 'noopener noreferrer' }, 'Netlify Drop'), '.'), h('li', null, h('b', null, 'Or run it locally. '), 'In its folder, run this and open http://localhost:8080', h('button', { type: 'button', class: 'cmd', onclick: () => copy(cmd, 'Command copied') }, h('code', null, cmd), icon('copy', 14)))), h('p', { class: 'fine' }, 'The demo wallet works right here.'));
  }
  function getIt(w) {
    const app = phone && w.open && web;
    show(ring(w, 'still'), h('h3', null, app ? `Open ${w.name}` : phone ? `Get ${w.name}` : `${w.name} is not installed`),
      h('p', null, app ? `This opens Aperture inside the ${w.name} app, where it can connect.` : local || framed ? 'It may be installed but unable to see this page. Open Aperture from a web address to find out.' : phone ? 'Install it, then open Aperture from the browser inside the app.' : 'Install it, then reload this page and it will show up first.'),
      h('div', { class: 'col' }, app ? linkBtn(`Open in ${w.name}`, w.open(url()), 'pri full') : linkBtn([`Get ${w.name}`, icon('out', 14)], w.get, 'pri full'), w.wc ? btn([icon('phone', 15), phone ? 'Connect with WalletConnect' : 'Use it on your phone'], () => pick(WC, w), 'full') : null, phone ? null : btn('I have installed it, reload', () => location.reload(), 'full ghost')));
    if (!phone && !local && !framed) toast(`${w.name} is not installed`, 'Install it and reload, or connect from your phone.', 'warn');
  }
  function none() {
    if (local || framed) return blocked();
    const gen = WALLETS.find(x => x.id === 'injected');
    if (phone) return show(ring(gen, 'still'), h('h3', null, 'No wallet in this browser'), h('p', null, 'On a phone, wallets live in their own apps. Open Aperture inside one of them.'), h('div', { class: 'col' }, WALLETS.filter(x => x.open).map(x => h('a', { class: 'btn full app', href: x.open(url()), target: '_blank', rel: 'noopener noreferrer' }, walletLogo(x, 22), 'Open in ' + x.name))));
    show(ring(gen, 'still'), h('h3', null, 'No browser wallet found'), h('p', null, 'Install a wallet extension, then reload this page. Or scan a code with a wallet on your phone.'), h('div', { class: 'col' }, btn('See wallets to install', () => getAll(), 'pri full'), btn([icon('phone', 15), 'Scan with your phone'], () => pick(WC), 'full'), btn('I have installed one, reload', () => location.reload(), 'full ghost')));
    toast('No browser wallet found', 'Install one and reload, or connect from your phone.', 'warn');
  }
  function getAll() {
    show(h('h3', null, 'Get a wallet'), h('p', null, phone ? 'Install one, then open Aperture from the browser inside it.' : 'Install one, then reload this page. It will show up at the top of the list.'),
      h('ul', { class: 'gl' }, WALLETS.filter(x => x.get).map(x => h('li', null, walletLogo(x, 38), h('b', null, x.name), linkBtn(['Get', icon('out', 13)], x.get, 'sm')))));
  }
  function fail(w, text, again) { show(ring(w, 'fail'), h('h3', null, 'Not connected'), h('p', { role: 'alert' }, text), h('div', { class: 'col' }, btn('Try again', again, 'pri full'), btn('Choose another wallet', () => toHome(true), 'full ghost'))); }
  function stay(w, text) {
    show(ring(w, 'fail'), h('h3', null, 'One step left: the network'), h('p', { role: 'alert' }, text), h('p', { class: 'dim' }, `You are connected on ${chainName(Acct.s.chainId)}. Aperture trades on Robinhood Chain.`),
      h('div', { class: 'col' }, btn('Switch to Robinhood Chain', async () => { const my = ++run; steps(w, 'network', w.id === 'walletconnect'); const r = await Wallet.ensureChain(); if (my !== run || !cx) return; r.ok ? done(w) : stay(w, r.error); }, 'pri full'), btn('Not now', () => m.close(), 'full ghost')));
    toast('Network not switched', 'Your wallet is connected but still on ' + chainName(Acct.s.chainId) + '.', 'warn');
  }
  async function done(w) {
    show(ring({ ...w, ...Acct.s }, 'good'), h('h3', null, 'Connected'), h('p', { class: 'num' }, fmt.addr(Acct.s.address) + ' on ' + chainName(Acct.s.chainId)));
    await sleep(reduceMotion() ? 0 : 950); if (!cx) return; m.close(); await sleep(220);
    toast('Wallet connected', `${Acct.s.wallet}, ${fmt.addr(Acct.s.address)}`, 'good'); landChip();
    if (next && Acct.stage() !== 'ready') openAccount();
  }
  function demo() { run++; Acct.connectDemo(); done(DEMO); }

  async function pick(w, via) {
    const my = ++run, mine = () => my === run && cx;
    if (w.id === 'walletconnect') return phoneWC(mine, via || w);
    if (!w.ready) return w.generic ? none() : getIt(w);
    try { steps(w, 'approve'); const r = await Wallet.connect(w, s => mine() && steps(w, s)); if (!mine()) return; r.ok ? done(w) : stay(w, r.error); }
    catch (e) { if (!mine()) return; const why = Wallet.human(e); fail(w, why, () => pick(w)); tell(why); }
  }
  async function phoneWC(mine, w) {
    if (!Wallet.projectId()) return askId(w);
    try { const r = await Wallet.connectWC((s, uri) => { if (!mine()) return; s === 'qr' ? code(w, uri) : steps({ ...w, name: s === 'load' ? w.name : Acct.s.wallet || 'Your phone wallet' }, s, true); }); if (!mine()) return; const me = { id: 'walletconnect', name: Acct.s.wallet }; r.ok ? done(me) : stay(me, r.error); }
    catch (e) { if (!mine()) return; const why = Wallet.human(e); fail(w, why, () => pick(WC, w.id === 'walletconnect' ? null : w)); tell(why); if (!CONFIG.walletConnect.projectId) $('.col', stage).append(btn('Change project ID', () => { store.del('wc'); askId(w); }, 'full ghost')); }
  }
  function askId(w) {
    const err = h('p', { class: 'err', role: 'alert' }), inp = h('input', { id: 'wcid', type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: '32 characters', maxlength: 64 });
    const save = () => { const v = inp.value.trim(); if (!/^[0-9a-f]{32}$/i.test(v)) { err.textContent = 'A project ID is 32 letters and numbers. Copy it from the dashboard.'; return; } store.set('wc', v); pick(WC, w.id === 'walletconnect' ? null : w); };
    inp.addEventListener('keydown', e => e.key === 'Enter' && save());
    show(ring(WC, 'still'), h('h3', null, 'Add a WalletConnect project ID'), h('p', null, 'WalletConnect needs every site to have its own ID. It is free and takes about a minute. If this is your site, put it in CONFIG so visitors never see this step.'), h('label', { for: 'wcid', class: 'lab' }, 'Project ID'), h('div', { class: 'field' }, inp), err, h('div', { class: 'col' }, btn('Save and show the code', save, 'pri full'), linkBtn(['Get a project ID', icon('out', 14)], CONFIG.walletConnect.dashboard, 'full')));
  }
  function code(w, uri) {
    const q = qrMatrix(uri), n = q.length, mid = n / 2, hole = 5.5; let d = ''; q.forEach((r, y) => r.forEach((on, x) => { if (!on || (Math.abs(x + .5 - mid) < hole && Math.abs(y + .5 - mid) < hole)) return; d += `M${x + .06} ${y + .5}a.44 .44 0 1 0 .88 0a.44 .44 0 1 0-.88 0`; }));
    const eye = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" rx="1.9" fill="#f4f8ff"/><rect x="${x + .5}" y="${y + .5}" width="6" height="6" rx="1.6" fill="none" stroke="#07070a"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".8" fill="#07070a"/>`;
    const box = h('div', { class: 'qr', role: 'img', 'aria-label': 'WalletConnect code' }); box.innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}"><path d="${d}" fill="#07070a"/>${eye(0, 0)}${eye(n - 7, 0)}${eye(0, n - 7)}</svg>`; box.append(walletLogo(w, 42));
    show(phone && w.wc ? ring(w, 'work') : box, h('h3', null, phone ? 'Continue in your wallet' : `Scan with ${w.id === 'walletconnect' ? 'your wallet' : w.name}`), h('p', null, phone ? 'Approve the connection there, then come back to this tab.' : 'Open the app, find its scanner, and point it at this code.'),
      h('div', { class: 'col' }, phone ? WALLETS.filter(x => x.wc && (w.id === 'walletconnect' || x.id === w.id)).map(x => h('a', { class: 'btn full app', href: x.wc(uri) }, walletLogo(x, 22), 'Open ' + x.name)) : null, btn([icon('copy', 14), 'Copy the link instead'], () => copy(uri, 'Connection link copied'), 'full ghost')));
  }

  Wallet.ask(); drawGrid(); setTimeout(() => grid.classList.remove('enter'), 1100);
  requestAnimationFrame(() => cx === m && $('.wtile', grid)?.focus({ preventScroll: true }));
}
/* The header chip glows once so the eye lands on the new address. */
function landChip() { const c = $('#acct'); if (!c) return; c.classList.remove('land'); void c.offsetWidth; c.classList.add('land'); setTimeout(() => c.classList.remove('land'), 1500); }
async function leaveWallet() { const n = Acct.s.wallet; await Wallet.disconnect(); toast('Wallet disconnected', `${n} is signed out of this page. Your paper balance and baskets stay saved in this browser.`); }

/* ── account panel ── */
let panel = null;
function openAccount(focus) {
  if (!Acct.s.connected) return openConnect({ next: true });
  if (panel) { panel.focusTo = focus; panel.draw(); return; }
  const box = h('div', { class: 'acc' }), off = []; let moving = focus === 'withdraw' ? 'withdraw' : 'deposit';
  const m = modal('Account', box, { sheet: true, cls: 'acc-sheet', onclose: () => { off.forEach(f => f()); panel = null; } }); panel = { draw, close: m.close, focusTo: focus };
  off.push(bus.on('account', () => Acct.s.connected ? draw() : m.close()));

  function draw() {
    const s = Acct.s, st = Acct.stage(), step = { connect: 0, network: 0, deposit: 1, enable: 2, ready: 3 }[st];
    if (panel?.focusTo) { moving = panel.focusTo === 'withdraw' ? 'withdraw' : 'deposit'; panel.focusTo = null; }
    const done = i => i < step || (i === 2 && s.key);
    fill(box, card(), step < 3 ? h('ol', { class: 'steps', style: `--p:${step / 2}` }, ['Connect', 'Deposit', 'Enable trading'].map((t, i) => h('li', { class: done(i) ? 'done' : i === step ? 'now' : '', 'aria-current': i === step ? 'step' : null }, h('span', null, done(i) ? icon('ok', 13) : i + 1), t))) : null,
      st === 'network' ? h('div', { class: 'note warn' }, icon('warn'), h('div', null, h('b', null, `Your wallet is on ${chainName(s.chainId)}`), h('p', null, 'Aperture trades on Robinhood Chain, chain ID 4663. If your wallet does not know it yet, it will be added.'), btn('Switch to Robinhood Chain', e => busy(e.currentTarget, 'Waiting for your wallet', async () => { try { await Wallet.switchChain(); toast('Network switched', 'You are on Robinhood Chain.', 'good'); } catch (x) { toast('Network not switched', Wallet.human(x), 'bad'); } }), 'pri'))) : null,
      st === 'network' ? null : rest(st));
  }
  function card() {
    const s = Acct.s, real = s.kind !== 'demo', c = Wallet.chain, amt = v => v == null ? (c.at ? 'Unavailable' : h('i', { class: 'sk in' })) : null;
    return h('section', { class: 'idc' }, h('div', { class: 'idt' }, walletLogo(s, 44), h('div', null, h('b', null, s.wallet), h('span', { class: 'num dim' }, fmt.addr(s.address))), h('div', { class: 'row tight' }, iconBtn('copy', 'Copy address', () => copy(s.address, 'Address copied')), real ? h('a', { class: 'ibtn', href: CONFIG.chain.explorer + '/address/' + s.address, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'View on the explorer', 'data-tip': 'View on the explorer' }, icon('out')) : null)),
      h('div', { class: 'idn' }, h('span', { class: 'net' + (s.chainOk ? '' : ' bad') }, h('i', { class: 'dot' + (s.chainOk ? ' live' : ' bad') }), chainName(s.chainId)), btn('Disconnect', e => busy(e.currentTarget, 'Disconnecting', leaveWallet), 'sm')),
      real ? h('div', { class: 'onc' }, h('div', null, h('span', { class: 'k' }, 'USDG on-chain'), live(h('b', { class: 'num' }), () => { const c = Wallet.chain; return c.usdg == null ? (c.at ? 'Unavailable' : 'Reading') : fmt.n(c.usdg, 2); })), h('div', null, h('span', { class: 'k' }, 'ETH for gas'), live(h('b', { class: 'num' }), () => { const c = Wallet.chain; return c.eth == null ? (c.at ? 'Unavailable' : 'Reading') : fmt.n(c.eth, 5); }))) : null);
  }
  function rest(st) {
    const s = Acct.s, row = (k, v, tip) => h('div', { class: 'kv' }, h('span', { 'data-tip': tip || null }, k), h('span', null, v)), open = st === 'ready' || s.key;
    return [
      open || Acct.equity() > 0.005 ? h('section', null, h('span', { class: 'k' }, 'Paper equity'), count(() => Acct.equity(), v => fmt.usd(v), { cls: 'hero', from: 0 }),
        h('div', { class: 'kvs' }, row('Free margin', num(() => fmt.usd(Acct.free())), 'Equity not used as margin. You can trade or withdraw it.'), row('Margin in use', num(() => fmt.usd(Acct.marginUsed()))), row('Unrealised P&L', num(() => [fmt.susd(openPnl()), tone(openPnl())])), row('Paper USDG to deposit', num(() => fmt.usd(Acct.s.walletUsdg))))) : null,
      st === 'enable' && !s.key ? enable() : null, st === 'enable' && !s.key ? null : move(st),
      s.key ? h('section', null, h('h3', null, 'Trading settings'), h('div', { class: 'kvs' }, row('Lighter account type', seg(Object.entries(CONFIG.fees.tiers).map(([k, t]) => [k, t.name, t.note]), s.tier, v => { s.tier = v; Acct.save(); bus.emit('tier'); toast('Fee rate updated', `${CONFIG.fees.tiers[v].name} accounts pay ${fmt.n(CONFIG.fees.tiers[v].takerBps / 100, 3)}% taker.`); }, 'Lighter account type', 'sm')), row('Slippage limit', seg([[25, '0.25%'], [50, '0.5%'], [100, '1%'], [200, '2%']], s.slipLimit, v => { s.slipLimit = +v; Acct.save(); bus.emit('tier'); }, 'Slippage limit', 'sm'), 'Per leg. A leg that would fill worse than this is rejected, and any filled legs are closed again.'), row('Trading key', h('span', { class: 'row tight' }, h('span', { class: 'num dim' }, fmt.addr(s.key.pub)), btn('Revoke', () => { Acct.revoke(); toast('Trading key revoked', 'Open baskets are unaffected. Enable trading again to place orders.'); }, 'sm'))), s.kind !== 'demo' ? row('Signed by', h('span', null, s.key.signed === true ? 'Your address, checked' : s.key.signed === 'contract' ? 'Your smart account' : 'Not signed')) : null)) : null,
      s.activity.length ? h('section', null, h('h3', null, 'Activity'), h('div', { class: 'log' }, s.activity.slice(0, 10).map(a => h('div', { class: 'kv' }, h('span', null, a.text, h('em', { class: 'num' }, fmt.stamp(a.t))), a.amount != null && Math.abs(a.amount) >= 0.005 ? h('span', { class: 'num', 'data-tone': tone(a.amount) }, fmt.susd(a.amount)) : null)))) : null,
      h('p', { class: 'fine' }, 'Non-custodial: Aperture cannot move anything in your wallet. The paper balance is simulated and saved in this browser.'),
      btn('Reset paper account', () => confirmBox('Reset paper account?', 'This clears your paper balance, open baskets and history in this browser. It cannot be undone.', 'Reset account', () => { Wallet.off?.(); Wallet.provider = null; Acct.reset(); toast('Paper account reset', 'Connect again to start over.'); }), 'full ghost')];
  }
  function enable() {
    const real = Acct.s.kind !== 'demo', err = h('p', { class: 'err', role: 'alert' });
    return h('section', null, h('h3', null, 'Enable trading'), h('p', null, 'One signature creates a trading key that stays in this browser. The key lets Aperture send every leg of a basket in one batch, without a pop-up for each.'),
      real ? h('div', { class: 'note' }, icon('shield', 18), h('div', null, h('b', null, 'Your wallet will show a plain message'), h('p', null, 'Signing proves you control this address. It costs nothing, sends nothing on-chain and gives no access to your wallet or to Lighter.'))) : h('div', { class: 'note' }, icon('info'), h('p', null, 'The demo wallet has no keys, so there is nothing to sign. A real wallet signs a message here.')), err,
      btn(real ? 'Sign and enable trading' : 'Enable trading', e => { err.textContent = ''; return busy(e.currentTarget, 'Creating key', async () => { const b = $('.acc .btn.pri.wait'); try { await Acct.enable(s => { if (b) fill(b, s === 'sign' ? 'Sign in ' + Acct.s.wallet : 'Checking signature'); }); toast('Trading enabled', real ? 'Signature checked. You can open baskets from the desk.' : 'You can open baskets from the desk.', 'good'); if (!Acct.s.positions.length && Desk.b.legs.length > 1) { panel?.close(); App.go('desk'); } } catch (x) { err.textContent = Wallet.human(x); } }); }, 'pri full'));
  }
  function move(st) {
    const dep = moving === 'deposit', max = () => dep ? Acct.s.walletUsdg : Acct.free(), err = h('p', { class: 'err', role: 'alert' });
    const inp = h('input', { type: 'text', inputmode: 'decimal', id: 'mv', value: dep && st === 'deposit' ? '5000' : '', placeholder: '0.00', autocomplete: 'off', oninput: () => { err.textContent = ''; } });
    const go = btn(dep ? 'Deposit paper USDG' : 'Withdraw paper USDG', () => run(), 'pri full');
    const run = () => busy(go, dep ? 'Depositing' : 'Withdrawing', async () => { const v = parseFloat(inp.value.replace(/,/g, '')); const r = dep ? await Acct.deposit(v) : await Acct.withdraw(v); if (!r.ok) err.textContent = r.error; else toast(dep ? 'Deposit complete' : 'Withdrawal complete', dep ? `${fmt.usd(v)} of paper USDG is ready as margin.` : `${fmt.usd(v)} of paper USDG is back in your wallet balance.`, 'good'); });
    inp.addEventListener('keydown', e => e.key === 'Enter' && run());
    return h('section', { class: 'move' }, seg([['deposit', 'Deposit'], ['withdraw', 'Withdraw']], moving, v => { moving = v; draw(); }, 'Move funds', 'wide'), h('label', { for: 'mv' }, dep ? 'Amount from your paper wallet' : 'Amount to your paper wallet', num(() => fmt.usd(max()) + ' available', 'dim')), h('div', { class: 'field big' }, h('span', null, '$'), inp, btn('Max', () => { inp.value = (Math.floor(max() * 100) / 100).toFixed(2); err.textContent = ''; }, 'sm')), err, go, h('p', { class: 'fine' }, dep ? 'Simulated. On the live exchange this goes straight into your own Lighter account, with a 1 USDG minimum.' : 'Simulated. On the live exchange, withdrawals only ever go to the wallet you connected.'));
  }
  draw();
}
