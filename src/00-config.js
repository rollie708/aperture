/* ════════════════════════════════════════════════════════════════════════
   1. CONFIG
   Everything a deployer is likely to change lives here.
   ════════════════════════════════════════════════════════════════════════ */
const CONFIG = {
  /* 'auto'     live Lighter data, falling back to the recorded snapshot
     'live'     live only (keeps retrying, still boots from the snapshot)
     'snapshot' never touch the network
     Override per visit with ?data=snapshot or ?data=live                  */
  dataMode: new URLSearchParams(location.search).get('data') || 'auto',

  lighter: {
    rest: 'https://api.rh.lighter.xyz/api/v1',
    ws: 'wss://api.rh.lighter.xyz/stream?readonly=true',
    signingChainId: 466324,            // L2 signing chain ID, not the EVM chain ID
    historyDays: 180,
    pollMs: 10000,
    candleConcurrency: 6,
  },

  chain: {
    id: 4663, hex: '0x1237', name: 'Robinhood Chain',
    rpc: 'https://rpc.mainnet.chain.robinhood.com',
    explorer: 'https://robinhoodchain.blockscout.com',
    currency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    lighterContract: '0x94bAB9693Ba2f6358507eFfcbd372b0660AFfF9d',
    usdg: '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168', usdgAssetIndex: 3, usdgDecimals: 6,
  },

  /* WalletConnect needs a project ID, free from dashboard.walletconnect.com. Put yours
     here for everyone who uses the site. While it is empty, the connect window asks for
     one and keeps it in that browser. The library loads only when someone picks
     WalletConnect. 2.23.8 is pinned because the browser builds of later 2.x releases
     export nothing; check that before moving up. */
  walletConnect: {
    projectId: '',
    script: 'https://cdn.jsdelivr.net/npm/@walletconnect/ethereum-provider@2.23.8/dist/index.umd.js',
    integrity: 'sha384-6X/z4+TyHWpl0p/zx8ZAVW2hgaZsPG4q3TILlma+0xHOzt5xkPcYhz5WXg4sIXVY',
    dashboard: 'https://dashboard.walletconnect.com',
  },

  /* Logos are the wallets' own files, never redrawn. An installed wallet hands over its
     icon when it announces itself. For the rest, these load from RainbowKit's published
     set at a fixed commit. To self-host, point `logos` at a folder of the same files. */
  logos: 'https://cdn.jsdelivr.net/gh/rainbow-me/rainbowkit@03360ee924cfa6af13ff1d623b356bf5a170348e/packages/rainbowkit/src/wallets/walletConnectors/',

  /* Taker rates in basis points. Baskets cross the book, so the taker rate applies. */
  fees: {
    tiers: {
      standard: { name: 'Standard', takerBps: 0,   note: 'Lighter default, 300 ms taker delay' },
      plus:     { name: 'Plus',     takerBps: 1.5, note: 'Opt in, 0.015% maker and taker' },
      premium:  { name: 'Premium',  takerBps: 3.5, note: 'Opt in, 140 ms taker delay, 0.035% before volume discounts' },
    },
    apertureBps: 0,                    // Aperture's own fee. Shown on every ticket, even at zero.
  },

  risk: {
    zWindow: 30,                       // days in the rolling mean and band
    corrWindow: 30,
    betaWindow: 60,
    minLegUsd: 10,                     // Lighter's minimum order value
    maxLegs: 6,
    slippageLimitBps: 50,              // worst acceptable fill, per leg
    driftWarn: 0.03,                   // 3 points of weight
    impactCoef: 0.15,                  // square-root impact coefficient
  },

  ideas: { minVolume: 100000, maxSpreadBps: 20, minDays: 30 },

  paper: { walletUsdg: 25000, latencyMs: 300 },
  skeletonMs: 6500,                    // longest wait for live data before showing the recording
  storageKey: 'aperture.v1',
};

/* Sector map. A market Lighter lists tomorrow that is not named here still
   appears, under "New listings". */
