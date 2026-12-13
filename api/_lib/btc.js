/* Bitcoin subscription and deposit payments straight to FTM's own address (owner 13 December 2026: "We are accepting
   only USDT and Bitcoin"). Same idea as api/_lib/usdt.js, different chain:
   - One FTM Bitcoin address. Only the public address is stored; no keys anywhere, here or on the server.
   - An order gets its own exact amount (the price in EUR at the live BTC rate, plus a few unique satoshis), so an
     incoming payment is matched to its order by amount.
   - The chain is read through a public explorer (mempool.space, then blockstream.info); only confirmed payments count.
   This file holds everything that is Bitcoin-specific; the order, the grant and the emails are shared with USDT. */
const EXPLORERS = () => (process.env.BTC_EXPLORERS || 'https://mempool.space/api,https://blockstream.info/api').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
const SAT = 1e8;
// FTM's own Bitcoin address (owner, 13 December 2026). Public address only, as with USDT: no key is stored anywhere.
// Checked here before it was ever used: the base58 checksum is valid, so a mistyped character could not have passed.
const DEFAULT_ADDRESS = process.env.FTM_BTC_ADDRESS || '1PzMxgaWVKqwkTKP5PKKcEGbcfj1xmMBD2';
const CONFIRMS = 1;

/* --- address check: one wrong letter must never send a customer's money nowhere --- */
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58Check(a) {
  let n = 0n; for (const c of a) { const i = B58.indexOf(c); if (i < 0) return false; n = n * 58n + BigInt(i); }
  let h = n.toString(16); if (h.length % 2) h = '0' + h;
  h = h.padStart(50, '0'); if (h.length !== 50) return false;                       // 1 version + 20 hash + 4 checksum
  const body = Buffer.from(h.slice(0, -8), 'hex'), sum = h.slice(-8).toLowerCase();
  if (body[0] !== 0x00 && body[0] !== 0x05) return false;                           // 1... (P2PKH) and 3... (P2SH)
  const c = require('crypto'), sha = b => c.createHash('sha256').update(b).digest();
  return sha(sha(body)).subarray(0, 4).toString('hex') === sum;
}
const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
function bech32Check(a) {
  const low = a.toLowerCase(); if (a !== low && a !== a.toUpperCase()) return false; // mixed case is not a valid address
  const p = low.lastIndexOf('1'); if (p < 1 || p + 7 > low.length || low.length > 90) return false;
  const hrp = low.slice(0, p); if (hrp !== 'bc') return false;
  const data = []; for (const c of low.slice(p + 1)) { const v = CHARSET.indexOf(c); if (v < 0) return false; data.push(v); }
  const ver = data[0]; if (ver > 16) return false;
  const poly = vs => { let chk = 1; const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
    for (const v of vs) { const b = chk >> 25; chk = ((chk & 0x1ffffff) << 5) ^ v; for (let i = 0; i < 5; i++) if ((b >> i) & 1) chk ^= G[i]; }
    return chk >>> 0; };
  const exp = []; for (const c of hrp) exp.push(c.charCodeAt(0) >> 5); exp.push(0); for (const c of hrp) exp.push(c.charCodeAt(0) & 31);
  const chk = poly(exp.concat(data));
  return ver === 0 ? chk === 1 : chk === 0x2bc830a3;                                 // bech32 for v0, bech32m from v1 (Taproot)
}
function validAddress(a) {
  a = String(a || '').trim();
  if (/^(bc1)[0-9a-zA-Z]{11,87}$/.test(a)) return bech32Check(a);
  if (/^[13][1-9A-HJ-NP-Za-km-z]{25,34}$/.test(a)) return base58Check(a);
  return false;
}
const sameAddr = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

/* --- live rate: how many euro one Bitcoin costs --- */
let rateMemo = null;
async function eurPerBtc() {
  if (rateMemo && Date.now() - rateMemo.at < 300e3) return rateMemo.v;              // 5 minutes: Bitcoin moves
  const srcs = [
    async () => { const r = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur', { signal: AbortSignal.timeout(7000) }); const j = await r.json(); return j && j.bitcoin && j.bitcoin.eur; },
    async () => { const r = await fetch('https://api.kraken.com/0/public/Ticker?pair=XXBTZEUR', { signal: AbortSignal.timeout(7000) }); const j = await r.json(); const k = j && j.result && Object.keys(j.result)[0]; return k && Number(j.result[k].c[0]); },
    async () => { const r = await fetch('https://blockchain.info/ticker', { signal: AbortSignal.timeout(7000) }); const j = await r.json(); return j && j.EUR && j.EUR.last; }
  ];
  for (const s of srcs) { try { const v = await s(); if (v > 1000 && v < 10000000) { rateMemo = { at: Date.now(), v: Number(v) }; return Number(v); } } catch (e) { /* next source */ } }
  if (rateMemo) return rateMemo.v;
  throw new Error('RATE_UNAVAILABLE');
}
/* How much Bitcoin one euro buys, for the shared quote. */
async function perEur() { return 1 / await eurPerBtc(); }

/* --- the blockchain, through a public explorer (no key, no account) --- */
async function ask(path) {
  let last = null;
  for (const base of EXPLORERS()) {
    try { const r = await fetch(base + path, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(9000) });
      if (!r.ok) { last = new Error('BTC explorer ' + r.status); continue; }
      return await r.json();
    } catch (e) { last = e; }
  }
  throw last || new Error('BTC explorer unreachable');
}
function paidTo(tx, addr) {
  return (tx.vout || []).filter(v => v && sameAddr(v.scriptpubkey_address, addr)).reduce((s, v) => s + Number(v.value || 0), 0) / SAT;
}
/* Confirmed payments to our address since a moment, newest first from the explorer. */
async function transfersTo(addr, sinceMs) {
  const txs = await ask('/address/' + encodeURIComponent(addr) + '/txs');
  const out = [];
  for (const tx of (Array.isArray(txs) ? txs : [])) {
    const st = tx.status || {}; if (!st.confirmed) continue;
    const at = (st.block_time || 0) * 1000; if (at && at < sinceMs) continue;
    const amount = paidTo(tx, addr); if (!(amount > 0)) continue;
    out.push({ tx: String(tx.txid || ''), amount, at: at || Date.now(), from: null });
  }
  return out;
}
/* One payment by its transaction id (the customer pastes it when the automatic check has not seen it yet). */
async function transferById(txid, addr) {
  txid = String(txid || '').trim().toLowerCase().replace(/^0x/, '');
  if (!/^[0-9a-f]{64}$/.test(txid)) return { error: 'TX' };
  let tx; try { tx = await ask('/tx/' + txid); } catch (e) { return { error: 'EXPLORER' }; }
  if (!tx || !tx.txid) return { error: 'TX' };
  const amount = paidTo(tx, addr); if (!(amount > 0)) return { error: 'NOT_OURS' };
  if (!(tx.status && tx.status.confirmed)) return { error: 'UNCONFIRMED' };
  return { tx: txid, amount, at: (tx.status.block_time || 0) * 1000 || Date.now(), from: null };
}
/* The link that opens the customer's wallet app with the address and the exact amount already filled in. */
const walletLink = (addr, amount) => 'bitcoin:' + addr + '?amount=' + amount;

module.exports = { DEFAULT_ADDRESS, CONFIRMS, SAT, validAddress, sameAddr, bech32Check, base58Check, eurPerBtc, perEur, transfersTo, transferById, walletLink, paidTo };
