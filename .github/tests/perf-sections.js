// The trust engine is the longest page on the site: on a phone the All in one panel runs about 15,000 px,
// nineteen screens, and until 13 December 2026 there was no way to reach a section except by scrolling past
// every one before it. The FTM prop section, added the same day, sat at 82% of the page depth, so the
// "Open FTM prop" button on it was in practice unreachable.
// A section bar now sits under the market bar once the reader is inside a panel: one chip per section of the
// panel they are reading, the chip of the section they are in marked in gold, a tap scrolls there.
// It takes its names from the headings already on the page, so it adds no text that needs translating.
// Run: node .github/tests/perf-sections.js [baseUrl]
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const read = p => p.evaluate(() => {
  const bar = document.getElementById('secbar'), links = [...bar.querySelectorAll('a')];
  const on = links.filter(a => a.classList.contains('on'));
  return { hidden: !!bar.hidden, n: links.length, texts: links.map(a => a.textContent.trim()),
    hrefs: links.map(a => a.getAttribute('href')), on: on.length === 1 ? on[0].textContent.trim() : on.length,
    barH: Math.round(document.querySelector('.mkbar').getBoundingClientRect().height),
    fits: document.documentElement.scrollWidth <= innerWidth };
});

(async () => {
  const b = await pw.chromium.launch();
  for (const [w, h, what] of [[390, 844, 'a phone'], [360, 740, 'a small 360 px phone'], [1280, 800, 'a laptop']]) {
    const c = await b.newContext({ viewport: { width: w, height: h } });
    const p = await c.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    await p.goto(BASE + '/performance.html', { waitUntil: 'load' });
    await p.waitForTimeout(2500);

    ok((await read(p)).hidden, what + ': the bar stays out of the way at the top, where the panel chooser already is');

    await p.evaluate(() => scrollTo(0, 6200));
    await p.waitForTimeout(900);
    const v = await read(p);
    ok(!v.hidden, what + ': it appears once you are reading the panel');
    ok(v.n === 9, what + ': one chip per section of All in one, FTM prop included (' + v.n + ')');
    ok(/At a glance/.test(v.texts[0]) && /FTM prop/i.test(v.texts[v.n - 1]),
      what + ': the chips run from At a glance to FTM prop (' + v.texts.join(' | ') + ')');
    ok(v.hrefs.every(h2 => /^#[a-z0-9-]+$/.test(h2)), what + ': every chip points at a real section');
    ok(typeof v.on === 'string', what + ': exactly one chip is marked as where you are (' + v.on + ')');
    ok(v.fits, what + ': nothing hangs off the side');

    // tapping the last chip puts that section under the bar, not behind it, and leaves no #hash
    // (a reload must start at the top of the page, owner 21 November 2026)
    const jump = await p.evaluate(async () => {
      const a = [...document.querySelectorAll('#secbar a')].pop();
      a.click();
      await new Promise(r => setTimeout(r, 1600));
      const sec = document.getElementById(a.getAttribute('href').slice(1));
      return { top: Math.round(sec.getBoundingClientRect().top),
        barH: Math.round(document.querySelector('.mkbar').getBoundingClientRect().height)
          + (document.querySelector('.secbar').hidden ? 0 : Math.round(document.querySelector('.secbar').getBoundingClientRect().height)),
        hash: location.hash };
    });
    ok(jump.top >= jump.barH && jump.top < jump.barH + 40,
      what + ': the section lands just under the bar, not behind it (' + jump.top + ' vs bar ' + jump.barH + ')');
    ok(jump.hash === '', what + ': no #section is left in the address, so a reload still starts at the top');

    const steady = await p.evaluate(async () => {
      scrollTo(0, 0);
      await new Promise(r => setTimeout(r, 600));
      const before = document.body.scrollHeight, bar = document.querySelector('.secbar');
      const wasHidden = bar.hidden;
      const mb = document.querySelector('.mblock:not(.mk-off)') || document.querySelector('.mblock');
      const s1 = mb.querySelector('section[id]');
      scrollTo(0, (s1 || mb).getBoundingClientRect().top + scrollY + 400);
      await new Promise(r => setTimeout(r, 900));
      const y1 = Math.round(scrollY);
      await new Promise(r => setTimeout(r, 1400));
      return { before, after: document.body.scrollHeight, shown: wasHidden && !bar.hidden,
        moved: Math.abs(Math.round(scrollY) - y1) };
    });
    ok(steady.shown, what + ': the bar was hidden at the top and appeared inside the market, as it should');
    ok(steady.after === steady.before,
      what + ': the section bar never changes the height of the page, so nothing jumps under the reader ('
      + steady.before + ' -> ' + steady.after + ')');
    ok(steady.moved <= 2,
      what + ': the page does not scroll itself when the bar appears (' + steady.moved + ' px)');

    await p.evaluate(() => scrollTo(0, 0));
    await p.waitForTimeout(700);
    ok((await read(p)).hidden, what + ': it goes away again at the top of the page');
    ok(!errs.length, what + ': no script errors ' + JSON.stringify(errs));
    await c.close();
  }

  // another market has its own sections, and the bar follows the panel you are in
  { const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await c.newPage();
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    await p.goto(BASE + '/performance.html#mk-gold', { waitUntil: 'load' });
    await p.waitForTimeout(2500);
    await p.evaluate(() => scrollTo(0, 5000));
    await p.waitForTimeout(900);
    const v = await read(p);
    ok(!v.hidden && v.n === 7, 'Gold shows its own seven sections, not the All in one nine (' + v.n + ')');
    ok(v.hrefs.every(h2 => !/-a$/.test(h2)), 'and they are Gold\'s own sections (' + v.hrefs.join(',') + ')');
    await c.close(); }

  // Owner 13 December 2026, looking at a laptop: the chips sat in the middle with space at both ends and one
  // chip orphaned on a second row. On a laptop they now make ONE row that fills the bar from edge to edge,
  // with the same gutter as the market row above it, and the section number is a small gold badge.
  for (const w of [1000, 1280, 1512, 1920]) {
    const c = await b.newContext({ viewport: { width: w, height: 820 } });
    const p = await c.newPage();
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    await p.goto(BASE + '/performance.html', { waitUntil: 'load' });
    await p.waitForTimeout(2400);
    await p.evaluate(() => scrollTo(0, 6200));
    await p.waitForTimeout(900);
    const v = await p.evaluate(() => {
      const inn = document.getElementById('secbarIn'), a = [...inn.querySelectorAll('a')];
      const ir = inn.getBoundingClientRect(), mk = document.querySelector('.mkbar-in').getBoundingClientRect();
      return { rows: new Set(a.map(x => Math.round(x.getBoundingClientRect().top))).size,
        cut: inn.scrollWidth > inn.clientWidth + 2,
        left: Math.round(a[0].getBoundingClientRect().left - ir.left),
        right: Math.round(ir.right - a[a.length - 1].getBoundingClientRect().right),
        aligned: Math.abs(ir.left - mk.left) < 1 && Math.abs(ir.right - mk.right) < 1,
        badges: a.filter(x => x.querySelector('i.n')).length };
    });
    ok(v.rows === 1 && !v.cut, w + ' px: the chips make one row, nothing wraps and nothing is cut off (' + v.rows + ' row, cut ' + v.cut + ')');
    ok(v.left === v.right && v.left <= 24, w + ' px: the row fills the bar, the same gutter at both ends (' + v.left + ' / ' + v.right + ')');
    ok(v.aligned, w + ' px: it lines up with the market row above it');
    ok(v.badges === 8, w + ' px: the eight numbered sections carry their number (' + v.badges + ')');
    await c.close();
  }

  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'PERF SECTIONS OK');
  process.exit(fails ? 1 : 0);
})();
