<!--
════════════════════════════════════════════════════════════════════════════════
APERTURE   a relative-value desk for long and short baskets on Lighter perpetuals
════════════════════════════════════════════════════════════════════════════════

RUN IT
  Open this file in a browser, or put it on any static host. No build step.

  To connect a real wallet, the page has to come from a web address. Browser
  wallets do not reliably reach pages opened from disk or shown in a preview pane.
      python3 -m http.server 8080      then open http://localhost:8080
  or upload the file to any host. Everything else works from disk, including the
  demo wallet.

WALLETS
  The connect window is a grid of wallets with the installed ones first, marked
  Detected. They are found through EIP-6963, then the older window.ethereum flags
  (and window.okxwallet). MetaMask, Rabby, Trust, Coinbase, OKX, Rainbow and Bitget
  are listed by name. Any other wallet that announces itself appears with its own
  icon, and one that does not shows as Browser Wallet. After connecting, the
  wallet is moved to Robinhood Chain (4663), which is added if it is missing.

  On a phone there is usually no wallet in the browser, so tapping a wallet opens
  Aperture inside that wallet's own app (MetaMask, Trust, Coinbase, OKX, Bitget),
  where it connects like a browser wallet. WalletConnect is the other route. To
  add a wallet, give WALLETS (section 7) its rdns, logo, download page and links.

  WalletConnect needs a project ID, free from https://dashboard.walletconnect.com.
  Put it in CONFIG.walletConnect.projectId, and add your domain to its allowlist.
  Without one, the connect window asks for it.

  Logos are the wallets' own files. Installed wallets supply theirs, and the rest
  load from RainbowKit's published set. Change CONFIG.logos to host them yourself.

WHAT IS LIVE, WHAT IS SIMULATED
  Live       Market data, from Lighter's public API for Robinhood Chain:
               GET  https://api.rh.lighter.xyz/api/v1/orderBookDetails
               GET  https://api.rh.lighter.xyz/api/v1/funding-rates
               GET  https://api.rh.lighter.xyz/api/v1/candles
               WS   wss://api.rh.lighter.xyz/stream     channel market_stats/all
             The wallet connection, network switch, signature check, and the USDG
             and ETH balances read from Robinhood Chain.
  Simulated  Deposits, withdrawals and every order. "Enable trading" asks for a
             real signature on a plain message and checks it, but does not register
             a key with Lighter. No transaction or approval is ever requested.
  Fallback   If Lighter cannot be reached, the app replays a real recording from
             10 December 2026 with simulated ticks, and says so in the footer.
             Force a mode with ?data=snapshot or ?data=live.

GO LIVE WITH REAL ORDERS
  The interface never talks to an exchange directly. It calls one object, Exec,
  with four methods. PaperExecution (section 8) is the reference version.

    deposit(amount)            -> { ok, error? }
    withdraw(amount)           -> { ok, error? }
    createKey()                -> { pub }
    sendBatch(orders, onFill)  -> [{ ok, price, units, fee, error? }]

  1. Load Lighter's WASM signer (docs.lighter.xyz, "Signing transactions").
  2. deposit: approve USDG, then call on Robinhood Chain (chain ID 4663)
       deposit(to, 3, 0, amount * 1e6) on CONFIG.chain.lighterContract
     where 3 is the USDG asset index and 0 is the perps route.
  3. createKey: generate an API key in the browser and register it. The wallet
     signs once. Use key indexes 4 to 156 or 158 to 254; the rest are reserved.
  4. sendBatch: lighterOrders() already returns integer base_amount and price,
     is_ask, order_type 1 (market), time_in_force 0 (IOC) and reduce_only. Add
     consecutive nonces, sign each with chain ID 466324, post to
     /api/v1/sendTxBatch, then read fills from the account_orders channel. A 200
     means accepted, not filled.
  5. A batch is checked as a whole but not filled as a whole: legs can fail one by
     one. Acct.open() already unwinds filled legs when another is rejected. Keep it.
  6. Replace the balances in Acct with the account_all and user_stats channels.
  7. Install it with   aperture.setExecution(myAdapter)   and change the "Paper
     trading" label and the copy in openSources(), openAccount() and confirmOpen().
  8. Ratio exits run in the page. For exits that survive a closed tab, run the
     check in Acct.tick() on a server that holds a trade-only key.
  Test against https://api.rh-testnet.lighter.xyz (signing chain ID 300) first.

  The security policy in <head> allows only the hosts above, WalletConnect and
  jsDelivr. Add any new host to connect-src, and 'wasm-unsafe-eval' to script-src
  for the signer.

WHERE THINGS ARE
   1 CONFIG         endpoints, chain, wallets, fees, risk limits, market names
   2 Utilities      formatting, statistics, DOM helpers, live and counting numbers
   3 Market data    Market (store), SnapshotFeed, LighterFeed
   4 Basket maths   Quant: weights, ratio, z-score, beta, slippage, ticket
   5 Ideas engine   four screens, each with its evidence
   6 Small crypto   address checksum, signature recovery, QR codes
   7 Wallet         discovery, connect, network, signing, WalletConnect
   8 Execution      the adapter described above
   9 Account        positions, margin, health, exits, history, portfolio risk
  10 Charts         LineChart, sparkline, heat scale
  11 The lens       the WebGL iris, the opening sequence, empty-screen drawings
  12 Shell          navigation, dialogs, toasts, command palette
  13 Connect        the connect window and the account panel
  14-18 Pages       Desk, Ideas, Markets, Portfolio, Analytics
  19 Start          boot order, clock, keyboard
  To add a page: put { title, mount(root), tick(), unmount() } on PAGES and list it
  in NAV. To charge a fee, set CONFIG.fees.apertureBps; every ticket already shows it.
  All motion respects the reader's reduced-motion setting.

This software is for information and simulation. It is not investment advice.
════════════════════════════════════════════════════════════════════════════════
-->
