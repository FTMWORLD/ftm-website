// Phones: a sticky "Activate FTM MACHINE" button appears after the first screen, opens the plan chooser, steps aside at the
// plans, Partner (Apply now) and the footer, never covers the chat button and never shows on laptops or in the client area.
// Run: node .github/tests/sticky-cta.js http://localhost:8765
const { chromium } = require('playwright'); let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const BASE = process.argv[2] || 'http://localhost:8765';
(async () => {
  const b = await chromium.launch();
  for (const vp of [{ w: 390, h: 844, n: 'phone' }, { w: 320, h: 640, n: 'small phone' }]) {
    const p = await b.newPage({ viewport: { width: vp.w, height: vp.h } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + '/index.html'); await p.waitForTimeout(800);
    // The label's width is measured, so wait for the self-hosted font to be in use: with six browsers sharing the
    // CPU the fallback font was still showing and the label read as wrapped (9 Dec 2026).
    await p.evaluate(() => document.fonts.ready).catch(() => {}); await p.waitForTimeout(200);
    const on = () => p.evaluate(() => { const e = document.getElementById('mCta'); const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return e.classList.contains('on') && cs.opacity === '1' && r.width > 0; });
    ok(!(await on()), vp.n + ': hidden on the first screen');
    await p.evaluate(() => window.scrollTo({top:innerHeight * 1.6,behavior:'instant'})); await p.waitForTimeout(500);
    ok(await on(), vp.n + ': appears after the first screen');
    const g = await p.evaluate(() => { const r = document.getElementById('mCta').getBoundingClientRect(), f = document.querySelector('.fs-btn'), fr = f ? f.getBoundingClientRect() : null; const t = document.getElementById('mCta'); return { l: r.left, r: r.right, b: r.bottom, vw: innerWidth, vh: innerHeight, over: fr ? !(r.right <= fr.left || r.bottom <= fr.top || r.top >= fr.bottom) : false, fits: t.scrollWidth <= t.clientWidth + 1 }; });
    ok(g.l >= 15 && g.r <= g.vw - 70 && g.b <= g.vh && !g.over, vp.n + ': inside the screen and clear of the chat button ' + JSON.stringify(g));
    ok(g.fits, vp.n + ': the label fits on one line');
    await p.click('#mCta'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.documentElement.classList.contains('pp-open')), vp.n + ': opens the plan chooser');
    ok(!(await on()) || await p.evaluate(() => getComputedStyle(document.getElementById('mCta')).display === 'none'), vp.n + ': hidden while the plan chooser is open');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(() => document.getElementById('pricing').scrollIntoView({behavior:'instant'})); await p.waitForTimeout(600);
    ok(!(await on()), vp.n + ': steps aside at the plans');
    await p.evaluate(() => { const a = document.querySelector('#partner a[href="#affiliate"]'); a.scrollIntoView({behavior:'instant',block:'end'}); }); await p.waitForTimeout(600);
    ok(!(await on()), vp.n + ': steps aside at Partner, so Apply now is never hidden (7 Dec 2026)');
    await p.evaluate(() => window.scrollTo({top:document.body.scrollHeight,behavior:'instant'})); await p.waitForTimeout(600);
    ok(!(await on()), vp.n + ': steps aside at the footer');
    ok(!errs.length, vp.n + ': no script errors ' + errs.join(' | '));
    if (process.env.SHOT_DIR) { await p.evaluate(() => window.scrollTo({top:innerHeight * 1.6,behavior:'instant'})); await p.waitForTimeout(500); await p.screenshot({ path: process.env.SHOT_DIR + '/mcta-' + vp.n.replace(' ', '_') + '.png' }); }
    await p.close();
  }
  for (const vp of [{ w: 360, h: 640, n: 'short phone (Moto G4)' }, { w: 375, h: 667, n: 'short phone (iPhone SE)' }]) {
    const p = await b.newPage({ viewport: { width: vp.w, height: vp.h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await p.goto(BASE + '/index.html'); await p.waitForTimeout(800);
    const r = await p.evaluate(() => { const c = document.querySelector('.hero .hero-cta .btn').getBoundingClientRect(), s = document.querySelector('.hero .sub').getBoundingClientRect(), ph = document.querySelector('.hero-photo').getBoundingClientRect(), im = document.querySelector('.hero-photo img').getBoundingClientRect(); return { cta: c.bottom, sub: s.top, vh: innerHeight, cover: im.left <= ph.left + 1 && im.right >= ph.right - 1 }; });
    ok(r.cta <= r.vh + 1 && r.sub < r.vh, vp.n + ': what FTM MACHINE does and Get started are on the first screen ' + JSON.stringify(r));
    ok(r.cover, vp.n + ': the hero photo covers its box (no empty edge)'); await p.close();
  }
  const l = await b.newPage({ viewport: { width: 1366, height: 860 } }); await l.goto(BASE + '/index.html'); await l.evaluate(() => window.scrollTo(0, 2000)); await l.waitForTimeout(400);
  ok(await l.evaluate(() => getComputedStyle(document.getElementById('mCta')).display === 'none'), 'laptop: never shown');
  await b.close(); console.log(fails ? fails + ' BROKEN' : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
