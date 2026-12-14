// Owner 14 December 2026: "the red one, which is like customer support button, is like that, and then the volume
// button is like a little bit smaller inside the customer support circle ... when you click the smaller one, which
// is the music, it affects the music. And you click the outer one, it takes it to support. Keep that design ...
// Also in the mobile, everywhere, and every single section, every single page, every single part of the website
// should always have it like that. So they can easily contact support."
// Run: node .github/tests/support-sound.js [baseUrl]
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const PAGES = [['home', '/'], ['trust engine', '/performance.html'], ['terms', '/terms.html'], ['privacy', '/privacy.html']];
const SCREENS = [['laptop', { viewport: { width: 1280, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]];

const look = () => ({
  fs: !!document.querySelector('.float-support .fs-btn'),
  nested: (() => { const s = document.querySelector('.snd-btn'), f = document.querySelector('.float-support'); return !!(s && f && s.parentElement === f && s.classList.contains('snd-fs')); })(),
  size: (() => { const s = document.querySelector('.snd-btn'), b = document.querySelector('.fs-btn'); if (!s || !b) return null; const a = s.getBoundingClientRect(), r = b.getBoundingClientRect(); const ox = Math.max(0, Math.min(a.right, r.right) - Math.max(a.left, r.left)), oy = Math.max(0, Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top)); return { small: Math.round(a.width), big: Math.round(r.width), overlap: Math.round(ox * oy), area: Math.round(a.width * a.height) }; })(),
  shown: (() => { const s = document.querySelector('.snd-btn'); return !!(s && getComputedStyle(s).display !== 'none' && s.getClientRects().length); })()
});

(async () => {
  const b = await pw.chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  for (const [sn, opt] of SCREENS) {
    for (const [pn, url] of PAGES) {
      const c = await b.newContext(opt); const p = await c.newPage();
      await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
      await p.goto(BASE + url, { waitUntil: 'load' }); await p.waitForTimeout(2600);
      const g = await p.evaluate(look);
      ok(g.fs, sn + ' · ' + pn + ': support is one tap away on this page');
      ok(g.nested && g.shown, sn + ' · ' + pn + ': the sound button sits on the support circle');
      ok(!!g.size && g.size.small < g.size.big && g.size.overlap > g.size.area * 0.92, sn + ' · ' + pn + ': it is the smaller one, fully inside the bigger one (owner 14 Dec) ' + JSON.stringify(g.size));
      if (pn === 'home' && sn === 'laptop') {
        // the small one is the music, the big one is support
        const was = await p.evaluate(() => document.querySelector('.snd-btn').className);
        await p.click('.snd-btn', { force: true }); await p.waitForTimeout(600);
        const now = await p.evaluate(() => ({ cls: document.querySelector('.snd-btn').className, panel: !document.getElementById('fsPanel').hidden }));
        ok(now.cls !== was && !now.panel, 'the small one changes the music and does not open support (' + was + ' -> ' + now.cls + ')');
        // a person taps the red ring round the music circle, where the chat icon is
        await p.click('.fs-btn', { position: { x: 45, y: 45 } }); await p.waitForTimeout(400);
        ok(await p.evaluate(() => !document.getElementById('fsPanel').hidden), 'the outer circle opens support');
      }
      await c.close();
    }
  }
  // the client area keeps the same pair
  const c = await b.newContext(SCREENS[1][1]); const p = await c.newPage();
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
  await p.route('**/api/v1/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"accounts":[],"positions":[],"follows":[]}' }));
  await p.goto(BASE + '/?preview=split', { waitUntil: 'load' }); await p.waitForTimeout(1200);
  await p.evaluate(() => { const F = window.FTM; F.auth = Object.assign(F.auth || {}, { ready: () => true, getAccessToken: () => Promise.resolve('t'), signOut: () => Promise.resolve() }); F.session = { email: 't@ftm.com', products: ['auto'], name: 'T' }; });
  await p.evaluate(() => FTM.loadLive().then(() => FTM.openArea('auto'))).catch(() => {});
  await p.waitForTimeout(2600);
  const g = await p.evaluate(look);
  ok(g.fs && g.nested && g.shown, 'phone · client area: the same pair, so members reach support from inside their account');
  await c.close();
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'SUPPORT SOUND OK');
  process.exit(fails ? 1 : 0);
})();
