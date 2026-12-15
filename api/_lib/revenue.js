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
module.exports = { payments, byCurrency, planOf, stripePayments, stripeKey, KEY };
