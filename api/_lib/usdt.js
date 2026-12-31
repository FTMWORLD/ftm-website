/* USDT subscriptions paid straight to FTM's own address, no payment company (owner 8 Dec 2026: "most people around the
   world cannot use their card"; "I would like it to go directly to my USDT address").
   - One FTM address on the TRON network (TRC-20 USDT). Only the public address is stored; no keys anywhere.
   - An order gets its own exact amount (the plan price in EUR at the live rate, plus a few unique cents), so an incoming
     transfer is matched to its order by amount; the customer never types the address (wallet link / QR / copy button).
   - sweep(): reads the public blockchain (TronGrid) for USDT transfers to the address, matches them to open orders and
     grants the plan exactly as a Stripe payment does: account + password email, profile plan, engine billing ACTIVE
     with the plan's end date, affiliate commission (5% off the first payment with a code, 10%/20% commission), FTM alert.
   - claim(): the customer pastes a transaction id when the automatic check has not seen it yet.
   Storage (private bucket, api/_lib/push.js): pay/usdt-orders.json {list:[order]}, pay/usdt-config.json {address}.
   Owner 13 December 2026: "We are accepting only USDT and Bitcoin". Bitcoin runs through the same orders, the same
   grant and the same emails; everything that is Bitcoin-specific (address check, rate, reading the chain) is in
   api/_lib/btc.js and reached through COINS below. An order without a coin is USDT, as every order was until today. */
const P = require('./push');
const ORDERS = 'pay/usdt-orders.json', CONF = 'pay/usdt-config.json';
const DEFAULT_ADDRESS = 'TReXnVsGG2pThRz6f7QcwG1iJ3axcVe2qn';
const USDT_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
const TRONGRID = () => (process.env.TRONGRID_URL || 'https://api.trongrid.io').replace(/\/$/, '');
const PLANS = {
  monthly: { name: 'Monthly', eur: 99, months: 2, plan: 'MONTHLY' },
  annual: { name: 'Annual', eur: 499, months: 13, plan: 'ANNUAL' },
  '5y': { name: '5 Years', eur: 1999, months: 64, plan: 'FIVE_YEARS' },
  life: { name: 'Lifetime', eur: 4999, months: null, plan: 'LIFETIME' }
};
const DISCOUNT_PCT = 5, OPEN_HOURS = 48, TOL = 0.015, PAID_SHARE = 0.99;
const INVEST_MIN = 1000, INVEST_MAX = 1000000;   // the minimum FTM accepts (index.html, terms.html) and a sane ceiling
const normEmail = e => String(e || '').trim().toLowerCase();
const r2 = x => Math.round(x * 100) / 100;
const rn = (c, x) => { const f = Math.pow(10, (c && c.dp) || 2); return Math.round(x * f) / f; };

/* --- TRON address helpers (base58check -> 20-byte hex, to compare with the hex addresses the events API answers) --- */
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58Hex(addr) {
  let n = 0n; for (const c of String(addr)) { const i = B58.indexOf(c); if (i < 0) return null; n = n * 58n + BigInt(i); }
  let h = n.toString(16); if (h.length % 2) h = '0' + h;
  const bytes = h.slice(0, -8), sum = h.slice(-8); // the last 4 bytes are the checksum
  if (bytes.length !== 42 || !bytes.startsWith('41')) return null;
  // base58check: the checksum is the first 4 bytes of sha256(sha256(payload)). One wrong letter is caught here.
  const c = require('crypto'), sha = b => c.createHash('sha256').update(b).digest();
  if (sha(sha(Buffer.from(bytes, 'hex'))).subarray(0, 4).toString('hex') !== sum.toLowerCase()) return null;
  return bytes.slice(2).toLowerCase();
}
function sameAddr(a, b) {
  const h = x => { const raw = String(x || '').replace(/^0x/, ''); let v = raw.toLowerCase();
    if (v.length === 42 && v.startsWith('41')) v = v.slice(2);
    return /^[0-9a-f]{40}$/.test(v) ? v : base58Hex(raw); };
  const A = h(a), Bh = h(b); return !!(A && Bh && A === Bh);
}
function validAddress(a) { return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(String(a || '')) && !!base58Hex(a); }

/* --- the coins FTM accepts. Adding one is this table plus its chain file; nothing else in this file is coin-specific. --- */
const BTC = require('./btc');
const COINS = {
  usdt: { key: 'usdt', label: 'USDT', network: 'TRON (TRC-20)', dp: 2, step: 0.01, only: 'Send only USDT on the TRON network.',
    valid: a => validAddress(a), def: () => process.env.FTM_USDT_ADDRESS || DEFAULT_ADDRESS, perEur: () => usdPerEur(),
    transfersTo: (a, since) => transfersTo(a, since), transferById: (tx, a) => transferById(tx, a),
    link: (a, amount) => 'https://link.trustwallet.com/send?coin=195&address=' + a + '&amount=' + amount + '&token_id=' + USDT_CONTRACT,
    qr: a => a },                                          // a TRON wallet scans the plain address

  btc: { key: 'btc', label: 'Bitcoin', network: 'Bitcoin', dp: 8, step: 1e-7, only: 'Send only Bitcoin on the Bitcoin network.',
    valid: a => BTC.validAddress(a), def: () => BTC.DEFAULT_ADDRESS, perEur: () => BTC.perEur(),
    transfersTo: (a, since) => BTC.transfersTo(a, since), transferById: (tx, a) => BTC.transferById(tx, a),
    link: (a, amount) => BTC.walletLink(a, amount),
    qr: (a, amount) => BTC.walletLink(a, amount) }        // a Bitcoin wallet scans bitcoin:<address>?amount=, so the amount is filled in too
};
const coinOf = k => COINS[String(k || 'usdt').toLowerCase()] || null;
const coinKeys = () => Object.keys(COINS);

