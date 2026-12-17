/* /api/v1/customer/payout - taking money out from the Portfolio (owner 17 December 2026).

   "The customer, when you take them to portfolio, they can withdraw, they can then input amount, and then
   we always use only Bitcoin and USDT. But if they decide to withdraw from auto trading, then when they
   click auto trading, then it takes them to the broker's login because the broker has their money."

   GET                                      what FTM owes me, broken down, and every request I have made
   POST {amount, network, address}          ask FTM to send me that money

   The amount is NEVER taken from the page. The server works out what FTM itself holds for this member,
   from the same libraries every other page reads:
     shares      their class's slice of FTM income, less what has already been paid out to them
     affiliates  commission that has passed its holding days
     earn daily  what the daily media support has earned and has not been paid
   Auto Trading is not here (that money is at the broker) and Investment is not here (its unlock rules
   live in the engine and it keeps its own request). Money already asked for and not yet paid is held
   back, so the same euro cannot be requested twice. */

const { createClient } = require('@supabase/supabase-js');
const Pay = require('../../_lib/payout');
const Aff = require('../../_lib/affiliate');
const Earn = require('../../_lib/earnday');
const Board = require('../../_lib/board');
const Fin = require('../../_lib/finance');
const Rev = require('../../_lib/revenue');
const Mail = require('../../_lib/mail');

const n2 = v => Math.round((+v || 0) * 100) / 100;

async function sharesOwed(admin, email) {
  try {
    const d = await Board.get(admin);
    const me = String(email || '').toLowerCase();
    const mine = (d.holders || []).filter(h => h.email && String(h.email).toLowerCase() === me);
    if (!mine.length) return 0;
    const group = mine.some(h => h.group === 'principal') ? 'principal' : mine.some(h => h.group === 'early') ? 'early' : 'public';
    const groupPct = Board.groupPctOf(group, Fin.SPLIT);
    const slicePct = mine.filter(h => h.group === group).reduce((a, h) => a + Board.sliceOf(d.holders, h), 0);
    const rev = await Rev.payments(admin);
    if (!(rev && rev.list)) return 0;
    const byCur = Rev.byCurrency(rev.list);
    // Only euros are counted here; another currency is a figure FTM has not converted, and we never guess one.
    const income = +byCur.EUR || 0;
    const earned = income * (groupPct / 100) * (slicePct / 100);
    const ids = mine.map(h => h.id);
    const out = (d.payouts || []).filter(x => ids.indexOf(x.holder) !== -1 && (x.cur || 'EUR') === 'EUR')
      .reduce((a, x) => a + (+x.amount || 0), 0);
    return Math.max(0, n2(earned - out));
  } catch (e) { console.error('payout shares:', e.message); return 0; }
}

async function affOwed(admin, email) {
  try { const s = await Aff.summary(admin, email); return (s && s.stats && (s.stats.currency || 'EUR') === 'EUR') ? Math.max(0, n2(s.stats.payable)) : 0; }
  catch (e) { console.error('payout affiliate:', e.message); return 0; }
}

async function earnOwed(admin, email) {
  try { const doc = await Earn.get(admin); const d = Earn.dashboard(doc, email, new Date()); return d && d.joined ? Math.max(0, n2(d.owed)) : 0; }
  catch (e) { console.error('payout earn daily:', e.message); return 0; }
}

async function readyFor(admin, email) {
  const [shares, aff, earn] = await Promise.all([sharesOwed(admin, email), affOwed(admin, email), earnOwed(admin, email)]);
  const from = [];
  if (shares > 0) from.push({ k: 'shares', amount: shares });
  if (aff > 0) from.push({ k: 'aff', amount: aff });
  if (earn > 0) from.push({ k: 'earnday', amount: earn });
  return { shares, aff, earn, total: n2(shares + aff + earn), from };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' }); }
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return res.status(200).json({ ok: true, ready: 0, parts: {}, open: 0, requests: [], networks: Pay.NETWORKS });
  const tok = String(req.headers.authorization || '').replace(/^Bearer /i, '');
  if (!tok) return res.status(401).json({ ok: false, error: 'UNAUTHORIZED' });
  const admin = createClient(url, key, { auth: { persistSession: false } });
  let user = null;
  try { const r = await admin.auth.getUser(tok); user = r && r.data && r.data.user; } catch (e) { user = null; }
  if (!user || !user.email) return res.status(401).json({ ok: false, error: 'UNAUTHORIZED' });
  const email = String(user.email).toLowerCase();

  try {
    const [R, doc] = await Promise.all([readyFor(admin, email), Pay.get(admin)]);
    const open = Pay.openOf(doc, email);
    const left = Math.max(0, n2(R.total - open));
    const mine = Pay.mineOf(doc, email).slice().reverse()
      .map(r => ({ id: r.id, at: r.at, amount: r.amount, cur: r.cur, network: r.network, state: r.state, doneAt: r.doneAt, from: r.from }));
    res.setHeader('Cache-Control', 'private, no-store');

    if (req.method === 'GET') {
      return res.status(200).json({ ok: true, ready: left, earned: R.total, open, parts: { shares: R.shares, aff: R.aff, earnday: R.earn }, requests: mine, networks: Pay.NETWORKS });
    }

    const b = req.body || {};
    const amount = n2(b.amount), network = String(b.network || ''), address = String(b.address || '').trim();
    if (!Pay.NETS.length || Pay.NETS.indexOf(network) === -1) return res.status(400).json({ ok: false, error: 'PICK_A_NETWORK' });
    if (!Pay.addressOk(network, address)) return res.status(400).json({ ok: false, error: 'BAD_ADDRESS' });
    if (!(amount > 0)) return res.status(400).json({ ok: false, error: 'ENTER_AN_AMOUNT' });
    if (amount > left + 0.001) return res.status(400).json({ ok: false, error: 'TOO_MUCH', ready: left });

    const row = await Pay.add(admin, email, amount, network, address, R.from.map(x => x.k).join(','));
    Mail.sendMail({
      to: process.env.FTM_MAILBOX || 'ftm@ftmwealthnation.com',
      subject: 'Payout asked for: EUR ' + amount.toFixed(2) + ' · ' + email,
      html: '<p>' + email + ' asked for EUR ' + amount.toFixed(2) + ' in ' + (Pay.NETWORKS[network] || {}).name + '.</p><p>Address: ' + address + '</p><p>FTM staff &gt; Finance &gt; Payouts.</p>'
    }).catch(() => {});
    return res.status(200).json({ ok: true, request: { id: row.id, at: row.at, amount: row.amount, cur: row.cur, network: row.network, state: row.state }, ready: Math.max(0, n2(left - amount)) });
  } catch (e) {
    console.error('FTM payout:', e.message);
    return res.status(500).json({ ok: false, error: 'INTERNAL_SERVER_ERROR' });
  }
};
module.exports.readyFor = readyFor;
