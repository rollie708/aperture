# Aperture

A relative-value desk for long and short baskets (2 to 6 legs) on Lighter perpetuals, Robinhood Chain (chain ID 4663).

The whole app is one file, `index.html`. It has no build step to run it and no server-side code.

## Run it

Wallets only connect to pages served from a web address, not to a file opened from disk.

- **Host it:** upload `index.html` to any static host (GitHub Pages, Netlify, Vercel, an S3 bucket).
- **Or run it locally:** in this folder, run `python3 -m http.server 8080` and open http://localhost:8080.

Add `?data=snapshot` to the address to use recorded market data instead of the live Lighter feed.

## Wallets

- Browser wallets are found through EIP-6963 and the older `window.ethereum` flags. MetaMask, Rabby, Trust, Coinbase, OKX, Rainbow and Bitget are listed by name. Any other wallet appears with its own icon, or as Browser Wallet.
- After connecting, the wallet is switched to Robinhood Chain, which is added to the wallet first if it is missing.
- "Enable trading" asks for one plain-text signature and checks that it came from your address.
- On a phone, tapping a wallet opens Aperture inside that wallet's app, where it connects.
- WalletConnect needs a free project ID from https://dashboard.walletconnect.com. Put it in `CONFIG.walletConnect.projectId` in `src/00-config.js`, then rebuild.

## Trading is simulated

Market data is real (the public Lighter API), but orders, deposits and withdrawals run on a paper account saved in your browser. The wallet is never asked for a transaction or a token approval. The comment at the top of `index.html` explains how to swap in real Lighter order endpoints.

## Edit and rebuild

The source is split by section in `src/`. After changing it, rebuild `index.html` with:

```
python3 build.py
```

`fonts.py` regenerates `src/fonts.css` (subset Fira Sans and Montserrat, SIL Open Font License 1.1). It needs `fonttools` and local copies of the fonts. You only need it to change the fonts.

| File | What it holds |
|---|---|
| `src/00-config.js` | Endpoints, chain, WalletConnect, fees, risk limits |
| `src/02-market.js` | Lighter data feed and the recorded snapshot feed |
| `src/03-quant.js` | Basket maths and the ideas engine |
| `src/03c-wallet.js` | Wallet discovery, connection, network switch, signing |
| `src/04-account.js` | Paper account, execution adapter, positions |
| `src/06b-account-ui.js` | Connect window and account panel |
| `src/07-desk.js`, `src/08-pages.js` | Desk, Ideas, Markets, Portfolio, Analytics |
| `src/style.css` | All styles |
