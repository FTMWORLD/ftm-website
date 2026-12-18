/* Every payment that ever entered FTM, in ONE place (owner 15 December 2026: each principal shareholder must see
   their slice of the 10% in their own client area, and it must count itself).
   Until today only the staff console read the payments, inside api/v1/staff.js. The shareholder page needs the same
   list, so it lives here and both read it: the console (op fin_rev) and api/v1/shares.js.
   The list is cached in the private bucket at staff/fin-rev.json and read again from Stripe when it is older than
   ten minutes, so nobody has to open a page for a figure to be right. Money only: no names leave this file. */
const P = require('./push');

const KEY = 'staff/fin-rev.json';
const FRESH = 10 * 60e3;
function within(ms, p) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT')), ms))]); }
function stripeKey() { return process.env.STRIPE_SECRET_KEY || process.env.STRIPE_API_KEY || process.env.STRIPE_RESTRICTED_KEY || ''; }
function planOf(link) {
  try {
    const W = require('../stripe/webhook.js');
    const p = (W.PAYMENT_LINK_PRODUCT || {})[link];
    if (!p) return 'Other';
    if (p === 'invest') return 'Investment';
    const m = (W.PLAN_MONTHS || {})[link];
    return m === null ? 'Lifetime' : m >= 60 ? '5 Years' : 'Annual';
  } catch (e) { return 'Other'; }
}
async function stripePayments(since) {
  const key = stripeKey(); if (!key) return null;
  const out = []; let after = null;
  for (let i = 0; i < 30; i++) {
    const url = 'https://api.stripe.com/v1/checkout/sessions?limit=100&created[gte]=' + Math.floor(since / 1000) + (after ? '&starting_after=' + after : '');
    const r = await within(8000, fetch(url, { headers: { Authorization: 'Bearer ' + key } })); if (!r.ok) break;
    const j = await r.json();
    (j.data || []).forEach(s => {
      if (s.status === 'complete' && (s.payment_status === 'paid' || s.payment_status === 'no_payment_required')) {
        out.push({ id: s.id, at: new Date(s.created * 1000).toISOString(), amount: (s.amount_total || 0) / 100, currency: String(s.currency || '').toUpperCase(), email: (s.customer_details && s.customer_details.email) || s.customer_email || '', link: s.payment_link || null });
      }
    });
    if (!j.has_more || !j.data.length) break;
    after = j.data[j.data.length - 1].id;
  }
  return out;
}
/* The payments, newest first. { at, list } or { at, list: null, reason } when FTM cannot read Stripe yet. */
async function payments(admin, force) {
  const cached = await P.read(admin, KEY, null);
  if (!force && cached && Date.now() - Date.parse(cached.at) < FRESH) return cached;
  const since = Date.UTC(new Date().getUTCFullYear() - 3, 0, 1);
  const stripeAll = await stripePayments(since).catch(() => null);
  const usdtAll = await require('./usdt').paymentsList(admin).catch(() => []);
  if (stripeAll === null && !usdtAll.length) {
    if (cached) return cached;
    return { at: new Date().toISOString(), list: null, reason: 'NO_STRIPE_KEY' };
  }
  const list = (stripeAll || []).concat(usdtAll)
    .map(x => ({ at: x.at, amount: x.amount, currency: x.currency, plan: x.plan || planOf(x.link), via: x.via || 'Stripe' }))
    .sort((a, b) => b.at.localeCompare(a.at));
  const out = { at: new Date().toISOString(), list };
  try { await P.write(admin, KEY, out); } catch (e) { console.error('revenue write', e.message); }
  return out;
}
/* What came in, added up per currency, so the page can convert with the rates it already has. */
function byCurrency(list) {
  const o = {};
  (list || []).forEach(x => { const c = String(x.currency || 'EUR').toUpperCase(); o[c] = Math.round(((o[c] || 0) + (+x.amount || 0)) * 100) / 100; });
  return o;
}
/* FTM's income over a period: what came in, and what the same days cost to run (owner 18 December 2026).
   One place, so the shareholder page and the portfolio can never disagree. The currencies stay apart: the page
   adds them up with the exchange rates it already loads. With no dates it covers everything FTM has ever taken. */
async function income(admin, from, to) {
  const rev = await payments(admin);
  if (!rev || !rev.list) return null;
  const L = rev.list, day = x => String(x.at || '').slice(0, 10);
  const F = from || (L.length ? day(L[L.length - 1]) : null) || new Date().toISOString().slice(0, 10);
  const T = to || new Date().toISOString().slice(0, 10);
  const got = L.filter(x => day(x) >= F && day(x) <= T);
  let costCur = {};
  try {
    const Fin = require('./finance');
    const fin = await Fin.get(admin);
    const pay = await Fin.paidOut(admin);
    costCur = Fin.spent((fin.items || []).concat(pay), F, T);
  } catch (e) { console.error('FTM income costs:', e.message); }
  return { at: rev.at, from: F, to: T, payments: got.length, first: got.length ? got[got.length - 1].at : null,
    inCur: byCurrency(got), byCur: byCurrency(got), costCur };
}
/* FTM's revenue and its income as ONE euro figure each (owner 18 December 2026: dividends start at 50,000 of
   income, salaries at 50,000 of revenue). The currencies are added up with the server's own rates, and `exact`
   says whether every one of them had a rate. Null when FTM cannot read its payments yet. */
async function totals(admin, from, to) {
  const inc = await income(admin, from, to);
  if (!inc) return null;
  const Fx = require('./fx');
  const R = await Fx.rates(admin).catch(() => null);
  const rev = Fx.eur(inc.inCur, R), cost = Fx.eur(inc.costCur, R);
  const net = Math.round((rev.amount - cost.amount) * 100) / 100;
  return { at: inc.at, from: inc.from, to: inc.to, payments: inc.payments, cur: 'EUR',
    revenue: rev.amount, cost: cost.amount, income: net, exact: rev.exact && cost.exact };
}

module.exports = { payments, byCurrency, income, totals, planOf, stripePayments, stripeKey, KEY };
