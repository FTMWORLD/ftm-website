// The live proof line under the hero: real engine figures or nothing at all.
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8765';
let bad = 0;
function ok(c, m) { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) bad++; }

const CAL = [
  { date: '2026-12-01', pct: 1.61, n: 6 }, { date: '2026-12-02', pct: -4.21, n: 8 },
  { date: '2026-12-03', pct: 3.64, n: 10 }, { date: '2026-12-04', pct: 3.04, n: 18 },
  { date: '2026-12-19', pct: 1.2, n: 5 }
];
// the strip reads yesterday's card, so the test answers with a card dated in the browser's own current month
function answer(extra) {
  const now = new Date(), y = now.getUTCFullYear(), m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const cal = CAL.map((c, i) => ({ date: y + '-' + m + '-' + String(i + 1).padStart(2, '0'), pct: c.pct, n: c.n }));
  const o = Object.assign({ ok: true, date: y + '-' + m + '-05', pct: 0, trades: 1, balance: 1, cal, rows: [] }, extra);
  return JSON.stringify(o);
}

// On the 1st of a month yesterday's card belongs to LAST month, and the page shows nothing rather than last month's figure as
// this month's: on that day the line must stay hidden whatever the engine sends (it broke on 1 January 2027).
const FIRST = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' }).slice(8) === '01';

(async () => {
  const browser = await chromium.launch();
  async function open(extra, vp) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, vp || {}));
    const page = await ctx.newPage();
    let calls = 0;
    await page.route('**/api/v1/community**', r => {
      calls++;
      if (extra === null) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"ok":false}' });
      r.fulfill({ status: 200, contentType: 'application/json', body: answer(extra) });
    });
    const errs = [];
    page.on('pageerror', e => errs.push(String(e.message)));
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2600);
    const g = await page.evaluate(() => {
      const e = document.getElementById('tNow');
      if (!e) return { missing: true };
      const r = e.getBoundingClientRect();
      const pct = document.getElementById('tNowPct'), n = document.getElementById('tNowN');
      return {
        hidden: !!e.hidden, text: e.innerText.replace(/\s+/g, ' ').trim(),
        pct: pct ? pct.textContent : '', n: n ? n.textContent : '',
        left: Math.round(r.left), right: Math.round(r.right), w: innerWidth,
        link: (e.querySelector('a') || {}).getAttribute ? e.querySelector('a').getAttribute('href') : ''
      };
    });
    g.calls = calls; g.errs = errs;
    await ctx.close();
    return g;
  }

  // a month in profit: the figures show, straight from the engine
  let g = await open({ mtd: 6.42 });
  ok(!g.missing, 'the live proof line is in the page');
  if (FIRST) ok(g.hidden === true, 'the 1st of the month: yesterday is last month, so the line stays hidden (' + g.text + ')');
  else {
  ok(g.hidden === false, 'a month in profit: the line is shown (' + g.text + ')');
  ok(g.pct === '+6.42%', 'the month figure is the engine mtd, not a calculation of ours (' + g.pct + ')');
  ok(g.n === '47', 'the trade count is the month\'s own trades (' + g.n + ')');
  ok(/trading now/i.test(g.text), 'it says FTM MACHINE is trading now');
  ok(g.link === '/performance.html', 'it opens the public record');
  ok(g.left >= 0 && g.right <= g.w, 'phone: it stays inside the screen');
  }
  ok(g.errs.length === 0, 'no script errors (' + g.errs.join(' | ') + ')');

  // the engine has sent no month figure: nothing is shown rather than a guess
  g = await open({ mtd: null });
  ok(g.hidden === true, 'no month figure from the engine: the line stays hidden');

  // a month that is not in profit is never advertised
  g = await open({ mtd: -2.1 });
  ok(g.hidden === true, 'a month not in profit: the line stays hidden');

  // the engine unreachable
  g = await open(null);
  ok(g.hidden === true, 'the day card unavailable: the line stays hidden');
  ok(g.errs.length === 0, 'the failure is silent, with no script error');

  // one request for the day, not two: the alerts reuse it
  g = await open({ mtd: 6.42 });
  ok(g.calls <= 2, 'the page asks for each day once (' + g.calls + ' calls)');

  // laptop
  g = await open({ mtd: 6.42 }, { viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false });
  if (FIRST) ok(g.hidden === true, 'laptop, the 1st of the month: the line stays hidden');
  else ok(g.hidden === false && g.left >= 0 && g.right <= g.w, 'laptop: the line is shown and fits');

  await browser.close();
  console.log(bad ? 'FAILED: ' + bad : 'LIVE PROOF OK');
  process.exit(bad ? 1 : 0);
})();
