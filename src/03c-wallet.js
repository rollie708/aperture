/* ════════════════════════════════════════════════════════════════════════
   7. WALLET
   Real connections to real wallets. Installed wallets are found through
   EIP-6963 announcements, then through the older window.ethereum flags. Phones
   connect through WalletConnect.

   What a wallet is ever asked for:
     eth_requestAccounts           the address
     wallet_switchEthereumChain    Robinhood Chain, adding it first if needed
     personal_sign                 one plain message when trading is enabled
   Never a transaction, an approval or a typed-data permit.
   ════════════════════════════════════════════════════════════════════════ */
const enc = encodeURIComponent;
const WALLETS = [
  { id: 'metamask', name: 'MetaMask', rdns: ['io.metamask', 'io.metamask.mobile', 'io.metamask.flask'], logo: 'metaMaskWallet/metaMaskWallet.svg', get: 'https://metamask.io/download', flag: p => p.isMetaMask && !p.isRabby && !p.isTrust && !p.isTrustWallet && !p.isCoinbaseWallet && !p.isRainbow && !p.isBitKeep && !p.isBitget && !p.isBraveWallet && !p.isOkxWallet && !p.isOKExWallet, open: u => 'https://metamask.app.link/dapp/' + u.replace(/^https?:\/\//, ''), wc: u => 'metamask://wc?uri=' + enc(u) },
  { id: 'rabby', name: 'Rabby Wallet', rdns: ['io.rabby'], logo: 'rabbyWallet/rabbyWallet.svg', get: 'https://rabby.io', flag: p => p.isRabby },
  { id: 'trust', name: 'Trust Wallet', rdns: ['com.trustwallet.app'], logo: 'trustWallet/trustWallet.svg', get: 'https://trustwallet.com/download', flag: p => p.isTrust || p.isTrustWallet, own: () => window.trustwallet?.ethereum || window.trustwallet, open: u => 'https://link.trustwallet.com/open_url?coin_id=60&url=' + enc(u), wc: u => 'trust://wc?uri=' + enc(u) },
  { id: 'coinbase', name: 'Coinbase Wallet', rdns: ['com.coinbase.wallet'], logo: 'coinbaseWallet/coinbaseWallet.svg', get: 'https://www.coinbase.com/wallet/downloads', flag: p => p.isCoinbaseWallet, own: () => window.coinbaseWalletExtension, open: u => 'https://go.cb-w.com/dapp?cb_url=' + enc(u) },
  { id: 'okx', name: 'OKX Wallet', rdns: ['com.okex.wallet'], logo: 'okxWallet/okxWallet.svg', get: 'https://www.okx.com/download', flag: p => p.isOkxWallet || p.isOKExWallet, own: () => window.okxwallet, open: u => 'https://web3.okx.com/download?deeplink=' + enc('okx://wallet/dapp/url?dappUrl=' + enc(u)), wc: u => 'okex://main/wc?uri=' + enc(u) },
  { id: 'injected', name: 'Browser Wallet', rdns: [], logo: 'injectedWallet/injectedWallet.svg', generic: true },   // whatever wallet this browser has, when it does not say which
  { id: 'rainbow', name: 'Rainbow', rdns: ['me.rainbow'], logo: 'rainbowWallet/rainbowWallet.svg', get: 'https://rainbow.me/download', flag: p => p.isRainbow, wc: u => 'rainbow://wc?uri=' + enc(u) },
  { id: 'bitget', name: 'Bitget Wallet', rdns: ['com.bitget.web3'], logo: 'bitgetWallet/bitgetWallet.svg', get: 'https://web3.bitget.com/en/wallet-download', flag: p => p.isBitKeep || p.isBitget, own: () => window.bitkeep?.ethereum, open: u => 'https://bkcode.vip?action=dapp&url=' + enc(u), wc: u => 'bitkeep://wc?uri=' + enc(u) },
  { id: 'walletconnect', name: 'WalletConnect', rdns: [], logo: 'walletConnectWallet/walletConnectWallet.svg' },
];
const CHAINS = { 1: 'Ethereum', 10: 'Optimism', 56: 'BNB Chain', 137: 'Polygon', 8453: 'Base', 42161: 'Arbitrum One', 43114: 'Avalanche', 59144: 'Linea', 4663: 'Robinhood Chain', 46630: 'Robinhood testnet' };
const chainName = id => CHAINS[id] || (id ? 'Chain ' + id : 'Unknown network');
const onPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const within = (p, ms, why) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(why)), ms); })]).finally(() => clearTimeout(t)); };

