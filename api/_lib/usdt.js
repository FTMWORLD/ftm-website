/* USDT subscriptions paid straight to FTM's own address, no payment company (owner 8 Dec 2026: "most people around the
   world cannot use their card"; "I would like it to go directly to my USDT address").
   - One FTM address on the TRON network (TRC-20 USDT). Only the public address is stored; no keys anywhere.
   - An order gets its own exact amount (the plan price in EUR at the live rate, plus a few unique cents), so an incoming
     transfer is matched to its order by amount; the customer never types the address (wallet link / QR / copy button).
   - sweep(): reads the public blockchain (TronGrid) for USDT transfers to the address, matches them to open orders and
     grants the plan exactly as a Stripe payment does: account + password email, profile plan, engine billing ACTIVE
     with the plan's end date, affiliate commission (5% off the first payment with a code, 10%/20% commission), FTM alert.
   - claim(): the customer pastes a transaction id when the automatic check has not seen it yet.
   Storage (private bucket, api/_lib/push.js): pay/usdt-orders.json {list:[order]}, pay/usdt-config.json {address}. */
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
const normEmail = e => String(e || '').trim().toLowerCase();
const r2 = x => Math.round(x * 100) / 100;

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

/* --- config --- */
async function address(admin) {
  const c = await P.read(admin, CONF, null);
  const a = (c && c.address) || process.env.FTM_USDT_ADDRESS || DEFAULT_ADDRESS;
  return validAddress(a) ? a : DEFAULT_ADDRESS;
}
async function setAddress(admin, a) {
  a = String(a || '').trim(); if (!validAddress(a)) return { ok: false, error: 'ADDRESS' };
  await P.write(admin, CONF, { address: a, at: new Date().toISOString() }); return { ok: true, address: a };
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
function remaining(o) { return r2(Math.max(0, +o.usdt - (+o.received || 0))); }
function expireOld(d, now) { d.list.forEach(o => { if (open(o) && now - Date.parse(o.at) > OPEN_HOURS * 3600e3 && !(+o.received > 0)) o.status = 'expired'; }); }

/* Price of a plan for this customer: the affiliate code takes 5% off a first payment, as the Stripe promotion code does. */
async function quote(admin, planKey, email, code) {
  const pl = PLANS[planKey]; if (!pl) return { ok: false, error: 'PLAN' };
  email = normEmail(email);
  let aff = null, discount = 0, why = '';
  if (code) {
    const A = require('./affiliate'), I = await A.idx(admin), a = I.affs[A.normCode(code)];
    if (!a || a.status !== 'approved') why = 'CODE';
    else if (email && A.isSelf(a, email, '')) why = 'OWN';
    else if (email && await paidBefore(admin, email)) why = 'NOT_FIRST';
    else { aff = a.code; discount = r2(pl.eur * DISCOUNT_PCT / 100); }
  }
  const eur = r2(pl.eur - discount), rate = await usdPerEur();
  return { ok: true, plan: planKey, name: pl.name, list: pl.eur, discount, eur, code: aff, codeProblem: why || undefined, rate, usdt: r2(eur * rate) };
}
async function paidBefore(admin, email) {
  const d = await load(admin); if (d.list.some(o => o.status === 'paid' && o.email === email)) return true;
  const L = await P.read(admin, 'aff/commissions.json', { list: [] }) || { list: [] };
  return (L.list || []).some(r => r.customer === email);
}

async function createOrder(admin, b) {
  const email = normEmail(b.email), pl = PLANS[b.plan];
  if (!pl) return { ok: false, error: 'PLAN' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return { ok: false, error: 'BAD_EMAIL' };
  try { if (require('./disposable')(email)) return { ok: false, error: 'DISPOSABLE_EMAIL' }; } catch (e) { /* no list */ }
  const q = await quote(admin, b.plan, email, b.code); if (!q.ok) return q;
  const d = await load(admin), now = Date.now(); expireOld(d, now);
  // Reuse the customer's open order for the same plan instead of piling up amounts.
  const again = d.list.find(o => open(o) && o.email === email && o.plan === b.plan && !(+o.received > 0) && now - Date.parse(o.at) < 6 * 3600e3);
  if (again) return { ok: true, order: pub(again), address: await address(admin), reused: true };
  const used = new Set(d.list.filter(open).map(o => String(o.usdt)));
  let usdt = null;
  for (let k = 1; k < 100; k++) { const c = r2(q.usdt + k / 100).toFixed(2); if (!used.has(c)) { usdt = c; break; } }
  if (!usdt) return { ok: false, error: 'BUSY' };
  const id = require('crypto').randomBytes(6).toString('hex');
  const o = { id, email, name: String(b.name || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 80), plan: b.plan, list: q.list, discount: q.discount, eur: q.eur, rate: q.rate, usdt, code: q.code || null,
    lang: String(b.lang || 'en').slice(0, 8), uid: b.uid || null, at: new Date(now).toISOString(), status: 'open', received: 0, txs: [] };
  d.list.push(o); await save(admin, d);
  return { ok: true, order: pub(o), address: await address(admin) };
}
function pub(o) { return { id: o.id, plan: o.plan, name: (PLANS[o.plan] || {}).name, list: o.list, discount: o.discount, eur: o.eur, usdt: o.usdt, code: o.code, status: o.status, received: r2(+o.received || 0), remaining: remaining(o), at: o.at, paidAt: o.paidAt || null, loggedIn: !!o.uid }; }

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
function matchInto(d, transfers, now, log) {
  const seen = new Set(); d.list.forEach(o => (o.txs || []).forEach(t => seen.add(t.tx))); (d.unmatched || []).forEach(t => seen.add(t.tx));
  const paid = [];
  for (const t of transfers) {
    if (!t.tx || seen.has(t.tx) || !(t.amount > 0)) continue; seen.add(t.tx);
    const cands = d.list.filter(o => open(o) && Date.parse(o.at) - 10 * 60e3 <= (t.at || now));
    let o = cands.find(x => Math.abs(remaining(x) - t.amount) < 0.005);
    if (!o) { const near = cands.map(x => ({ x, dif: Math.abs(remaining(x) - t.amount) / Math.max(1, remaining(x)) })).filter(c => c.dif <= TOL).sort((a, b) => a.dif - b.dif)[0]; o = near && near.x; }
    if (!o) { d.unmatched = d.unmatched || []; d.unmatched.push({ tx: t.tx, amount: r2(t.amount), at: new Date(t.at || now).toISOString(), from: t.from || null }); log.push('unmatched ' + t.amount); continue; }
    applyTransfer(o, t, now); log.push((o.status === 'paid' ? 'paid ' : 'partial ') + o.id + ' ' + t.amount);
    if (o.status === 'paid' && !o.grant) paid.push(o);
  }
  return paid;
}
function applyTransfer(o, t, now) {
  o.txs = o.txs || []; if (o.txs.some(x => x.tx === t.tx)) return;
  o.txs.push({ tx: t.tx, amount: r2(t.amount), at: new Date(t.at || now).toISOString() });
  o.received = r2((+o.received || 0) + t.amount);
  if (o.received >= +o.usdt * PAID_SHARE) { o.status = 'paid'; o.paidAt = o.paidAt || new Date(t.at || now).toISOString(); } else o.status = 'partial';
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
      const since = Math.min(...opens.map(x => Date.parse(x.at))) - 10 * 60e3;
      const addr = await address(admin);
      const ts = await transfersTo(addr, since);
      const paid = matchInto(d, ts, now, log);
      await save(admin, d);
      for (const ord of paid) { try { ord.grant = await grant(admin, ord); } catch (e) { ord.grant = { error: String(e.message || e).slice(0, 200) }; console.error('usdt grant', ord.id, e.message); } }
      if (paid.length) await save(admin, d);
      const fresh = (d.unmatched || []).filter(u => !u.told); if (fresh.length) { fresh.forEach(u => { u.told = true; }); await save(admin, d); alert('USDT received without an order', fresh.map(u => ['Transfer', u.amount + ' USDT · ' + u.at + ' · ' + u.tx])).catch(() => {}); }
      matched = paid.map(x => x.id);
    } else await save(admin, d);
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
  const t = await transferById(txid, await address(admin)); if (t.error) return { ok: false, error: t.error };
  if (d.list.some(x => (x.txs || []).some(y => y.tx === t.tx))) return { ok: false, error: 'USED' };
  if (Date.parse(o.at) - 10 * 60e3 > t.at) return { ok: false, error: 'TOO_OLD' };
  applyTransfer(o, t, Date.now()); await save(admin, d);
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
async function grant(admin, o) {
  const pl = PLANS[o.plan] || PLANS.annual, email = o.email, out = { granted: false, invited: false, engine: null, affiliate: null };
  let userId = null; const known = await findUser(admin, email);
  if (known) userId = known.id;
  if (!known || !known.last_sign_in_at) {
    try { const s = await require('./passwordEmail').sendPasswordEmail(admin, email, { name: o.name, product: 'auto' }); userId = userId || s.userId; out.invited = true; }
    catch (e) {
      console.error('usdt: password email failed', e.message); out.mail = e.message;
      if (!userId) { const again = await findUser(admin, email).catch(() => null); userId = again && again.id; }
      if (!userId) { const cu = await admin.auth.admin.createUser({ email, email_confirm: true }); userId = cu.data && cu.data.user && cu.data.user.id; }
      await alert('USDT payment received but the password email failed', [['Customer', email], ['Error', e.message], ['Order', o.id]]);
    }
  }
  if (!userId) { out.error = 'NO_USER_ID'; await alert('USDT payment received but no account', [['Customer', email], ['Order', o.id]]); return out; }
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
    if (/unmatched|error|failed/.test(out.engine)) await alert('USDT payment not passed to the FTM engine', [['Customer', email], ['Engine', out.engine], ['Order', o.id]]);
  } else out.engine = 'not configured';
  // affiliate commission, keyed by the order so a second sweep never counts it twice
  try { const A = require('./affiliate'); out.affiliate = await A.onPayment(admin, { id: 'usdt_' + o.id, email, name: o.name, amountCents: Math.round(o.eur * 100), currency: 'eur', promoCode: o.code || null, at: Date.parse(o.paidAt || new Date().toISOString()), kind: 'plan' }); }
  catch (e) { out.affiliate = { error: e.message }; console.error('usdt affiliate', e.message); }
  await alert('USDT payment received: ' + pl.name, [['Customer', email], ['Plan', pl.name + ' · ' + o.eur + ' EUR' + (o.discount ? ' (5% off with ' + o.code + ')' : '')], ['Received', o.received + ' USDT'], ['Transactions', (o.txs || []).map(t => t.tx).join(', ')], ['Website plan', out.granted ? 'granted' : 'NOT granted: ' + (out.error || '')], ['Engine', String(out.engine)], ['Order', o.id]]);
  return out;
}

/* What this email has paid in USDT: for the login safety net and the billing page (plan name, end date). */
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
  return d.list.filter(o => o.status === 'paid').map(o => ({ at: o.paidAt || o.at, amount: o.eur, currency: 'EUR', plan: (PLANS[o.plan] || {}).name || o.plan, email: o.email, via: 'USDT', usdt: o.received, link: null }));
}
async function qrSvg(text) {
  try { return await require('qrcode').toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0b1640', light: '#ffffff' } }); } catch (e) { return ''; }
}
module.exports = { PLANS, DISCOUNT_PCT, USDT_CONTRACT, DEFAULT_ADDRESS, validAddress, sameAddr, base58Hex, address, setAddress, usdPerEur, quote, createOrder, status, sweep, claim, grant, paidFor, paymentsList, qrSvg, matchInto, applyTransfer, remaining, _load: load };
