// Owner 15 December 2026: "portfolio should show the total money you have from different places. So it shows
// from FTM shares, from FTM affiliates, from FTM Pro, from FTM staff. That is if you are a paid staff. If not,
// it shows 0 ... It shows everything, categorizing them." And: "every euro divided ... principal shareholders
// get 100 euro, which is 10% ... that 10% is then shared according to the share owners ... Then they see their
// share in their pages and in their portfolios."
// So: every part of FTM is on the Portfolio page every time, with its real figure or an honest nothing; and a
// shareholder sees what the board's rule gives them, counted from the payments FTM really took.
// Run: node .github/tests/own-money.js [baseUrl]
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const FX = { ok: true, base: 'USD', rates: { USD: 1, EUR: 0.5, GBP: 0.4 } };
// the shareholder: 2% of FTM, principal; the principal group holds 8% in all, so a quarter of the 10% pot
const SHARES = {
  ok: true,
  holder: { name: 'A Holder', group: 'principal', share: 2, since: '2024-02' },
  income: { at: new Date().toISOString(), payments: 3, first: '2025-01-05T10:00:00.000Z', byCur: { EUR: 1000, USD: 200 }, group: 'principal', groupPct: 10, groupName: 'Principal shareholders', slicePct: 25 },
  investments: [], payouts: [], prices: [{ year: 2026, price: 5000, cur: 'EUR' }], rules: [], events: []
};
const PAY = { ok: true, staff: true, role: 'staff', salary: { amount: 150, cur: 'EUR', cycle: 'month' }, paid: [{ date: '2026-11-30', amount: 150, cur: 'EUR' }, { date: '2026-12-31', amount: 150, cur: 'EUR' }], byCur: { EUR: 300 } };
const NOPAY = { ok: true, staff: false, salary: null, paid: [], byCur: {} };

// The page shows the account's own currency, USD here (1 EUR = 2 USD in the rates above).
// EUR 1000 + USD 200 = USD 2000 + USD 200 = USD 2200 in. A tenth is USD 220, a quarter of that is USD 55.
const INCOME = 1000 / 0.5 + 200, POT = INCOME * 0.1, MINE = POT * 0.25;        // 2200, 220, 55
const SALARY = 150 / 0.5, PAID = 300 / 0.5;                                     // 300 a month, 600 paid

