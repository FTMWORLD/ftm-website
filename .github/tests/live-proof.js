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
// the strip reads yesterday's card (Berlin), so the test answers with a card dated in yesterday's month: the current month on
// every day but the 1st, when yesterday's month is last month and the line says so
const YM = new Date(Date.now() - 864e5).toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' }).slice(0, 7);
function answer(extra) {
  const cal = CAL.map((c, i) => ({ date: YM + '-' + String(i + 1).padStart(2, '0'), pct: c.pct, n: c.n }));
  const o = Object.assign({ ok: true, date: YM + '-05', pct: 0, trades: 1, balance: 1, cal, rows: [] }, extra);
  return JSON.stringify(o);
}

// On the 1st of a month yesterday's card is LAST month's closed result, and the line says "Last month" instead of "This month"
// (1 January 2027: the first day of a month is exactly when a whole month's figure is at its strongest, and the line used to vanish).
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
  // owner 1 January 2027, night: "put the percentage we have all time ... Do not do last month or this month in that
  // particular place": a month figure alone shows nothing; only the all-time figure is ever shown
  let g = await open({ mtd: 6.42 });
  ok(!g.missing, 'the live proof line is in the page');
  ok(g.hidden === true, 'a month figure alone: the line stays hidden, the month is never shown there (' + g.text + ')');
  g = await open({ mtd: 6.42, all: { pct: 41.3, n: 1203 } });
  {
  ok(g.pct === '+41.30%', 'the figure is the engine\'s all-time %, not a calculation of ours (' + g.pct + ')');
  ok(g.n === '1,203', 'the trade count is every trade since the start (' + g.n + ')');
  ok(/trading now/i.test(g.text), 'it says FTM MACHINE is trading now');
  ok(g.link === '/performance.html', 'it opens the public record');
  ok(g.left >= 0 && g.right <= g.w, 'phone: it stays inside the screen');
  }
  ok(g.errs.length === 0, 'no script errors (' + g.errs.join(' | ') + ')');

  // owner 1 January 2027: "how many percent we made and trades all time and not just last month": when the engine sends the
  // all-time figure, the line carries it and says All time; the month is only the fallback for a cache built before that
  g = await open({ mtd: 6.42, all: { pct: 41.3, n: 1203 } });
  ok(g.hidden === false && g.pct === '+41.30%', 'all time: the figure is the engine\'s all-time % (' + g.pct + ')');
  ok(g.n === '1,203', 'all time: the trade count is every trade since the start (' + g.n + ')');
  ok(/all time/i.test(g.text) && !/this month|last month/i.test(g.text), 'the line says All time (' + g.text + ')');
  g = await open({ mtd: 6.42, all: { pct: -3.1, n: 900 } });
  ok(g.hidden === false && g.pct === '-3.10%' && /all time/i.test(g.text), 'all time not in profit: the true all-time figure is shown, never the month (' + g.text + ')');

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
  g = await open({ mtd: 6.42, all: { pct: 41.3, n: 1203 } });
  ok(g.calls <= 2, 'the page asks for each day once (' + g.calls + ' calls)');

  // laptop
  g = await open({ mtd: 6.42, all: { pct: 41.3, n: 1203 } }, { viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false });
  ok(g.hidden === false && g.left >= 0 && g.right <= g.w, 'laptop: the line is shown and fits');

  await browser.close();
  console.log(bad ? 'FAILED: ' + bad : 'LIVE PROOF OK');
  process.exit(bad ? 1 : 0);
})();
