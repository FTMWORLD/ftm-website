// The engine answering is not the engine working. On 10 December 2026 the server came back from the outage and its
// health endpoint answered 200 for hours while every market - Bitcoin included, which never closes - carried no tick
// at all. FTM MACHINE could not price or close a position, two trades sat open and unmanaged, and the service status
// page still read "FTM MACHINE engine OK", because it only asked whether the engine replied. The status page now also
// judges the prices, and must never raise a false alarm at a weekend, when the engine reports its markets closed.
// Run: node .github/tests/feed-status.js
const S = require('../../api/v1/status.js');
const f = S._feedState; let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const M = (closed, age) => ({ market_closed: closed, tick_age_sec: age });

// the real shape the engine sent on 10 Dec 2026
const dead = f({ stale: true, markets: { XAUUSD: M(false, null), BTCUSD: M(false, null), USTEC: M(false, null), USDJPY: M(false, null), HK50: M(false, null) } });
ok(dead.ok === false, 'the 10 Dec outage feed is reported down, not OK');
ok(/BTCUSD/.test(dead.detail) && /cannot trade or close a position/.test(dead.detail), 'it names the silent markets and what it means (' + dead.detail.slice(0, 80) + ')');

ok(f({ stale: false, markets: { XAUUSD: M(false, 2), BTCUSD: M(false, 11) } }).ok, 'prices arriving on every open market: nothing raised');
ok(f({ stale: true, markets: { XAUUSD: M(true, null), USTEC: M(true, null), HK50: M(true, null) } }).ok, 'a weekend, every market closed: no false alarm');
// Bitcoin never closes, so a quiet BTC while the others are shut is still a dead feed
ok(f({ stale: true, markets: { XAUUSD: M(true, null), BTCUSD: M(false, null) } }).ok === false, 'the weekend with Bitcoin silent is still reported down');
ok(f({ stale: true, markets: { XAUUSD: M(false, 3), BTCUSD: M(false, 4), USTEC: M(false, null) } }).ok === false, 'one market silent while the engine calls the feed stale is reported down');
ok(f({ stale: false, markets: { XAUUSD: M(false, 3), USTEC: M(false, null) } }).ok, 'one slow market while the feed is healthy is not an alarm');
// all open markets silent is a dead feed even if the engine's own flag disagrees
ok(f({ stale: false, markets: { XAUUSD: M(false, null), BTCUSD: M(false, null) } }).ok === false, 'every open market silent is down even when the engine does not say stale');
ok(f({ stale: true, markets: { BTCUSD: M(false, S._FEED_MAX_AGE + 1) } }).ok === false, 'a market silent for longer than the limit is down');
ok(f({ stale: true, markets: { BTCUSD: M(false, S._FEED_MAX_AGE - 1) } }).ok, 'a market quiet for less than the limit is not');
ok(f(null).ok && f({}).ok, 'an engine that sends no feed information is not called down');

console.log(fails ? ('\n' + fails + ' BROKEN') : '\nFEED STATUS OK');
process.exit(fails ? 1 : 0);
