/* ════════════════════════════════════════════════════════════════════════
   19. START
   ════════════════════════════════════════════════════════════════════════ */
(function start() {
  Feed.boot(); Acct.load(); Wallet.discover(); Ideas.run(); buildShell(); bindTips(); Desk.restore();
  /* Registered before any page, so pages redraw with the new universe already in place. */
  bus.on('universe', ({ first }) => {
    Desk.b.legs = Desk.b.legs.filter(g => Market.get(g.sym)); Ideas.run();
    if (first) { Desk.suggest(); Desk.touched = true; if (Acct.s.positions.length && !Market.status.booting) toast('Switched to live prices', 'Open baskets are now marked against Lighter.'); }
    Desk.reweigh();
  });
  addEventListener('hashchange', () => App.route());
  intro(); App.route();
  /* Show placeholders until the first live prices land, but never for long. */
  if (CONFIG.dataMode === 'snapshot') App.start();
  else { const t = setTimeout(() => App.start(), CONFIG.skeletonMs), off = bus.on('settled', () => { clearTimeout(t); App.start(); off(); }); }

  let n = 0;
  bus.on('tick', () => {
    n++; Acct.tick();
    if (n % 5 === 0) Market.refreshAll();
    if (n % 30 === 0) Ideas.run();
    if (document.hidden) return;                       // keep the books, skip the drawing
    if (App.ready) PAGES[App.page]?.tick?.(); paint();
  });
  setInterval(paint, 1000);                            // clocks keep moving when prices do not
  Wallet.restore(); setInterval(() => document.hidden || Wallet.refresh(), 30000);

  addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); return $('dialog[open]:not(.pal)') ? null : Palette.open(); }
    if (e.metaKey || e.ctrlKey || e.altKey || $('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (!App.ready) return; const k = e.key; if (NAV[+k - 1]) return App.go(NAV[+k - 1][0]);
    if (k === '/') { const i = $('#main input[type=search]'); if (i) { e.preventDefault(); i.focus(); } else { e.preventDefault(); Palette.open(); } }
    else if (k === '?') openHelp(); else if (k === 'a' || k === 'A') openAccount(); else if ((k === 'f' || k === 'F') && App.page === 'desk') Desk.flip();
  });
  addEventListener('pagehide', () => Acct.save());
  window.aperture = { CONFIG, Market, Quant, Ideas, Acct, Desk, Feed, Wallet, App, setExecution(x) { Exec = x; } };   // for the console and for extending
})();
