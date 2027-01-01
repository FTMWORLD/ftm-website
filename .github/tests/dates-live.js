// Nothing on the FTM site may quietly go out of date (owner 14 December 2026): "I don't want our site to
// ever look outdated." Two rules, both checked here.
// 1. Anything that means "now" is read from the clock, never typed: the copyright year on every page.
// 2. Anything that is a fact about our data (the backtest years) must match the data on disk, so the day
//    FTM MACHINE delivers a new month this test fails until every page says the new range.
// Run: node .github/tests/dates-live.js [http://localhost:8765]
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..');
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const label = m => MONTHS[+m.slice(5) - 1] + ' ' + m.slice(0, 4);
function monthsIn(dir) {
  const out = [];
  for (const size of fs.readdirSync(dir)) {
    const sd = path.join(dir, size); if (!fs.statSync(sd).isDirectory()) continue;
    for (const prof of fs.readdirSync(sd)) {
      const pd = path.join(sd, prof); if (!fs.statSync(pd).isDirectory()) continue;
      for (const f of fs.readdirSync(pd)) { const m = f.match(/^(\d{4})-(\d{2})\.json$/); if (m) out.push(m[1] + '-' + m[2]); }
    }
  }
  return out.sort();
}
function trustRange() {
  const months = monthsIn(path.join(ROOT, 'data/trades/all5'));
  const f = months[0], l = months[months.length - 1];
  return { first: f, last: l, fy: f.slice(0, 4), ly: l.slice(0, 4), fl: label(f), ll: label(l) };
}
/* every market has its own last month; a page may end on any of them, never on a month we do not have */
function lastMonths() {
  const base = path.join(ROOT, 'data/trades'), out = new Set();
  for (const d of fs.readdirSync(base)) {
    const dd = path.join(base, d); if (!fs.statSync(dd).isDirectory()) continue;
    const m = monthsIn(dd); if (m.length) out.add(label(m[m.length - 1]));
  }
  return out;
}

(async () => {
  const R = trustRange(), LAST = lastMonths();
  ok(/^\d{4}-\d{2}$/.test(R.first) && /^\d{4}-\d{2}$/.test(R.last) && R.first < R.last,
    'the trust engine data on disk runs ' + R.fl + ' to ' + R.ll);

  for (const f of ['index.html', 'performance.html']) {
    const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const spans = [...s.matchAll(/(\b(?:19|20)\d\d)\s*(?:to|–|—|-)\s*((?:19|20)\d\d\b)/g)].filter(m => m[1] === R.fy);
    const wrong = spans.filter(m => m[2] !== R.ly).map(m => m[0]);
    ok(spans.length > 0 && !wrong.length, f + ': every "' + R.fy + ' to ' + R.ly + '" range matches the data (' + spans.length + ' found' + (wrong.length ? ', wrong: ' + [...new Set(wrong)].join(', ') : '') + ')');
    const named = [...s.matchAll(new RegExp('(' + MONTHS.join('|') + ')\\s+(\\d{4})\\s*(?:to|–|—)\\s*(?:\\d{1,2}\\s+)?(' + MONTHS.join('|') + ')\\s+(\\d{4})', 'g'))];
    const bad = named.filter(m => !LAST.has(m[3] + ' ' + m[4])).map(m => m[0]);
    ok(!bad.length, f + ': every backtest line ends on a month we really have, ' + [...LAST].join(' or ') + ' (' + named.length + ' found' + (bad.length ? ', wrong: ' + [...new Set(bad)].join(' | ') : '') + ')');
  }

  /* A span written in words goes stale as silently as one written in figures. The trust page's headline said
     "Five years with FTM" while the data underneath it ran seven, and the ticker beside it said 7 of 7. Any
     headline that counts the years carries data-span="years" and must say the number the files on disk hold. */
  {
    const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
      'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
    const want = +R.ly - +R.fy + 1, word = WORDS[want] || String(want);
    let found = 0;
    for (const f of ['index.html', 'performance.html']) {
      const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
      for (const m of s.matchAll(/data-span="years"[^>]*>([\s\S]{0,160}?)<\/h1>/g)) {
        found++;
        const says = m[1].replace(/<[^>]*>/g, ' ').trim();
        const n = says.match(/^([A-Za-z]+|\d+)\s+years?\b/i);
        ok(!!n && String(n[1]).toLowerCase() === word,
          f + ': the headline counts the years the data really holds, ' + word + ' (' + says.slice(0, 48) + ')');
      }
    }
    ok(found > 0, 'the trust page headline that counts the years is marked so it cannot go stale (' + found + ')');
  }

  const PAGES = ['index.html', 'performance.html', 'terms.html', 'privacy.html'];
  for (const f of PAGES) {
    const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
    ok(/src="\/live\.js/.test(s), f + ': loads the script that keeps today’s date right');
  }

  let pw; try { pw = require('playwright'); } catch (e) { console.log('(no playwright: the browser part is skipped)'); }
  if (pw) {
    const nextYear = new Date().getFullYear() + 1;
    const b = await pw.chromium.launch();
    for (const f of PAGES) {
      const c = await b.newContext({ viewport: { width: 1280, height: 860 } });
      const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
      await p.addInitScript(y => {
        // the clock is moved to midday on 1 January of next year exactly: adding 365.25 days landed in 2028 on 31 December 2026
        const R = Date, off = R.UTC(y, 0, 1, 12) - R.now();
        function D(...a) { return a.length ? new R(...a) : new R(R.now() + off); }
        D.now = () => R.now() + off; D.parse = R.parse; D.UTC = R.UTC; D.prototype = R.prototype;
        window.Date = D;
      }, nextYear);
      await p.goto(BASE + '/' + f, { waitUntil: 'load' }); await p.waitForTimeout(1200);
      const r = await p.evaluate(() => {
        const foot = document.querySelector('footer');
        const t = foot ? foot.innerText : '';
        const m = t.match(/©\s*((?:19|20)\d\d)/);
        return { has: !!foot, year: m ? m[1] : null, text: t.slice(0, 120) };
      });
      ok(r.has && r.year === String(nextYear), f + ': on 1 January ' + nextYear + ' the footer already says ' + nextYear + ' (' + r.year + ')');
      ok(!errs.length, f + ': no script errors ' + (errs[0] || ''));
      if (f === 'terms.html') {
        await p.goto(BASE + '/' + f + '?lang=de', { waitUntil: 'load' }); await p.waitForTimeout(2200);
        const g = await p.evaluate(() => { const t = document.querySelector('footer').innerText, m = t.match(/©\s*((?:19|20)\d\d)/); return { year: m ? m[1] : null, de: /Rechte/.test(t) }; });
        ok(g.de && g.year === String(nextYear), f + ': the year is right in every language too (German: ' + g.year + ')');
      }
      await c.close();
    }
    await b.close();
  }
  console.log(fails ? 'FAILED: ' + fails : 'DATES LIVE OK');
  process.exit(fails ? 1 : 0);
})();
