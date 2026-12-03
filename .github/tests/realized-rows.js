// 3 Dec 2026: the master closed parts of 11 still-open trades (+2.34% in the 24 hours) and the 6 p.m. day result said
// "no trades", because only fully closed trades were listed. Every result (day card, week/month cards, the 18:00-to-18:00
// window, the calendar counts) now lists each position's realised result in the window, partial closes included.
// Run: node .github/tests/realized-rows.js
const R = require('../../api/_lib/results.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const t0 = Date.UTC(2026, 11, 2, 18), H = 3600e3;
const h = {
  closed: [{ positionRef: 'P1', symbol: 'XAUUSD', dir: 'BUY', lots: 1, openTime: t0 - 30 * H, closeTime: t0 + 2 * H, pl: 300 }],   // fully closed, one part before the window
  es: { deals: [
    { t: t0 - 5 * H, open: false, pos: 'P1', symbol: 'XAUUSD', side: 'SELL', lots: .5, pl: 100 },   // partial close before the window
    { t: t0 + 2 * H, open: false, pos: 'P1', symbol: 'XAUUSD', side: 'SELL', lots: .5, pl: 200 },   // final close inside
    { t: t0 + 3 * H, open: false, pos: 'P2', symbol: 'BTCUSD', side: 'BUY', lots: .2, pl: 150 },    // partial close of an open SELL trade
    { t: t0 + 4 * H, open: false, pos: 'P2', symbol: 'BTCUSD', side: 'BUY', lots: .2, pl: -20 },
    { t: t0 + 5 * H, open: true, pos: 'P3', symbol: 'USTEC', side: 'BUY', lots: 1, pl: 0 },         // an entry, no result
    { t: t0 + 30 * H, open: false, pos: 'P4', symbol: 'HK50', side: 'SELL', lots: 1, pl: 50 } ] } // after the window
};
const rows = R.realized(h, t0, t0 + 24 * H);
ok(rows.length === 2, 'two positions with a result in the window (' + rows.length + ')');
const g = rows.find(r => r.s === 'XAUUSD'), b = rows.find(r => r.s === 'BTCUSD');
ok(g && g.pl === 200 && !g.p && g.d === 'BUY', 'a fully closed trade counts only what it realised inside the window (' + (g && g.pl) + ')');
ok(b && b.pl === 130 && b.p === 1 && b.d === 'SELL', 'partial closes of an open trade are listed with the trade direction (' + JSON.stringify(b) + ')');
ok(rows.reduce((s, r) => s + r.pl, 0) === 330, 'the rows add up to the realised result of the window');
const legacy = R.realized({ closed: h.closed, es: { deals: [] } }, t0, t0 + 24 * H);
ok(legacy.length === 1 && legacy[0].pl === 300, 'without engine deals the closed trades are listed as before');
console.log(fails ? fails + ' BROKEN' : 'REALIZED OK'); process.exit(fails ? 1 : 0);
