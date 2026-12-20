// Portfolio (owner 14 December 2026): "create a page called portfolio ... portfolio shows how much the person
// has in any of all these places combined ... it should be the first before dashboard. It should be in gold also."
// It adds up Auto Trading, Investment, FTM shares, FTM affiliates, FTM prop and Subscribe and earn, converts every
// currency through /api/v1/fx, and every slice of the donut explains itself on hover and on tap.
//
// Owner 17 December 2026: "the figures are not adding up ... I'm seeing 127,000 on my portfolio. Why?" and "the
// customer, when you take them to portfolio, they can withdraw, they can then input amount, and then we always use
// only Bitcoin and USDT. But if they decide to withdraw from auto trading, then when they click auto trading, then it
// takes them to the broker's login because the broker has their money."
// So the total is exactly what FTM holds for the member plus their trading account: a share of the company is not
// money in hand, pay already sent is not money in hand, and the figure on the hero equals the rows beneath it.
// Run: node .github/tests/portfolio.js [baseUrl]
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const fs = require('fs');
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const idx = fs.readFileSync(__dirname + '/../../index.html', 'utf8');
const app = fs.readFileSync(__dirname + '/../../ftm-app.js', 'utf8');

ok(/data-view="port"/.test(idx), 'the menu has Portfolio');
ok(/port:\s*\{t:'Portfolio'/.test(app), 'the page has its own title and line');
ok(idx.indexOf('class="app-nav-item nav-port"') < idx.indexOf('id="navDash"'), 'Portfolio stands before Dashboard in the menu');

/* Owner 18 December 2026: "This 8,571, why does it show for everyone? ... And when you click on investment, then
   you don't see anything. So it is wrong." The sample investments that the Investment page draws its empty state
   around must never be the list the Portfolio adds up, or every member is shown somebody else's money. */
ok(/investments:\s*\[\s*\]/.test(app) && /sample:\s*\[/.test(app),
  'the sample investments are a sample, and nobody\u2019s investment list starts with them');
ok(/F\.investMetrics=function\(list\)/.test(app) && /S\.inv&&S\.inv\.length\)\s*iv=f\.investMetrics\(S\.inv\)/.test(idx),
  'the Portfolio counts the member\u2019s own investments, the ones it fetched itself');

/* Owner 18 December 2026: "when we receive income, not revenue, income ... it is from there, the profit, that
   principal shareholders get 10% of." So the share of a period is taken from what came in less what the same days
   cost to run, and the costs are counted from the cost list itself, never typed. */
const Fin = require('../../api/_lib/finance.js');
const COSTS = [
  { name: 'monthly', amount: 20, cur: 'USD', cycle: 'month', status: 'active', since: '2026-01-01' },
  { name: 'yearly', amount: 120, cur: 'EUR', cycle: 'year', status: 'active', since: '2026-01-01' },
  { name: 'one-off', amount: 500, cur: 'EUR', cycle: 'once', status: 'active', since: '2026-06-10' },
  { name: 'not paid yet', amount: 999, cur: 'EUR', cycle: 'month', status: 'planned', since: '2026-01-01' }
];
const YEAR = Fin.spent(COSTS, '2026-01-01', '2026-12-31'), MONTH = Fin.spent(COSTS, '2026-03-01', '2026-03-31');
ok(Math.abs(YEAR.USD - 240) < 2 && Math.abs(YEAR.EUR - 620) < 3, 'a year of costs is counted from the cost list (' + JSON.stringify(YEAR) + ')');
ok(Math.abs(MONTH.USD - 20) < 1 && Math.abs(MONTH.EUR - 10) < 1, 'one month counts one month, and the one-off only on its day (' + JSON.stringify(MONTH) + ')');
ok(!YEAR.NGN && Object.keys(MONTH).length === 2, 'a cost FTM has not started paying counts nothing');
ok(/paidOut/.test(fs.readFileSync(__dirname + '/../../api/_lib/revenue.js', 'utf8')),
  'the salaries FTM really paid are costs of the same days too');

/* Owner 18 December 2026: "FTM will start paying shareholders after we hit 50,000 euros. In income, not revenue,
   in income ... Also, staff salaries will also begin paying after we hit 50K revenue ... all this should determine
   when money unlocks for them to withdraw from portfolio." So the dividend and the salary are shown, but they are
   not withdrawable until FTM is there, and a member's own earnings are never held back. */
const GATES = { dividends: { key: 'dividends', on: 'income', need: 50000, cur: 'EUR', have: 1859.64, left: 48140.36, pct: 3.7, open: false },
  salaries: { key: 'salaries', on: 'revenue', need: 50000, cur: 'EUR', have: 2101, left: 47899, pct: 4.2, open: false } };
ok(Fin.gateOf('dividends', { income: 49999.99 }).open === false && Fin.gateOf('dividends', { income: 50000 }).open === true,
  'the dividend gate opens at exactly 50,000 of income, not before');
ok(Fin.gateOf('salaries', { revenue: 50000 }).open === true && Fin.gateOf('salaries', null).open === false,
  'the salary gate reads revenue, and stays shut while FTM cannot read its own payments');
ok(Fin.gateOf('dividends', { income: 1859.64 }).on === 'income' && Fin.gateOf('salaries', { revenue: 2101 }).on === 'revenue',
  'dividends wait on income and salaries on revenue, never the other way round');
{
  const po = fs.readFileSync(__dirname + '/../../api/v1/customer/payout.js', 'utf8');
  ok(/part\('shares', shares, gates\.dividends\)/.test(po) && /part\('pay', pay, gates\.salaries\)/.test(po)
    && /part\('aff', aff, null\)/.test(po) && /part\('earnday', earn, null\)/.test(po),
    'the server holds the dividend and the salary behind their gates and never holds a member\u2019s own earnings');
  ok(/if \(amount > left \+ 0.001\)/.test(po) && /const left = Math\.max\(0, n2\(R\.total - open\)\)/.test(po)
    && /const total = n2\(from\.reduce/.test(po),
    'what may be asked for is only what is not held, worked out on the server');
}

const FX = { ok: true, base: 'USD', rates: { USD: 1, EUR: 0.92, GBP: 0.79 } };
/* Owner 17 December 2026: "every account can be the master, but the master should not be calculated to the
   portfolio of the person", and a member whose dashboard says 587 must not read 107 here. So: one own account with
   its equity, one own account the engine has sent no equity for yet (its balance stands in), and the FTM master
   account every member can look at, which belongs to nobody and must add nothing. */
const OWN_EQ = 7410.50, OWN_BAL2 = 1000, MASTER_EQ = 904321.55;
const ACC = { ok: true, account_limit: { max: 3, used: 1 }, accounts: [
  { account_id: 'f7a00000-0000-4000-8000-0000000000e1', account_number: '5739503', currency: 'USD', balance: '7200.00', equity: '7410.50', display_status: 'ACTIVE', status_reason: 'OK', is_trading: true, deposits: '5000', withdrawals: '0' },
  { account_id: 'f7a00000-0000-4000-8000-0000000000e2', account_number: '5739504', currency: 'USD', balance: '1000.00', display_status: 'ACTIVE', status_reason: 'OK', is_trading: true, deposits: '1000', withdrawals: '0' },
  { account_id: 'f7a00000-0000-4000-8000-0000000000e9', account_number: 'MASTER', currency: 'USD', balance: '900000.00', equity: '904321.55', display_status: 'VIEW_ONLY', status_reason: 'VIEW_ONLY', view_only: true, is_master: true }
] };

(async () => {
  const b = await pw.chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  for (const [name, opt] of [['laptop', { viewport: { width: 1440, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
    const errs = [], sent = [];
    const c = await b.newContext(opt);
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    await p.route('**/api/v1/**', r => {
      const u = r.request().url(), J = o => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (/\/fx(\?|$)/.test(u)) return J(FX);
      if (/\/customer\/accounts(\?|$)/.test(u)) return J(ACC);
      if (/\/shares/.test(u)) return J({ ok: true, holder: { share: 1.5, since: '2026-03-04' }, income: { byCur: { EUR: 240000 }, groupPct: 10, slicePct: 5, payments: 12 }, payouts: [{ amount: 200, cur: 'EUR' }], prices: [{ year: 2025, price: 40000, cur: 'EUR' }, { year: 2026, price: 52000, cur: 'EUR' }] });
      if (/\/affiliate/.test(u)) return J({ ok: true, stats: { payable: 310, pending: 40, paid: 150, total: 500, currency: 'EUR' } });
      if (/\/customer\/payout(\?|$)/.test(u)) {
        if (r.request().method() === 'POST') { const b = JSON.parse(r.request().postData() || '{}'); sent.push(b); return J({ ok: true, request: { id: 'r1', at: '2026-12-17T10:00:00Z', amount: b.amount, cur: 'EUR', network: b.network, state: 'open' }, ready: 310 - b.amount }); }
        return J({ ok: true, ready: 310, earned: 1310, open: 0, parts: { shares: 1000, aff: 310, earnday: 0, pay: 0 },
          held: [{ k: 'shares', amount: 1000, gate: 'dividends' }], locked: 1000, gates: GATES,
          requests: [], networks: { TRC20: { name: 'USDT \u00b7 TRON (TRC-20)', coin: 'USDT' }, BTC: { name: 'Bitcoin', coin: 'BTC' } } });
      }
      if (/\/customer\/prop-order/.test(u)) return J({ ok: true, orders: [{ size: 100, style: 'GROWTH', fee: 1000, paid: 'confirmed', stage: 'VERIFICATION' }] });
      if (/\/customer\/earn/.test(u)) return J({ ok: true, follows: [{ network: 'community' }, { network: 'tiktok' }] });
      if (/\/billing/.test(u)) return J({ status: 'ACTIVE', plan: 'ANNUAL' });
      if (/\/stats/.test(u)) return J({ ok: true });
      if (/\/history/.test(u)) return J({ ok: true, trades: [], page: { offset: 0, limit: 200, total: 0 } });
      return J({ ok: true, positions: [] });
    });
    await p.goto(BASE + '/?preview=split', { waitUntil: 'load' });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const F = window.FTM; F.auth = Object.assign(F.auth || {}, { ready: () => true, getAccessToken: () => Promise.resolve('t'), signOut: () => Promise.resolve() }); F.session = { email: 't@ftm.com', products: ['auto', 'invest'], name: 'T' }; });
    await p.evaluate(() => FTM.loadLive().then(() => FTM.openArea('auto'))).catch(() => {});
    await p.waitForTimeout(2500);
    await p.evaluate(() => { const a = document.getElementById('appView'); if (a) { a.hidden = false; a.style.display = ''; } });
    await p.evaluate(() => FTM.showView('port'));
    await p.waitForTimeout(2200);

    const got = await p.evaluate(() => {
      const V = document.getElementById('portView');
      const num = t => { const x = String(t || '').replace(/[^0-9.,]/g, '').replace(/,/g, ''); const v = parseFloat(x); return isFinite(v) ? v : null; };
      const rows = [...V.querySelectorAll('.po-row')].map(r => r.dataset.go);
      const vals = {}; [...V.querySelectorAll('.po-row')].forEach(r => { vals[r.dataset.go] = num((r.querySelector('.po-val b') || {}).textContent); });
      const tot = (V.querySelector('.po-tot b') || {}).textContent || '';
      const ring = V.querySelectorAll('.po-ring circle[data-tip]').length;
      const leg = V.querySelectorAll('.po-leg > div').length;
      const note = !!V.querySelector('.po-note');
      const wd = V.querySelector('.po-wd');
      const nets = [...V.querySelectorAll('#poNet option')].map(o => o.textContent);
      const sub = V.querySelector('.po-sub > div');
      return { rows, vals, tot, totN: num(tot), ring, leg, note,
        incomeLbl: sub ? sub.childNodes[0].textContent.trim() : '', income: sub && sub.querySelector('b') ? sub.querySelector('b').textContent.trim() : '',
        wd: !!wd, rdy: num(wd && (wd.querySelector('.po-wdr b') || {}).textContent),
        amt: !!V.querySelector('#poAmt'), addr: !!V.querySelector('#poAddr'), go: !!V.querySelector('#poGo'), nets,
        bk: !!V.querySelector('#poBk'), iv: !!V.querySelector('#poIv'),
        ivAv: (() => { try { return FTM.investMetrics(FTM.invest.live || []).available; } catch (e) { return 0; } })(),
        sample: (FTM.invest && FTM.invest.investments || []).length,
        held: [...V.querySelectorAll('.po-wdh > div')].map(d => ({ n: (d.querySelector('span') || {}).textContent || '',
          v: num((d.querySelector('b') || {}).textContent), why: (d.querySelector('small') || {}).textContent || '',
          bar: !!d.querySelector('.po-wbar i') })),
        heldTitle: (V.querySelector('.po-wdh h5') || {}).textContent || '',
        wdp: [...V.querySelectorAll('.po-wdp > div')].map(d => ({ n: (d.querySelector('span') || {}).textContent || '', v: num((d.querySelector('b') || {}).textContent) })),
        wbkUnder: (() => { const side = V.querySelector('.po-side'); if (!side) return false;
          const all = [...side.querySelectorAll('.po-ring, .po-wbk')]; const r = all.indexOf(side.querySelector('.po-ring'));
          return r >= 0 && all.slice(r + 1).length > 0; })() };
    });
    ok(got.rows.length >= 4, name + ': one row per place the money is (' + got.rows.join(',') + ')');
    ok(got.rows.indexOf('auto') >= 0 && got.rows.indexOf('shares') >= 0 && got.rows.indexOf('aff') >= 0 && got.rows.indexOf('prop') >= 0, name + ': Auto Trading, FTM shares, FTM affiliates and FTM prop are all listed');
    ok(/\d/.test(got.tot), name + ': the hero shows the combined total (' + got.tot + ')');
    ok(got.ring >= 3 && got.ring === got.leg, name + ': the donut has one slice per money source, with a legend (' + got.ring + '/' + got.leg + ')');
    ok(got.note, name + ': the page says each part keeps its own figures');

    // The figures add up: the hero is exactly the rows beneath it, give or take the rounding of each row.
    const parts = Object.keys(got.vals).filter(k => got.vals[k] != null), sum = parts.reduce((a, k) => a + got.vals[k], 0);
    if (process.env.PO_DEBUG) console.log('   vals ' + JSON.stringify(got.vals));
    ok(got.totN != null && Math.abs(got.totN - sum) <= parts.length,
      name + ': the total is the rows added up (' + got.totN + ' vs ' + sum + ')');
    // A share of the company is not money in hand: 1.5% of a 52,000 share price must never land on this page.
    ok(got.vals.shares != null && got.vals.shares > 500 && got.vals.shares < 2000,
      name + ': FTM shares shows what the shares have earned, not the price of the shares (' + got.vals.shares + ')');
    /* Owner 17 December 2026: "every row must be a figure the member could actually be paid". Pay that has already
       been sent is not money in hand, so the staff row carries nothing, and someone who is not on the FTM team has
       no staff row at all. */
    ok((got.vals.staff === 0 || got.vals.staff == null) && got.vals.prop === 0,
      name + ': pay already sent and FTM\u2019s own prop capital add nothing (' + got.vals.staff + '/' + got.vals.prop + ')');
    /* The master account is everybody's to look at and nobody's to spend: it never enters a member's portfolio,
       and an own account the engine has not priced yet counts at its balance rather than at nothing. */
    ok(got.vals.auto != null && Math.abs(got.vals.auto - (OWN_EQ + OWN_BAL2)) <= 2,
      name + ': Auto Trading is the member\u2019s own accounts only, the FTM master left out (' + got.vals.auto + ' of ' + (OWN_EQ + OWN_BAL2 + MASTER_EQ).toFixed(2) + ')');
    ok(got.income === String([...Object.keys(got.vals)].filter(k => got.vals[k] > 0).length) && got.incomeLbl === 'Income sources',
      name + ': the hero counts the places the money comes from and names them (' + got.incomeLbl + ' ' + got.income + ')');

    // Take money out: only Bitcoin and USDT, and Auto Trading goes to the broker instead.
    ok(got.wd && got.rdy != null, name + ': the Portfolio can take money out, with the ready figure (' + got.rdy + ')');
    ok(got.amt && got.addr && got.go, name + ': it asks for the amount and the wallet');
    ok(got.nets.length > 0 && got.nets.every(t => /USDT|Bitcoin/i.test(t)), name + ': only Bitcoin and USDT (' + got.nets.join(' / ') + ')');
    ok(got.bk, name + ': Auto Trading money is taken out at the broker, from its own button');
    ok(!(got.ivAv > 0) || got.iv, name + ': money in the investment has its own way out too (' + got.ivAv + ')');
    ok(got.sample === 0, name + ': no member is shown an investment they never made (' + got.sample + ' rows)');
    /* Owner 18 December 2026: "those words, take them under this where your money is, under the circle, down, so
       that the circle can come up. I like when it was up a little bit." */
    ok(got.wbkUnder, name + ': the broker and investment lines sit under the circle, not above it');
    /* The money FTM is holding back is named, with the figure, the rule and how far FTM is. */
    ok(got.held.length === 1 && got.held[0].v >= 1000 && got.held[0].v < 1200 && /FTM shares/.test(got.held[0].n),
      name + ': the held dividend is shown with its figure (' + JSON.stringify(got.held) + ')');
    ok(/5[04],\d\d\d/.test(got.held[0].why || '') && /income/i.test(got.held[0].why || '') && got.held[0].bar,
      name + ': it says what has to happen first, and how far FTM is (' + (got.held[0].why || '') + ')');
    ok(!!got.heldTitle && got.wdp.length > 0 && !got.wdp.some(x => /FTM shares/.test(x.n))
      && Math.abs(got.rdy - got.wdp.reduce((a, x) => a + (x.v || 0), 0)) <= 2,
      name + ': the withdrawable figure is only the parts free to take (' + got.rdy + ' = ' + JSON.stringify(got.wdp) + ')');

    // The request is sent with the amount, the network and the wallet, and the page says it is on its way.
    await p.fill('#poAmt', '25');
    await p.fill('#poAddr', 'TJRyWwFs9wTFGZg3JbrVriFbNfCug5tDeC');
    await p.click('#poGo');
    await p.waitForTimeout(900);
    const asked = await p.evaluate(() => { const n = document.getElementById('poMsg'); return { msg: n && !n.hidden ? n.textContent : '', bad: !!(n && /bad/.test(n.className)) }; });
    /* The member reads and types in their own currency (this account is in USD) and FTM is asked in euros:
       25 USD at 0.92 is 23 EUR. Until 20 December 2026 the ready figure showed euros as if they were dollars and
       the typed amount went out as a euro figure, so the page promised one number and asked FTM for another. */
    ok(sent.length === 1 && Math.abs(sent[0].amount - 23) < 0.02 && !!sent[0].network && /^T/.test(sent[0].address || ''),
      name + ': the request carries the amount in euros, the network and the wallet (' + JSON.stringify(sent[0] || {}) + ')');
    ok(!!asked.msg && !asked.bad, name + ': the member is told it is on its way (' + asked.msg + ')');

    // Every slice explains itself: hover on laptop, tap on phone.
    await p.evaluate(() => { const s = document.querySelector('#portView .po-ring'); if (s) s.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(350);
    const pt = await p.evaluate(() => {
      const s = document.querySelector('#portView .po-ring circle[data-tip]');
      if (!s) return null;
      const r = s.getBoundingClientRect();
      for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) {
        const x = r.left + r.width * i / 24, y = r.top + r.height * j / 24, h = document.elementFromPoint(x, y);
        if (h && h.matches && h.matches('.po-ring circle[data-tip]')) return [x, y];
      }
      return null;
    });
    let tip = '';
    if (pt) {
      if (name === 'phone') await p.touchscreen.tap(pt[0], pt[1]); else await p.mouse.move(pt[0], pt[1]);
      await p.waitForTimeout(700);
      tip = await p.evaluate(() => { const t = document.querySelector('.ftm-tip'); return t && !t.hidden ? t.textContent : ''; });
      if (name === 'phone') await p.touchscreen.tap(5, 5); else await p.mouse.move(1, 1);
      await p.waitForTimeout(200);
    }
    ok(/%/.test(tip), name + ': each slice says what it is and its share (' + (tip || 'no tooltip') + ')');

    // Gold, and first in the menu.
    const nav = await p.evaluate(() => {
      const items = [...document.querySelectorAll('#appNav .app-nav-item, .app-nav .app-nav-item')].map(e => e.dataset.view).filter(Boolean);
      const e = document.querySelector('.nav-port span') || document.querySelector('.nav-port');
      return { first: items[0], colour: e ? getComputedStyle(e).color : 'missing' };
    });
    ok(nav.first === 'port', name + ': Portfolio is the first thing in the menu (' + nav.first + ')');
    ok(/212,\s*175,\s*55|227,\s*182,\s*47/.test(nav.colour), name + ': Portfolio is written in gold (' + nav.colour + ')');

    /* Withdraw anywhere in the client area leads here (owner 17 December 2026), but the word about letting the
       money work comes first (owner 18 December 2026: "bring back that step that shows that pop-up before it
       takes you to the portfolio ... after you click continue, then it takes you to portfolio"). */
    await p.evaluate(() => FTM.showView('metrics'));
    await p.waitForTimeout(400);
    await p.evaluate(() => { const c = document.querySelector('.dx-cash'); if (c) c.hidden = false; document.getElementById('dxWithdraw').click(); });
    await p.waitForTimeout(500);
    const warn = await p.evaluate(() => { const m = document.getElementById('wnModal');
      return { open: !!(m && !m.hidden), t: (document.getElementById('wnT') || {}).textContent || '',
        stay: (document.getElementById('wnStay') || {}).textContent || '', go: (document.getElementById('wnGo') || {}).textContent || '',
        port: !!(document.querySelector('.app-view[data-view="port"]') || {}).hidden }; });
    ok(warn.open && /Before you withdraw/i.test(warn.t) && /Continue/i.test(warn.go) && warn.port,
      name + ': Withdraw first says a word about letting the money work ' + JSON.stringify(warn));
    await p.evaluate(() => document.getElementById('wnStay').click());
    await p.waitForTimeout(300);
    ok(await p.evaluate(() => !!document.getElementById('wnModal').hidden && !!(document.querySelector('.app-view[data-view="port"]') || {}).hidden),
      name + ': and keeping the money working closes it without going anywhere');
    await p.evaluate(() => { document.getElementById('dxWithdraw').click(); });
    await p.waitForTimeout(400);
    await p.evaluate(() => document.getElementById('wnGo').click());
    await p.waitForTimeout(700);
    const led = await p.evaluate(() => { const v = document.querySelector('.app-view[data-view="port"]'); return !!(v && !v.hidden) && !!document.getElementById('wnModal').hidden; });
    ok(led, name + ': and Continue leads to the Portfolio');
    await p.evaluate(() => FTM.showView('port'));
    await p.waitForTimeout(600);

    // Nothing is cut off, and the figure never breaks its box.
    const fit = await p.evaluate(() => {
      const bad = [];
      document.querySelectorAll('#portView .po-row, #portView .po-tot, #portView .po-card, #portView .po-leg > div').forEach(e => {
        if (e.scrollWidth > e.clientWidth + 2) bad.push((e.className || '') + ': ' + e.textContent.trim().slice(0, 40));
      });
      const V = document.getElementById('portView');
      if (V && V.scrollWidth > V.clientWidth + 2) bad.push('the page itself scrolls sideways');
      return bad;
    });
    ok(!fit.length, name + ': nothing overflows its box ' + (fit[0] || ''));
    ok(!errs.length, name + ': no script errors ' + (errs[0] || ''));
    await c.close();
  }

  // Owner 17 December 2026: "if you want to write 1 point something million there, you just write 1.5 M."
  // A big balance on a small phone is written short, and a tap still shows the exact figure.
  {
    const c = await b.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const p = await c.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    await p.route('**/api/v1/**', r => {
      const u = r.request().url(), J = o => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (/\/fx(\?|$)/.test(u)) return J(FX);
      if (/\/customer\/accounts(\?|$)/.test(u)) return J({ ok: true, account_limit: { max: 3, used: 1 }, accounts: [Object.assign({}, ACC.accounts[0], { balance: '2360000.00', equity: '2412345.67' })] });
      if (/\/customer\/payout(\?|$)/.test(u)) return J({ ok: true, ready: 1250400.5, earned: 1250400.5, open: 0, parts: {}, requests: [], networks: { BTC: { name: 'Bitcoin', coin: 'BTC' } } });
      if (/\/billing/.test(u)) return J({ status: 'ACTIVE', plan: 'ANNUAL' });
      if (/\/history/.test(u)) return J({ ok: true, trades: [], page: { offset: 0, limit: 200, total: 0 } });
      return J({ ok: true, positions: [] });
    });
    await p.goto(BASE + '/?preview=split', { waitUntil: 'load' });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const F = window.FTM; F.auth = Object.assign(F.auth || {}, { ready: () => true, getAccessToken: () => Promise.resolve('t'), signOut: () => Promise.resolve() }); F.session = { email: 't@ftm.com', products: ['auto'], name: 'T' }; });
    await p.evaluate(() => FTM.loadLive().then(() => FTM.openArea('auto'))).catch(() => {});
    await p.waitForTimeout(2500);
    await p.evaluate(() => { const a = document.getElementById('appView'); if (a) { a.hidden = false; a.style.display = ''; } });
    await p.evaluate(() => FTM.showView('port'));
    await p.waitForTimeout(2200);
    const big = await p.evaluate(() => {
      const V = document.getElementById('portView'), t = V.querySelector('.po-tot b'), w = V.querySelector('.po-wdr b');
      const over = [...V.querySelectorAll('.po-row, .po-tot, .po-card, .po-leg > div, .po-wdr')].filter(e => e.scrollWidth > e.clientWidth + 2).length;
      return { tot: t ? t.textContent : '', full: t ? t.getAttribute('data-full') : null, zoom: !!(t && t.classList.contains('fz-on')),
        rdy: w ? w.textContent : '', rdyFull: w ? w.getAttribute('data-full') : null, over, side: V.scrollWidth > V.clientWidth + 2 };
    });
    ok(/M$/.test(big.tot) && /\d/.test(big.tot), 'small phone: millions are written short (' + big.tot + ')');
    ok(big.zoom && big.full && /\d{3}/.test(big.full), 'small phone: the exact figure is one tap away (' + big.full + ')');
    ok(/M$/.test(big.rdy) && !!big.rdyFull, 'small phone: the money ready to take out is short too (' + big.rdy + ' / ' + big.rdyFull + ')');
    if (big.zoom) { await p.click('#portView .po-tot b'); await p.waitForTimeout(400);
      const z = await p.evaluate(() => { const m = document.getElementById('fzModal'); return { open: !!(m && !m.hidden), label: (document.getElementById('fzL') || {}).textContent || '', val: (document.getElementById('fzV') || {}).textContent || '' }; });
      ok(z.open && /\d{3}/.test(z.val) && z.label.length > 0, 'small phone: the tap shows the whole figure with its name (' + z.label + ' ' + z.val + ')'); }
    ok(!big.over && !big.side, 'small phone: nothing is cut off and the page does not scroll sideways');
    ok(!errs.length, 'small phone: no script errors ' + (errs[0] || ''));
    await c.close();
  }
  /* Owner 18 December 2026: "I log into Tana's account ... it's saying your share ... She doesn't have that.
     Those are figures from another account. Are we seeing figures that are not meant for someone else in somebody else's
     portfolio?" The page kept its answers in one module-level store that nothing ever cleared, so signing into a
     second account in the same tab showed the first member's shares, pay, commission and prop. Every per-member
     store is now stamped with the member it belongs to and dropped the moment that changes. */
  {
    const errs = [];
    const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    let who = 'ceo@ftm.com';
    const SHARE_A = { ok: true, holder: { name: 'A', group: 'principal', share: 42, since: '2021-01' },
      income: { inCur: { EUR: 240000 }, costCur: {}, groupPct: 10, slicePct: 42, payments: 40 },
      payouts: [], prices: [{ year: 2026, price: 5357, cur: 'EUR' }] };
    await p.route('**/api/v1/**', r => {
      const u = r.request().url(), J = o => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (/\/fx(\?|$)/.test(u)) return J(FX);
      if (/\/customer\/accounts(\?|$)/.test(u)) return J(ACC);
      if (/\/shares/.test(u)) return J(who === 'ceo@ftm.com' ? SHARE_A : { ok: true, holder: null });
      if (/\/customer\/pay(\?|$)/.test(u)) return J(who === 'ceo@ftm.com'
        ? { ok: true, staff: true, salary: { amount: 1234, cur: 'EUR', cycle: 'month' }, paid: [], byCur: {} }
        : { ok: true, staff: false, salary: null, paid: [], byCur: {} });
      if (/\/affiliate/.test(u)) return J({ ok: true, stats: { payable: 0, total: 0, currency: 'EUR' } });
      if (/\/customer\/payout(\?|$)/.test(u)) return J({ ok: true, ready: 0, parts: {}, open: 0, requests: [], networks: { TRC20: { name: 'USDT \u00b7 TRON (TRC-20)', coin: 'USDT' } } });
      return J({ ok: true });
    });
    await p.goto(BASE + '/?preview=split', { waitUntil: 'load' });
    await p.waitForTimeout(900);
    const open = (em) => p.evaluate((e) => { const F = window.FTM;
      F.auth = Object.assign(F.auth || {}, { ready: () => true, getAccessToken: () => Promise.resolve('t'), signOut: () => Promise.resolve() });
      F.session = { email: e, products: ['auto'], name: 'X' };
      const a = document.getElementById('appView'); if (a) { a.hidden = false; a.style.display = ''; }
      F.showView('port'); }, em);
    const shares = () => p.evaluate(() => { const r = document.querySelector('#portView .po-row[data-go="shares"]'); return r ? r.textContent.replace(/\s+/g, ' ') : ''; });
    const staff = () => p.evaluate(() => { const r = document.querySelector('#portView .po-row[data-go="staff"]'); return r ? r.textContent.replace(/\s+/g, ' ') : ''; });
    await open('ceo@ftm.com'); await p.waitForTimeout(2200);
    const a1 = await shares(), s1 = await staff();
    ok(/42\.00%/.test(a1), 'the first member sees their own shareholding (' + a1.slice(0, 90) + ')');
    ok(/1,234/.test(s1), 'and their own salary (' + s1.slice(0, 90) + ')');
    who = 'tana@ftm.com';
    await open('tana@ftm.com'); await p.waitForTimeout(2200);
    const a2 = await shares(), s2 = await staff();
    ok(!/42\.00%/.test(a2) && !/4\.20%/.test(a2), 'the next member never sees the first one\u2019s shareholding (' + a2.slice(0, 110) + ')');
    ok(!/1,234/.test(s2), 'nor the first one\u2019s salary (' + s2.slice(0, 90) + ')');
    /* Owner 20 December 2026: "On the portfolio, I cannot see to withdraw. Doesn't exist. So it should exist,
       okay? Through crypto. FTM, all FTM payments is in crypto. I never paying through cash." The way out used to
       be drawn only when FTM already owed the member something, so a member with nothing ready saw no way out at
       all and could not tell that FTM pays in crypto. It is always on the page now; the button simply cannot be
       pressed while there is nothing to take, and it says why.
       Same day: "that pie chart that represents where your money is, I want place it above of the withdrawable."  */
    const wd0 = await p.evaluate(() => {
      const V = document.getElementById('portView'), side = V.querySelector('.po-side');
      const cards = side ? [...side.querySelectorAll('.po-card')] : [];
      const h = c2 => (c2.querySelector('h4') || {}).textContent || '';
      return { form: !!V.querySelector('.po-wdf'), amt: !!V.querySelector('#poAmt'), addr: !!V.querySelector('#poAddr'),
        go: !!V.querySelector('#poGo'), off: !!(V.querySelector('#poGo') || {}).disabled,
        amtOff: !!(V.querySelector('#poAmt') || {}).disabled,
        nets: [...V.querySelectorAll('#poNet option')].map(o => o.textContent),
        coin: (V.querySelector('.po-wcoin') || {}).textContent || '',
        why: [...V.querySelectorAll('.po-wnote')].map(n => n.textContent).join(' | '),
        order: cards.map(h), cards: cards.map(c2 => c2.className),
        wdLast: !!(cards.length && cards[cards.length - 1].classList.contains('po-wd')) };
    });
    ok(wd0.form && wd0.amt && wd0.addr && wd0.go, 'nothing ready: the way out is still on the page');
    ok(wd0.off && wd0.amtOff, 'nothing ready: the button cannot be pressed, so nobody asks for money that is not there');
    ok(/Bitcoin/.test(wd0.coin) && /USDT/.test(wd0.coin), 'nothing ready: the page says FTM pays in crypto only (' + wd0.coin + ')');
    ok(wd0.nets.length > 0 && wd0.nets.every(t => /USDT|Bitcoin/i.test(t)), 'nothing ready: the networks are still Bitcoin and USDT (' + wd0.nets.join(' / ') + ')');
    ok(/appear here the moment|on its way|ready to take out/i.test(wd0.why), 'nothing ready: it says why (' + wd0.why + ')');
    ok(wd0.order.length >= 2 && /Where your money is/.test(wd0.order[0]) && wd0.wdLast,
      'where your money is stands above the withdrawable (' + wd0.order.join(' > ') + ')');
    ok(!errs.length, 'switching member: no script errors ' + (errs[0] || ''));
    await c.close();
  }
  /* Owner 18 December 2026: "their trading money should also reflect in the money that can be taken out. And we
     advise them to not take more than 50%." */
  ok(/half=Math\.max\(0,Math\.round\(\(\(S\.autoEq\|\|0\)\/2\)/.test(idx), 'Take money out carries half of the trading account');
  ok(idx.indexOf("esc(tr('Where your money is'))") < idx.indexOf("+'</div>'+takeOut(ivAv)+'</div>'"),
    'the circle is built before the way out, so it is drawn above it');
  ok(/po-wcoin/.test(idx) && /FTM pays in Bitcoin and USDT only\./.test(idx), 'the Portfolio says FTM pays in Bitcoin and USDT only');
  ok(/GNAME=\{shares:'FTM shares',aff:'FTM affiliates',earnday:'Earn daily',pay:'FTM staff'\}/.test(idx),
    'every kind of money FTM holds has one name, so the ready list and the held list cannot disagree');
  ok(/ready\.map\(function\(k\)\{ return part\(tr\(GNAME\[k\]\)/.test(idx),
    'the withdrawable names each source that is ready, Earn daily among them, instead of one lump');
  ok(/po-tot b\{[^}]*color:#4ade9b/.test(idx), 'the total everything-you-have figure is green');
  ok(/po-up/.test(idx) && /po-live/.test(idx), 'and it moves when the figure moves, with a live mark');
  ok(/F\.forgetAll=function/.test(app) && /FTM\.session=null; if\(FTM\.forgetAll\) FTM\.forgetAll\(\)/.test(app),
    'signing out drops every figure the page was holding');
  /* Owner 18 December 2026: "when I click on shares, it should take me to the shares page also ... Every of those
     places should lead to the page if you click them to show you what you have in them." The FTM staff row used to
     open the trading metrics view, which says nothing about pay. */
  ok(/k:'staff'[\s\S]{0,420}?nav-staff/.test(idx) && !/k:'staff'[\s\S]{0,420}?showView\('metrics'\)/.test(idx),
    'the FTM staff row opens the staff console, not the trading figures');

  /* Owner 20 December 2026: "it says income source is 3 ... but it doesn't show anything for Earn daily, which I
     have EUR 1 in. So it's either it's not transmitting properly or what." A money row must never read as nothing.
     Until the figure has arrived the row shows nothing is known, never a zero; and when it IS zero it says which
     zero it is: paid out, waiting for Saturday, or nothing earned yet. */
  {
    const ED = { ok: true, joined: true, status: 'active', name: 'T', handles: {}, networks: [], live: ['community'],
      steps: ['watch', 'like', 'comment', 'share'], minWatch: 10, playlist: [], playlists: {}, open: [], covers: [], profiles: [],
      today: { date: '2026-12-20', available: ['community', 'facebook'], earned: ['community'], nets: [], videos: 1, euros: 1, week: '2026-12-20', closes: null, open: true },
      week: { from: '2026-12-20', to: '2026-12-26', closes: '2026-12-27T17:00:00Z', stars: 1, possible: 2, euros: 1, open: [], paid: false },
      days: [], month: { euros: 1 }, all: { euros: 1, days: 1, fullDays: 1, stars: 1, possible: 2 }, paid: 0, owed: 1, history: [] };
    const CASES = [
      ['a euro waiting is a euro shown', ED, v => v.val !== '\u2014' && /[1-9]/.test(v.val), d => /daily media support/.test(d)],
      ['paid out says so, with the figure that was paid',
        Object.assign({}, ED, { paid: 1, owed: 0, week: Object.assign({}, ED.week, { stars: 0, euros: 0 }) }),
        v => /0[.,]00/.test(v.val), d => /fully paid out/.test(d) && /Paid out/.test(d)],
      ['stars earned this week say when they are paid',
        Object.assign({}, ED, { owed: 0, all: { euros: 0, stars: 1, possible: 2, days: 0, fullDays: 0 } }),
        v => /0[.,]00/.test(v.val), d => /paid on Saturday/.test(d)],
      ['a figure that has not arrived is never a zero', null, v => v.val === '\u2014', d => true]
    ];
    for (const [what, DOC, vOk, dOk] of CASES) {
      const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
      const p = await c.newPage();
      const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
      await p.route('**/api/v1/**', r => {
        const u = r.request().url(), J = o => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
        if (/\/fx(\?|$)/.test(u)) return J(FX);
        if (/\/customer\/accounts(\?|$)/.test(u)) return J(ACC);
        if (/\/customer\/earn-daily(\?|$)/.test(u)) return DOC ? J(DOC) : r.fulfill({ status: 500, body: '{}' });
        if (/\/customer\/earn(\?|$)/.test(u)) return J({ ok: true, follows: [] });
        if (/\/shares/.test(u)) return J({ ok: true, holder: null, payouts: [], prices: [] });
        if (/\/affiliate/.test(u)) return J({ ok: true, stats: { payable: 0, total: 0, currency: 'EUR' } });
        if (/\/customer\/payout(\?|$)/.test(u)) return J({ ok: true, ready: 0, earned: 0, open: 0, parts: {}, held: [], locked: 0, gates: {}, requests: [], networks: { BTC: { name: 'Bitcoin', coin: 'BTC' } } });
        if (/\/customer\/pay(\?|$)/.test(u)) return J({ ok: true, staff: false, byCur: {} });
        if (/\/customer\/prop-order/.test(u)) return J({ ok: true, orders: [] });
        if (/\/billing/.test(u)) return J({ status: 'ACTIVE', plan: 'ANNUAL' });
        if (/\/history/.test(u)) return J({ ok: true, trades: [], page: { offset: 0, limit: 200, total: 0 } });
        return J({ ok: true, positions: [] });
      });
      await p.goto(BASE + '/?preview=split', { waitUntil: 'load' });
      await p.waitForTimeout(1100);
      await p.evaluate(() => { const F = window.FTM; F.auth = Object.assign(F.auth || {}, { ready: () => true, getAccessToken: () => Promise.resolve('t'), signOut: () => Promise.resolve() }); F.session = { email: 't@ftm.com', products: ['auto'], name: 'T' }; });
      await p.evaluate(() => FTM.loadLive().then(() => FTM.openArea('auto'))).catch(() => {});
      await p.waitForTimeout(2300);
      await p.evaluate(() => { const a = document.getElementById('appView'); if (a) { a.hidden = false; a.style.display = ''; } });
      await p.evaluate(() => FTM.showView('port'));
      await p.waitForTimeout(2300);
      const got = await p.evaluate(() => {
        const r = document.querySelector('#portView .po-row[data-go="earnday"]');
        return r ? { val: (r.querySelector('.po-val b') || {}).textContent.trim(), why: (r.querySelector('.po-d') || {}).textContent } : null;
      });
      ok(!!got && vOk(got) && dOk(got.why), 'Earn daily: ' + what + ' (' + (got ? got.val + ' \u00b7 ' + got.why.slice(0, 70) : 'no row') + ')');
      ok(!errs.length, 'Earn daily ' + what + ': no script errors ' + (errs[0] || ''));
      await c.close();
    }
  }
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'PORTFOLIO OK');
  process.exit(fails ? 1 : 0);
})();
