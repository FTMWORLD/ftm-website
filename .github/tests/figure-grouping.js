// English writes a thousand as "1,999". German, Dutch, Turkish, Indonesian, Greek, Portuguese,
// Romanian and Vietnamese read that comma as a DECIMAL point, so a German visitor read our 5-year
// plan as 1.99 euros and our headline "+132,410%" as 132.41% - a hundredth of the truth. French,
// Czech, Russian, Swedish, Ukrainian and Uzbek group with a narrow space, and Spanish, Italian,
// Polish and Hungarian do not group a four-digit number at all. Found 25 December 2026 on the
// checkout panel and on the trust engine.
// The grouping is not ours to invent: FTMNUM in live.js asks Intl, which is CLDR, and only the
// separators change - never the number, never the digits.
// Run: node .github/tests/figure-grouping.js [baseUrl]
process.env.TZ = 'Europe/Berlin';
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium, devices } = pw;
const BASE = process.argv[2] || 'http://localhost:8765';
const fails = [];
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails.push(m); };
const flat = s => String(s).replace(/[\u202f\u00a0]/g, ' ');

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});

  // 1. the price a buyer reads, in the language they chose
  for (const [lang, want] of [['de', '1.999€'], ['fr', '1 999€'], ['es', '1999€'], ['en', '1,999€']]) {
    const ctx = await b.newContext(Object.assign({}, devices['iPhone 13']));
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 110)));
    await p.goto(BASE + '/?lang=' + lang, { waitUntil: 'load' });
    await p.waitForTimeout(4000);
    await p.evaluate(() => { const a = document.querySelector('a[href="#pricing"]'); a && a.click(); });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const x = [...document.querySelectorAll('#pricing a,#pricing button')]
      .find(e => /Activate|Activer|Aktiv|Activa/i.test(e.textContent)); x && x.click(); });
    await p.waitForTimeout(2500);
    const txt = flat(await p.evaluate(() => { const e = document.getElementById('planPick'); return e ? e.innerText : ''; }));
    ok(txt.indexOf(want) >= 0, 'checkout ' + lang + ': the 5-year price reads ' + want
      + (txt.indexOf(want) < 0 ? ' (shows ' + (flat(txt).match(/[\d][\d.,  ]*€/g) || []).slice(0, 4).join(' ') + ')' : ''));
    ok(errs.length === 0, 'checkout ' + lang + ': no script errors' + (errs.length ? ': ' + errs[0] : ''));
    await ctx.close();
  }

  // 2. the trust engine's own figures, which are the argument
  for (const [lang, want, nope] of [['de', '+132.410%', '+132,410%'], ['fr', '+132 410%', '+132,410%'], ['en', '+132,410%', null]]) {
    const ctx = await b.newContext(Object.assign({}, devices['iPhone 13']));
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 110)));
    await p.goto(BASE + '/performance.html?lang=' + lang, { waitUntil: 'load' });
    await p.waitForTimeout(7000);
    const txt = flat(await p.evaluate(() => document.body.innerText));
    ok(txt.indexOf(want) >= 0, 'trust engine ' + lang + ': the headline reads ' + want);
    if (nope) ok(txt.indexOf(nope) < 0, 'trust engine ' + lang + ': no English grouping left (' + nope + ')');
    ok(errs.length === 0, 'trust engine ' + lang + ': no script errors' + (errs.length ? ': ' + errs[0] : ''));
    await ctx.close();
  }

  // 3. the home page, where a stranger meets the figure first. The reels, the badges on the market
  // tiles and the profile switch are written in the HTML or drawn by CSS from an attribute, so none
  // of them has a translation key; the compound calculator writes its own figures in the reader's
  // language already, and must come out of this untouched rather than read back as English.
  for (const [lang, want, nope, calc] of [
    ['de', '+132.410%', '+132,410%', '+566.650€'],
    ['fr', '+132 410%', '+132,410%', '+566 650€'],
    ['en', '+132,410%', null, '+566,650€']]) {
    const ctx = await b.newContext(Object.assign({}, devices['iPhone 13']));
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 110)));
    await p.goto(BASE + '/?lang=' + lang, { waitUntil: 'load' });
    await p.waitForTimeout(6000);
    const r = await p.evaluate(() => ({
      txt: document.body.innerText,
      gain: (document.getElementById('cGain') || {}).textContent || '',
      chg: [...document.querySelectorAll('[data-chg],[data-v]')].map(e => e.getAttribute('data-chg') || e.getAttribute('data-v')).join(' ')
    }));
    const txt = flat(r.txt), chg = flat(r.chg);
    ok(txt.indexOf(want) >= 0, 'home ' + lang + ': the headline reads ' + want);
    ok(flat(r.gain).indexOf(calc) >= 0, 'home ' + lang + ': the calculator reads ' + calc + ' (shows ' + flat(r.gain).trim() + ')');
    if (nope) {
      ok(txt.indexOf(nope) < 0, 'home ' + lang + ': no English grouping left in the text (' + nope + ')');
      ok(chg.indexOf(nope) < 0, 'home ' + lang + ': no English grouping left on the tiles and the switch (' + nope + ')');
    } else {
      ok(chg.indexOf(want) >= 0, 'home ' + lang + ': the tiles and the switch still read ' + want);
    }
    ok(errs.length === 0, 'home ' + lang + ': no script errors' + (errs.length ? ': ' + errs[0] : ''));
    await ctx.close();
  }

  await b.close();
  console.log(fails.length ? 'FIGURE GROUPING ' + fails.length + ' BROKEN' : 'FIGURE GROUPING OK');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
