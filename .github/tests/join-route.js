// A visitor who taps "Create your account" and then picks a way to join must land on the create-account
// pane, never on "Client log in" (18 December 2026). Log in stays one tap away for people who have an account.
const { chromium, devices } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8765';
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const read = () => {
  const ao = document.getElementById('authOverlay'), sp = document.getElementById('signupPane');
  const lp = document.querySelector('#authOverlay .auth-form:not(#signupPane)');
  const head = [...document.querySelectorAll('#authOverlay h2')].filter(e => e.offsetParent).map(e => e.textContent.trim());
  return { open: !!(ao && !ao.hidden), signup: !!(sp && !sp.hidden), login: !!(lp && !lp.hidden), head: head.join(' / ') };
};
(async () => {
  const b = await chromium.launch();
  for (const [n, opt] of [['laptop', { viewport: { width: 1366, height: 820 } }], ['phone', devices['Pixel 7']]]) {
    for (const [what, sel] of [['Auto Trading', '[data-buy]'], ['Investment', '[data-buy-invest]']]) {
      const c = await b.newContext(opt), p = await c.newPage();
      await p.goto(BASE + '/?x=1'); await p.waitForTimeout(1200);
      await p.evaluate(() => document.querySelector('.js-start').click()); await p.waitForTimeout(500);
      ok(await p.evaluate(() => !document.getElementById('gsOverlay').hidden), n + ': "Create your account" opens the chooser');
      const got = await p.evaluate(s => { const e = document.querySelector('#gsOverlay ' + s); if (e) e.click(); return !!e; }, sel);
      ok(got, n + ': the chooser offers ' + what);
      await p.waitForTimeout(800);
      const a = await p.evaluate(read);
      ok(a.open && a.signup && !a.login, n + ': ' + what + ' opens the create-account pane, not the log in (' + a.head + ')');
      await p.evaluate(() => { const l = document.getElementById('signupToLogin'); if (l) l.click(); }); await p.waitForTimeout(400);
      const l = await p.evaluate(read);
      ok(l.open && l.login && !l.signup, n + ': from there "Already have an account? Log in" is one tap (' + l.head + ')');
      await c.close();
    }
    const c = await b.newContext(opt), p = await c.newPage();
    await p.goto(BASE + '/?x=1'); await p.waitForTimeout(1200);
    await p.evaluate(() => { const l = document.querySelector('.nav-right .js-login') || document.querySelector('.js-login'); l.click(); });
    await p.waitForTimeout(700);
    const h = await p.evaluate(read);
    ok(h.open && h.login && !h.signup, n + ': the Log in button still opens the log in (' + h.head + ')');
    await c.close();
  }
  await b.close();
  console.log(fail ? 'FAILED' : 'JOIN ROUTE OK');
  process.exit(fail ? 1 : 0);
})();