/* --- config --- */
async function address(admin, coinKey) {
  // a storage hiccup must never hide a way to pay: fall back to the address in the code
  const c = coinOf(coinKey) || COINS.usdt, conf = await P.read(admin, CONF, null).catch(() => null) || {};
  // the file kept one plain "address" while USDT was the only coin; it still means USDT.
  const saved = c.key === 'usdt' ? (conf.address || (conf.addresses || {}).usdt) : (conf.addresses || {})[c.key];
  const a = saved || c.def();
  if (a && c.valid(a)) return a;
  const d = c.def();
  return d && c.valid(d) ? d : null;                       // no usable address: the coin is not available
}
async function setAddress(admin, coinKey, a) {
  if (a === undefined) { a = coinKey; coinKey = 'usdt'; }  // setAddress(admin, address) still means USDT
  const c = coinOf(coinKey); if (!c) return { ok: false, error: 'COIN' };
  a = String(a || '').trim(); if (!c.valid(a)) return { ok: false, error: 'ADDRESS' };
  const conf = await P.read(admin, CONF, null) || {};
  conf.addresses = Object.assign({}, conf.addresses); conf.addresses[c.key] = a;
  if (c.key === 'usdt') conf.address = a;
  conf.at = new Date().toISOString();
  await P.write(admin, CONF, conf); return { ok: true, coin: c.key, address: a };
}
/* Which coins a customer can actually pay with right now (a coin with no address set is not offered). */
async function coins(admin) {
  const out = [];
  for (const k of coinKeys()) { const a = await address(admin, k).catch(() => null); if (a) out.push({ coin: k, label: COINS[k].label, network: COINS[k].network }); }
  return out;
}

/* --- live rate: how many USD (= USDT) one EUR buys; the same sources as /api/v1/fx --- */
let rateMemo = null;
async function usdPerEur() {
  if (rateMemo && Date.now() - rateMemo.at < 3600e3) return rateMemo.v;
  const srcs = [
    async () => { const r = await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(7000) }); const j = await r.json(); if (j && j.rates && j.rates.EUR > 0) return 1 / j.rates.EUR; throw new Error('er-api'); },
    async () => { const r = await fetch('https://api.frankfurter.app/latest?from=EUR&to=USD', { signal: AbortSignal.timeout(7000) }); const j = await r.json(); if (j && j.rates && j.rates.USD > 0) return j.rates.USD; throw new Error('frankfurter'); }
  ];
  for (const s of srcs) { try { const v = await s(); if (v > 0.5 && v < 3) { rateMemo = { at: Date.now(), v }; return v; } } catch (e) { /* next */ } }
  if (rateMemo) return rateMemo.v;
  throw new Error('RATE_UNAVAILABLE');
}

/* --- orders --- */
async function load(admin) { const d = await P.read(admin, ORDERS, { list: [] }) || { list: [] }; d.list = Array.isArray(d.list) ? d.list : []; return d; }
async function save(admin, d) { await P.write(admin, ORDERS, d); }
const open = o => o.status === 'open' || o.status === 'partial';
function remaining(o) { const c = coinOf(o.coin); return rn(c, Math.max(0, +(o.amount !== undefined ? o.amount : o.usdt) - (+o.received || 0))); }
function expireOld(d, now) { d.list.forEach(o => { if (open(o) && now - Date.parse(o.at) > OPEN_HOURS * 3600e3 && !(+o.received > 0)) o.status = 'expired'; }); }

/* Price of a plan for this customer: the affiliate code takes 5% off a first payment, as the Stripe promotion code does. */
async function quote(admin, planKey, email, code, coinKey) {
  const pl = PLANS[planKey]; if (!pl) return { ok: false, error: 'PLAN' };
  const c = coinOf(coinKey); if (!c) return { ok: false, error: 'COIN' };
  email = normEmail(email);
  let aff = null, discount = 0, why = '';
  if (code) {
    const A = require('./affiliate'), I = await A.idx(admin), a = I.affs[A.normCode(code)];
    if (!a || a.status !== 'approved') why = 'CODE';
    else if (email && A.isSelf(a, email, '')) why = 'OWN';
    else if (email && await paidBefore(admin, email)) why = 'NOT_FIRST';
    else { aff = a.code; discount = r2(pl.eur * DISCOUNT_PCT / 100); }
  }
  const eur = r2(pl.eur - discount), rate = await c.perEur();
  const amount = rn(c, eur * rate);
  // "usdt" is kept so an older page that reads it still works; "amount" is the figure in the chosen coin.
  return { ok: true, plan: planKey, name: pl.name, list: pl.eur, discount, eur, code: aff, codeProblem: why || undefined, rate, coin: c.key, label: c.label, network: c.network, amount, usdt: amount };
}
async function paidBefore(admin, email) {
  const d = await load(admin); if (d.list.some(o => o.status === 'paid' && o.email === email)) return true;
  const L = await P.read(admin, 'aff/commissions.json', { list: [] }) || { list: [] };
  return (L.list || []).some(r => r.customer === email);
}

