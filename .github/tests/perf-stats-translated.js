// The trust engine's statistics must read in the visitor's language, not only its headings.
// Found on 25 December 2026: the weeks, trades and streaks blocks are written by performance.html's
// OWN inline scripts, and the translation checker reads HTML only - it never opens a <script>. So 48
// labels (Weeks tested, Biggest win, Streaks, Every trade has a stop loss. ...) sat in English for 49
// of our 50 languages while the checker printed "0 strings missing". The same blindness that left the
// client area English on 24 December, one page further on.
// This test reads the page the way a visitor does and fails if a statistic label is still English.
// Run: node .github/tests/perf-stats-translated.js [baseUrl]
process.env.TZ = 'Europe/Berlin';
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium, devices } = pw;
const BASE = process.argv[2] || 'http://localhost:8765';
const fails = [];
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails.push(m); };

// A sample from each block the scripts build, not the whole list: if the dictionary loses these the
// rest went with them, and a short list stays readable when it breaks.
const LABELS = ['Weeks tested', 'Profitable weeks', 'Average winning week', 'Longest run of losing weeks',
  'Buy trades', 'Sell trades', 'Biggest win', 'Biggest loss', 'Streaks', 'Sharpe ratio (monthly)',
  'Every trade has a stop loss.', 'Any 12 months', 'Median 12 months', 'Longest wait for a new high',
  'total return', 'compounded', 'Months above +10%', 'Weeks above +10%'];

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const ctx = await b.newContext(Object.assign({}, devices['iPhone 13']));
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 120)));

  for (const lang of ['fr', 'ja', 'ar']) {
    await p.goto(BASE + '/performance.html?lang=' + lang, { waitUntil: 'load' });
    // the scripts fill these blocks after load, and the translator follows them: wait for the page to settle
    await p.waitForFunction(() => {
      const e = document.getElementById('f-weeks');
      return e && e.textContent.trim().length > 20;
    }, null, { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(2500);
    const text = await p.evaluate(() => document.body.innerText);
    const left = LABELS.filter(l => text.includes(l));
    ok(left.length === 0, lang + ': every statistic label is translated'
      + (left.length ? ' (still English: ' + left.slice(0, 6).join(' · ') + ')' : ''));
  }

  // The figures themselves must survive: a translated label beside a broken number is worse than English.
  await p.goto(BASE + '/performance.html?lang=fr', { waitUntil: 'load' });
  await p.waitForTimeout(3000);
  const nums = await p.evaluate(() => {
    const e = document.getElementById('f-weeks');
    return e ? (e.textContent.match(/[\d.]+%?/g) || []).length : 0;
  });
  ok(nums >= 5, 'the week figures are still there in French (' + nums + ' numbers)');

  ok(errs.length === 0, 'no script errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  console.log(fails.length ? 'PERF STATS ' + fails.length + ' BROKEN' : 'PERF STATS TRANSLATED OK');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
