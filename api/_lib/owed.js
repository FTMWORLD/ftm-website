/* Every form of money FTM has to pay, in one place (owner 20 December 2026).

   "On the FTM staff, I do not see in the finance things related to other form of money FTM has to pay. I only
   see this salary for staff. How about the end daily? How about people who have to pay for prop? I told you we
   should have a record of everything in the staff, or is this somewhere else that I can't find?"

   So this file answers one question for the console: what does FTM owe people right now, by kind, and what has
   it already paid of each? Nothing here is typed and nothing here is a second formula. Each kind is read from
   the document that owns it - the same document the member's own page and the Portfolio read - so the two can
   never disagree:

     shares    a shareholder's class share of every euro FTM took in, less what FTM already paid them
     pay       the salary record on each person's row in Team
     earnday   Earn daily: what a member's stars earned, less what has been paid out
     aff       affiliate commission that has passed its holding days
     prop      FTM prop: what members asked to take out of a funded account, and the fees they paid in

   A member's PAYOUT REQUEST is not a kind of its own: it is a slice of the kinds above that they have already
   asked for. It is reported on its own (asked) so the console can show both without counting the same euro
   twice.

   Two kinds wait on the board's rule (api/_lib/finance.js): dividends on FTM income reaching 50,000 and staff
   pay on FTM revenue reaching 50,000. A kind behind a shut gate is still owed - it is simply not payable yet -
   so it is reported with its gate, never hidden. */
const Fx = require('./fx');
const Fin = require('./finance');
const Board = require('./board');
const Earn = require('./earnday');
const Aff = require('./affiliate');
const Prop = require('./prop');
const Pay = require('./payout');
const StaffLib = require('./staff');

const n2 = v => Math.round((+v || 0) * 100) / 100;
const up = v => String(v || 'EUR').toUpperCase();
const addTo = (o, c, v) => { o[up(c)] = n2((o[up(c)] || 0) + (+v || 0)); };

/* Dividends on FTM shares, per person and in total. A member who holds two classes (a founding member who is
   also a public shareholder) is ONE person here: their rows are grouped by email first, the same way
   /api/v1/customer/payout groups them, so nobody is counted twice. Only a shareholder with an email can be
   paid, so only those rows carry an owed figure; the rest are reported as rows still to link. */
async function sharesPart(admin, T) {
  const d = await Board.get(admin);
  const H = d.holders || [];
  const rev = T && +T.revenue > 0 ? +T.revenue : 0;
  const paidOf = {};
  (d.payouts || []).forEach(x => { paidOf[x.holder] = paidOf[x.holder] || {}; addTo(paidOf[x.holder], x.cur, x.amount); });
  const byMail = {};
  H.forEach(h => { if (h.email) (byMail[String(h.email).toLowerCase()] = byMail[String(h.email).toLowerCase()] || []).push(h); });
  const rows = [];
  let earned = 0, paid = 0, waiting = 0;
  for (const mail of Object.keys(byMail)) {
    const mine = byMail[mail];
    const pct = Board.revPctOf(Board.partsFor(H, mine, Fin.SPLIT));
    const got = {};
    mine.forEach(h => Object.keys(paidOf[h.id] || {}).forEach(c => addTo(got, c, paidOf[h.id][c])));
    const gotEur = (await Fx.toEur(admin, got)).amount;
    const mineEarned = n2(rev * pct / 100);
    const owe = Math.max(0, n2(mineEarned - gotEur));
    earned += mineEarned; paid += gotEur;
    if (owe > 0) waiting++;
    rows.push({ email: mail, name: mine[0].name || '', pct, earned: mineEarned, paid: n2(gotEur), owed: owe });
  }
  rows.sort((a, b) => b.owed - a.owed || b.earned - a.earned);
  /* Money FTM paid a shareholder who has no login on their row still belongs in "paid": it left the company. */
  const noMail = H.filter(h => !h.email);
  const extra = {};
  noMail.forEach(h => Object.keys(paidOf[h.id] || {}).forEach(c => addTo(extra, c, paidOf[h.id][c])));
  const extraEur = (await Fx.toEur(admin, extra)).amount;
  return { earned: n2(earned), paid: n2(paid + extraEur), owed: n2(rows.reduce((a, r) => a + r.owed, 0)),
    people: rows.length, waiting, unlinked: noMail.length, rows };
}