async function createOrder(admin, b) {
  const email = normEmail(b.email), pl = PLANS[b.plan], c = coinOf(b.coin);
  if (!pl) return { ok: false, error: 'PLAN' };
  if (!c) return { ok: false, error: 'COIN' };
  const addr = await address(admin, c.key); if (!addr) return { ok: false, error: 'COIN_UNAVAILABLE' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return { ok: false, error: 'BAD_EMAIL' };
  try { if (require('./disposable')(email)) return { ok: false, error: 'DISPOSABLE_EMAIL' }; } catch (e) { /* no list */ }
  const q = await quote(admin, b.plan, email, b.code, c.key); if (!q.ok) return q;
  const d = await load(admin), now = Date.now(); expireOld(d, now);
  // Reuse the customer's open order for the same plan instead of piling up amounts.
  const again = d.list.find(o => open(o) && o.email === email && o.plan === b.plan && (o.coin || 'usdt') === c.key && !(+o.received > 0) && now - Date.parse(o.at) < 6 * 3600e3);
  if (again) return { ok: true, order: pub(again), address: addr, coin: c, reused: true };
  // the order's own exact amount: the price plus a few of the coin's smallest steps, so a payment names its order
  const used = new Set(d.list.filter(o => open(o) && (o.coin || 'usdt') === c.key).map(o => String(o.amount !== undefined ? o.amount : o.usdt)));
  let amount = null;
  for (let k = 1; k < 100; k++) { const v = rn(c, q.amount + k * c.step).toFixed(c.dp); if (!used.has(v)) { amount = v; break; } }
  if (!amount) return { ok: false, error: 'BUSY' };
  const id = require('crypto').randomBytes(6).toString('hex');
  const o = { id, email, name: String(b.name || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 80), plan: b.plan, list: q.list, discount: q.discount, eur: q.eur, rate: q.rate, coin: c.key, amount, usdt: amount, code: q.code || null,
    lang: String(b.lang || 'en').slice(0, 8), uid: b.uid || null, at: new Date(now).toISOString(), status: 'open', received: 0, txs: [] };
  d.list.push(o); await save(admin, d);
  return { ok: true, order: pub(o), address: addr, coin: c };
}
/* An FTM Investment paid in crypto (owner 13 December 2026: "investment deposits can also be paid in crypto").
   Same order, same chain, same matching as a subscription; when it is paid the engine records the deposit instead
   of unlocking a plan, exactly as api/stripe/webhook.js does for a card payment. */
async function createInvestOrder(admin, b) {
  const email = normEmail(b.email), c = coinOf(b.coin);
  if (!c) return { ok: false, error: 'COIN' };
  const eur = Math.round(Number(b.eur) * 100) / 100;
  if (!(eur >= INVEST_MIN) || !(eur <= INVEST_MAX)) return { ok: false, error: 'AMOUNT' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return { ok: false, error: 'BAD_EMAIL' };
  try { if (require('./disposable')(email)) return { ok: false, error: 'DISPOSABLE_EMAIL' }; } catch (e) { /* no list */ }
  const addr = await address(admin, c.key); if (!addr) return { ok: false, error: 'COIN_UNAVAILABLE' };
  const rate = await c.perEur();
  const d = await load(admin), now = Date.now(); expireOld(d, now);
  const again = d.list.find(o => open(o) && o.kind === 'invest' && o.email === email && o.eur === eur && (o.coin || 'usdt') === c.key && !(+o.received > 0) && now - Date.parse(o.at) < 6 * 3600e3);
  if (again) return { ok: true, order: pub(again), address: addr, coin: c, reused: true };
  const used = new Set(d.list.filter(o => open(o) && (o.coin || 'usdt') === c.key).map(o => String(o.amount !== undefined ? o.amount : o.usdt)));
  let amount = null;
  for (let k = 1; k < 100; k++) { const v = rn(c, eur * rate + k * c.step).toFixed(c.dp); if (!used.has(v)) { amount = v; break; } }
  if (!amount) return { ok: false, error: 'BUSY' };
  const id = require('crypto').randomBytes(6).toString('hex');
  const o = { id, email, name: String(b.name || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 80), kind: 'invest', plan: null,
    list: eur, discount: 0, eur, rate, coin: c.key, amount, usdt: amount, code: null,
    lang: String(b.lang || 'en').slice(0, 8), uid: b.uid || null, at: new Date(now).toISOString(), status: 'open', received: 0, txs: [] };
  d.list.push(o); await save(admin, d);
  return { ok: true, order: pub(o), address: addr, coin: c };
}
/* An FTM prop account paid in crypto (owner 20 December 2026: "payment processes of Stripe, local transfers, and
   crypto. Very important, USDT and Bitcoin"). Same order, same chain, same matching; when it is paid the prop
   order is written straight into FTM prop as CONFIRMED, because the chain itself is the proof - unlike a return
   from Stripe, which proves nothing. */
async function createPropOrder(admin, b) {
  const Prop = require('./prop');
  const email = normEmail(b.email), c = coinOf(b.coin);
  if (!c) return { ok: false, error: 'COIN' };
  const size = Prop.SIZES.indexOf(String(b.size)) !== -1 ? String(b.size) : null;
  if (!size) return { ok: false, error: 'SIZE' };
  const style = Prop.STYLES.indexOf(String(b.style)) !== -1 ? String(b.style) : 'bal';
  const eur = Prop.FEE[size];
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return { ok: false, error: 'BAD_EMAIL' };
  const addr = await address(admin, c.key); if (!addr) return { ok: false, error: 'COIN_UNAVAILABLE' };
  const rate = await c.perEur();
  const d = await load(admin), now = Date.now(); expireOld(d, now);
  const again = d.list.find(o => open(o) && o.kind === 'prop' && o.email === email && o.eur === eur && (o.coin || 'usdt') === c.key && !(+o.received > 0) && now - Date.parse(o.at) < 6 * 3600e3);
  if (again) return { ok: true, order: pub(again), address: addr, coin: c, reused: true };
  const used = new Set(d.list.filter(o => open(o) && (o.coin || 'usdt') === c.key).map(o => String(o.amount !== undefined ? o.amount : o.usdt)));
  let amount = null;
  for (let k = 1; k < 100; k++) { const v = rn(c, eur * rate + k * c.step).toFixed(c.dp); if (!used.has(v)) { amount = v; break; } }
  if (!amount) return { ok: false, error: 'BUSY' };
  const id = require('crypto').randomBytes(6).toString('hex');
  const o = { id, email, name: String(b.name || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 80), kind: 'prop', plan: null,
    prop: { size, style }, list: eur, discount: 0, eur, rate, coin: c.key, amount, usdt: amount, code: null,
    lang: String(b.lang || 'en').slice(0, 8), uid: b.uid || null, at: new Date(now).toISOString(), status: 'open', received: 0, txs: [] };
  d.list.push(o); await save(admin, d);
  return { ok: true, order: pub(o), address: addr, coin: c };
}
function pub(o) { const c = coinOf(o.coin);
  return { id: o.id, kind: o.kind || 'plan', plan: o.plan, prop: o.prop || null,
    name: o.kind === 'invest' ? 'Investment' : o.kind === 'prop' ? 'FTM prop account' : (PLANS[o.plan] || {}).name, list: o.list, discount: o.discount, eur: o.eur, coin: c.key, label: c.label, network: c.network,
    amount: o.amount !== undefined ? o.amount : o.usdt, usdt: o.amount !== undefined ? o.amount : o.usdt, code: o.code, status: o.status,
    received: rn(c, +o.received || 0), remaining: remaining(o), at: o.at, paidAt: o.paidAt || null, loggedIn: !!o.uid }; }

/* --- the blockchain --- */
function tgHeaders() { const h = { accept: 'application/json' }; if (process.env.TRONGRID_API_KEY) h['TRON-PRO-API-KEY'] = process.env.TRONGRID_API_KEY; return h; }
async function transfersTo(addr, sinceMs) {
  const u = TRONGRID() + '/v1/accounts/' + addr + '/transactions/trc20?only_to=true&only_confirmed=true&limit=200&contract_address=' + USDT_CONTRACT + '&min_timestamp=' + Math.max(0, Math.floor(sinceMs));
  const r = await fetch(u, { headers: tgHeaders(), signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error('TRONGRID ' + r.status);
  const j = await r.json();
  return (j.data || []).filter(t => t && t.type === 'Transfer' && t.token_info && (t.token_info.address === USDT_CONTRACT) && sameAddr(t.to, addr))
    .map(t => ({ tx: t.transaction_id, amount: Number(t.value) / Math.pow(10, +(t.token_info.decimals || 6)), at: t.block_timestamp, from: t.from }));
}
/* One transaction by id (the customer's pasted transaction id): the USDT Transfer in it to our address, or null. */
async function transferById(txid, addr) {
  txid = String(txid || '').trim().toLowerCase().replace(/^0x/, ''); if (!/^[0-9a-f]{64}$/.test(txid)) return { error: 'TX' };
  const r = await fetch(TRONGRID() + '/v1/transactions/' + txid + '/events', { headers: tgHeaders(), signal: AbortSignal.timeout(9000) });
  if (!r.ok) return { error: 'TRONGRID ' + r.status };
  const j = await r.json(), ev = (j.data || []).find(e => e && e.event_name === 'Transfer' && e.contract_address === USDT_CONTRACT && e.result && sameAddr(e.result.to, addr));
  if (!ev) return { error: 'NOT_OURS' };
  return { tx: txid, amount: Number(ev.result.value) / 1e6, at: ev.block_timestamp, from: ev.result.from };
}

/* Match transfers to orders. Exact amount first; then the nearest open order whose remaining amount is within 1.5%
   (exchanges sometimes round). Anything else is kept as "unmatched" and FTM is told once. */
function matchInto(d, transfers, now, log, coinKey) {
  const ck = (coinOf(coinKey) || COINS.usdt).key;
  const seen = new Set(); d.list.forEach(o => (o.txs || []).forEach(t => seen.add(t.tx))); (d.unmatched || []).forEach(t => seen.add(t.tx));
  const paid = [];
  for (const t of transfers) {
    if (!t.tx || seen.has(t.tx) || !(t.amount > 0)) continue; seen.add(t.tx);
    const cands = d.list.filter(o => open(o) && (o.coin || 'usdt') === ck && Date.parse(o.at) - 10 * 60e3 <= (t.at || now));
    let o = cands.find(x => Math.abs(remaining(x) - t.amount) < coinOf(ck).step / 2);
    if (!o) { const near = cands.map(x => ({ x, dif: Math.abs(remaining(x) - t.amount) / Math.max(1, remaining(x)) })).filter(c => c.dif <= TOL).sort((a, b) => a.dif - b.dif)[0]; o = near && near.x; }
    if (!o) { d.unmatched = d.unmatched || []; d.unmatched.push({ tx: t.tx, coin: ck, amount: rn(coinOf(ck), t.amount), at: new Date(t.at || now).toISOString(), from: t.from || null }); log.push('unmatched ' + t.amount + ' ' + ck); continue; }
    applyTransfer(o, t, now); log.push((o.status === 'paid' ? 'paid ' : 'partial ') + o.id + ' ' + t.amount);
    if (o.status === 'paid' && !o.grant) paid.push(o);
  }
  return paid;
}
function applyTransfer(o, t, now) {
  const c = coinOf(o.coin);
  o.txs = o.txs || []; if (o.txs.some(x => x.tx === t.tx)) return;
  o.txs.push({ tx: t.tx, amount: rn(c, t.amount), at: new Date(t.at || now).toISOString() });
  o.received = rn(c, (+o.received || 0) + t.amount);
  if (o.received >= +(o.amount !== undefined ? o.amount : o.usdt) * PAID_SHARE) { o.status = 'paid'; o.paidAt = o.paidAt || new Date(t.at || now).toISOString(); } else o.status = 'partial';
}

let lastSweep = 0, sweeping = null;
async function sweep(admin, o) {
  o = o || {}; const now = Date.now();
  if (!o.force && now - lastSweep < 8000) return { ok: true, skipped: 'recent' };
  if (sweeping) return sweeping;
  sweeping = (async () => {
    lastSweep = Date.now();
    const d = await load(admin); expireOld(d, now);
    const opens = d.list.filter(open); const log = [];
    let matched = [];
    if (opens.length) {
      // one pass per coin: its own address, its own chain, its own orders
      for (const ck of coinKeys()) {
        const mine = opens.filter(x => (x.coin || 'usdt') === ck); if (!mine.length) continue;
        const addr = await address(admin, ck); if (!addr) { log.push('no address ' + ck); continue; }
        const since = Math.min(...mine.map(x => Date.parse(x.at))) - 10 * 60e3;
        let ts; try { ts = await COINS[ck].transfersTo(addr, since); }
        catch (e) { log.push(ck + ' chain: ' + e.message); console.error('crypto chain', ck, e.message); continue; }
        const paid = matchInto(d, ts, now, log, ck);
        await save(admin, d);
        for (const ord of paid) { try { ord.grant = await grant(admin, ord); } catch (e) { ord.grant = { error: String(e.message || e).slice(0, 200) }; console.error('crypto grant', ord.id, e.message); } }
        if (paid.length) await save(admin, d);
        matched = matched.concat(paid.map(x => x.id));
      }
      const fresh = (d.unmatched || []).filter(u => !u.told);
      if (fresh.length) {
        fresh.forEach(u => { u.told = true; }); await save(admin, d);
        for (const ck of coinKeys()) {                       // one note per coin, so it names the coin that arrived
          const mine = fresh.filter(u => (u.coin || 'usdt') === ck); if (!mine.length) continue;
          alert(COINS[ck].label + ' received without an order', mine.map(u => ['Transfer', u.amount + ' ' + COINS[ck].label + ' · ' + u.at + ' · ' + u.tx])).catch(() => {});
        }
      }
    }
    d.last = { at: new Date().toISOString(), open: opens.length, matched: matched.length, log: log.slice(0, 20) };
    await save(admin, d);
    return { ok: true, open: opens.length, matched, log };
  })();
  try { return await sweeping; } finally { sweeping = null; }
}

async function status(admin, id) {
  await sweep(admin).catch(e => console.error('usdt sweep', e.message));
  const d = await load(admin), o = d.list.find(x => x.id === id); if (!o) return { ok: false, error: 'NOT_FOUND' };
  return { ok: true, order: pub(o), granted: !!(o.grant && o.grant.granted) };
}

async function claim(admin, id, txid) {
  const d = await load(admin), o = d.list.find(x => x.id === id); if (!o) return { ok: false, error: 'NOT_FOUND' };
  if (o.status === 'paid') return { ok: true, order: pub(o) };
  const c = coinOf(o.coin), addr = await address(admin, c.key);
  if (!addr) return { ok: false, error: 'COIN_UNAVAILABLE' };
  const t = await c.transferById(txid, addr); if (t.error) return { ok: false, error: t.error };
  if (d.list.some(x => (x.txs || []).some(y => y.tx === t.tx))) return { ok: false, error: 'USED' };
  if (Date.parse(o.at) - 10 * 60e3 > t.at) return { ok: false, error: 'TOO_OLD' };
  applyTransfer(o, t, Date.now()); (d.unmatched || []).forEach(u => { if (u.tx === t.tx) u.attached = o.id; }); await save(admin, d);
  if (o.status === 'paid' && !o.grant) { try { o.grant = await grant(admin, o); } catch (e) { o.grant = { error: String(e.message || e).slice(0, 200) }; } await save(admin, d); }
  return { ok: true, order: pub(o) };
}

/* --- the grant: the same steps as a paid Stripe checkout (api/stripe/webhook.js) --- */
async function findUser(admin, email) {
  for (let page = 1; page <= 20; page++) {
    const r = await admin.auth.admin.listUsers({ page, perPage: 1000 }); if (r.error) throw new Error('listUsers: ' + r.error.message);
    const hit = (r.data.users || []).find(u => normEmail(u.email) === email); if (hit) return hit;
    if ((r.data.users || []).length < 1000) break;
  }
  return null;
}
async function alert(title, rows) { try { await require('../stripe/webhook.js').alertFtm(title, rows); } catch (e) { console.error('usdt alert', e.message); } }
const cl = o => coinOf(o && o.coin).label;
/* A paid investment order: the customer gets an account if they have none, and the engine records the deposit under
   the order's own id, so a second sweep can never record it twice. */
async function grantInvestment(admin, o) {
  const email = o.email, out = { granted: false, invited: false, engine: null };
  let userId = null; const known = await findUser(admin, email);
  if (known) userId = known.id;
  if (!known || !known.last_sign_in_at) {
    try { const s = await require('./passwordEmail').sendPasswordEmail(admin, email, { name: o.name, product: 'invest' }); userId = userId || s.userId; out.invited = true; }
    catch (e) {
      console.error('crypto invest: password email failed', e.message); out.mail = e.message;
      if (!userId) { const again = await findUser(admin, email).catch(() => null); userId = again && again.id; }
      if (!userId) { const cu = await admin.auth.admin.createUser({ email, email_confirm: true }); userId = cu.data && cu.data.user && cu.data.user.id; }
    }
  }
  if (!userId) { out.error = 'NO_USER_ID'; await alert(cl(o) + ' investment received but no account', [['Customer', email], ['Amount', o.eur + ' EUR'], ['Order', o.id]]); return out; }
  if (o.name) { const u = await admin.auth.admin.updateUserById(userId, { user_metadata: { full_name: o.name } }); if (u.error) console.error('crypto invest name', u.error.message); }
  if (process.env.FTM_ENGINE_URL && process.env.FTM_WEBSITE_API_TOKEN) {
    const { callEngine } = require('./engineClient');
    const h = require('crypto').createHash('sha256').update('ftm-invest:crypto_' + o.id).digest('hex');
    const client_request_id = h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-a' + h.slice(17, 20) + '-' + h.slice(20, 32);
    const who = { authSubject: userId, authEmail: email }, amount = (+o.eur).toFixed(2);
    try {
      const cur = await callEngine('/api/v1/customer/investment', Object.assign({ method: 'GET' }, who));
      const c = cur.ok && cur.body && cur.body.contract, isOpen = c && (c.status === 'PENDING_FUNDING' || c.status === 'ACTIVE');
      const r = isOpen
        ? await callEngine('/api/v1/customer/investment/deposits', Object.assign({ method: 'POST', body: { amount, client_request_id } }, who))
        : await callEngine('/api/v1/customer/investment/contracts', Object.assign({ method: 'POST', body: { amount, terms_version: (cur.body && cur.body.terms && cur.body.terms.terms_version) || '2026-11-06', client_request_id } }, who));
      out.engine = r.ok ? ((isOpen ? 'deposit ' : 'contract ') + ((r.body && r.body.repeated) ? 'repeated ' : 'recorded ') + amount) : ('engine refused ' + r.status + ' ' + ((r.body && r.body.error) || ''));
      out.granted = !!r.ok;
    } catch (e) { out.engine = 'failed: ' + e.message; }
    if (!out.granted) await alert(cl(o) + ' investment not passed to the FTM engine', [['Customer', email], ['Amount', o.eur + ' EUR'], ['Engine', String(out.engine)], ['Order', o.id]]);
  } else out.engine = 'not configured';
  await alert(cl(o) + ' investment received: ' + o.eur + ' EUR', [['Customer', email], ['Amount', o.eur + ' EUR'], ['Received', o.received + ' ' + cl(o)], ['Transactions', (o.txs || []).map(t => t.tx).join(', ')], ['Engine', String(out.engine)], ['Order', o.id]]);
  return out;
}
/* A paid prop order: the account is written into FTM prop as confirmed, so staff buy it without anybody checking a
   payment by hand. Written under the crypto order's own id, so a second sweep can never record it twice. */
async function grantProp(admin, o) {
  const Prop = require('./prop'), out = { granted: false, engine: null };
  try {
    const doc = await Prop.get(admin);
    const ref = 'crypto_' + o.id;
    if ((doc.orders || []).some(x => x.ref === ref)) { out.granted = true; out.already = true; return out; }
    const size = (o.prop && o.prop.size) || '100', style = (o.prop && o.prop.style) || 'bal';
    const now = new Date().toISOString();
    doc.orders = (doc.orders || []).concat([{ id: Prop.id(), email: o.email, size, style, fee: Prop.FEE[size],
      at: o.paidAt || now, paid: 'confirmed', paidAt: o.paidAt || now, stage: 'paid', stageAt: now,
      via: coinOf(o.coin).key === 'btc' ? 'btc' : 'usdt', payer: o.name || '', ref,
      note: o.byHand ? 'Confirmed by hand by ' + o.byHand.by + (o.byHand.note ? ': ' + o.byHand.note : '') + (+o.received > 0 ? ' (' + o.received + ' ' + cl(o) + ' seen on the chain)' : '')
        : 'Paid in ' + cl(o) + ': ' + o.received + ' ' + cl(o) }]);
    await Prop.save(admin, doc, o.email);
    out.granted = true;
    /* The member is told at once, like a card payer (31 December 2026: a member paid in USDT and heard nothing). */
    out.email = await Prop.paidEmail(o.email, o.name, size).catch(e => { console.error('crypto prop email:', e.message); return 'failed: ' + e.message; });
    await require('./record').add(admin, { kind: 'member', who: o.email, role: 'member', what: 'prop_paid', target: size, detail: 'crypto · email ' + out.email }).catch(() => {});
  } catch (e) { out.error = e.message; console.error('crypto prop:', e.message); }
  await alert(cl(o) + ' FTM prop account paid: ' + o.eur + ' EUR', [['Customer', o.email], ['Size', (o.prop && o.prop.size) || '?'],
    ['Style', (o.prop && o.prop.style) || '?'], ['Received', o.received + ' ' + cl(o)], ['Order', o.id], ['Written into FTM prop', String(out.granted)]]);
  return out;
}
async function grant(admin, o) {
  if (o.kind === 'invest') return grantInvestment(admin, o);
  if (o.kind === 'prop') return grantProp(admin, o);
  const pl = PLANS[o.plan] || PLANS.annual, email = o.email, out = { granted: false, invited: false, engine: null, affiliate: null };
  let userId = null; const known = await findUser(admin, email);
  if (known) userId = known.id;
  if (!known || !known.last_sign_in_at) {
    try { const s = await require('./passwordEmail').sendPasswordEmail(admin, email, { name: o.name, product: 'auto' }); userId = userId || s.userId; out.invited = true; }
    catch (e) {
      console.error('usdt: password email failed', e.message); out.mail = e.message;
      if (!userId) { const again = await findUser(admin, email).catch(() => null); userId = again && again.id; }
      if (!userId) { const cu = await admin.auth.admin.createUser({ email, email_confirm: true }); userId = cu.data && cu.data.user && cu.data.user.id; }
      await alert(cl(o) + ' payment received but the password email failed', [['Customer', email], ['Error', e.message], ['Order', o.id]]);
    }
  }
  if (!userId) { out.error = 'NO_USER_ID'; await alert(cl(o) + ' payment received but no account', [['Customer', email], ['Order', o.id]]); return out; }
  if (o.name) { const u = await admin.auth.admin.updateUserById(userId, { user_metadata: { full_name: o.name } }); if (u.error) console.error('usdt name', u.error.message); }
  const ex = await admin.from('profiles').select('products').eq('id', userId).maybeSingle();
  const cur = (ex.data && ex.data.products) || [], next = cur.indexOf('auto') > -1 ? cur : cur.concat(['auto']);
  const w = await admin.from('profiles').upsert({ id: userId, products: next });
  if (w.error) { out.error = 'PROFILE_WRITE_FAILED'; out.detail = w.error.message; } else out.granted = true;
  // engine billing: ACTIVE until the plan's end (lifetime: no end)
  if (process.env.FTM_ENGINE_URL && process.env.FTM_WEBSITE_API_TOKEN) {
    const { callEngine } = require('./engineClient');
    await callEngine('/api/v1/customer/me', { method: 'GET', authSubject: userId, authEmail: email, timeoutMs: 6000 }).catch(e => console.error('usdt engine me', e.message));
    const body = { stripe_event_id: 'usdt_' + o.id, event_type: 'usdt.payment', status: 'ACTIVE', email };
    if (pl.months === null) body.lifetime = true; else { const dt = new Date(o.paidAt || Date.now()); dt.setUTCMonth(dt.getUTCMonth() + pl.months); body.period_end = dt.toISOString(); }
    try { const r = await callEngine('/api/v1/billing/subscription', { method: 'PUT', body, timeoutMs: 8000 }); out.engine = r.ok ? ('engine ' + (r.body && r.body.unmatched ? 'unmatched' : 'applied')) : ('engine error ' + r.status); }
    catch (e) { out.engine = 'failed: ' + e.message; }
    if (/unmatched|error|failed/.test(out.engine)) await alert(cl(o) + ' payment not passed to the FTM engine', [['Customer', email], ['Engine', out.engine], ['Order', o.id]]);
  } else out.engine = 'not configured';
  // affiliate commission, keyed by the order so a second sweep never counts it twice
  try { const A = require('./affiliate'); out.affiliate = await A.onPayment(admin, { id: 'usdt_' + o.id, email, name: o.name, amountCents: Math.round(o.eur * 100), currency: 'eur', promoCode: o.code || null, at: Date.parse(o.paidAt || new Date().toISOString()), kind: 'plan' }); }
  catch (e) { out.affiliate = { error: e.message }; console.error('usdt affiliate', e.message); }
  await alert(cl(o) + ' payment received: ' + pl.name, [['Customer', email], ['Plan', pl.name + ' · ' + o.eur + ' EUR' + (o.discount ? ' (5% off with ' + o.code + ')' : '')], ['Received', o.received + ' ' + cl(o)], ['Transactions', (o.txs || []).map(t => t.tx).join(', ')], ['Website plan', out.granted ? 'granted' : 'NOT granted: ' + (out.error || '')], ['Engine', String(out.engine)], ['Order', o.id]]);
  return out;
}

/* What this email has paid in USDT: for the login safety net and the billing page (plan name, end date). */
/* --- what FTM staff see and do (owner 31 December 2026: a member paid a prop fee in USDT, the coin was in the
   wallet, and the console showed nothing: "at least after the customer has signified that they paid, on the staff
   we should have somewhere to confirm it"). The chain is still read by itself; this is the person's way when the
   chain and the order do not meet (a different network, a rounded amount, an explorer down). --- */
async function pendingList(admin, kind) {
  const d = await load(admin), now = Date.now(); expireOld(d, now);
  const recent = (o, days) => now - Date.parse(o.at) < days * 86400e3;
  const orders = d.list.filter(o => (!kind || (o.kind || 'plan') === kind) && (open(o) || (o.status === 'expired' && recent(o, 14))))
    .map(o => Object.assign(pub(o), { name: o.name || '', txs: (o.txs || []).slice(-3), byHand: o.byHand || null }));
  const unmatched = (d.unmatched || []).filter(u => !u.attached && recent(u, 30));
  return { orders, unmatched, last: d.last || null };
}
async function confirmByHand(admin, id, by, note) {
  const d = await load(admin), o = d.list.find(x => x.id === id); if (!o) return { ok: false, error: 'NOT_FOUND' };
  if (o.status === 'paid') return { ok: true, order: pub(o), grant: o.grant || null, already: true };
  const now = new Date().toISOString();
  o.status = 'paid'; o.paidAt = o.paidAt || now; o.byHand = { by: String(by || ''), at: now, note: String(note || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 300) };
  await save(admin, d);
  if (!o.grant) { try { o.grant = await grant(admin, o); } catch (e) { o.grant = { error: String(e.message || e).slice(0, 200) }; } await save(admin, d); }
  return { ok: true, order: pub(o), grant: o.grant };
}
async function refuseOrder(admin, id, by) {
  const d = await load(admin), o = d.list.find(x => x.id === id); if (!o) return { ok: false, error: 'NOT_FOUND' };
  if (o.status === 'paid') return { ok: false, error: 'ALREADY_PAID' };
  o.status = 'refused'; o.refused = { by: String(by || ''), at: new Date().toISOString() }; await save(admin, d);
  return { ok: true, order: pub(o) };
}

async function paidFor(admin, email) {
  if (!admin) { const { createClient } = require('@supabase/supabase-js'); if (!process.env.SUPABASE_URL) return { products: [] }; admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY); }
  email = normEmail(email); const d = await load(admin); let best = null;
  d.list.filter(o => o.status === 'paid' && o.email === email).forEach(o => {
    const pl = PLANS[o.plan]; if (!pl) return;
    if (pl.months === null) { best = { lifetime: true, plan: 'LIFETIME' }; return; }
    if (best && best.lifetime) return;
    const dt = new Date(o.paidAt || o.at); dt.setUTCMonth(dt.getUTCMonth() + pl.months);
    if (!best || dt.toISOString() > best.period_end) best = { period_end: dt.toISOString(), plan: pl.plan };
  });
  return Object.assign({ products: best ? ['auto'] : [] }, best || {});
}
/* Paid orders as finance rows for the staff console, next to the Stripe payments. */
async function paymentsList(admin) {
  const d = await load(admin);
  return d.list.filter(o => o.status === 'paid').map(o => ({ at: o.paidAt || o.at, amount: o.eur, currency: 'EUR', plan: o.kind === 'invest' ? 'Investment' : o.kind === 'prop' ? 'FTM prop account' : ((PLANS[o.plan] || {}).name || o.plan), email: o.email, via: cl(o), usdt: o.received, coin: coinOf(o.coin).key, kind: o.kind || 'plan', link: null }));
}
async function qrSvg(text) {
  try { return await require('qrcode').toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0b1640', light: '#ffffff' } }); } catch (e) { return ''; }
}
module.exports = { PLANS, DISCOUNT_PCT, INVEST_MIN, INVEST_MAX, USDT_CONTRACT, DEFAULT_ADDRESS, COINS, coinOf, coins, validAddress, sameAddr, base58Hex, address, setAddress, usdPerEur, quote, createOrder, createInvestOrder, createPropOrder, status, sweep, claim, grant, paidFor, paymentsList, qrSvg, matchInto, applyTransfer, remaining, pendingList, confirmByHand, refuseOrder, _load: load, _save: save };
