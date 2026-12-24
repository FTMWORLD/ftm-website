// The trust engine must stay in the visitor's language while they use it.
// Found on 24 December 2026: legal-i18n.js translated the page once, on load, and had no watcher.
// Every drop-down on performance.html redraws its section with script, so a visitor reading in French
// who touched any filter - the thing the page is built around - got that section back in English and
// it stayed English until they reloaded. On the one page whose whole job is to be believed.
// Run: node .github/tests/perf-stays-translated.js [baseUrl]
process.env.TZ = 'Europe/Berlin';
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium, devices } = pw;
const BASE = process.argv[2] || 'http://localhost:8765';
const fails = [];
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails.push(m); };
const ascii = s => /^[\x00-\x7F]*$/.test(s);

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const ctx = await b.newContext(Object.assign({}, devices['iPhone 13']));
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 120)));

  await p.goto(BASE + '/performance.html?lang=fr', { waitUntil: 'load' });
  await p.waitForFunction(() => {
    const e = document.getElementById('f-md-a');
    return e && e.textContent.trim().length > 10;
  }, { timeout: 30000 });
  await p.waitForTimeout(1500);

  // The month facts card: its labels are in the dictionary, so in French they must not be English.
  const card = async () => (await p.evaluate(() => {
    const e = document.getElementById('f-md-a');
    return e ? e.textContent.trim() : '';
  }));
  const french = await card();
  ok(/Meilleur mois/.test(french), 'the month facts read French on load');

  const filters = [['select.sec-prof', 2, 'the risk profile'], ['select.sec-size', 3, 'the account size'], ['select.sec-span', 2, 'the period']];
  for (const [sel, idx, what] of filters) {
    const el = await p.$(sel);
    if (!el) { ok(false, 'the trust engine still has ' + what + ' drop-down'); continue; }
    await el.selectOption({ index: idx });
    await p.waitForTimeout(1200);
    ok(/Meilleur mois/.test(await card()), 'it is still French after changing ' + what);
  }

  // Back to English, then another language, so restore and re-apply both still work with the watcher.
  await p.evaluate(() => { const s = document.getElementById('lgSel'); s.value = 'en'; s.dispatchEvent(new Event('change')); });
  await p.waitForTimeout(1200);
  ok(/Best month/.test(await card()), 'English comes back when the visitor asks for English');

  await p.evaluate(() => { const s = document.getElementById('lgSel'); s.value = 'ja'; s.dispatchEvent(new Event('change')); });
  await p.waitForTimeout(1800);
  const ja = await card();
  ok(!ascii(ja), 'another language applies after English');
  const sz = await p.$('select.sec-size');
  if (sz) { await sz.selectOption({ index: 1 }); await p.waitForTimeout(1200); }
  ok(!ascii(await card()), 'and it survives a filter too');

  // The drop-downs a visitor filters with are part of the page they read. The periods must be in
  // their language; the account sizes, the years and the language picker's own list must not be
  // touched; and choosing a period must still recalculate the block it belongs to.
  // The picker is safe today only because no language name is a dictionary key; the engine marks it
  // data-no-i18n so it stays safe if one ever is. This check records the rule, it cannot prove the
  // attribute - remove the attribute today and it still passes.
  await p.goto(BASE + '/performance.html?lang=fr', { waitUntil: 'load' });
  await p.waitForTimeout(2600);
  const dd = await p.evaluate(async () => {
    const g = c => { const s = document.querySelector('select.' + c);
      return s ? [...s.options].map(o => o.textContent.trim()) : []; };
    const lg = document.getElementById('lgSel');
    const s = [...document.querySelectorAll('select.sec-span')].find(x => x.dataset.sec);
    const block = s ? (s.closest('.mblock') || s.closest('section')) : null;
    const snap = () => block ? [...block.querySelectorAll('h2[id^="h-"],td,th')]
      .map(e => e.textContent.trim()).join('|') : '';
    const was = snap();
    let moved = false, stillFrench = true;
    if (s) {
      s.value = [...s.options].map(o => o.value).find(v => v !== s.value);
      s.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise(r => setTimeout(r, 1500));
      moved = snap() !== was;
      stillFrench = [...s.options].slice(0, 4)
        .every(o => !/^(All time|Last \d+ (months|years))$/.test(o.textContent.trim()));
    }
    return { span: g('sec-span'), size: g('sec-size'),
      picker: lg ? [...lg.options].map(o => o.textContent.trim()) : [], moved, stillFrench };
  });
  ok(dd.span.length > 4 && dd.span.slice(0, 4).every(t => !/^(All time|Last \d+ (months|years))$/.test(t)),
    'the periods read in the visitor\'s language (' + dd.span.slice(1, 3).join(', ') + ')');
  ok(dd.span.slice(4).every(t => /^\d{4}$/.test(t)), 'the years in that list are left as years');
  ok(dd.size.length > 0 && dd.size.every(t => /^\$/.test(t)), 'the account sizes are left as figures');
  ok(dd.picker.includes('English') && dd.picker.includes('Fran\u00e7ais'),
    'the language picker still lists each language in its own words');
  ok(dd.moved, 'choosing a period still recalculates that block');
  ok(dd.stillFrench, 'and the list is still in the visitor\'s language afterwards');

  ok(errs.length === 0, 'no script errors on the trust engine (' + (errs[0] || '') + ')');

  // The same engine serves the legal pages: they must still translate.
  for (const page of ['terms.html', 'privacy.html']) {
    const c2 = await b.newContext(Object.assign({}, devices['iPhone 13']));
    const p2 = await c2.newPage();
    const e2 = [];
    p2.on('pageerror', e => e2.push(String(e).slice(0, 120)));
    await p2.goto(BASE + '/' + page + '?lang=de', { waitUntil: 'load' });
    await p2.waitForTimeout(2200);
    const got = await p2.evaluate(() => ({
      lang: document.documentElement.lang,
      head: ((document.querySelector('h1, h2') || {}).textContent || '').trim(),
      note: !!document.getElementById('lgNote')
    }));
    ok(got.lang === 'de' && got.head.length > 3 && !/^(Terms|Privacy)/i.test(got.head) && got.note && e2.length === 0,
      page + ' still translates with the watcher (' + got.head.slice(0, 40) + ')');
    await c2.close();
  }

  await b.close();
  console.log(fails.length ? '\n' + fails.length + ' BROKEN' : '\nPERF STAYS TRANSLATED OK');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
