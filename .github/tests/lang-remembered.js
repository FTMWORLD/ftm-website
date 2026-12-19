// A language a visitor arrived in must still be there on their next visit.
// Until 19 December 2026 the site stored 'ftm-lang' on every language change but only read it
// back when 'ftm-lang-manual' was set, which happened only when somebody opened the menu and
// picked by hand. So a person who arrived from Google or from an advert on /?lang=es read the
// page in Spanish, went to the trust engine or simply came back to /, and was served English.
// Every one of the 49 language URLs in the sitemap carries ?lang=, so this hit exactly the
// search traffic the site is built for. terms.html and privacy.html had the same gap.
// This test fails if an arrival on ?lang= is forgotten, if a hand-picked language stops
// winning, or if a plain first visit stops following the browser's own language.
// Run: node .github/tests/lang-remembered.js [http://localhost:8765]
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const settle = async p => { await p.waitForFunction(() => document.documentElement.lang && document.documentElement.lang !== '', null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(900); };
const state = p => p.evaluate(() => ({
  lang: document.documentElement.lang,
  dir: document.documentElement.dir || 'ltr',
  stored: (() => { try { return localStorage.getItem('ftm-lang') + '/' + localStorage.getItem('ftm-lang-manual'); } catch (e) { return 'blocked'; } })()
}));

(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });

  // One visitor, one browser: arrive in Spanish, then come back to the plain address.
  let ctx = await b.newContext({ locale: 'en-US' });
  let p = await ctx.newPage();
  await p.goto(BASE + '/?lang=es', { waitUntil: 'load' }); await settle(p);
  let s = await state(p);
  ok(s.lang === 'es', 'arriving on ?lang=es reads the page in Spanish (' + s.lang + ')');
  ok(s.stored === 'es/1', 'the arrival is remembered as the visitor\u2019s own choice (' + s.stored + ')');

  await p.goto(BASE + '/', { waitUntil: 'load' }); await settle(p);
  s = await state(p);
  ok(s.lang === 'es', 'coming back to the plain address keeps Spanish (' + s.lang + ')');

  // The same for the legal pages, which have their own engine.
  await p.goto(BASE + '/terms.html?lang=fr', { waitUntil: 'load' }); await settle(p);
  s = await state(p);
  ok(s.stored === 'fr/1', 'terms.html remembers an arrival on ?lang=fr (' + s.stored + ')');
  await p.goto(BASE + '/', { waitUntil: 'load' }); await settle(p);
  s = await state(p);
  ok(s.lang === 'fr', 'the home page then opens in French too (' + s.lang + ')');

  // A right-to-left language must still turn the page around.
  await p.goto(BASE + '/?lang=ar', { waitUntil: 'load' }); await settle(p);
  s = await state(p);
  ok(s.lang === 'ar' && s.dir === 'rtl', 'Arabic still turns the page right to left (' + s.lang + '/' + s.dir + ')');
  await ctx.close();

  // A first-time visitor with no choice stored still follows their browser.
  ctx = await b.newContext({ locale: 'de-DE' });
  p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'load' }); await settle(p);
  s = await state(p);
  ok(s.lang === 'de', 'a first visit from a German browser is German (' + s.lang + ')');
  await ctx.close();

  // Picking by hand still wins over the address.
  ctx = await b.newContext({ locale: 'en-US' });
  p = await ctx.newPage();
  await p.goto(BASE + '/?lang=es', { waitUntil: 'load' }); await settle(p);
  await p.evaluate(() => { try { localStorage.setItem('ftm-lang', 'pt'); localStorage.setItem('ftm-lang-manual', '1'); } catch (e) {} });
  await p.goto(BASE + '/', { waitUntil: 'load' }); await settle(p);
  s = await state(p);
  ok(s.lang === 'pt', 'a language picked by hand still wins on the next visit (' + s.lang + ')');
  await ctx.close();

  await b.close();
  console.log(fails ? fails + ' BROKEN' : 'LANG REMEMBERED OK');
  process.exit(fails ? 1 : 0);
})();
