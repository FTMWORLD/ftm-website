// Owner 1 Dec 2026: every client-area box can show any period. ftm-calc.js range(a,b) gives the trade statistics of a period from the same
// history as the all-time figures. Checks: range over all time = the all-time figures exactly; a period holds exactly its own trades;
// % and money come from seg (time-weighted, deposits never count). Run: node .github/tests/period-range.js
const path = require('path'), Calc = require(path.join(__dirname, '../../ftm-calc.js')); let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
for (const seed of [3, 11, 42]) {
  const r = rnd(seed), closed = [], t0 = Date.UTC(2026, 7, 1), syms = ['XAUUSD', 'BTCUSD', 'USTEC', 'USDJPY', 'HK50'];
  for (let i = 0; i < 260; i++) { const c = t0 + Math.floor(r() * 120) * 864e5 + Math.floor(r() * 864e5); const pl = Math.round((r() - 0.45) * 800) / 1; closed.push({ symbol: syms[i % 5], dir: r() > .5 ? 'BUY' : 'SELL', openTime: c - 3600e3, closeTime: c, pl, lots: 1 }); }
  const flows = [{ t: t0 - 864e5, amt: 50000 }, { t: t0 + 40 * 864e5, amt: 5000 }, { t: t0 + 80 * 864e5, amt: -3000 }];
  const sumPl = closed.reduce((a, t) => a + t.pl, 0), bal = 52000 + sumPl, live = { accountId: 'x', balance: bal, equity: bal, currency: 'USD' };
  const M = Calc.build({ data: { accounts: [live], account: { currency: 'USD', deposits: 55000, withdrawals: 3000 }, closed, open: [] }, live, es: null, flows });
  const A = M.range(null, null);
  // owner 2 Dec 2026: Capital flows and Risk follow a period: deposits/withdrawals/lots in the period, highest balance reached in it
  ok(Math.abs(A.deposits - 55000) < 1e-6 && Math.abs(A.withdrawals - 3000) < 1e-6 && Math.abs(A.lots - closed.length) < 1e-9, 'seed ' + seed + ': all time deposits, withdrawals and lots = the account totals');
  { const a1 = t0 + 30 * 864e5, b1 = t0 + 60 * 864e5, Q = M.range(a1, b1); ok(Math.abs(Q.deposits - 5000) < 1e-6 && Q.withdrawals === 0 && Q.lots === closed.filter(t => t.closeTime >= a1 && t.closeTime < b1).length, 'seed ' + seed + ': a period holds only its own deposit and lots');
    ok(Q.high != null && Q.high <= A.high + 1e-9 && Q.highAt >= a1 && Q.highAt < b1, 'seed ' + seed + ': the highest balance of a period is reached inside it and never above the all-time high'); }
  ok(A.count === M.coveredCount && Math.abs(A.winRate - M.winRate) < 1e-9 && Math.abs((A.profitFactor || 0) - (M.profitFactor || 0)) < 1e-9, 'seed ' + seed + ': all time = the all-time count, win rate and profit factor');
  ok(A.bestTrades === M.bestTrades && A.bestDays === M.bestDays && A.streakTrades === M.streakTrades && A.streakDays === M.streakDays, 'seed ' + seed + ': all time = the all-time win streaks (best and current, trades and days)');
  ok(Math.abs(A.pct - M.seg(null, null).pct) < 1e-9 && Math.abs(A.pl - M.seg(null, null).pl) < 1e-6, 'seed ' + seed + ': all time % and money = seg');
  const a = t0 + 30 * 864e5, b = t0 + 60 * 864e5, R = M.range(a, b), own = closed.filter(t => t.closeTime >= a && t.closeTime < b);
  ok(R.count === own.length && R.wins === own.filter(t => t.pl > 0).length && R.losses === own.filter(t => t.pl < 0).length, 'seed ' + seed + ': a period holds exactly its own trades (' + R.count + ')');
  ok(Math.abs(R.pct - M.seg(a, b).pct) < 1e-9 && Object.values(R.markets).reduce((s, x) => s + x.n, 0) === R.count, 'seed ' + seed + ': a period\'s % is seg and its markets add up');
  ok(R.dd.pct >= 0 && R.dd.pct <= M.ddBal.pct + 1e-9, 'seed ' + seed + ': a period\'s drawdown is never deeper than the all-time one (' + R.dd.pct.toFixed(2) + '% ≤ ' + M.ddBal.pct.toFixed(2) + '%)');
  const E = M.range(Date.UTC(2030, 0, 1), Date.UTC(2030, 1, 1)); ok(E.count === 0 && E.winRate === null && E.profitFactor === null, 'seed ' + seed + ': an empty period shows no figures instead of zeros');
}
console.log(fails ? fails + ' BROKEN' : 'ALL OK'); process.exit(fails ? 1 : 0);