const Wallet = {
  found: new Map(), provider: null, off: null, chain: { eth: null, usdg: null, at: 0 },

  discover() {
    addEventListener('eip6963:announceProvider', e => {
      const d = e.detail; if (!d?.info?.uuid || typeof d.provider?.request !== 'function') return;
      const rdns = String(d.info.rdns || ''), known = WALLETS.find(w => w.rdns.includes(rdns));
      const icon = typeof d.info.icon === 'string' && /^data:image\/(svg\+xml|png|jpeg|webp|gif)/i.test(d.info.icon) && d.info.icon.length < 400000 ? d.info.icon : null;
      this.found.set(rdns || d.info.uuid, { ...(known || {}), id: known?.id || 'x-' + (rdns || d.info.uuid), name: known?.name || String(d.info.name || 'Browser wallet').slice(0, 40), rdnsNow: rdns, icon, provider: d.provider });
      bus.emit('wallets');
    });
    this.ask(); addEventListener('ethereum#initialized', () => bus.emit('wallets'), { once: true });
  },
  ask() { dispatchEvent(new Event('eip6963:requestProvider')); },

  /* Installed wallets. Announced ones first, then any that only set the older flags. */
  installed() {
    const out = [...this.found.values()], has = id => out.some(w => w.id === id), used = new Set(out.map(w => w.provider));
    const legacy = [...new Set([...(window.ethereum?.providers || []), window.ethereum].filter(p => typeof p?.request === 'function'))];
    for (const w of WALLETS) {
      if (has(w.id) || !w.flag) continue;
      const own = w.own?.(), p = typeof own?.request === 'function' ? own : legacy.find(x => { try { return !used.has(x) && w.flag(x); } catch { return false; } });
      if (p) { out.push({ ...w, provider: p }); used.add(p); }
    }
    if (!out.length && legacy.length) out.push({ ...WALLETS.find(w => w.id === 'injected'), name: legacy[0].isBraveWallet ? 'Brave Wallet' : 'Browser Wallet', provider: legacy[0] });
    return out;
  },
  /* Wallets to offer that are not here. Browser Wallet only shows while nothing is installed. */
  missing(inst = this.installed()) { const have = new Set(inst.map(w => w.id)); return WALLETS.filter(w => !have.has(w.id) && !(w.generic && inst.length)); },

  /* ── connect ── say(step, detail) keeps the connect window in step: approve, qr, network */
  async connect(w, say = () => {}) {
    say('approve');
    const acc = await w.provider.request({ method: 'eth_requestAccounts' });
    if (!acc?.length) throw new Error('The wallet returned no account. Unlock it and try again.');
    await this.adopt(w.provider, acc[0], { kind: 'wallet', wallet: w.name, walletId: w.id, rdns: w.rdnsNow || null, icon: w.icon || null });
    return this.ensureChain(say);
  },

  async connectWC(say = () => {}) {
    say('load');
    const p = await this.wcProvider(); let seen = false;
    const uri = u => { seen = true; say('qr', u); }; p.on('display_uri', uri);
    try {
      const go = p.connect();
      await Promise.race([go, (async () => { await sleep(15000); if (!seen) throw new Error('WalletConnect did not answer. The project ID may be wrong, or this address may not be on its allowlist.'); return new Promise(() => {}); })()]);
    } finally { p.removeListener?.('display_uri', uri); }
    if (!p.accounts?.length) throw new Error('The wallet connected without sharing an account.');
    const peer = p.session?.peer?.metadata?.name;
    await this.adopt(p, p.accounts[0], { kind: 'wc', wallet: peer ? String(peer).slice(0, 40) : 'WalletConnect', walletId: 'walletconnect', rdns: null, icon: null });
    return this.ensureChain(say);
  },
  projectId: () => CONFIG.walletConnect.projectId || store.get('wc') || '',
  async wcProvider() {
    const c = CONFIG.walletConnect, lib = () => window['@walletconnect/ethereum-provider']?.EthereumProvider;
    if (!lib()) {
      await within(new Promise((yes, no) => { const s = h('script', { src: c.script, integrity: c.integrity || null, crossorigin: 'anonymous' }); s.onload = yes; s.onerror = () => { s.remove(); no(new Error('The WalletConnect library could not be loaded. Check your connection and any content blocker.')); }; document.head.append(s); }), 30000, 'The WalletConnect library took too long to load. Try again.');
      if (!lib()) throw new Error('The WalletConnect library loaded but did not start.');
    }
    const url = /^http/.test(location.origin) ? location.origin : 'http://localhost';
    return within(lib().init({ projectId: this.projectId(), optionalChains: [CONFIG.chain.id, 1], showQrModal: false, rpcMap: { [CONFIG.chain.id]: CONFIG.chain.rpc }, metadata: { name: 'Aperture', description: 'Relative-value baskets on Lighter', url, icons: [] } }), 20000, 'WalletConnect did not start. Check the project ID and try again.');
  },

  /* ── state ── one provider at a time, with its listeners removed when it goes */
  async adopt(p, address, info) {
    this.off?.(); this.provider = p; const mine = f => a => { if (this.provider === p) f(a); };
    const on = {
      accountsChanged: mine(a => { if (!a?.length) return this.left('Your wallet disconnected from this site.'); const next = checksum(a[0]); if (next === Acct.s.address) return; Acct.s.address = next; Acct.s.key = null; Acct.save(); bus.emit('account'); this.refresh(); toast('Account changed', `Now using ${fmt.addr(next)}. Enable trading again for this address.`); }),
      chainChanged: mine(id => this.setChain(id, true)),
      disconnect: mine(e => { if (e?.code === 1013) return; if (Acct.s.kind === 'wc' || !p.isConnected?.()) this.left('The wallet closed the connection.'); }),   // 1013 is a brief reconnect, not a goodbye
    };
    for (const k in on) p.on?.(k, on[k]);
    this.off = () => { for (const k in on) (p.removeListener || p.off)?.call(p, k, on[k]); this.off = null; };
    const next = checksum(address); if (Acct.s.address !== next) Acct.s.key = null;
    Object.assign(Acct.s, info, { connected: true, address: next }); this.setChain(await this.chainId(p)); Acct.save(); bus.emit('account'); this.refresh();
  },
  async chainId(p = this.provider) { const id = await p.request({ method: 'eth_chainId' }); return typeof id === 'number' ? id : parseInt(id, /^0x/i.test(id) ? 16 : 10); },
  setChain(id, tell) {
    const n = typeof id === 'number' ? id : parseInt(id, /^0x/i.test(id) ? 16 : 10), was = Acct.s.chainOk; Acct.s.chainId = n; Acct.s.chainOk = n === CONFIG.chain.id; Acct.save();
    if (tell) { bus.emit('account'); if (was && !Acct.s.chainOk && !this.switching) toast('Network changed', `Your wallet moved to ${chainName(n)}. Switch back to trade.`, 'warn'); if (Acct.s.chainOk) this.refresh(); }
  },

  /* Switches to Robinhood Chain, adding it when the wallet has never seen it. */
  async ensureChain(say = () => {}) {
    if (Acct.s.chainOk) return { ok: true };
    say('network');
    try { await this.switchChain(); return { ok: true }; } catch (e) { return { ok: false, error: this.human(e) }; }
  },
  async switchChain() {
    const c = CONFIG.chain, p = this.provider; if (!p) throw new Error('Reconnect your wallet, then switch networks.');
    this.switching = true;
    try {
      try { await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: c.hex }] }); }
      catch (e) {
        const code = e?.code ?? e?.data?.originalError?.code; if (code === 4001) throw e;
        await p.request({ method: 'wallet_addEthereumChain', params: [{ chainId: c.hex, chainName: c.name, nativeCurrency: c.currency, rpcUrls: [c.rpc], blockExplorerUrls: [c.explorer] }] });
        if (await this.chainId(p) !== c.id) await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: c.hex }] });   // some wallets add without switching
      }
      for (let i = 0; i < 10 && await this.chainId(p) !== c.id; i++) await sleep(150);
      this.setChain(await this.chainId(p)); bus.emit('account');
      if (!Acct.s.chainOk) throw new Error(`The wallet is still on ${chainName(Acct.s.chainId)}.`);
      this.refresh();
    } finally { this.switching = false; }
  },

  /* ── sign ── */
  keyMessage(pub) {
    return ['Aperture: create a paper trading key for this browser', '', 'Address: ' + Acct.s.address, `Network: ${CONFIG.chain.name} (${CONFIG.chain.id})`, 'Key: ' + pub.slice(0, 18) + '…' + pub.slice(-8), 'Issued: ' + new Date().toISOString(), 'Nonce: ' + uid() + uid(), '', 'This is a message, not a transaction. It costs nothing, moves no funds and gives no access to your wallet or to Lighter.'].join('\n');
  },
  async sign(msg) {
    const sig = await this.provider.request({ method: 'personal_sign', params: ['0x' + hexOf(utf8(msg)), Acct.s.address] });
    if (typeof sig !== 'string' || !/^0x[0-9a-f]{20,}$/i.test(sig)) throw new Error('The wallet did not return a signature.');
    return sig;
  },
  /* true when the signer matches. Smart accounts sign in other formats that only a contract
     can check, so those come back as 'contract' rather than failing. */
  verify(msg, sig) { const who = recoverSigner(msg, sig); return who === null ? 'contract' : who === Acct.s.address ? true : 'mismatch'; },

  /* ── balances on Robinhood Chain ── read from the public RPC, whatever network the wallet is on */
  async refresh() {
    const a = Acct.s.address; if (!a || Acct.s.kind === 'demo') return;
    const rpc = async (method, params) => { const r = await within(fetch(CONFIG.chain.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'omit', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), 9000, 'slow'); const j = await r.json(); if (j.error || j.result == null) throw new Error('rpc'); return BigInt(j.result); };
    try {
      const [eth, usdg] = await Promise.all([rpc('eth_getBalance', [a, 'latest']), rpc('eth_call', [{ to: CONFIG.chain.usdg, data: '0x70a08231' + a.slice(2).toLowerCase().padStart(64, '0') }, 'latest'])]);
      if (a === Acct.s.address) this.chain = { eth: Number(eth) / 1e18, usdg: Number(usdg) / 10 ** CONFIG.chain.usdgDecimals, at: Date.now() };
    } catch { if (a === Acct.s.address) this.chain = { eth: null, usdg: null, at: Date.now() }; }
  },

  /* ── leave ── */
  left(why) { this.off?.(); this.provider = null; this.chain = { eth: null, usdg: null, at: 0 }; Acct.forget(); toast('Wallet disconnected', why); },
  async disconnect() {
    const p = this.provider, kind = Acct.s.kind; this.off?.(); this.provider = null; this.chain = { eth: null, usdg: null, at: 0 }; Acct.forget();
    try { if (kind === 'wc') await within(p.disconnect(), 5000, ''); else if (kind === 'wallet') await within(p.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] }), 5000, ''); } catch { /* not every wallet can forget a site on request */ }
  },

  /* Quietly picks the last session back up. No pop-ups: eth_accounts never prompts. */
  async restore() {
    const s = Acct.s; if (!s.connected || s.kind === 'demo') return;
    const keep = { kind: s.kind, wallet: s.wallet, walletId: s.walletId, rdns: s.rdns, icon: s.icon };
    try {
      if (s.kind === 'wc') { const p = await this.wcProvider(); if (!p.session || !p.accounts?.length) throw 0; return await this.adopt(p, p.accounts[0], keep); }
      const pick = () => this.installed().find(w => s.rdns ? w.rdnsNow === s.rdns : w.id === s.walletId); let w = pick();
      for (let i = 0; i < 12 && !w; i++) { await sleep(125); if (i === 4) this.ask(); w = pick(); }
      const acc = w && await within(w.provider.request({ method: 'eth_accounts' }), 5000, ''); if (!acc?.length) throw 0;
      await this.adopt(w.provider, acc[0], { ...keep, icon: w.icon || keep.icon });
    } catch { if (Acct.s.connected) Acct.forget(); }
  },

  human(e) {
    const c = e?.code ?? e?.data?.originalError?.code, m = String(e?.message || e?.msg || '');
    if (c === 4001 || c === 5000 || /user rejected|user denied|rejected the request/i.test(m)) return 'You declined the request in your wallet. Nothing changed.';
    if (c === -32002) return 'Your wallet already has a request open. Click its icon in the browser toolbar to finish it.';
    if (c === 4900 || c === 4901) return 'The wallet is not connected to a network. Unlock it and try again.';
    if (c === -32601 || c === 4200) return 'This wallet does not support that request.';
    if (/expired/i.test(m)) return 'The code expired. Start again for a fresh one.';
    return m || 'The wallet did not answer.';
  },
};
