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
const Fx = require('../../_lib/fx');
const Staff = require('../../_lib/staff');
const Mail = require('../../_lib/mail');

const n2 = v => Math.round((+v || 0) * 100) / 100;

/* A shareholder's dividend: their share of every euro FTM has taken in, less what FTM has already paid them.
   Every group the member belongs to is counted (Board.partsFor, the same formula the shares page reads), and
   every currency is turned into euros by the server's own rates, so a dollar payment is not quietly dropped. */
async function sharesOwed(admin, email, T) {
  try {
    const d = await Board.get(admin);
    const me = String(email || '').toLowerCase();
    const mine = (d.holders || []).filter(h => h.email && String(h.email).toLowerCase() === me);
    if (!mine.length) return 0;
    const pct = Board.revPctOf(Board.partsFor(d.holders, mine, Fin.SPLIT));
    if (!(T && T.revenue > 0) || !(pct > 0)) return 0;
    const earned = T.revenue * pct / 100;
    const ids = mine.map(h => h.id);
    const paidCur = {};
    (d.payouts || []).filter(x => ids.indexOf(x.holder) !== -1).forEach(x => {
      const c = String(x.cur || 'EUR').toUpperCase();
      paidCur[c] = (paidCur[c] || 0) + (+x.amount || 0);
    });
    const out = (await Fx.toEur(admin, paidCur)).amount;
    return Math.max(0, n2(earned - out));
  } catch (e) { console.error('payout shares:', e.message); return 0; }
}

/* What FTM still owes someone it employs, from the one salary formula the staff console writes and reads. */
async function payOwed(admin, email) {
  try {
    const T = await Staff.team(admin);
    const row = (T || []).filter(m => String(m.email || '').toLowerCase() === String(email || '').toLowerCase())[0];
    if (!row) return 0;
    const o = Staff.owedFor(row);
    if (!o || !(o.owed > 0)) return 0;
    const e = await Fx.toEur(admin, { [String(o.cur || 'EUR').toUpperCase()]: o.owed });
    return Math.max(0, n2(e.amount));
  } catch (e) { console.error('payout staff pay:', e.message); return 0; }
}

async function affOwed(admin, email) {
  try { const s = await Aff.summary(admin, email); return (s && s.stats && (s.stats.currency || 'EUR') === 'EUR') ? Math.max(0, n2(s.stats.payable)) : 0; }
  catch (e) { console.error('payout affiliate:', e.message); return 0; }
}

async function earnOwed(admin, email) {
  try { const doc = await Earn.get(admin); const d = Earn.dashboard(doc, email, new Date()); return d && d.joined ? Math.max(0, n2(d.owed)) : 0; }
  catch (e) { console.error('payout earn daily:', e.message); return 0; }
}

/* What a member may take out right now, and what FTM holds back until it has grown (owner 18 December 2026:
   "FTM will start paying shareholders after we hit 50,000 euros. In income, not revenue, in income... Also, staff
   salaries will also begin paying after we hit 50K revenue"). A member's own earnings - Sub-Earn, affiliates,
   FTM prop - are never held back. The gates are measured on FTM's whole life, by the one rule in finance.js. */
async function readyFor(admin, email) {
  const T = await Rev.totals(admin).catch(() => null);
  const gates = Fin.gates(T);
  const [shares, aff, earn, pay] = await Promise.all([
    sharesOwed(admin, email, T), affOwed(admin, email), earnOwed(admin, email), payOwed(admin, email)
  ]);
  const from = [], held = [];
  const part = (k, amount, gate) => {
    if (!(amount > 0)) return;
    if (gate && !gate.open) held.push({ k, amount, gate: gate.key });
    else from.push({ k, amount });
  };
  part('shares', shares, gates.dividends);
  part('aff', aff, null);
  part('earnday', earn, null);
  part('pay', pay, gates.salaries);
  const total = n2(from.reduce((a, x) => a + x.amount, 0));
  return { shares, aff, earn, pay, total, from, held, gates,
    locked: n2(held.reduce((a, x) => a + x.amount, 0)), earned: n2(shares + aff + earn + pay) };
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
      return res.status(200).json({ ok: true, ready: left, earned: R.earned, open,
        parts: { shares: R.shares, aff: R.aff, earnday: R.earn, pay: R.pay }, held: R.held, locked: R.locked,
        gates: R.gates, requests: mine, networks: Pay.NETWORKS });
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
