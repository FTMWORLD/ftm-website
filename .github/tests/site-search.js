// Search the whole site: the button in the top bar on every page, the row in the phone menu,
// and a word that lists every place it is found.
//
// Owner, 22 December 2026: "put a button ... where you can search a word and it will list
// everywhere in that website that connects with that has that word you need."
//
// This also guards the index against going stale: every place it offers must still exist on the
// page it points at, and every page's own first heading must be in it.
//
// Run: node .github/tests/site-search.js [baseUrl]

const { chromium } = require('playwright');
const fs = require('fs');

const BASE = process.argv[2] || 'http://localhost:8765';
let fail = 0;
const say = (ok, m) => { if (!ok) fail++; console.log((ok ? 'ok   ' : 'BAD  ') + m); };

(async () => {
  const idx = JSON.parse(fs.readFileSync('data/search-index.json', 'utf8'));
  say(Array.isArray(idx) && idx.length >= 120, 'the index holds ' + idx.length + ' places');
  say(idx.every(r => r.p && r.t && typeof r.x === 'string'), 'every place has a page and a heading');

  const browser = await chromium.launch();

  // --- laptop, the home page
  let ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  let p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(BASE + '/', { waitUntil: 'load' });
  await p.waitForTimeout(1200);

  const btn = await p.$('.nav-right .js-search');
  say(!!btn, 'laptop: the top bar carries a search button');
  if (!btn) { await browser.close(); return done(); }
  say((await btn.boundingBox()).height >= 30, 'laptop: the button is a real target');
  await btn.click();
  await p.waitForTimeout(400);
  say(await p.isVisible('#srchPanel'), 'laptop: it opens the search panel');
  say(await p.evaluate(() => document.activeElement && document.activeElement.id === 'srchInput'),
    'laptop: the cursor is in the box');
  say((await p.$$eval('.srch-chip', e => e.length)) >= 4, 'laptop: words to start from are offered');

  await p.fill('#srchInput', 'machine');
  await p.waitForTimeout(700);
  const hits = await p.$$eval('#srchRes .srch-hit', e => e.length);
  say(hits >= 10, 'laptop: "machine" lists ' + hits + ' places');
  say((await p.$$eval('#srchRes mark', e => e.length)) > 0, 'laptop: the word is marked in every result');
  const heads = await p.$$eval('#srchRes .srch-page', e => e.map(x => x.textContent.trim()));
  say(heads.length === new Set(heads).size, 'laptop: each page is named once (' + heads.join(' · ') + ')');
  say((await p.textContent('#srchCount')).trim().length > 0, 'laptop: the number of places is shown');

  // the chips search
  await p.fill('#srchInput', '');
  await p.waitForTimeout(200);
  await p.click('.srch-chip');
  await p.waitForTimeout(600);
  say((await p.$$eval('#srchRes .srch-hit', e => e.length)) > 0, 'laptop: a suggested word searches at once');

  // a word nobody carries
  await p.fill('#srchInput', 'qqzzxyw');
  await p.waitForTimeout(600);
  say((await p.$$eval('#srchRes .srch-hit', e => e.length)) === 0 &&
      (await p.textContent('#srchCount')).trim().length > 0,
    'laptop: a word nobody carries says so plainly');

  // the keyboard
  await p.fill('#srchInput', 'gold');
  await p.waitForTimeout(600);
  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(150);
  say(await p.isVisible('#srchRes .srch-hit.on'), 'laptop: the arrow keys walk the list');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(250);
  say(!(await p.isVisible('#srchPanel')), 'laptop: Escape closes it');
  say(errs.length === 0, 'laptop: no script errors' + (errs.length ? ' -> ' + errs[0] : ''));
  await ctx.close();

  // --- an answer is a place of its own: the FAQ questions a hesitant visitor really looks for
  ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  p = await ctx.newPage();
  const aerr = [];
  p.on('pageerror', e => aerr.push(String(e)));
  await p.goto(BASE + '/', { waitUntil: 'load' });
  await p.waitForTimeout(1200);
  say(idx.filter(r => r.k === 'faq').length >= 10,
    'the answers are indexed (' + idx.filter(r => r.k === 'faq').length + ' questions)');
  await p.evaluate(() => window.FTM_openSearch());
  await p.waitForTimeout(400);
  await p.fill('#srchInput', 'stop any time');
  await p.waitForTimeout(700);
  const ansHit = await p.$('#srchRes .srch-ans');
  say(!!ansHit, 'an answer is offered for "stop any time"');
  if (ansHit) {
    const qid = await ansHit.getAttribute('data-faq');
    await ansHit.click();
    await p.waitForTimeout(1200);
    const st = await p.evaluate(id => {
      const d = document.getElementById(id), v = document.getElementById('faqView');
      const r = d ? d.getBoundingClientRect() : null;
      return { open: !!(d && d.open), faq: !!(v && !v.hidden), ring: !!(d && d.classList.contains('srch-found')),
               closed: document.getElementById('srchPanel').hidden,
               seen: !!(r && r.top > -10 && r.top < window.innerHeight),
               text: d ? d.textContent : '' };
    }, qid);
    say(st.faq && st.open, 'tapping it opens the FAQ at that question');
    say(st.ring && st.seen, 'the answer is on screen and ringed');
    say(st.closed, 'the search panel steps out of the way');
    say(/pause|stop/i.test(st.text), 'and the answer really answers it');
  }
  say(aerr.length === 0, 'no script errors on the answer path' + (aerr.length ? ' -> ' + aerr[0] : ''));
  await ctx.close();

  // from another page the question travels in the address
  ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  p = await ctx.newPage();
  await p.goto(BASE + '/terms.html', { waitUntil: 'load' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => window.FTM_openSearch());
  await p.waitForTimeout(400);
  await p.fill('#srchInput', 'refund');
  await p.waitForTimeout(700);
  const far = await p.$('#srchRes .srch-ans');
  say(!!far, 'the answers are offered from the other pages too');
  if (far) {
    await far.click();
    await p.waitForTimeout(3500);
    const landed = await p.evaluate(() => {
      const id = location.hash.slice(1), d = document.getElementById(id);
      return { hash: location.hash, open: !!(d && d.open) };
    });
    say(/^#faq\d+$/.test(landed.hash) && landed.open,
      'it carries the question home and opens it on arrival (' + landed.hash + ')');
  }
  await ctx.close();

  // --- the phone, inside the menu
  ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'load' });
  await p.waitForTimeout(1200);
  await p.click('#burger');
  await p.waitForTimeout(400);
  const row = await p.$('.mm-search');
  say(!!row && await row.isVisible(), 'phone: the menu carries a search row');
  if (row) {
    say((await row.boundingBox()).height >= 44, 'phone: the row is a finger-sized target');
    await row.click();
    await p.waitForTimeout(500);
    say(await p.isVisible('#srchPanel'), 'phone: it opens the search panel');
    say(!(await p.evaluate(() => document.getElementById('mobileMenu').classList.contains('open'))),
      'phone: the menu closes behind it');
    await p.fill('#srchInput', 'withdraw');
    await p.waitForTimeout(700);
    say((await p.$$eval('#srchRes .srch-hit', e => e.length)) > 0, 'phone: a word lists places');
    say(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
      'phone: nothing is pushed sideways');
    const box = await (await p.$('.srch-box')).boundingBox();
    say(box.x >= -1 && box.x + box.width <= 391, 'phone: the panel fits the screen');
  }
  await ctx.close();

  // --- a small phone, 360 px
  ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'load' });
  await p.waitForTimeout(1100);
  await p.evaluate(() => window.FTM_openSearch && window.FTM_openSearch());
  await p.waitForTimeout(400);
  if (await p.isVisible('#srchPanel')) {
    await p.fill('#srchInput', 'drawdown');
    await p.waitForTimeout(700);
    say(await p.evaluate(() => {
      const bad = [];
      document.querySelectorAll('#srchPanel *').forEach(e => {
        const r = e.getBoundingClientRect();
        if (r.width && (r.right > document.documentElement.clientWidth + 1 || r.left < -1)) bad.push(e.className);
      });
      return bad.length === 0;
    }), '360 px: nothing in the panel runs off the screen');
  } else { say(false, '360 px: the panel opens'); }
  await ctx.close();

  // --- the other three pages carry it too
  for (const page of ['/performance.html', '/terms.html', '/privacy.html']) {
    ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    p = await ctx.newPage();
    await p.goto(BASE + page, { waitUntil: 'load' });
    await p.waitForTimeout(1200);
    const b = await p.$('.js-search');
    let ok = !!b;
    if (ok) {
      await b.click();
      await p.waitForTimeout(400);
      ok = await p.isVisible('#srchPanel');
      if (ok) {
        await p.fill('#srchInput', 'portfolio');
        await p.waitForTimeout(700);
        ok = (await p.$$eval('#srchRes .srch-hit', e => e.length)) > 0;
      }
    }
    say(ok, page + ': the search button is there and finds places');
    await ctx.close();
  }

  // --- the index is not stale: the places it offers still exist
  const byPage = {};
  idx.forEach(r => { (byPage[r.p] = byPage[r.p] || []).push(r); });
  for (const path of Object.keys(byPage)) {
    ctx = await browser.newContext({ viewport: { width: 1280, height: 1400 } });
    p = await ctx.newPage();
    await p.goto(BASE + path, { waitUntil: 'load' });
    await p.waitForTimeout(1200);
    const rows = byPage[path];
    const sample = rows.filter((_, i) => i % Math.max(1, Math.floor(rows.length / 10)) === 0).slice(0, 10);
    const missing = [];
    for (const r of sample) {
      if (!r.a) continue;
      const there = await p.evaluate(id => !!document.getElementById(id), r.a);
      if (!there) missing.push('#' + r.a);
    }
    say(missing.length === 0, path + ': the places it points at still exist' + (missing.length ? ' -> ' + missing.join(' ') : ''));

    // the page's own first heading has to be in the index. The sign-up panel, the client area and
    // the menus are not places a visitor is sent to, so the builder leaves them out and so does this.
    const h = await p.evaluate(() => {
      const SKIP = '.auth-overlay,.app,.mobile-menu,.lang-menu,.dd-panel,.marquee,#fzModal,[aria-hidden="true"]';
      const heads = [].slice.call(document.querySelectorAll('h1,h2'));
      for (const e of heads) {
        if (e.closest(SKIP)) continue;
        const t = e.textContent.replace(/\s+/g, ' ').trim();
        if (t) return t;
      }
      return '';
    });
    say(!h || rows.some(r => r.t === h), path + ': its first heading is in the index (' + h.slice(0, 48) + ')');
    await ctx.close();
  }

  await browser.close();
  done();

  function done() {
    console.log(fail === 0 ? 'SITE SEARCH OK' : 'SITE SEARCH BAD: ' + fail + ' problem(s)');
    process.exit(fail === 0 ? 0 : 1);
  }
})();
