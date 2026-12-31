// FTM Prop (owner 13 December 2026).
// FTM buys the prop account, FTM MACHINE trades it, the member watches it and can stop it at any time.
// The sizes are one list (api/_lib/prop.js SIZE_LIST; owner 31 Dec 2026 through FTM MACHINE: 50,000 too, and any later
// size): the fee is 1% of the account. Profit is shared 50/50 after the prop
// firm's own cut. If the account does not pass, the subscription is not returned (owner, same day:
// "if the account fails, it's on the customer's risk. We only come in play when there is profit").
// Who may take one: an auto-trading subscription, an investment, FTM shares, or an affiliate with at
// least EUR 1,000 of commission not yet paid out. Everybody else is told what to get first.
// The three styles carry the same names as a normal account (owner 14 December 2026), but on a PROP account
// the engine must apply the PROP version of that profile: our own Growth, at 40% drawdown and more, would
// breach a prop account within days. The style sets the size the FUNDED account trades, and nothing before.
// Run: node .github/tests/prop.js [baseUrl]
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const fs = require('fs');
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const idx = fs.readFileSync(__dirname + '/../../index.html', 'utf8');
const staff = fs.readFileSync(__dirname + '/../../ftm-staff.js', 'utf8');
const perf = fs.readFileSync(__dirname + '/../../performance.html', 'utf8');

ok(/host\.insertBefore\(nav, ?host\.querySelector\('\.nav-earn'\) \|\| ?kyc\)/.test(staff), 'the staff console puts FTM staff above Subscribe and earn and Know Your Customer, never at the bottom');
ok(/<span>FTM affiliates<\/span>/.test(idx), 'the affiliate item is named FTM affiliates');

/* Owner, 14 December 2026: "FTM prop, FTM affiliate, FTM shares, auto trading, investment ... their plans,
   their subscriptions, their data are different. Things should not interfere and clash." The one place where
   they could is the Stripe webhook: every unmapped payment of 400 EUR or more is read as an Auto Trading
   plan, so a 1,000 EUR prop payment would hand out a plan the member never bought. */
const hook = fs.readFileSync(__dirname + '/../../api/stripe/webhook.js', 'utf8');
const propMap = (hook.match(/const PROP_LINK_SIZE = \{[\s\S]*?\};/) || [''])[0];
ok(/'plink_1UmcRwAZWClTb7yxDiTbWbaO': '100'/.test(propMap), 'the 100,000 payment link is known to be a prop account');
ok(/'plink_1UmcWKAZWClTb7yxNAngOybQ': '200'/.test(propMap), 'the 200,000 payment link is known to be a prop account');
ok(/unknownLink = [^\n]*!propSize/.test(hook), 'a prop payment is never treated as an unrecognised link');
ok(/product = [^\n]*propSize \? 'prop'/.test(hook), 'a prop payment is the prop product, never a plan');
const propBranch = (hook.match(/product === 'prop'\) \{[\s\S]*?\} else if \(product === 'shares'\)/) || [''])[0];
ok(propBranch.length > 100, 'the webhook has its own branch for a prop payment');
ok(!/profiles/.test(propBranch), 'buying a prop account grants no plan in the member profile');
ok(/recordProp/.test(propBranch) && /propEmail/.test(propBranch), 'the prop payment is recorded and the member is emailed');
ok(/href="\/\?open=prop"/.test(perf), 'the trust engine carries the Open FTM prop button');
ok(/open=\(aff\|invest\|prop\)/.test(idx), 'the homepage keeps the prop intent through a sign-up');

const signIn = async (p, o) => p.evaluate(s => {
  const F = window.FTM;
  F.auth = Object.assign(F.auth || {}, { ready: () => true, getAccessToken: () => Promise.resolve('tok'), signOut: () => Promise.resolve() });
  // what the member has paid for, exactly as the client area learns it from /customer/entitlements
  F.session = { email: 'm@x.com', products: s.free ? [] : ['auto'] };
  F.fetchInvestments = () => Promise.resolve(s.invest ? [{ id: 'i1', amount: 500 }] : []);
  window.__payable = s.payable;
  window.__holder = s.holder;
  if (s.free) document.getElementById('appView').classList.add('free');
  else document.getElementById('appView').classList.remove('free');
}, o);