const SECTORS = [
  { id: 'majors',  name: 'Crypto majors',          cls: 'crypto',  syms: 'BTC ETH SOL XRP BNB HYPE' },
  { id: 'chains',  name: 'Chains',                 cls: 'crypto',  syms: 'NEAR SUI TRX XPL' },
  { id: 'defi',    name: 'DeFi',                   cls: 'crypto',  syms: 'UNI AAVE LINK ENA LIT PUMP ASTER ZRO' },
  { id: 'aitok',   name: 'AI tokens',              cls: 'crypto',  syms: 'WLD VVV AI' },
  { id: 'privacy', name: 'Privacy',                cls: 'crypto',  syms: 'ZEC XMR' },
  { id: 'memes',   name: 'Memes',                  cls: 'crypto',  syms: 'DOGE 1000PEPE ANSEM USELESS CASHCAT PONS' },
  { id: 'mega',    name: 'Mega-cap tech',          cls: 'equity',  syms: 'AAPL MSFT GOOGL AMZN META TSLA' },
  { id: 'semis',   name: 'Semiconductors',         cls: 'equity',  syms: 'NVDA AMD INTC MU TSM SNDK SMCI SKHY SKHYNIXUSD SAMSUNGUSD' },
  { id: 'infra',   name: 'AI infrastructure',      cls: 'equity',  syms: 'ORCL PLTR CRWV BE' },
  { id: 'cryptoeq',name: 'Crypto equities',        cls: 'equity',  syms: 'COIN CRCL MSTR CLSK IREN WULF BMNR' },
  { id: 'frontier',name: 'Space and frontier',     cls: 'equity',  syms: 'SPCX ASTS LUNR QBTS RGTI USAR' },
  { id: 'consumer',name: 'Consumer and finance',   cls: 'equity',  syms: 'BABA UBER MCD AMC SOFI' },
  { id: 'index',   name: 'Indices and ETFs',       cls: 'macro',   syms: 'SPY QQQ SOXL SGOV' },
  { id: 'commod',  name: 'Commodities',            cls: 'macro',   syms: 'XAU XAG SLV USO WTI BRENTOIL NATGAS' },
  { id: 'preipo',  name: 'Pre-IPO',                cls: 'preipo',  syms: 'OPENAI ANT SHEIN' },
  { id: 'other',   name: 'New listings',           cls: 'other',   syms: '' },
];
const CLASSES = [
  { id: 'all', name: 'All' }, { id: 'crypto', name: 'Crypto' }, { id: 'equity', name: 'Equities' },
  { id: 'macro', name: 'Macro' }, { id: 'preipo', name: 'Pre-IPO' },
];
const SECTOR_OF = {};
SECTORS.forEach(s => s.syms.split(' ').filter(Boolean).forEach(x => { SECTOR_OF[x] = s; }));
const sectorOf = sym => SECTOR_OF[sym] || SECTORS[SECTORS.length - 1];

const NAMES = {
  BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana', XRP: 'XRP Ledger', BNB: 'BNB Chain', HYPE: 'Hyperliquid', NEAR: 'Near', SUI: 'Sui',
  TRX: 'Tron', XPL: 'Plasma', UNI: 'Uniswap', AAVE: 'Aave', LINK: 'Chainlink', ENA: 'Ethena', LIT: 'Lighter', PUMP: 'Pump.fun',
  ASTER: 'Aster', ZRO: 'LayerZero', WLD: 'Worldcoin', VVV: 'Venice', AI: 'AI token', ZEC: 'Zcash', XMR: 'Monero', DOGE: 'Dogecoin',
  '1000PEPE': 'Pepe, per 1,000', ANSEM: 'Ansem', USELESS: 'Useless', CASHCAT: 'Cashcat', PONS: 'Pons', AAPL: 'Apple', MSFT: 'Microsoft',
  GOOGL: 'Alphabet', AMZN: 'Amazon', META: 'Meta', TSLA: 'Tesla', NVDA: 'Nvidia', AMD: 'Advanced Micro Devices', INTC: 'Intel', MU: 'Micron', TSM: 'TSMC',
  SNDK: 'Sandisk', SMCI: 'Supermicro', SKHY: 'SK Hynix ADR', SKHYNIXUSD: 'SK Hynix, Seoul', SAMSUNGUSD: 'Samsung, Seoul', ORCL: 'Oracle',
  PLTR: 'Palantir', CRWV: 'CoreWeave', BE: 'Bloom Energy', COIN: 'Coinbase', CRCL: 'Circle', MSTR: 'Strategy', CLSK: 'CleanSpark', IREN: 'IREN Limited',
  WULF: 'TeraWulf', BMNR: 'BitMine', SPCX: 'SpaceX', ASTS: 'AST SpaceMobile', LUNR: 'Intuitive Machines', QBTS: 'D-Wave', RGTI: 'Rigetti',
  USAR: 'USA Rare Earth', BABA: 'Alibaba', UBER: 'Uber', MCD: "McDonald's", AMC: 'AMC Entertainment', SOFI: 'SoFi', SPY: 'S&P 500 ETF', QQQ: 'Nasdaq 100 ETF',
  SOXL: 'Semis 3x ETF', SGOV: 'T-bill ETF', XAU: 'Gold', XAG: 'Silver', SLV: 'Silver ETF', USO: 'Oil ETF', WTI: 'WTI crude', BRENTOIL: 'Brent crude',
  NATGAS: 'Natural gas', OPENAI: 'OpenAI', ANT: 'Anthropic', SHEIN: 'Shein',
};
