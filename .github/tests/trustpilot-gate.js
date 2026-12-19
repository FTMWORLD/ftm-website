// Owner 14 December 2026: "when somebody clicks on Trustpilot and they want to comment on a Trustpilot link ...
// automatically check if they have at least an account. If it does, then they go ahead and comment. If it doesn't,
// then it leads them to create an account."
// Reading our reviews stays open to everyone; writing one is for FTM members.
// Run: node .github/tests/trustpilot-gate.js [baseUrl]
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

(async () => {
  const b = await pw.chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  for (const [name, opt] of [['laptop', { viewport: { width: 1280, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
    // a visitor with no FTM account
    let c = await b.newContext(opt); let p = await c.newPage();
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    await p.goto(BASE + '/', { waitUntil: 'load' }); await p.waitForTimeout(2200);
    let opened = 0; c.on('page', () => opened++);
    await p.evaluate(() => { const a = document.querySelector('a[href*="trustpilot.com/evaluate"]'); a.scrollIntoView({ block: 'center' }); a.click(); });
    await p.waitForTimeout(700);
    const g = await p.evaluate(() => { const e = document.getElementById('tpGate'); return { shown: !!(e && !e.hidden), text: e ? e.textContent.trim() : '', link: e && e.querySelector('a') ? e.querySelector('a').getAttribute('href') : (e && e.querySelector('.js-signup') ? 'js-signup' : '') }; });
    ok(g.shown, name + ': a visitor with no FTM account is not sent straight to Trustpilot');
    ok(!opened, name + ': no Trustpilot tab opens for them (' + opened + ')');
    ok(/account/i.test(g.text) && /get-started|signup|#/.test(g.link), name + ': they are shown the way to create an account (' + g.link + ')');
    ok(!/\bfree\b/i.test(g.text), name + ': the message never says "free"');
    await c.close();

    // a member
    c = await b.newContext(opt); p = await c.newPage();
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    await p.addInitScript(() => { try { localStorage.setItem('ftm_customer', '1'); } catch (e) {} });
    await p.goto(BASE + '/', { waitUntil: 'load' }); await p.waitForTimeout(2200);
    const stopped = await p.evaluate(() => { const a = document.querySelector('a[href*="trustpilot.com/evaluate"]'); let prevented = false; a.addEventListener('click', e => { prevented = e.defaultPrevented; }); a.scrollIntoView({ block: 'center' }); a.click(); return prevented; });
    await p.waitForTimeout(500);
    const g2 = await p.evaluate(() => { const e = document.getElementById('tpGate'); return !!(e && !e.hidden); });
    ok(!stopped && !g2, name + ': a member goes straight through to write the review');
    await c.close();
  }
  // reading reviews stays open to everyone
  const c = await b.newContext({ viewport: { width: 1280, height: 900 } }); const p = await c.newPage();
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
  await p.goto(BASE + '/', { waitUntil: 'load' }); await p.waitForTimeout(2000);
  const read = await p.evaluate(() => { const a = document.querySelector('a[href*="trustpilot.com/review/"], a.rv-link'); if (!a) return 'missing'; let prevented = false; a.addEventListener('click', e => { prevented = e.defaultPrevented; e.preventDefault(); }); a.click(); return prevented; });
  ok(read === false, 'reading our reviews on Trustpilot stays open to everyone (' + read + ')');
  await c.close();
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'TRUSTPILOT GATE OK');
  process.exit(fails ? 1 : 0);
})();