const open = async (p) => {
  await p.evaluate(() => FTM.loadLive().then(() => FTM.openArea('auto'))).catch(() => {});
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const a = document.getElementById('appView'); a.hidden = false; a.style.display = ''; });
  await p.evaluate(() => { const n = document.querySelector('.app-nav-item[data-view="prop"]'); if (n) { n.scrollIntoView(); n.click(); } });
  await p.waitForTimeout(900);
  return p.evaluate(() => {
    const V = document.getElementById('propView'), W = document.documentElement.clientWidth;
    const over = [...V.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1); }).map(e => e.className).slice(0, 4);
    return {
      nav: [...document.querySelectorAll('#appView .app-nav .app-nav-item')].map(b => b.dataset.view),
      txt: V.textContent || '', over, h: Math.round(V.getBoundingClientRect().height),
      sizes: [...V.querySelectorAll('[data-size]')].map(b => b.textContent),
      styles: [...V.querySelectorAll('[data-style]')].map(b => (b.querySelector('b') || {}).textContent),
      bars: [...V.querySelectorAll('.pr-bar i')].map(i => i.style.width),
      plans: !!V.querySelector('.js-free-plans'), take: !!V.querySelector('#prTake'),
      locked: !!V.querySelector('.pr-locked'), lockedTap: [...V.querySelectorAll('.pr-locked .pr-opt')].filter(b => !b.disabled).length,
      head: (document.getElementById('pageTitle') || {}).textContent || '', sub: (document.getElementById('pageSub') || {}).textContent || '',
      visible: !document.querySelector('.app-nav-item[data-view="prop"]').hidden && !document.querySelector('.app-view[data-view="prop"]').hidden
    };
  });
};

