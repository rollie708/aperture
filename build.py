import os
S=os.path.join(os.path.dirname(os.path.abspath(__file__)),'src'); r=lambda f:open(os.path.join(S,f),encoding='utf8').read()
js=['00-config.js','01-util.js','99-snapshot.js','02-market.js','03-quant.js','03b-crypto.js','03c-wallet.js','04-account.js','05-charts.js','06-shell.js','06b-account-ui.js','07-desk.js','08-pages.js','09-boot.js']
snap='''/* ════════════════════════════════════════════════════════════════════════
   RECORDED SNAPSHOT   Lighter public API, Robinhood Chain, 10 December 2026.
   id | symbol | price | 24h % | volume $K | open interest $K (one side) |
   funding per 8h x 1e6 | default, minimum and maintenance margin (bp) |
   price decimals | size decimals | spread bp | packed daily returns
   ════════════════════════════════════════════════════════════════════════ */
'''
body='\n'.join((snap if f.startswith('99') else '')+r(f).rstrip()+'\n' for f in js)
assert '</script' not in body
icon="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%2307070a'/%3E%3Cpath d='M6 6h16.5L6 18.8Z' fill='%231fe0ff'/%3E%3Cpath d='M26 26H9.5L26 13.2Z' fill='%236f7bff'/%3E%3Cpath d='M24.6 9.6 7.4 22.4' stroke='%23ffbe4a' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E"
csp="default-src 'none'; script-src 'unsafe-inline' https://cdn.jsdelivr.net/npm/@walletconnect/; style-src 'unsafe-inline'; img-src data: https://cdn.jsdelivr.net; font-src data:; connect-src https://api.rh.lighter.xyz wss://api.rh.lighter.xyz https://rpc.mainnet.chain.robinhood.com wss://relay.walletconnect.org wss://relay.walletconnect.com https://pulse.walletconnect.org https://rpc.walletconnect.org https://verify.walletconnect.org; frame-src https://verify.walletconnect.org https://verify.walletconnect.com; base-uri 'none'; form-action 'none'"
out=f'''<!doctype html>
{r('readme.txt').strip()}
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="{csp}">
<title>Aperture</title>
<meta name="description" content="A relative-value desk for long and short baskets on Lighter perpetuals, Robinhood Chain.">
<meta name="theme-color" content="#07070a">
<link rel="icon" href="{icon}">
<style>
{r('style.css').strip()}
</style>
<style>/* Fira Sans and Montserrat, subset, SIL Open Font License 1.1 */
{r('fonts.css')}
</style>
</head>
<body>
<noscript>Aperture needs JavaScript to run.</noscript>
<script>
(() => {{
'use strict';
{body}
}})();
</script>
</body>
</html>
'''
p=os.path.join(os.path.dirname(S),'index.html'); open(p,'w',encoding='utf8').write(out); print(p,round(len(out.encode())/1024),'KB',out.count('\n'),'lines')