(async () => {
  const b = await pw.chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  for (const [name, vp, pay] of [['laptop', { width: 1440, height: 900 }, PAY], ['phone', { width: 390, height: 844 }, NOPAY], ['small phone', { width: 360, height: 740 }, PAY]]) {
    const errs = [];
    const c = await b.newContext({ viewport: vp });
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    await p.route('**/api/v1/**', r => {
      const u = r.request().url(), J = o => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (/\/fx(\?|$)/.test(u)) return J(FX);
      if (/\/customer\/pay(\?|$)/.test(u)) return J(pay);
      if (/\/customer\/accounts(\?|$)/.test(u)) return J({ ok: true, account_limit: { max: 3, used: 1 }, accounts: [{ account_id: 'f7a00000-0000-4000-8000-0000000000e1', account_number: '5739503', currency: 'USD', balance: '1000.00', equity: '1000.00', display_status: 'ACTIVE', is_trading: true, deposits: '1000', withdrawals: '0' }] });
      if (/\/shares/.test(u)) return J(SHARES);
      if (/\/affiliate/.test(u)) return J({ ok: true, stats: { payable: 0, pending: 0, paid: 0, total: 0, currency: 'EUR' } });
      if (/\/customer\/prop-order/.test(u)) return J({ ok: true, orders: [] });
      if (/\/customer\/earn-daily/.test(u)) return J({ ok: true, joined: false });
      if (/\/customer\/earn/.test(u)) return J({ ok: true, follows: [] });
      if (/\/billing/.test(u)) return J({ status: 'ACTIVE', plan: 'ANNUAL' });
      if (/\/stats/.test(u)) return J({ ok: true });
      if (/\/history/.test(u)) return J({ ok: true, trades: [], page: { offset: 0, limit: 200, total: 0 } });
      return J({ ok: true, positions: [] });
    });
    await p.goto(BASE + '/?preview=split', { waitUntil: 'load' });
    await p.waitForTimeout(1000);
    await p.evaluate(() => { const F = window.FTM; F.auth = Object.assign(F.auth || {}, { ready: () => true, getAccessToken: () => Promise.resolve('t'), signOut: () => Promise.resolve() }); F.session = { email: 't@ftm.com', products: ['auto'], name: 'T' }; });
    await p.evaluate(() => FTM.loadLive().then(() => FTM.openArea('auto'))).catch(() => {});
    await p.waitForTimeout(2000);
    await p.evaluate(() => { const a = document.getElementById('appView'); if (a) { a.hidden = false; a.style.display = ''; } });
    await p.evaluate(() => FTM.showView('port'));
    await p.waitForTimeout(2500);

    const got = await p.evaluate(() => {
      const V = document.getElementById('portView'), row = k => V.querySelector('.po-row[data-go="' + k + '"]');
      const txt = e => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
      const keys = [...V.querySelectorAll('.po-row')].map(r => r.dataset.go);
      return { keys, staff: txt(row('staff')), shares: txt(row('shares')), earn: txt(row('earn')), prop: txt(row('prop')), aff: txt(row('aff')), earnday: txt(row('earnday')) };
    });
    const WANT = ['auto', 'invest', 'shares', 'aff', 'prop', 'staff', 'earnday', 'earn'];
    ok(WANT.every(k => got.keys.indexOf(k) !== -1), name + ': every part of FTM is on the page, every time (' + got.keys.join(',') + ')');
    ok(/0[.,]00|^\D*0\b/.test(got.aff) && /0/.test(got.earnday), name + ': a part with nothing in it shows nothing, it is not hidden (' + got.aff + ')');
    if (pay === PAY) {
      ok(got.staff.indexOf(SALARY.toLocaleString('en-US') + '.00') !== -1 && got.staff.indexOf(PAID.toLocaleString('en-US') + '.00') !== -1,
        name + ': FTM staff shows the salary and what was paid (' + got.staff + ', expected ' + SALARY + ' and ' + PAID + ')');
    } else {
      ok(/FTM/i.test(got.staff) && got.staff.indexOf(String(SALARY)) === -1, name + ': someone who is not paid staff sees FTM staff at nothing (' + got.staff + ')');
    }
    ok(got.shares.indexOf(MINE.toFixed(2)) !== -1, name + ': FTM shares carries the share of FTM income (' + got.shares + ', expected ' + MINE.toFixed(2) + ')');
    ok(got.staff.indexOf('undefined') === -1 && got.shares.indexOf('undefined') === -1, name + ': every row has its own mark, none says undefined');
    ok(!errs.length, name + ': no script errors ' + (errs[0] || ''));
    await c.close();
  }

  /* The founding members (owner 15 December 2026): a person who was with FTM in the years it failed them can say
     so from their own client area, and once the owner has made them a founding member their page says what they
     hold. Nobody can claim twice and nothing is decided here. */
  for (const [name, holder] of [['a founding member', { name: 'E Member', group: 'early', share: 0.5, since: '2021-03', lost: 400, lostCur: 'EUR',
      parts: [{ group: 'early', name: 'Founding members', groupPct: 0.5, slicePct: 100, pct: 0.5, own: 0.5 }] }], ['someone who is not a shareholder', null]]) {
    const errs = [];
    const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    let sent = null;
    await p.route('**/api/v1/**', r => {
      const u = r.request().url(), J = o => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (/\/fx(\?|$)/.test(u)) return J(FX);
      if (/\/customer\/claim/.test(u)) { if (r.request().method() === 'POST') { sent = JSON.parse(r.request().postData() || '{}'); return J({ ok: true, claim: { status: 'pending' } }); } return J({ ok: true, claim: null, holder: !!holder }); }
      if (/\/shares/.test(u)) return J(holder ? Object.assign({}, SHARES, { holder: holder, income: Object.assign({}, SHARES.income, { group: 'early', groupPct: 0.5, groupName: 'Founding members', slicePct: 100 }) }) : { ok: true, holder: null });
      return J({ ok: true });
    });
    await p.goto(BASE + '/?preview=split', { waitUntil: 'load' });
    await p.waitForTimeout(900);
    await p.evaluate(() => { const F = window.FTM; F.auth = Object.assign(F.auth || {}, { ready: () => true, getAccessToken: () => Promise.resolve('t') }); F.session = { email: 't@ftm.com', products: [], name: 'T' }; });
    await p.evaluate(() => window.FTM.openShares());
    await p.waitForTimeout(1200);
    const got = await p.evaluate(() => { const b = document.querySelector('#shpModal .ss-body'); return { txt: b ? b.textContent.replace(/\s+/g, ' ').trim() : '', form: !!(b && b.querySelector('.shp-claim')), inc: !!(b && b.querySelector('.shp-inc')) }; });
    if (holder) {
      ok(/Founding member/i.test(got.txt), name + ': the page says what they are (' + got.txt.slice(0, 90) + ')');
      /* Owner 18 December 2026: "it says paid out 243 plus 400. Why the fuck is he writing 243 plus 400? Why not
         just write 643 there?" Money that came in in more than one currency is converted at the day's rate and
         shown as ONE figure. EUR 1,000 and USD 200 are EUR 1,100 together. */
      ok(/\u20ac1,100/.test(got.txt) && !/ \+ /.test(got.txt),
        name + ': what FTM took in is one figure, never two amounts with a plus (' + got.txt.slice(0, 220) + ')');
      /* And a founding member's own share of FTM is a real figure, never 0%, with a value behind it. */
      ok(/Your share\s*0\.5%/.test(got.txt) && /\u20ac2,500/.test(got.txt),
        name + ': their share of FTM and what it is worth are real figures (' + got.txt.slice(0, 160) + ')');
      // Owner 18 December 2026: a shareholder is given a share of FTM's INCOME, not of the money that came in,
      // so the page takes the costs of the same days off first and gives one figure their portfolio can match.
      // EUR 1000 + USD 200 at the day's rate is EUR 1,100; nothing cost anything here; 0.5% of it, all theirs, is 5.50.
      ok(got.txt.indexOf('\u20ac5.50') !== -1, name + ': their part of the founding members\' tenth is counted, not typed (' + got.txt.slice(-220) + ')');
      ok(got.inc && !got.form, name + ': a founding member is not asked to apply again');
    } else {
      ok(got.form, name + ': can tell FTM they were there in the early years');
      await p.evaluate(() => { const b = document.querySelector('#shpModal'); b.querySelector('#clAmt').value = '250';
        b.querySelector('#clMon').value = '04'; b.querySelector('#clYr').value = '2021'; b.querySelector('.shp-cs').click(); });
      await p.waitForTimeout(900);
      ok(!!sent && +sent.lost === 250 && sent.when === '2021-04', name + ': what they say reaches FTM exactly (' + JSON.stringify(sent) + ')');
      const after = await p.evaluate(() => (document.querySelector('#shpModal .shp-claim') || {}).textContent || '');
      ok(/checking/i.test(after), name + ': they are told FTM is checking it (' + after.replace(/\s+/g, ' ').trim().slice(0, 70) + ')');
    }
    ok(!errs.length, name + ': no script errors ' + (errs[0] || ''));
    await c.close();
  }
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'OWN MONEY OK');
  process.exit(fails ? 1 : 0);
})();