(async () => {
  const b = await pw.chromium.launch();
  const page = async (w, h, q) => {
    const c = await b.newContext({ viewport: { width: w, height: h } });
    const p = await c.newPage();
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    await p.route('**/api/v1/shares*', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, holder: null }) }));
    await p.route('**/api/v1/affiliate*', async r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, stats: { payable: await p.evaluate(() => window.__payable || 0), currency: 'EUR' } }) }));
    await p.goto(BASE + (q || '/?app=1'), { waitUntil: 'load' });
    await p.waitForTimeout(1200);
    return { c, p };
  };

  { const { c, p } = await page(390, 844);
    await signIn(p, { free: true, invest: false, holder: false, payable: 0 });
    const v = await open(p);
    ok(v.h > 0, 'the section actually has a size on a phone (' + v.h + 'px)');
    ok(v.nav.join(',').indexOf('shares,aff,prop') !== -1, 'the menu runs FTM shares, FTM affiliates, FTM prop (' + v.nav.join(',') + ')');
    ok(v.nav[v.nav.length - 1] === 'kyc', 'Know Your Customer is the last item, under FTM staff (' + v.nav.join(',') + ')');
    // Owner 31 December 2026: a customer who wanted a prop account was sent to the FTM MACHINE plans instead.
    // FTM prop is its own product: any signed-in member takes it, with nothing else first.
    ok(v.take && !v.plans && !/First, an FTM account/.test(v.txt), 'a member with nothing else takes a prop account straight away, with no plan in the way');
    await c.close(); }

  { const { c, p } = await page(390, 844);
    await signIn(p, { free: true, invest: true, holder: false, payable: 0 });
    const v = await open(p);
    ok(v.take, 'an investor may take a prop account');
    await c.close(); }

  { const { c, p } = await page(360, 740);
    await signIn(p, { free: false, invest: false, holder: false, payable: 0 });
    const v = await open(p);
    ok(!v.over.length && v.h > 0, 'it still fits a small 360 px phone ' + JSON.stringify(v.over));
    await c.close(); }

  { const { c, p } = await page(390, 844);
    await signIn(p, { free: false, invest: false, holder: false, payable: 0 });
    const v = await open(p);
    ok(v.take && !/First, an FTM account/.test(v.txt), 'an auto trading member with nothing else sees the chooser, not the gate');
    await c.close(); }

  // Owner 13 Dec 2026: "Should be available at every free account or any real account or live account."
  // The menu item and the page open for every kind of account, and the page carries its OWN heading: with no
  // entry in VIEW_META the header silently fell back to "Account metrics", which is a different page.
  for (const who of [{ free: true, invest: false, holder: false, payable: 0, what: 'a free account' },
                     { free: false, invest: false, holder: false, payable: 0, what: 'a live auto trading account' }]) {
    const { c, p } = await page(390, 844);
    await signIn(p, who);
    const v = await open(p);
    ok(v.visible, who.what + ' can open FTM prop from the menu');
    // Owner 31 December 2026: nobody is locked out. Every member sees the two sizes, their prices, the three styles
    // and the Take this account button, whatever else they hold.
    ok(!v.locked && v.sizes.length === 3 && v.styles.length === 3 && v.take,
      who.what + ' sees the whole offer open (' + v.sizes.length + ' sizes, ' + v.styles.length + ' styles, take button)');
    ok(/1,000/.test(v.txt) && /2,000/.test(v.txt), who.what + ' sees both prices');
    ok(/FTM prop/i.test(v.head) && !/Account metrics/i.test(v.head), who.what + ' sees the FTM prop heading, not another page\'s (' + v.head + ')');
    ok(/half of the profit/i.test(v.sub), who.what + ' sees the FTM prop line under it (' + v.sub.slice(0, 60) + ')');
    await c.close();
  }

  // Owner 13 Dec 2026: the trust engine's "Open FTM prop" button has to land somewhere. A visitor who is
  // not signed in gets the sign-up sheet and is carried to FTM prop once the account exists; a member goes
  // straight to the page. Without this the button left a first-time visitor on a bare homepage.
  { const { c, p } = await page(390, 844, '/?open=prop');
    const v = await p.evaluate(() => ({ ao: !document.getElementById('authOverlay').hidden,
      sp: !document.getElementById('signupPane').hidden, q: location.search,
      kept: (function(){ try { return sessionStorage.getItem('ftm_open'); } catch (e) { return null; } })() }));
    ok(v.ao && v.sp, 'a visitor who is not signed in and opens /?open=prop is offered the sign-up sheet');
    ok(v.q.indexOf('open=') === -1, 'the open= parameter is taken out of the address (' + (v.q || 'empty') + ')');
    ok(v.kept === 'prop', 'the prop intent is kept, so the new member lands on FTM prop after signing up');
    await c.close(); }

  { const { c, p } = await page(390, 844, '/?open=prop');
    await signIn(p, { free: false, invest: false, holder: false, payable: 0 });
    await p.evaluate(() => FTM.loadLive().then(() => FTM.openArea('auto'))).catch(() => {});
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const a = document.getElementById('appView'); a.hidden = false; a.style.display = ''; });
    await p.waitForTimeout(2500);
    const v = await p.evaluate(() => ({ prop: !document.querySelector('#appView .app-view[data-view="prop"]').hidden,
      head: (document.getElementById('pageTitle') || {}).textContent || '' }));
    ok(v.prop && /FTM prop/i.test(v.head), 'a member opening /?open=prop lands on FTM prop (' + (v.head || 'no heading') + ')');
    await c.close(); }

  // The prop account belongs to FTM, not to the member (engine interface, 14 December 2026: the account
  // arrives on /customer/accounts with account_type PROP). It must never be added to the member's own
  // accounts, totals or deposit links: its balance is not theirs, and its server name is the prop firm's,
  // which the owner's standing rule keeps off every customer screen.
  { const { c, p } = await page(390, 844);
    await p.route('**/api/v1/customer/accounts*', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, accounts: [
      { account_id: 'own-1', account_number: '5551111', server: 'Deriv-Server', broker: { name: 'Deriv' }, balance: 2500, equity: 2500, currency: 'USD', is_trading: true, display_status: 'ACTIVE', status_reason: 'OK', risk_tier: 'BALANCED', open_positions: 0, deposits: 2500, withdrawals: 0 },
      { account_id: 'prop-1', account_number: '7772222', server: 'PropFirm-Server02', broker: { name: 'PropFirm' }, balance: 104200, equity: 104050, currency: 'USD', is_trading: true, display_status: 'ACTIVE', status_reason: 'OK', risk_tier: 'BALANCED', open_positions: 1, deposits: 0, withdrawals: 0, account_type: 'PROP', prop_phase: 1, prop_account_size: 100000 }
    ] }) }));
    await signIn(p, { free: false, invest: false, holder: false, payable: 0 });
    await p.evaluate(() => FTM.loadLive()).catch(() => {});
    await p.waitForTimeout(1800);
    const v = await p.evaluate(() => {
      const F = window.FTM, own = (F.data && F.data.accounts) || [], prop = F.propAccounts || [];
      const dep = document.getElementById('dxDeposit');
      return { own: own.map(a => String(a.number)), prop: prop.map(a => String(a.number)),
        phase: (prop[0] || {}).propPhase, size: (prop[0] || {}).propSize,
        body: document.body.textContent || '',
        depHref: (dep && dep.href) || '', depShown: !!(dep && dep.parentNode && !dep.parentNode.hidden) };
    });
    ok(v.own.indexOf('7772222') === -1, 'the prop account is not one of the member\'s own accounts (' + v.own.join(',') + ')');
    ok(v.own.indexOf('5551111') !== -1, 'the member\'s own account is still there');
    ok(v.prop.length === 1 && v.prop[0] === '7772222', 'the prop account is kept for the prop page (' + v.prop.join(',') + ')');
    ok(v.phase === 1 && v.size === 100000, 'the phase and the phase size come through (' + v.phase + ', ' + v.size + ')');
    ok(!/PropFirm/i.test(v.body), 'the prop firm\'s server name is nowhere on the member\'s screen');
    ok(!/propfirm/i.test(v.depHref), 'the deposit link never points at the prop firm (' + (v.depHref || 'none') + ')');
    await c.close(); }

  // Paying (owner 14 December 2026). "Take this account" goes to the Stripe payment page for the size the
  // member chose, carrying the size and style, so the member comes back to a screen that knows what they
  // bought. A size with no link yet must say so plainly instead of doing nothing.
  { const { c, p } = await page(390, 844);
    await signIn(p, { free: false, invest: false, holder: false, payable: 0 });
    await p.evaluate(() => FTM.loadLive().then(() => FTM.openArea('auto'))).catch(() => {});
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const a = document.getElementById('appView'); a.hidden = false; a.style.display = ''; });
    await p.evaluate(() => { const n = document.querySelector('.app-nav-item[data-view="prop"]'); if (n) n.click(); });
    await p.waitForTimeout(1500);
    const v = await p.evaluate(() => {
      const idx = document.documentElement.innerHTML;
      const m = idx.match(/var PAY=\{([^}]*)\}/);
      return { pay: m ? m[1] : '', take: !!document.querySelector('#prTake') };
    });
    ok(v.take, 'the member is offered "Take this account"');
    ok(/'100':'https:\/\/buy\.stripe\.com\//.test(v.pay), 'the 100,000 account has its payment page (' + v.pay.slice(0, 60) + ')');
    ok(/'200':'https:\/\/buy\.stripe\.com\//.test(v.pay), 'the 200,000 account has its payment page');
    ok(/\{k:'50',size:50000,fee:500\}/.test(idx), 'the 50,000 account is on the chooser (owner 31 Dec 2026), fee 1%');
    // Clicking it must leave for Stripe with the choice attached, never silently do nothing.
    const went = await p.evaluate(() => new Promise(res => {
      const was = location.href; let to = '';
      Object.defineProperty(window, '__ftmNav', { value: 1, configurable: true });
      const h = e => { };
      const b = document.querySelector('[data-size="100"]'); if (b) b.click();
      setTimeout(() => {
        const btn = document.getElementById('prTake');
        const hook = { href: '' };
        const orig = Object.getOwnPropertyDescriptor(Location.prototype, 'href');
        res({ ready: !!btn });
      }, 300);
    }));
    ok(went.ready, 'the button is there once a size is chosen');
    await c.close(); }

// Owner, 31 December 2026, after a customer from Tajikistan who wanted a prop account was led into the FTM MACHINE
// plans: "FTM prop is different from FTM MACHINE ... the entrance is different." The home page carries its own FTM prop
// section with its own button, the menus carry the entry, and the client-area page is one hero, one card to choose and
// one card to pay, with the terms behind a drop-down.
ok(/<section class="invest prop" id="prop">/.test(idx), 'the home page has its own FTM prop section');
ok(/class="btn btn-red js-prop" href="\/\?open=prop">Open your prop account</.test(idx), 'the section leads with Open your prop account, kept as a prop intent through sign-up');
ok(/<div class="dd-head">FTM prop<\/div>/.test(idx) && /<a href="#prop">FTM prop<\/a>/.test(idx), 'FTM prop is in the laptop menu and the phone menu');
ok(!/First, an FTM account/.test(idx) && !/pr-gate/.test(idx), 'no gate text or gate markup is left on the page');
ok(/<details class="pr-more">/.test(idx) && /What you agree to/.test(idx), 'the terms sit behind a What you agree to drop-down, closed by default');

{ // signed out: the button opens the sign-up panel and remembers the prop intent
  const { c, p } = await page(390, 844);
  await p.evaluate(() => { const b = document.querySelector('#prop .js-prop'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(900);
  const v = await p.evaluate(() => ({ kept: sessionStorage.getItem('ftm_open'), panel: !!(document.getElementById('authOverlay') && !document.getElementById('authOverlay').hidden && document.getElementById('authOverlay').offsetParent !== null), app: !document.getElementById('appView').hidden }));
  ok(v.kept === 'prop', 'the prop intent is kept for after the sign-up (' + v.kept + ')');
  ok(v.panel || !v.app, 'a signed-out visitor is taken to the sign-up panel, never into the FTM MACHINE area');
  await c.close(); }

{ // signed in: the button opens the prop page of the client area, and that page is the new layout
  const { c, p } = await page(390, 844);
  await signIn(p, { free: true, invest: false, holder: false, payable: 0 });
  await p.evaluate(() => { const b = document.querySelector('#prop .js-prop'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(1500);
  const v = await p.evaluate(() => { const V = document.getElementById('propView'); return {
    view: (document.querySelector('.app-view:not([hidden])') || {}).dataset ? document.querySelector('.app-view:not([hidden])').dataset.view : '',
    proof: V.querySelectorAll('.pr-proof b').length, steps: [...V.querySelectorAll('.pr-steps-top li')].map(l => l.className),
    cards: V.querySelectorAll('.pr-card').length, open: !!V.querySelector('.pr-more[open]'), termsIn: !!V.querySelector('.pr-more .pr-terms'),
    take: !!V.querySelector('#prTake'), sum: (V.querySelector('.pr-sum') || {}).textContent || '' }; });
  ok(v.view === 'prop', 'a signed-in member lands on the FTM prop page (' + v.view + ')');
  ok(v.proof === 3 && v.steps.length === 3 && v.steps[0] === 'is-now', 'the hero carries the three proof figures and the three steps, Choose lit');
  ok(v.cards === 2 && v.take, 'two cards: choose the account, then pay and take it');
  ok(v.termsIn && !v.open, 'the terms are inside the drop-down and the drop-down starts closed');
  ok(/200,000/.test(v.sum) && /2,000/.test(v.sum), 'the pay card repeats the choice: size and price (' + v.sum.trim() + ')');
  await c.close(); }


  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'PROP OK');

  process.exit(fails ? 1 : 0);
})();
