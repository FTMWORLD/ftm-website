// Portfolio (owner 14 December 2026): "create a page called portfolio ... portfolio shows how much the person
// has in any of all these places combined ... it should be the first before dashboard. It should be in gold also."
// It adds up Auto Trading, Investment, FTM shares, FTM affiliates, FTM prop and Subscribe and earn, converts every
// currency through /api/v1/fx, and every slice of the donut explains itself on hover and on tap.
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

const FX = { ok: true, base: 'USD', rates: { USD: 1, EUR: 0.92, GBP: 0.79 } };
const ACC = { ok: true, account_limit: { max: 3, used: 1 }, accounts: [{ account_id: 'f7a00000-0000-4000-8000-0000000000e1', account_number: '5739503', currency: 'USD', balance: '7200.00', equity: '7410.50', display_status: 'ACTIVE', status_reason: 'OK', is_trading: true, deposits: '5000', withdrawals: '0' }] };

(async () => {
  const b = await pw.chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  for (const [name, opt] of [['laptop', { viewport: { width: 1440, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
    const errs = [];
    const c = await b.newContext(opt);
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    await p.route('**/api/v1/**', r => {
      const u = r.request().url(), J = o => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (/\/fx(\?|$)/.test(u)) return J(FX);
      if (/\/customer\/accounts(\?|$)/.test(u)) return J(ACC);
      if (/\/shares/.test(u)) return J({ ok: true, holder: { share: 1.5, since: '2026-03-04' }, prices: [{ year: 2025, price: 40000, cur: 'EUR' }, { year: 2026, price: 52000, cur: 'EUR' }] });
      if (/\/affiliate/.test(u)) return J({ ok: true, stats: { payable: 310, pending: 40, paid: 150, total: 500, currency: 'EUR' } });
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
      const rows = [...V.querySelectorAll('.po-row')].map(r => r.dataset.go);
      const tot = (V.querySelector('.po-tot b') || {}).textContent || '';
      const ring = V.querySelectorAll('.po-ring circle[data-tip]').length;
      const leg = V.querySelectorAll('.po-leg > div').length;
      const note = !!V.querySelector('.po-note');
      return { rows, tot, ring, leg, note };
    });
    ok(got.rows.length >= 4, name + ': one row per place the money is (' + got.rows.join(',') + ')');
    ok(got.rows.indexOf('auto') >= 0 && got.rows.indexOf('shares') >= 0 && got.rows.indexOf('aff') >= 0 && got.rows.indexOf('prop') >= 0, name + ': Auto Trading, FTM shares, FTM affiliates and FTM prop are all listed');
    ok(/\d/.test(got.tot), name + ': the hero shows the combined total (' + got.tot + ')');
    ok(got.ring >= 3 && got.ring === got.leg, name + ': the donut has one slice per money source, with a legend (' + got.ring + '/' + got.leg + ')');
    ok(got.note, name + ': the page says each part keeps its own figures');

    // Every slice explains itself: hover on laptop, tap on phone.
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
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'PORTFOLIO OK');
  process.exit(fails ? 1 : 0);
})();
