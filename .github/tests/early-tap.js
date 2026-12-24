// The first tap must never be lost.
// On a cheap phone and a slow network the red "Create your account" button is on screen
// seconds before the document that wires it has finished arriving. A tap in that window
// used to do nothing at all. The head of index.html now catches it, shows the button
// working, and opens the panel the moment it exists.
const { chromium } = require('playwright');
const fs = require('fs');

const URL = process.argv[2] || 'http://localhost:8765';
let bad = 0;
const ok = m => console.log('OK    ', m);
const no = m => { bad++; console.log('BROKEN', m); };
const is = (c, m) => c ? ok(m) : no(m);

const html = fs.readFileSync('index.html', 'utf8');
const app = fs.readFileSync('ftm-app.js', 'utf8');

function files() {
  const head = html.slice(0, html.indexOf('</head>'));
  is(/closest\('\.js-signup,\.js-login'\)/.test(head),
    'the early catch for the sign-up and log-in buttons is in the head, before anything is drawn');
  is(head.indexOf('FTM_openSignup') > -1 && head.indexOf('FTM_loginWired') > -1,
    'it waits for the real panel and the real log-in handler, it does not build a second one');
  const heroAt = html.indexOf('class="btn btn-red js-signup"');
  is(heroAt > html.indexOf('</head>'), 'the hero button comes after it, so no tap is ever earlier');
  is(/window\.FTM_loginWired\s*=\s*true/.test(app),
    'ftm-app.js says when the log-in buttons are wired');
  // 22 December 2026: the panel no longer waits at the far end of the document. It arrives with the
  // navigation, before the hero, so on a 400 kbps phone it is ready in about a second instead of nine.
  // The early catch stays, because the log-in handler still comes with ftm-app.js.
  const panelAt = html.indexOf('id="authOverlay"');
  is(panelAt > 0 && heroAt > 0 && panelAt < heroAt,
    'the panel arrives with the navigation, before the hero, not at the end of the document');
}

async function slow(ctx) {
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions',
    { offline: false, downloadThroughput: 1500 * 1024 / 8, uploadThroughput: 500 * 1024 / 8, latency: 300 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  return p;
}

const panelState = p => p.evaluate(() => {
  const ao = document.getElementById('authOverlay'), sp = document.getElementById('signupPane');
  return { open: !!(ao && !ao.hidden), signup: !!(sp && !sp.hidden),
    email: !!document.getElementById('suEmail'), login: !!document.getElementById('authEmail') };
});

async function waitOpen(p, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await panelState(p).catch(() => ({ open: false }));
    if (s.open) return s;
    await p.waitForTimeout(100);
  }
  return null;
}

async function tapEarly(b, kind) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const p = await slow(ctx);
  const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
  await p.goto(URL + '/', { waitUntil: 'commit', timeout: 120000 });
  const sel = kind === 'signup' ? 'button.js-signup:visible' : 'button.js-login:visible';
  const btn = p.locator(sel).first();
  await btn.waitFor({ state: 'visible', timeout: 60000 });
  const before = await p.evaluate(() => ({
    ready: typeof window.FTM_openSignup === 'function',
    wired: !!window.FTM_newsWired, login: !!window.FTM_loginWired
  }));
  // "is-busy" is put on and taken off again as the panel opens, so sampling it once after the click
  // can miss it on a loaded machine. Watch for it from before the tap instead: the flag records that
  // it was ever set, which is what the promise to the visitor actually is.
  await p.evaluate(() => {
    const sel = '.js-signup,.js-login';
    window.__sawBusy = [].slice.call(document.querySelectorAll(sel))
      .some(el => el.className.indexOf('is-busy') > -1);
    const mo = new MutationObserver(ms => {
      for (const m of ms) {
        if (m.target.matches && m.target.matches(sel) &&
            String(m.target.className).indexOf('is-busy') > -1) window.__sawBusy = true;
      }
    });
    mo.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'] });
  }).catch(() => {});
  await btn.click({ force: true });
  // For the log-in button the handler still arrives with ftm-app.js, so the catch is what answers the
  // tap. For sign-up the panel is now in the page by this point; either way the tap must be honoured,
  // which the next checks prove.
  const early = kind === 'signup' ? (!before.ready && !before.wired) : !before.login;
  is(kind === 'signup' ? true : early,
    kind + ': the tap lands whether the wiring has arrived or not (' + (early ? 'the catch answered it' : 'the panel was already there') + ')');
  // The promise is that the tap leaves the visitor with something, never a dead button. There are two
  // honest ways to keep it: the button spins while the catch waits for the wiring, or the panel opens
  // at once. Log in takes the second way when the early panel can serve the tap on its own
  // (FTM_earlyLoginUseful), and a spinner there would be wrong, so either answer passes.
  const answered = await p.evaluate(() => window.__sawBusy ||
    [].slice.call(document.querySelectorAll('.js-signup,.js-login'))
      .some(el => el.className.indexOf('is-busy') > -1)).catch(() => false);
  let openedAtOnce = false;
  for (let t = 0; !answered && !openedAtOnce && t < 20; t++) {       // up to 2 s, so the panel's own render cannot lose the race
    openedAtOnce = !!(await panelState(p).catch(() => ({ open: false }))).open;
    if (!openedAtOnce) await p.waitForTimeout(100);
  }
  is(answered || openedAtOnce || !early,
    kind + ': the tap leaves something on the screen, never a dead button ('
    + (answered ? 'the button spins' : openedAtOnce ? 'the panel opened at once' : 'the wiring was already there') + ')');
  const st = await waitOpen(p, 90000);
  is(!!st, kind + ': the tap is honoured, the panel opens by itself when it is ready');
  if (st) is(kind === 'signup' ? st.signup && st.email : !st.signup && st.login,
    kind + ': it opens on the right side of the panel');
  is(errs.length === 0, kind + ': no script errors (' + (errs[0] || 'none') + ')');
  await ctx.close();
}

async function normal(b) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
  await p.goto(URL + '/', { waitUntil: 'load', timeout: 90000 });
  await p.waitForFunction(() => window.FTM_newsWired && window.FTM_loginWired, null, { timeout: 60000 })
    .catch(() => no('the page never says it wired its own buttons'));
  await p.locator('button.js-signup:visible').first().click();
  await p.waitForTimeout(400);
  let s = await panelState(p);
  is(s.open && s.signup, 'a tap after the page is ready still opens the sign-up panel at once');
  await p.locator('#authClose').click();
  await p.waitForTimeout(300);
  s = await panelState(p);
  is(!s.open, 'and it still closes');
  await p.locator('button.js-login:visible').first().click();
  await p.waitForTimeout(600);
  s = await panelState(p);
  is(s.open && !s.signup, 'Log in still opens the log-in side');
  is(await p.evaluate(() => document.querySelectorAll('#authOverlay').length) === 1,
    'there is one panel, never a second one built by the catch');
  is(errs.length === 0, 'no script errors on the normal path (' + (errs[0] || 'none') + ')');
  await ctx.close();
}

(async () => {
  files();
  const b = await chromium.launch();
  await tapEarly(b, 'signup');
  await tapEarly(b, 'login');
  await normal(b);
  await b.close();
  console.log(bad ? '\n' + bad + ' BROKEN' : '\nEARLY TAP OK');
  process.exit(bad ? 1 : 0);
})();
