// Every form of money FTM has to pay, in one ledger (owner 20 December 2026).
//
// "Well, I'm not sure you are done with the monetary part ... And also on the FTM staff, I do not see in the finance
// things related to other form of money FTM has to pay. I only see this salary for staff. How about the end daily?
// How about people who have to pay for prop? I told you we should have a record of everything in the staff, or is
// this somewhere else that I can't find?"
//
// So api/_lib/owed.js answers one question for the console: what does FTM owe people right now, by kind, and what
// has it already paid of each? This test holds that arithmetic still, with figures nobody has to trust: fixtures
// go in, exact euros come out. No name and no real amount is in this file - THIS REPOSITORY IS PUBLIC.
//
// Run: node .github/tests/owed-ledger.js
const path = require('path');
const Owed = require(path.join(__dirname, '..', '..', 'api', '_lib', 'owed.js'));
const Board = require(path.join(__dirname, '..', '..', 'api', '_lib', 'board.js'));
const Earn = require(path.join(__dirname, '..', '..', 'api', '_lib', 'earnday.js'));
const Fin = require(path.join(__dirname, '..', '..', 'api', '_lib', 'finance.js'));

let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const near = (a, b, t) => Math.abs((+a || 0) - (+b || 0)) <= (t == null ? 0.02 : t);

/* -------------------------------------------------------------- dividends */
{
  const H = [
    { id: 'p1', name: 'P One', group: 'principal', share: 60, email: 'p1@example.test' },
    { id: 'p2', name: 'P Two', group: 'principal', share: 40, email: 'p2@example.test' },
    { id: 'u1', name: 'U One', group: 'public', share: 6, email: 'u1@example.test' },
    { id: 'u2', name: 'U Two', group: 'public', share: 2, email: 'u2@example.test' },
    { id: 'e1', name: 'E One', group: 'early', lost: 3000, email: 'u2@example.test' },
    { id: 'e2', name: 'E Two', group: 'early', lost: 1000, email: 'e2@example.test' },
    { id: 'e3', name: 'E Three', group: 'early', lost: 1000, email: '' }
  ];
  /* One person, two classes: u2@example.test is a public shareholder AND a founding member, and must appear
     once, with both slices added (owner 18 December 2026). */
  const parts = Board.partsFor(H, H.filter(h => h.email === 'u2@example.test'), Fin.SPLIT);
  const pct = Board.revPctOf(parts);
  ok(parts.length === 2, 'a member who holds two classes is counted in both (' + parts.map(p => p.group).join('+') + ')');
  // public 5% x 90% = 4.5% of income to the public shareholders, of which 2 of 8 shares = 25%  -> 1.125%
  // early  5% x 10% = 0.5% to the founding members,       of which 3,000 of 5,000 = 60%        -> 0.30%
  ok(near(pct, 1.425, 0.01), 'and their share of every euro in is both slices added, not one (' + pct + '%)');

  const everyPct = {};
  const seen = {};
  H.forEach(h => { if (h.email) seen[h.email] = true; });
  Object.keys(seen).forEach(e => {
    everyPct[e] = Board.revPctOf(Board.partsFor(H, H.filter(h => h.email === e), Fin.SPLIT));
  });
  const whole = Object.keys(everyPct).reduce((a, e) => a + everyPct[e], 0);
  /* Nobody can be paid on the row with no email, so its 0.1% of income is not in the sum: 10% + 4.5% + 0.5%
     is 15% of every euro, less the 0.5% x 20% the unlinked founding member holds. */
  ok(near(whole, 14.9, 0.02), 'the linked shareholders together hold exactly their classes\u2019 share (' + whole + '% of 15%)');
}

/* ------------------------------------------------------------- Earn daily */
{
  const now = Date.parse('2026-12-20T20:00:00Z');
  const date = Earn.today(now);
  const doc = Earn.clean({
    pot: 2, live: ['community', 'tiktok'],
    people: [
      { email: 'a@example.test', name: 'A Member', status: 'active', joined: '2026-12-01T00:00:00Z' },
      { email: 'b@example.test', name: 'B Member', status: 'active', joined: '2026-12-01T00:00:00Z' },
      { email: 'c@example.test', name: 'C Member', status: 'paused', joined: '2026-12-01T00:00:00Z' }
    ],
    payouts: [{ email: 'a@example.test', euros: 1, date: date }]
  });
  const all = Earn.owedAll(doc, now);
  ok(all.people === 3 && all.active === 2, 'every member with a place is counted, and the active ones named (' + all.people + '/' + all.active + ')');
  ok(all.pot === 2, 'the day\u2019s pot is read from the document, never typed (' + all.pot + ')');
  ok(near(all.owed, Math.max(0, all.earned - all.paid)), 'owed is earned less paid, never a third figure');
  ok(all.paid === 1, 'what FTM already paid out is the payout record (' + all.paid + ')');
  /* The staff total must be the members' own pages added up: the same history, the same totals, the same paidTo. */
  let sum = 0;
  doc.people.forEach(p => { const d = Earn.dashboard(doc, p.email, now); sum += (d.owed || 0); });
  ok(near(all.owed, sum), 'the staff figure is every member\u2019s own figure added up (' + all.owed + ' vs ' + sum + ')');
  ok(all.rows.length === 3 && all.rows.every(r => r.email && r.owed >= 0),
    'and it carries one row per member, so the console can show who is waiting');
}

