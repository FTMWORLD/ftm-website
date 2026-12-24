// The sign-up and log-in panel can open long before the page's main script arrives: the panel's markup sits at
// 8% of the document and FTM_openSignup is defined just after it, while ftm-app.js lands at 71%. On a 400 kbps
// phone, measured on 24 December 2026, that was 1.3 s against 11.1 s. In between, the panel opened and NOTHING
// in it worked: the X, Escape and the backdrop were all dead, the page behind stayed locked (body overflow
// hidden), and "Already have an account? Log in" did nothing. Social links (?start=ig, ?start=tt) open that
// panel on arrival, so cold traffic was shut inside a box it could not leave for ten seconds.
// This test opens the panel with the main script held back and checks every way out of it still works.
// Run: node .github/tests/early-auth.js [baseUrl]
process.env.TZ = 'Europe/Berlin';
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium, devices } = pw;
const BASE = process.argv[2] || 'http://localhost:8765';
const fails = [];
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails.push(m); };

// Hold back everything that only arrives late, so the page is frozen in the state a slow phone really meets.
const LATE = /ftm-app\.js|supabase-|ftm-calc\.js/;

async function slowPage(ctx) {
  const p = await ctx.newPage();
  await p.route('**/*', r => LATE.test(r.request().url()) ? r.abort() : r.continue());
  await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.FTM_openSignup === 'function' && !!document.getElementById('authOverlay'), { timeout: 20000 });
  return p;
}
const open = p => p.evaluate(() => { window.FTM_openSignup(); });
const isOpen = p => p.evaluate(() => { const o = document.getElementById('authOverlay'); return !!(o && !o.hidden); });
const locked = p => p.evaluate(() => document.body.style.overflow === 'hidden');

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const ctx = await b.newContext(Object.assign({}, devices['iPhone 13']));

  {
    const p = await slowPage(ctx);
    ok(await p.evaluate(() => !window.FTM_loginWired), 'the test really runs before the main script is wired');
    await open(p);
    ok(await isOpen(p), 'the panel opens before the main script arrives');
    ok(await locked(p), 'the page behind is held still while the panel is open');
    await p.click('#authClose', { force: true });
    await p.waitForTimeout(150);
    ok(!(await isOpen(p)), 'the X closes the panel');
    ok(!(await locked(p)), 'closing it gives the page back');
    await p.close();
  }
  {
    const p = await slowPage(ctx);
    await open(p); await p.waitForTimeout(100);
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    ok(!(await isOpen(p)), 'Escape closes the panel');
    await p.close();
  }
  {
    const p = await slowPage(ctx);
    await open(p); await p.waitForTimeout(100);
    await p.evaluate(() => document.getElementById('authOverlay').click());
    await p.waitForTimeout(150);
    ok(!(await isOpen(p)), 'tapping beside the panel closes it');
    await p.close();
  }
  {
    const p = await slowPage(ctx);
    await open(p); await p.waitForTimeout(100);
    await p.click('#signupToLogin', { force: true }); await p.waitForTimeout(150);
    const onLogin = await p.evaluate(() => {
      const lp = document.querySelector('#authOverlay .auth-form:not(#signupPane)');
      const sp = document.getElementById('signupPane');
      return !!(lp && !lp.hidden && sp && sp.hidden);
    });
    ok(onLogin, 'Already have an account? Log in reaches the log-in form');
    const shape = await p.evaluate(() => ({
      email: !document.getElementById('authEmailRow').hidden,
      otp: !document.getElementById('authOtpRow').hidden,
      submit: (document.getElementById('authSubmit').textContent || '').trim()
    }));
    ok(shape.email && !shape.otp && shape.submit.length > 0, 'the log-in form asks for the email first');

    await p.click('#authToSignup', { force: true }); await p.waitForTimeout(150);
    ok(await p.evaluate(() => !document.getElementById('signupPane').hidden), 'New to FTM? goes back to creating an account');
    await p.close();
  }
  {
    // The first step of logging in is one call to our own server, so it must not wait for the login library.
    const p = await slowPage(ctx);
    let asked = null;
    await p.route('**/api/v1/auth-email', async r => {
      asked = JSON.parse(r.request().postData() || '{}');
      await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, sent: 'yes', via: 'ftm' }) });
    });
    await p.evaluate(() => { window.FTM_openLogin(); });
    await p.fill('#authEmail', 'someone@example.test');
    await p.click('#authSubmit', { force: true });
    await p.waitForFunction(() => !document.getElementById('authOtpRow').hidden, { timeout: 8000 }).catch(() => {});
    ok(!!asked && asked.mode === 'login' && asked.email === 'someone@example.test', 'the email is sent to our own server, not to the login library');
    ok(await p.evaluate(() => !document.getElementById('authOtpRow').hidden), 'the member is asked for the code straight away');
    ok(await p.evaluate(() => (document.getElementById('authOtpSentTo').textContent || '').indexOf('someone@example.test') > -1), 'the panel says where the code went');
    ok(await p.evaluate(() => !!(window.FTM_earlyLogin && window.FTM_earlyLogin.mail)), 'the main script is told which email is waiting for a code');

    await p.click('#authOtpBack', { force: true }); await p.waitForTimeout(150);
    ok(await p.evaluate(() => !document.getElementById('authEmailRow').hidden && document.getElementById('authOtpRow').hidden),
      'use a different email goes back to the email step');
    await p.close();
  }
  {
    // A bad email must be refused here too, and nothing sent.
    const p = await slowPage(ctx);
    let calls = 0;
    await p.route('**/api/v1/auth-email', async r => { calls++; await r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
    await p.evaluate(() => { window.FTM_openLogin(); });
    await p.fill('#authEmail', 'not-an-email');
    await p.click('#authSubmit', { force: true }); await p.waitForTimeout(400);
    ok(calls === 0, 'a wrong email sends nothing');
    ok(await p.evaluate(() => !document.getElementById('authError').hidden), 'a wrong email is said so on the form');
    await p.close();
  }
  {
    // With the whole page loaded the main script owns the panel: the early handlers must stand aside.
    const p = await ctx.newPage();
    await p.goto(BASE + '/', { waitUntil: 'load' });
    await p.waitForFunction(() => !!window.FTM_loginWired, { timeout: 30000 });
    ok(await p.evaluate(() => window.FTM_earlyLoginUseful && window.FTM_earlyLoginUseful() === false),
      'once the main script is wired the early panel stands down');
    await p.evaluate(() => { window.FTM_openSignup(); });
    await p.waitForTimeout(200);
    ok(await isOpen(p), 'the panel still opens with the whole page loaded');
    await p.click('#authClose', { force: true }); await p.waitForTimeout(250);
    ok(!(await isOpen(p)), 'and the X still closes it');
    ok(!(await locked(p)), 'and the page is given back');
    await p.close();
  }

  await b.close();
  console.log(fails.length ? '\n' + fails.length + ' BROKEN' : '\nEARLY AUTH OK');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
