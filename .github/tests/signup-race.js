// A button that is on the screen must work (sales loop 20 December 2026).
// Measured on a throttled Pixel 5 against the live site: a visitor arriving from a social link had the
// sign-up window open in front of them at 1.65 s, email box and red button ready - but the button was
// wired to nothing until 4.08 s. In that two-and-a-half-second window a tap submitted the form the way
// a plain HTML form does: the page reloaded, the window closed, the typed email was lost, and because
// the ?start= had already been taken out of the address the window did not even come back. The visitor
// was left on the home page with nothing. A second, smaller window followed, where the handler existed
// but FTM.auth did not, and there the page answered "Your account is ready. Log in to open your client
// area." although no account had been created and no code had been sent.
// Now a guard that is in place the moment the window can open sends the code itself - the request needs
// nothing but fetch - and shows the "Check your email" step at once, because that step is static markup
// that every language already carries. ftm-app.js finishes the parts that need the translations and the
// mail links (the status line, Open my email, the resend button). The handler still waits for FTM.auth
// for anything the guard did not already do.
// Run: node .github/tests/signup-race.js [baseUrl]
const fs = require('fs'), path = require('path');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const R = path.join(__dirname, '../..');
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

(async () => {
  // --- the page itself ---
  const idx = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
  ok(/function authSoon\(ms\)/.test(idx), 'index.html has one place that waits for FTM.auth');
  ok(idx.indexOf("if(W.FTM_newsWired) return;") < idx.indexOf("window.FTM_newsWired=true;"),
    'the guard is in the page before the handler it waits for, which is the whole point of it');
  ok(!/isSignup && window\.FTM&&FTM\.auth&&FTM\.auth\.ready\(\)/.test(idx),
    'creating an account is no longer decided by whether a library happened to have loaded');
  ok(/if\(isSignup\)\{\s*\n\s*authSoon\(/.test(idx), 'every sign-up goes through that wait');
  ok(idx.indexOf("W.FTM_earlySignup={mail:mail,sent:sent}") < idx.indexOf("window.FTM_earlyFinish=function()"),
    'the guard sends the code before the file that would otherwise have to load first');
  ok(/fetch\('\/api\/v1\/auth-email'[\s\S]{0,200}mode:'signup'/.test(idx.slice(0, idx.indexOf('window.FTM_newsWired=true;'))),
    'the code request is made from the page itself, which needs no library');
  ok(/localStorage\.getItem\('ftm_src'\)[\s\S]{0,600}localStorage\.getItem\('ftm_ref'\)/.test(idx),
    'the guard still carries where the visitor came from and who referred them, so nobody loses their credit');
  ok(idx.indexOf('Your account is ready. Log in to open your client area.') === -1,
    'the page can never tell a visitor an account is ready when none was created');

  // --- a real visitor, with the scripts arriving late ---
  const browser = await pw.chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  // Hold back the file that defines FTM.auth, the way a slow network does.
  await page.route('**/ftm-app.js*', async route => { await new Promise(r => setTimeout(r, 3500)); await route.continue(); });
  // Nothing in this test may reach the real FTM.
  await page.addInitScript(() => { window.__codeCalls = 0; });
  await page.route('**/api/v1/**', async route => {
    if (/\/api\/v1\/auth-email/.test(route.request().url())) {
      try { await page.evaluate(() => { window.__codeCalls = (window.__codeCalls || 0) + 1; }); } catch (e) {}
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });

  await page.goto(BASE + '/?start=ig', { waitUntil: 'commit' });
  const form = '#signupPane form.js-news';
  // Wait for exactly what a visitor waits for: the window open in front of them, its button ready.
  await page.waitForSelector('#authOverlay:not([hidden]) ' + form + ' button[type=submit]', { state: 'visible', timeout: 20000 });
  const early = await page.evaluate(() => ({
    auth: !!(window.FTM && window.FTM.auth && window.FTM.auth.sendSignup), wired: !!window.FTM_newsWired }));
  ok(!early.auth && !early.wired, 'the test really does press the button in the window the visitor was losing');
  const url0 = page.url();

  await page.fill(form + ' input[type=email]', 'race@example.com');
  await page.click(form + ' button[type=submit]');
  await page.waitForTimeout(400);
  const quick = await page.evaluate(s => { const f = document.querySelector(s), sn = document.getElementById('suSent');
    return { gone: !!f && f.hidden, step: !!sn && !sn.hidden }; }, form);
  ok(quick.gone && quick.step, 'within half a second of the tap the form is behind them and the code step is in front of them');

  ok(page.url() === url0, 'the tap did not reload the page out from under them');

  // The whole point: the step appears while ftm-app.js is still on its way.
  const t0 = Date.now();
  await page.waitForSelector('#suSent:not([hidden])', { timeout: 20000 });
  const early2 = await page.evaluate(() => ({ auth: !!(window.FTM && window.FTM.auth && window.FTM.auth.sendSignup), wired: !!window.FTM_newsWired }));
  ok(!early2.auth && !early2.wired, 'the visitor reaches the "check your email" step before ftm-app.js has even arrived (' + (Date.now() - t0) + ' ms after the tap)');
  const codeAsked = await page.evaluate(() => window.__codeCalls || 0);
  ok(codeAsked === 1, 'exactly one code was asked for, not none and not two (' + codeAsked + ')');

  await page.waitForTimeout(6000);
  const after = await page.evaluate(() => {
    const vis = el => !!el && !el.hidden && getComputedStyle(el).display !== 'none';
    const sent = document.getElementById('suSent');
    const st = document.getElementById('suState'), om = document.getElementById('suOpenMail');
    return {
      sent: vis(sent),
      to: (document.getElementById('suSentTo') || {}).textContent || '',
      state: vis(st) ? st.textContent : '',
      openMail: vis(om),
      calls: window.__codeCalls || 0,
      text: document.body.innerText
    };
  });
  ok(after.sent, 'the visitor stays on the "check your email" step once the rest of the page arrives');
  ok(after.calls === 1, 'ftm-app.js does not send a second code over the one the guard already sent (' + after.calls + ')');
  ok(/minute/i.test(after.state), 'and it finishes the step off with the line only it can translate ("' + after.state + '")');
  ok(after.to === 'race@example.com', 'and it is their own address that the code went to');
  ok(!/account is ready/i.test(after.text), 'no message claims an account exists');

  await browser.close();
  console.log(fails ? fails + ' BROKEN' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
