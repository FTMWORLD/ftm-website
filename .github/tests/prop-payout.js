// What a prop account pays its member (owner 13 December 2026, by voice):
//   "their profit shares 50-50% FTM and them ... they cannot only be able to withdraw profits for the first
//    profit after 1 year. After then, they can withdraw any month that they are in profit and they get 50%
//    of it. And also ... their own 50%, 20% of it must be used to open an account for them, a proper trading
//    account for them, and also subscribe it ... and deposit on it to trade. That's their first withdrawal."
// The split lives in ONE place, FTMCalc.propPayout in ftm-calc.js, which the page, the emails and the
// statements all read, so no view can ever show a different figure.
// Run: node .github/tests/prop-payout.js
const path = require('path');
const C = require(path.join(__dirname, '../../ftm-calc.js'));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const d = s => Date.parse(s + 'T00:00:00Z');
const open = d('2026-01-10');

ok(typeof C.propPayout === 'function', 'ftm-calc.js carries the one prop payout function');

// the first year is closed
let r = C.propPayout({ fundedAt: open, now: d('2026-12-13'), monthProfit: 4000 });
ok(r.locked, 'nothing can be withdrawn in the first year');
ok(new Date(r.unlocksAt).toISOString().slice(0, 10) === '2027-01-10',
  'the first withdrawal opens exactly a year after the account is funded (' + new Date(r.unlocksAt).toISOString().slice(0, 10) + ')');
r = C.propPayout({ fundedAt: open, now: d('2027-01-09'), monthProfit: 4000 });
ok(r.locked, 'the day before the year is up it is still closed');

// the first withdrawal: half, less a fifth that opens their own FTM account
r = C.propPayout({ fundedAt: open, now: d('2027-01-10'), monthProfit: 4000 });
ok(!r.locked, 'on the day the year is up it opens');
ok(r.half === 2000 && r.ftm === 2000, 'the profit is halved: FTM 2000, the member 2000 (' + r.half + '/' + r.ftm + ')');
ok(r.first && r.setup === 400, 'a fifth of the member half, 400, opens their own FTM trading account (' + r.setup + ')');
ok(r.cash === 1600, 'the member is paid the other four fifths, 1600 (' + r.cash + ')');
ok(Math.abs(r.setup + r.cash - r.half) < 1e-9, 'the two parts add up to the member half exactly');

// every month after that: half, nothing held back
r = C.propPayout({ fundedAt: open, now: d('2027-02-10'), monthProfit: 4000, firstDone: true });
ok(r.setup === 0 && r.cash === 2000, 'after the first withdrawal the member takes the whole half (' + r.cash + ')');

// a losing month pays nobody
r = C.propPayout({ fundedAt: open, now: d('2027-02-10'), monthProfit: -900, firstDone: true });
ok(r.half === 0 && r.cash === 0 && r.ftm === 0, 'a month in loss pays nobody, and FTM takes nothing');
r = C.propPayout({ fundedAt: open, now: d('2027-02-10'), monthProfit: 0, firstDone: true });
ok(r.cash === 0, 'a flat month pays nothing');

// FTM only ever earns when the account earns
r = C.propPayout({ fundedAt: open, now: d('2027-03-10'), monthProfit: 10000, firstDone: true });
ok(r.ftm === 5000 && r.cash === 5000, 'FTM and the member always take the same half (' + r.ftm + '/' + r.cash + ')');

// a leap-year start still lands on a real date a year later
r = C.propPayout({ fundedAt: d('2028-02-29'), now: d('2028-06-01'), monthProfit: 100 });
ok(r.locked && !!r.unlocksAt, 'an account opened on 29 February still gets a real unlock date (' + new Date(r.unlocksAt).toISOString().slice(0, 10) + ')');

// no start date means nothing is paid out by accident
r = C.propPayout({ monthProfit: 4000 });
ok(r.locked, 'with no funded date the account stays closed rather than paying out');

console.log(fails ? 'FAILED: ' + fails : 'PROP PAYOUT OK');
process.exit(fails ? 1 : 0);
