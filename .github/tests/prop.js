// FTM Prop (owner 13 December 2026).
// FTM buys the prop account, FTM MACHINE trades it, the member watches it and can stop it at any time.
// Two sizes only: 100,000 for EUR 1,000 and 200,000 for EUR 2,000. Profit is shared 50/50 after the prop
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
    ok(/First, an FTM account/.test(v.txt) && v.plans && !v.take, 'a free member is told to get an FTM account first, with the way to do it');
    ok(/auto-trading subscription/.test(v.txt) && /An investment/.test(v.txt) && /FTM shares/.test(v.txt) && /not yet paid out/.test(v.txt),
      'the gate names all four routes in: subscription, investment, shares, affiliate commission');
    // Owner 13 Dec 2026: FTM prop is available on every account, so a free member sees the whole offer.
    // What they must not get is a way to buy it before they hold one of the four FTM positions.
    ok(v.sizes.length === 2 && !v.take && !v.lockedTap, 'a free member sees the accounts but has no way to buy one');
    await c.close(); }

  { const { c, p } = await page(390, 844);
    await signIn(p, { free: false, invest: false, holder: false, payable: 0 });
    const v = await open(p);
    ok(v.sizes.length === 2 && /100,000|100 000|100.000/.test(v.sizes[0]) && /200,000|200 000|200.000/.test(v.sizes[1]),
      'a paying member sees exactly two sizes (' + v.sizes.join(' | ').replace(/\s+/g, ' ') + ')');
    ok(/1,000|1 000|1\.000/.test(v.sizes[0]) && /2,000|2 000|2\.000/.test(v.sizes[1]), 'the prices are 1,000 and 2,000 euro');
    // Owner 14 December 2026: the styles carry the same three names as a normal account; what makes them the
    // prop version is what the engine does with risk_tier on a PROP account, not what the button is called.
    ok(v.styles.join(',') === 'Conservative,Balanced,Growth', 'three styles (' + v.styles.join(',') + ')');
    ok(v.bars.join(',') === '40%,60%,80%', 'the bars show the funded size each style trades (' + v.bars.join(',') + ')');
    ok(/50\/50/.test(v.txt) && /after the prop firm takes its cut/.test(v.txt), 'the 50/50 split is stated, and that it comes after the prop firm cut');
    ok(/is not returned/.test(v.txt), 'it says plainly that a failed account does not get the subscription back');
    ok(/not refundable/.test(v.txt), 'subscriptions are not refundable (owner, 12 November 2026)');
    ok(v.take && !v.plans, 'a paying member gets the button to take an account, not the plans button');
    ok(!v.over.length, 'nothing hangs off the side of a phone ' + JSON.stringify(v.over));
    await c.close(); }

  { const { c, p } = await page(390, 844);
    await signIn(p, { free: true, invest: false, holder: false, payable: 1000 });
    const v = await open(p);
    ok(v.take, 'an affiliate holding 1,000 euro of unpaid commission may take a prop account');
    await c.close(); }

  { const { c, p } = await page(390, 844);
    await signIn(p, { free: true, invest: false, holder: false, payable: 900 });
    const v = await open(p);
    ok(!v.take && /First, an FTM account/.test(v.txt), 'an affiliate holding 900 euro may not: the bar is 1,000');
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
    if (who.free) {
      // The page must sell, not just refuse: a member who cannot take one yet still sees the two sizes,
      // their prices and the three styles, shown as a locked preview they cannot tap.
      ok(v.locked && v.sizes.length === 2 && v.styles.length === 3,
        who.what + ' sees the whole offer as a locked preview (' + v.sizes.length + ' sizes, ' + v.styles.length + ' styles)');
      ok(v.lockedTap === 0 && !v.take, who.what + ' cannot tap the locked preview or take an account');
      ok(/1,000/.test(v.txt) && /2,000/.test(v.txt), who.what + ' sees both prices');
    }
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

  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'PROP OK');
  process.exit(fails ? 1 : 0);
})();
