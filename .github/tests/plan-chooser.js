// Owner 27 Nov 2026: one FTM MACHINE section; "Activate FTM MACHINE" opens a plan chooser (drop-down), Continue goes to that plan's Stripe link.
const { chromium, devices } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8765';
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  const b = await chromium.launch();
  for (const [n, opt] of [['laptop', { viewport: { width: 1366, height: 820 } }], ['phone', devices['Pixel 7']]]) {
    const c = await b.newContext(opt), p = await c.newPage();
    await p.goto(BASE + '/?x=1'); await p.waitForTimeout(1200);
    ok(await p.$$eval('#pricing .plan', x => x.length) === 0, n + ': no plan cards listed on the page');
    await p.evaluate(() => document.querySelector('.js-activate').click()); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.getElementById('planPick').hidden), n + ': Activate opens the plan chooser');
    const opts = await p.$$eval('#ppPlan option', o => o.map(x => x.value));
    ok(opts.includes('monthly') && opts.includes('annual') && opts.includes('5y') && opts.includes('life'), n + ': chooser lists Monthly, Annual, 5 Years, Lifetime (' + opts.join(',') + ')');
    for (const v of opts) { await p.selectOption('#ppPlan', v); const h = await p.getAttribute('#ppGo', 'href'); const t = await p.textContent('#ppText'); ok(/^https:\/\/buy\.stripe\.com\//.test(h) && t.trim().length > 10, n + ': ' + v + ' has its own Stripe link and write-up'); }
    { const tr = await p.evaluate(() => { const box = document.querySelector('#planPick .pp-box').getBoundingClientRect(), go = document.getElementById('ppGo').getBoundingClientRect(), li = [...document.querySelectorAll('#planPick .pp-trust li')]; return { n: li.length, txt: li.map(x => x.textContent.trim()), inBox: li.every(x => { const r = x.getBoundingClientRect(); return r.left >= box.left - 1 && r.right <= box.right + 1 && r.height > 0; }), below: li.length && li[0].getBoundingClientRect().top >= go.bottom - 1, goVisible: go.bottom <= innerHeight && go.top >= 0 }; });
      ok(tr.n === 3 && /own broker account/.test(tr.txt[0]) && /Pause or stop/.test(tr.txt[1]) && /0% of your profit/.test(tr.txt[2]) && tr.inBox && tr.below, n + ': the chooser answers the three doubts under Continue (' + tr.txt.join(' / ') + ')');
      ok(tr.goVisible, n + ': Continue stays on screen with the three lines added'); }
    { const pay = await p.evaluate(() => { const e = document.querySelector('#planPick .pp-pay'), b = document.querySelector('#planPick .pp-box').getBoundingClientRect(); if (!e) return null; const r = e.getBoundingClientRect(); return { t: e.textContent.trim(), fit: r.left >= b.left - 1 && r.right <= b.right + 1 && r.bottom <= innerHeight + 1, one: r.height < 22 }; });
      ok(pay && /card, Apple Pay or Google Pay/.test(pay.t) && pay.fit && pay.one, n + ': the chooser says how people can pay, on one line inside the box (' + JSON.stringify(pay) + ')'); }
    await p.evaluate(() => document.getElementById('planPick').click()); await p.waitForTimeout(200);
    if (n === 'laptop') { const pr = await p.evaluate(() => { const o = [...document.querySelectorAll('#ppPlan option')].map(x => (x.textContent.split('·')[1] || '').trim()); const q = [...document.querySelectorAll('.faq-q')].find(d => /What does FTM Auto Trading cost/.test(d.querySelector('summary').textContent)); return { o, a: q ? q.querySelector('p').textContent : '' }; });
      ok(pr.o.length >= 4 && pr.o.every(x => pr.a.indexOf(x) !== -1), 'the FAQ price answer names every price sold in the chooser (' + pr.o.join(', ') + ')'); }
    ok(await p.evaluate(() => document.getElementById('planPick').hidden), n + ': tapping outside closes the chooser');
    await c.close();
  }
  await b.close(); process.exit(fail ? 1 : 0);
})();
