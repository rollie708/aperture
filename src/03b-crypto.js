/* ════════════════════════════════════════════════════════════════════════
   6. SMALL CRYPTO   address checksums, signature checks and QR codes
   Enough to prove a signature belongs to the connected address without
   pulling in a library. Nothing here ever touches a private key.
   ════════════════════════════════════════════════════════════════════════ */
const hexOf = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const bytesOf = hex => Uint8Array.from(hex.replace(/^0x/, '').match(/../g) || [], x => parseInt(x, 16));
const utf8 = s => new TextEncoder().encode(s);

const keccak256 = (() => {
  const M = (1n << 64n) - 1n, rol = (x, n) => n ? ((x << n) | (x >> (64n - n))) & M : x, RC = [], ROT = Array(25).fill(0n);
  for (let r = 0, l = 1; r < 24; r++) { let c = 0n; for (let j = 0; j < 7; j++) { if (l & 1) c ^= 1n << BigInt((1 << j) - 1); l = l & 128 ? (l << 1) ^ 0x171 : l << 1; } RC.push(c); }
  for (let t = 0, x = 1, y = 0; t < 24; t++) { ROT[x + 5 * y] = BigInt(((t + 1) * (t + 2) / 2) % 64); [x, y] = [y, (2 * x + 3 * y) % 5]; }
  return data => {
    const S = Array(25).fill(0n), rate = 136, n = data.length, p = new Uint8Array((Math.floor(n / rate) + 1) * rate); p.set(data); p[n] ^= 1; p[p.length - 1] ^= 128;
    for (let o = 0; o < p.length; o += rate) {
      for (let i = 0; i < 17; i++) { let w = 0n; for (let k = 7; k >= 0; k--) w = (w << 8n) | BigInt(p[o + i * 8 + k]); S[i] ^= w; }
      for (let r = 0; r < 24; r++) {
        const C = [0, 1, 2, 3, 4].map(x => S[x] ^ S[x + 5] ^ S[x + 10] ^ S[x + 15] ^ S[x + 20]), B = Array(25);
        for (let x = 0; x < 5; x++) { const d = C[(x + 4) % 5] ^ rol(C[(x + 1) % 5], 1n); for (let y = 0; y < 25; y += 5) S[x + y] ^= d; }
        for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[y + 5 * ((2 * x + 3 * y) % 5)] = rol(S[x + 5 * y], ROT[x + 5 * y]);
        for (let x = 0; x < 5; x++) for (let y = 0; y < 25; y += 5) S[x + y] = B[x + y] ^ (~B[(x + 1) % 5 + y] & M & B[(x + 2) % 5 + y]);
        S[0] ^= RC[r];
      }
    }
    const out = new Uint8Array(32); for (let i = 0; i < 32; i++) out[i] = Number((S[i >> 3] >> BigInt(8 * (i & 7))) & 255n); return out;
  };
})();

/* Mixed-case address with its built-in checksum (EIP-55). */
function checksum(addr) { const a = addr.toLowerCase().replace(/^0x/, ''), k = hexOf(keccak256(utf8(a))); return '0x' + [...a].map((c, i) => parseInt(k[i], 16) > 7 ? c.toUpperCase() : c).join(''); }

/* Which address produced a personal_sign signature (EIP-191 over secp256k1). */
const recoverSigner = (() => {
  const P = 2n ** 256n - 2n ** 32n - 977n, N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n, G = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n];
  const mod = (a, m = P) => ((a % m) + m) % m, pow = (b, e, m) => { let r = 1n; for (b = mod(b, m); e; e >>= 1n) { if (e & 1n) r = r * b % m; b = b * b % m; } return r; }, inv = (a, m) => pow(a, m - 2n, m);
  const add = (a, b) => { if (!a) return b; if (!b) return a; if (a[0] === b[0] && mod(a[1] + b[1]) === 0n) return null; const l = a[0] === b[0] ? 3n * a[0] * a[0] * inv(2n * a[1], P) : (b[1] - a[1]) * inv(mod(b[0] - a[0]), P), x = mod(l * l - a[0] - b[0]); return [x, mod(l * (a[0] - x) - a[1])]; };
  const mul = (p, k) => { let r = null; for (; k; k >>= 1n) { if (k & 1n) r = add(r, p); p = add(p, p); } return r; };
  const big = h => BigInt('0x' + h), toAddr = q => checksum(hexOf(keccak256(bytesOf(q[0].toString(16).padStart(64, '0') + q[1].toString(16).padStart(64, '0')))).slice(24));
  const digest = msg => { const m = utf8(msg), pre = utf8('\x19Ethereum Signed Message:\n' + m.length), all = new Uint8Array(pre.length + m.length); all.set(pre); all.set(m, pre.length); return big(hexOf(keccak256(all))); };
  return (msg, sig) => {
    const s0 = sig.replace(/^0x/, ''); if (s0.length !== 130) return null;
    const r = big(s0.slice(0, 64)), s = big(s0.slice(64, 128)), v = parseInt(s0.slice(128), 16) % 27 & 1; if (!r || !s || r >= N || s >= N) return null;
    let y = pow(r * r * r + 7n, (P + 1n) / 4n, P); if (mod(y * y) !== mod(r * r * r + 7n)) return null; if (Number(y & 1n) !== v) y = P - y;
    const ri = inv(r, N), q = add(mul([r, y], mod(s * ri, N)), mul(G, mod(-digest(msg) * ri, N))); return q ? toAddr(q) : null;
  };
})();

