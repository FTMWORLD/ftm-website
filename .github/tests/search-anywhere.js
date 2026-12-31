// Search and Back to the top are reachable from anywhere, on every page, and the search lands on
// the place itself.
//
// Owner, 22 December 2026: "The search button, I still didn't see it in the client area and also in
// the trust engine page. It should basically be everywhere in the website ... it should be more
// precise, faster to take you to the section." And: "Sometimes you scroll really down somewhere and
// then you just want to go to the top ... like a small arrow button by the right or left somewhere."
//
// Run: node .github/tests/search-anywhere.js [baseUrl]

const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:8765';
let fail = 0;
const say = (ok, m) => { if (!ok) fail++; console.log((ok ? 'ok   ' : 'BAD  ') + m); };

(async () => {
  const browser = await chromium.launch();

  for (const [name, path] of [['home', '/'], ['trust engine', '/performance.html'], ['terms', '/terms.html'], ['privacy', '/privacy.html']]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    await p.goto(BASE + path, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(900);

    const corner = await p.$('.srch-corner .js-search');
    say(!!corner, name + ': the search button is in the corner, whatever the visitor has scrolled past');
    const up = await p.$('#srchTop');
    say(!!up, name + ': the arrow back to the top is there');

    if (corner) {
      const box = await corner.boundingBox();
      say(!!box && box.width >= 40 && box.height >= 40, name + ': the search button is a real target (' + (box ? Math.round(box.width) + 'x' + Math.round(box.height) : 'none') + ')');
      say(!!box && box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= 780, name + ': it is on the screen, not off the edge');
      const fs = await p.$('.float-support');
      if (fs) {
        const f = await fs.boundingBox();
        const apart = !f || box.x + box.width <= f.x || f.x + f.width <= box.x || box.y + box.height <= f.y || f.y + f.height <= box.y;
        say(apart, name + ': it keeps clear of the support and sound circle, so neither takes the other\'s tap');
      }
    }

    // the arrow hides until there is something to come back up from, then takes one tap
    say(!(await p.$eval('#srchTop', el => el.classList.contains('on'))), name + ': the arrow is out of the way at the top');
    await p.evaluate(() => window.scrollTo(0, 2200));
    await p.waitForTimeout(400);
    say(await p.$eval('#srchTop', el => el.classList.contains('on')), name + ': the arrow appears once the visitor is far down');
    // the corner steps aside while a control of the page is under it (that is float-clear's rule), so the
    // tap is made from the first resting place where it is out again
    for (let k = 0; k < 12 && await p.$eval('.srch-corner', el => el.classList.contains('clear')); k++) {
      await p.evaluate(() => window.scrollBy(0, 140));
      await p.waitForTimeout(350);
    }
    say(!(await p.$eval('.srch-corner', el => el.classList.contains('clear'))), name + ': there is a resting place where the corner is out and takes the tap');
    await p.click('#srchTop');
    await p.waitForTimeout(1200);
    const y = await p.evaluate(() => window.pageYOffset);
    say(y < 40, name + ': one tap is back at the top (' + Math.round(y) + 'px)');

    await ctx.close();
  }

  // --- the search itself: precise, and it lands on the section
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(900);
  await p.click('.srch-corner .js-search');
  await p.waitForTimeout(500);
  say(!!(await p.$('#srchInput')), 'the corner button opens the search');

  await p.fill('#srchInput', 'a');
  await p.waitForTimeout(350);
  say((await p.$$('.srch-hit')).length === 0, 'one letter lists nothing, so the panel never floods');

  await p.fill('#srchInput', 'calendar');
  await p.waitForTimeout(450);
  const hits = await p.$$('.srch-hit');
  say(hits.length > 0 && hits.length <= 24, 'a real word lists ' + hits.length + ' places, never a wall of them');
  say(await p.$eval('.srch-hit', el => el.classList.contains('on')), 'the first place is already chosen, so Enter goes straight there');

  // a word must match where the word starts, not inside another word
  await p.fill('#srchInput', 'count');
  await p.waitForTimeout(450);
  const bad = await p.$$eval('.srch-hit b', els => els.map(e => e.textContent.toLowerCase()).filter(t => /account/.test(t) && !/\bcount/.test(t)));
  say(bad.length === 0, 'searching a word does not drag in the words that merely contain it');

  // landing on the place: the panel closes, the page moves, the section is ringed
  const home = JSON.parse(require('fs').readFileSync('data/search-index.json', 'utf8'))
    .find(r => r.p === '/' && r.a && r.t && /^[A-Za-z][A-Za-z ]{8,40}$/.test(r.t));
  say(!!home, 'the index offers a place on the home page to land on');
  if (home) {
    await p.fill('#srchInput', home.t);
    await p.waitForTimeout(500);
    const same = await p.$('.srch-hit[data-at][data-page="/"]');
    say(!!same, 'searching "' + home.t + '" finds it on this very page');
    if (same) {
      await same.click();
      await p.waitForTimeout(1500);
      say(await p.evaluate(() => { var el = document.getElementById('srchPanel'); return !el || el.hidden; }), 'the panel gets out of the way once a place is chosen');
      const seen = await p.evaluate(a => { var el = document.getElementById(a); if (!el) return null; var r = el.getBoundingClientRect(); return { top: Math.round(r.top), h: window.innerHeight }; }, home.a);
      say(!!seen && seen.top > -80 && seen.top < seen.h, 'the place itself is now on the screen (' + (seen ? seen.top + 'px from the top' : 'missing') + ')');
      say(await p.evaluate(a => { var el = document.getElementById(a); return !!el && el.classList.contains('srch-found'); }, home.a), 'the section is ringed in gold so the eye finds it');
      say(await p.evaluate(() => location.hash.length > 1), 'the address now names the section, so a refresh stays there');
    }
  }

  await browser.close();
  console.log(fail ? fail + ' failed' : 'all good');
  process.exit(fail ? 1 : 0);
})();
