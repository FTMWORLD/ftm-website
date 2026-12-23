// A visitor on a cheap phone pays for every request the page makes. On 23 December 2026 the home page was
// calling three foreign price APIs (gold-api, Coinbase, Binance) every five seconds, for ever, and writing the
// answer into an element (#gtBid) that had not existed for a long time: 720 round trips an hour on somebody's
// mobile data, for nothing on the screen. This test keeps the home page quiet when nobody is touching it.
// Run: node .github/tests/idle-requests.js [baseUrl]
process.env.TZ = 'Europe/Berlin';
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium, devices } = pw;
const BASE = process.argv[2] || 'http://localhost:8765';
const fails = [];
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails.push(m); };

// What the page is allowed to reach while a visitor simply reads it. Anything else is either a mistake or
// needs a line here saying why a stranger's phone should pay for it.
const ALLOWED = [/^https?:\/\/localhost:\d+$/, /ftmwealthnation\.com$/, /supabase\.co$/, /fonts\.gstatic\.com$/, /vercel-insights\.com$/, /vercel-scripts\.com$/];
const mine = o => ALLOWED.some(r => r.test(o));

// Watching for 12 s catches anything on a timer of 6 s or less, which is the kind that actually costs data.
const WATCH = 12000, SETTLE = 3000;

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const ctx = await b.newContext(Object.assign({}, devices['iPhone 13']));
  const p = await ctx.newPage();

  const dead = [];
  // A poll that writes into an element the page does not have is the exact fault found on 23 December.
  await p.addInitScript(() => {
    window.__missing = [];
    const real = document.getElementById.bind(document);
    document.getElementById = function (id) {
      const el = real(id);
      if (!el) window.__missing.push(id);
      return el;
    };
  });

  await p.goto(BASE + '/', { waitUntil: 'load' });
  await p.waitForTimeout(SETTLE);

  // Only what happens from here on counts: loading the page is allowed to cost something, reading it is not.
  const after = [];
  p.on('request', r => { try { after.push({ origin: new URL(r.url()).origin, url: r.url().split('#')[0] }); } catch (e) {} });
  await p.waitForTimeout(WATCH);

  const outside = [...new Set(after.filter(r => !mine(r.origin)).map(r => r.origin))];
  ok(outside.length === 0, 'the page reaches nobody else while a visitor reads it' + (outside.length ? ' (' + outside.join(', ') + ')' : ''));

  const times = {};
  after.forEach(r => { times[r.url] = (times[r.url] || 0) + 1; });
  const looping = Object.keys(times).filter(u => times[u] > 2).map(u => times[u] + '\u00d7 ' + u.replace(BASE, ''));
  ok(looping.length === 0, 'nothing is asked for over and over in ' + (WATCH / 1000) + ' s' + (looping.length ? ' (' + looping.join(', ') + ')' : ''));

  // The ids the page asks for and does not have. Asking a few times is normal and right: a script checks
  // whether a section has been drawn yet before writing into it, and #lblTabs (the leaderboard) answers that
  // way about every three seconds. A hot loop writing into nothing is the fault, so the bar is ten in twelve
  // seconds, which no guarded check comes near.
  const missing = await p.evaluate(() => window.__missing || []);
  const count = {};
  missing.forEach(id => { count[id] = (count[id] || 0) + 1; });
  const repeated = Object.keys(count).filter(id => count[id] >= 10).map(id => '#' + id + ' \u00d7' + count[id]);
  ok(repeated.length === 0, 'no script keeps writing to an element the page does not have'
    + (repeated.length ? ' (' + repeated.join(', ') + ')' : ''));

  await b.close();
  console.log(fails.length ? '\n' + fails.length + ' BROKEN' : '\nIDLE REQUESTS OK');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
