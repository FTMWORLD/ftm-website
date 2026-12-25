// A chart label is text a visitor reads, and the charts are the argument on the trust engine.
// Found on 25 December 2026: legal-i18n.js skipped everything inside an <svg>, because SVG text does
// not wrap - a longer translation runs off the chart instead of flowing onto a second line. So all 108
// chart labels ("Share of weeks", "Winning week +7.30%", the hold-time buckets, the profile names on
// the axis) stayed English in 49 of our 50 languages. Worse, flush() threw away any mutation root
// inside an svg, so a chart drawn when a visitor opened a section was never looked at again.
// Now they are translated and then made to fit: a label is shrunk until it takes no more width than
// the English took, so it can never reach further across the chart than before; under 0.72 of the
// original size the English is kept, because a chart that still reads beats a translation nobody can.
// This test checks both halves: the labels are translated, and nothing runs off a chart.
// Run: node .github/tests/perf-chart-labels.js [baseUrl]
process.env.TZ = 'Europe/Berlin';
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium, devices } = pw;
const BASE = process.argv[2] || 'http://localhost:8765';
const fails = [];
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails.push(m); };

// Still-English chart labels. One per language may legitimately stay English (too long to fit at a
// readable size), so the test allows a small number rather than demanding zero.
const STILL_EN = /^(Share of weeks|Size of the average week|Winning week [+\-−][\d.]+%|Losing week [+\-−][\d.]+%|\d+% (won|lost) \(\d+\)|[<>\d\- ]+(hours?|days?))$/;
const ALLOW = 2;

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  for (const [lang, w] of [['fr', 390], ['de', 390], ['ja', 390], ['de', 360]]) {
    const ctx = await b.newContext(Object.assign({}, devices['iPhone 13'], { viewport: { width: w, height: 844 } }));
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
    await p.goto(BASE + '/performance.html?lang=' + lang, { waitUntil: 'load' });
    await p.waitForTimeout(6000);

    const r = await p.evaluate((re) => {
      const rx = new RegExp(re);
      let total = 0, english = [], past = [];
      document.querySelectorAll('svg text').forEach(t => {
        const s = (t.textContent || '').trim();
        if (!/[A-Za-z\u00C0-\uFFFF]{3}/.test(s)) return;
        total++;
        if (rx.test(s)) english.push(s);
      });
      // Only labels the fit rule wrote. A chart also carries labels we never translate - the year on
      // an axis, a market code - and those are the page's own layout, measured on 25 December 2026 as
      // already sitting a hair outside their box before any of this. Holding the fit rule to them
      // would be measuring somebody else's work, and it is the translations that can grow.
      let fitted = 0;
      document.querySelectorAll('svg text[data-i18n-fit]').forEach(t => {
        fitted++;
        const svg = t.ownerSVGElement; if (!svg) return;
        const a = t.getBoundingClientRect(), g = svg.getBoundingClientRect();
        if (g.width && (a.right > g.right + 1 || a.left < g.left - 1)) past.push((t.textContent || '').trim().slice(0, 30));
      });
      return { total, fitted, english: [...new Set(english)], past: [...new Set(past)],
        side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    }, STILL_EN.source);

    const tag = lang + ' ' + w + 'px';
    ok(r.total > 40, tag + ': the charts are drawn (' + r.total + ' labels)');
    ok(r.fitted > 20, tag + ': the fit rule wrote ' + r.fitted + ' labels');
    ok(r.english.length <= ALLOW, tag + ': the chart labels are translated'
      + (r.english.length > ALLOW ? ' (still English: ' + r.english.slice(0, 5).join(' | ') + ')' : ''));
    // Right-to-left chart layout is a separate, older problem, so only the LTR languages are held here.
    if (lang !== 'ar') ok(r.past.length === 0, tag + ': no translated label runs off its chart'
      + (r.past.length ? ' (' + r.past.slice(0, 3).join(' | ') + ')' : ''));
    ok(r.side === 0, tag + ': no sideways scroll');
    ok(errs.length === 0, tag + ': no script errors' + (errs.length ? ': ' + errs[0] : ''));
    await ctx.close();
  }
  await b.close();
  console.log(fails.length ? 'CHART LABELS ' + fails.length + ' BROKEN' : 'CHART LABELS OK');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