/* QR code, byte mode, medium error correction, versions 1 to 20. Returns rows of booleans. */
function qrMatrix(text) {
  const data = utf8(text), EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26], BL = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16];
  const raw = v => { let r = (16 * v + 128) * v + 64; if (v > 1) { const a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v > 6) r -= 36; } return r; };
  let v = 1; const cap = x => Math.floor(raw(x) / 8) - EC[x] * BL[x]; while (v <= 20 && 4 + (v < 10 ? 8 : 16) + data.length * 8 > cap(v) * 8) v++; if (v > 20) throw new Error('Too long for a code');
  const bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >>> i & 1); }; put(4, 4); put(data.length, v < 10 ? 8 : 16); data.forEach(b => put(b, 8));
  const total = cap(v) * 8; put(0, Math.min(4, total - bits.length)); put(0, (8 - bits.length % 8) % 8); for (let p = 0xec; bits.length < total; p ^= 0xec ^ 0x11) put(p, 8);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  const gf = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= (y >>> i & 1) * x; } return z; };
  const ec = EC[v], gen = Array(ec).fill(0); gen[ec - 1] = 1; for (let i = 0, r = 1; i < ec; i++, r = gf(r, 2)) for (let j = 0; j < ec; j++) { gen[j] = gf(gen[j], r); if (j + 1 < ec) gen[j] ^= gen[j + 1]; }
  const nb = BL[v], all = Math.floor(raw(v) / 8), short = nb - all % nb, sl = Math.floor(all / nb), blocks = []; let k = 0;
  for (let i = 0; i < nb; i++) { const d = cw.slice(k, k + sl - ec + (i < short ? 0 : 1)); k += d.length; const e = Array(ec).fill(0); d.forEach(b => { const f = b ^ e.shift(); e.push(0); gen.forEach((g, j) => { e[j] ^= gf(g, f); }); }); if (i < short) d.push(null); blocks.push([...d, ...e]); }
  const seq = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach(b => { if (b[i] !== null) seq.push(b[i]); });
  const n = v * 4 + 17, m = Array.from({ length: n }, () => Array(n).fill(false)), fx = Array.from({ length: n }, () => Array(n).fill(false)), set = (x, y, d) => { m[y][x] = !!d; fx[y][x] = true; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const find = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4); } }; find(3, 3); find(n - 4, 3); find(3, n - 4);
  if (v > 1) { const c = Math.floor(v / 7) + 2, st = Math.floor((v * 8 + c * 3 + 5) / (c * 4 - 4)) * 2, pos = [6]; for (let p = n - 7; pos.length < c; p -= st) pos.splice(1, 0, p); pos.forEach((x, i) => pos.forEach((y, j) => { if ((i === 0 && j === 0) || (i === 0 && j === c - 1) || (i === c - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); })); }
  const format = mask => { let r = mask; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = (mask << 10 | r) ^ 0x5412, g = i => b >>> i & 1; for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i)); for (let i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, 1); }; format(0);
  if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = v << 12 | r; for (let i = 0; i < 18; i++) { const x = n - 11 + i % 3, y = Math.floor(i / 3); set(x, y, b >>> i & 1); set(y, x, b >>> i & 1); } }
  let q = 0; for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let t = 0; t < n; t++) for (let j = 0; j < 2; j++) { const x = right - j, y = (right + 1 & 2) === 0 ? n - 1 - t : t; if (!fx[y][x] && q < seq.length * 8) { m[y][x] = !!(seq[q >>> 3] >>> (7 - (q & 7)) & 1); q++; } } }
  const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const flip = f => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fx[y][x] && f(x, y) === 0) m[y][x] = !m[y][x]; };
  const cost = () => { let s = 0, dark = 0; const line = g => { for (let i = 0; i < n; i++) { let run = 0, c = null; for (let j = 0; j < n; j++) { const z = g(i, j); if (z === c) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { c = z; run = 1; } } } }; line((i, j) => m[i][j]); line((i, j) => m[j][i]); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += m[y][x]; if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) s += 3; } return s + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10; };
  let best = 0, low = Infinity; for (let i = 0; i < 8; i++) { flip(MASK[i]); format(i); const c = cost(); if (c < low) { low = c; best = i; } flip(MASK[i]); } flip(MASK[best]); format(best); return m;
}