/* The salary record, as the Team tab writes it. One row per person FTM pays, in that person's own currency,
   plus one euro total so the ledger can add it to the rest. */
async function payPart(admin) {
  const T = await StaffLib.team(admin, true).catch(() => null);
  const rows = [], owedCur = {}, paidCur = {};
  (T || []).forEach(m => {
    const w = StaffLib.owedFor(m);
    if (!w.salary) return;
    addTo(owedCur, w.cur, w.owed);
    addTo(paidCur, w.cur, w.paid);
    rows.push({ email: m.email, name: m.name || '', cur: w.cur, due: w.due, paid: w.paid, owed: w.owed });
  });
  rows.sort((a, b) => b.owed - a.owed);
  const [o, p] = await Promise.all([Fx.toEur(admin, owedCur), Fx.toEur(admin, paidCur)]);
  return { earned: n2(o.amount + p.amount), paid: p.amount, owed: o.amount,
    people: rows.length, waiting: rows.filter(r => r.owed > 0).length, byCur: owedCur, rows };
}

/* FTM prop. Two directions, both of them a record the owner asked for: what members PAID FTM for a funded
   account, and what they have asked FTM to take OUT of one. The profit share itself is not invented here: it
   reaches a member through their Portfolio like every other euro, so this part reports only what is recorded. */
async function propPart(admin) {
  const d = await Prop.get(admin).catch(() => null);
  const orders = (d && d.orders) || [], reqs = (d && d.requests) || [];
  const feeCur = {}, claimCur = {};
  /* 'await' is a transfer not yet in the account and 'claimed' a card payment nobody has checked: both are money
     FTM is still waiting for, never money it has. */
  orders.forEach(o => addTo(o.paid === 'confirmed' ? feeCur : claimCur, o.cur, o.fee));
  const outs = reqs.filter(r => r.kind === 'withdraw' && r.state === 'open');
  const owedCur = {};
  outs.forEach(r => addTo(owedCur, r.cur, r.amount));
  const [f, c, o] = await Promise.all([Fx.toEur(admin, feeCur), Fx.toEur(admin, claimCur), Fx.toEur(admin, owedCur)]);
  /* The accounts FTM takes a transfer into, so Finance shows what a member is being told to pay. */
  const bank = {}; Object.keys((d && d.bank) || {}).forEach(r => { bank[r] = d.bank[r]; });
  return { bank, accounts: orders.length, confirmed: orders.filter(x => x.paid === 'confirmed').length,
    claimed: orders.filter(x => x.paid === 'claimed' || x.paid === 'await').length, refused: orders.filter(x => x.paid === 'refused').length,
    fees: f.amount, feesWaiting: c.amount, owed: o.amount, asked: outs.length,
    stops: reqs.filter(r => r.kind === 'stop' && r.state === 'open').length,
    done: reqs.filter(r => r.state === 'done').length,
    people: Object.keys(orders.reduce((m, x) => { if (x.email) m[x.email] = 1; return m; }, {})).length,
    rows: orders.slice().reverse().slice(0, 200).map(x => ({ id: x.id, at: x.at, email: x.email, size: x.size, style: x.style,
      fee: x.fee, cur: x.cur, paid: x.paid, stage: x.stage, via: x.via, payer: x.payer, country: x.country, ref: x.ref })),
    requests: reqs.slice().reverse().slice(0, 200).map(x => ({ at: x.at, email: x.email, kind: x.kind,
      amount: x.amount, cur: x.cur, state: x.state, doneAt: x.doneAt })) };
}