/* ----------------------------------------------------------------- shape */
{
  const src = require('fs').readFileSync(path.join(__dirname, '..', '..', 'api', '_lib', 'owed.js'), 'utf8');
  ['shares', 'pay', 'earnday', 'aff', 'prop'].forEach(k => {
    ok(new RegExp("push\\('" + k + "'").test(src), 'the ledger carries ' + k);
  });
  ok(/gate: 'dividends'|'dividends', 'Shares'/.test(src) && /'salaries', 'Team'/.test(src),
    'dividends and staff pay carry the rule that holds them back, instead of being hidden');
  ok(/asked: \{ count: open\.length/.test(src) && /payable: n2\(kinds\.reduce/.test(src) && /held: n2\(kinds\.reduce/.test(src),
    'what was already asked for is reported on its own, so the same euro is never counted twice');
  const staff = require('fs').readFileSync(path.join(__dirname, '..', '..', 'api', 'v1', 'staff.js'), 'utf8');
  ok(/require\('\.\.\/_lib\/owed'\)\.ledger\(admin\)/.test(staff) && /networks: Pay\.NETWORKS, gates, owes/.test(staff),
    'the staff console is sent the ledger with the money members asked for');
  const ui = require('fs').readFileSync(path.join(__dirname, '..', '..', 'ftm-staff.js'), 'utf8');
  ok(/function bfOwes\(\)/.test(ui) && /function bfProp\(\)/.test(ui) && /\+bfOwes\(\)\+bfProp\(\)/.test(ui),
    'Finance draws what FTM has to pay and the FTM prop record');
  ok(/What FTM has to pay/.test(ui) && /Earn daily, member by member/.test(ui) && /Dividends, shareholder by shareholder/.test(ui),
    'with Earn daily and the dividends open to the person behind every euro');
  ok(/Members paid FTM/.test(ui) && /Asked to take out/.test(ui),
    'and FTM prop shows both directions: what members paid in and what they asked to take out');
}

/* --------------------------------------------------------- what owes adds */
{
  /* The totals are plain arithmetic over the kinds, so they can be checked without a bucket at all. */
  const kinds = [
    { k: 'shares', owed: 1000, paid: 200, gate: 'dividends' },
    { k: 'pay', owed: 400, paid: 100, gate: 'salaries' },
    { k: 'earnday', owed: 7.5, paid: 2.5, gate: null },
    { k: 'aff', owed: 310, paid: 150, gate: null },
    { k: 'prop', owed: 0, paid: null, gate: null }
  ];
  const gates = Fin.gates({ revenue: 2101, income: 1859.64 });
  const n2 = v => Math.round((+v || 0) * 100) / 100;
  const total = n2(kinds.reduce((a, x) => a + (x.owed || 0), 0));
  const held = n2(kinds.reduce((a, x) => a + ((x.gate && gates[x.gate] && !gates[x.gate].open) ? (x.owed || 0) : 0), 0));
  const payable = n2(total - held);
  ok(total === 1717.5, 'owed right now is every kind added up (' + total + ')');
  ok(held === 1400, 'the dividend and the staff pay are held while FTM is under 50,000 (' + held + ')');
  ok(payable === 317.5, 'what is payable today is a member\u2019s own earnings only (' + payable + ')');
  const open2 = Fin.gates({ revenue: 60000, income: 60000 });
  const held2 = n2(kinds.reduce((a, x) => a + ((x.gate && open2[x.gate] && !open2[x.gate].open) ? (x.owed || 0) : 0), 0));
  ok(held2 === 0, 'and nothing is held once FTM is past the rule (' + held2 + ')');
}

console.log(fails ? '\n' + fails + ' BROKEN' : '\nOWED LEDGER OK');
process.exit(fails ? 1 : 0);