/* The whole ledger. One read of each document, one answer. `total` is what FTM owes people right now, gates
   or no gates; `payable` is the part no rule is holding back. */
async function ledger(admin) {
  const T = await require('./revenue').totals(admin).catch(() => null);
  const gates = Fin.gates(T);
  const [sh, pay, earnDoc, aff, prop, payDoc] = await Promise.all([
    sharesPart(admin, T).catch(e => { console.error('owed shares:', e.message); return null; }),
    payPart(admin).catch(e => { console.error('owed pay:', e.message); return null; }),
    Earn.read(admin).catch(e => { console.error('owed earn:', e.message); return null; }),
    Aff.owedAll(admin).catch(e => { console.error('owed aff:', e.message); return null; }),
    propPart(admin).catch(e => { console.error('owed prop:', e.message); return null; }),
    Pay.get(admin).catch(() => null)
  ]);
  const earn = earnDoc ? Earn.owedAll(earnDoc, Date.now()) : null;
  const affEur = aff ? await Promise.all([Fx.toEur(admin, aff.payable), Fx.toEur(admin, aff.paid), Fx.toEur(admin, aff.pending)]) : null;

  const kinds = [];
  const push = (k, name, what, part, gate, where) => {
    if (!part) { kinds.push({ k, name, what, owed: null, paid: null, people: 0, waiting: 0, gate, where }); return; }
    kinds.push(Object.assign({ k, name, what, gate, where }, part));
  };
  push('shares', 'Dividends on FTM shares', 'Each shareholder\u2019s class share of every euro FTM took in.',
    sh && { owed: sh.owed, paid: sh.paid, earned: sh.earned, people: sh.people, waiting: sh.waiting, unlinked: sh.unlinked },
    'dividends', 'Shares');
  push('pay', 'Pay FTM owes its people', 'The salary on each person\u2019s row in Team.',
    pay && { owed: pay.owed, paid: pay.paid, earned: pay.earned, people: pay.people, waiting: pay.waiting },
    'salaries', 'Team');
  push('earnday', 'Earn daily', 'What a member\u2019s stars earned, less what has been paid out.',
    earn && { owed: earn.owed, paid: earn.paid, earned: earn.earned, people: earn.people, waiting: earn.waiting,
      active: earn.active, stars: earn.stars, pot: earn.pot },
    null, 'Earn daily');
  push('aff', 'Affiliate commission', 'Commission that has passed its 30 holding days.',
    affEur && { owed: affEur[0].amount, paid: affEur[1].amount, pending: affEur[2].amount,
      people: aff.affiliates, waiting: aff.waiting, minPayout: aff.minPayout },
    null, 'Affiliates');
  push('prop', 'FTM prop', 'What members asked FTM to take out of a funded account.',
    prop && { owed: prop.owed, paid: null, people: prop.people, waiting: prop.asked,
      accounts: prop.accounts, fees: prop.fees },
    null, 'Accounts');

  const sum = f => n2(kinds.reduce((a, x) => a + (f(x) || 0), 0));
  const open = ((payDoc && payDoc.requests) || []).filter(r => r.state === 'open');
  const paidReq = ((payDoc && payDoc.requests) || []).filter(r => r.state === 'paid');
  return { ok: true, at: new Date().toISOString(), gates, kinds, prop, earn, shares: sh, pay,
    total: sum(x => x.owed),
    payable: n2(kinds.reduce((a, x) => a + ((x.gate && gates[x.gate] && !gates[x.gate].open) ? 0 : (x.owed || 0)), 0)),
    held: n2(kinds.reduce((a, x) => a + ((x.gate && gates[x.gate] && !gates[x.gate].open) ? (x.owed || 0) : 0), 0)),
    paid: sum(x => x.paid),
    asked: { count: open.length, amount: n2(open.reduce((a, r) => a + r.amount, 0)),
      paid: n2(paidReq.reduce((a, r) => a + r.amount, 0)), paidCount: paidReq.length } };
}

module.exports = { ledger, sharesPart, payPart, propPart };
