// The Dashboard list must come down in front of the page on a phone (owner 20 December 2026:
// "when you click the drop down arrow, it doesn't bring out the drop downs ... I saw that it opens
// but somehow behind. It should pop down in front of the screen so that the person can choose").
//
// Two things were wrong, and both are measured here.
//   1. On a phone .app-nav is sticky with z-index 2, and a positioned element with a z-index of its
//      own starts a stacking context. So the list inside it, for all its z-index 30, was pinned to
//      level 2 - underneath the top bar (3) and every card in the client area that carries a z-index
//      of 3 or more. It opened exactly as it was told to, behind the page.
//   2. The arrow was an 11 px mark in a 154 px row. A finger that misses it lands on the row, and a
//      tap on the row closes the list, so nothing happened.
// So while the list is open the nav is lifted to 45 - above the client area, below the mobile menu (49)
// and everything over it - and the arrow carries a 46 px target. It is lifted only while the list is
// open: a nav that stayed at 45 would sit over the page it is stuck to and swallow taps meant for the
// cards beneath it, which is measured here too.
//
// It was still not enough (owner 20 December 2026: "the drop down on dashboard is still not functional
// ... that's actually for the mobile. I think it's fine in the desktop"). Two more things, both here:
//   3. (Replaced 2 January 2027, owner: "When I click on dashboard, it should just open dashboard for me.")
//      A tap on the Dashboard row opens the dashboard and leaves the list shut; only the arrow, with its
//      finger-sized target, opens the list, and the arrow, a choice or a tap elsewhere closes it.
//   4. The list lives inside the nav, and the nav is a sticky, scrolling, stacked strip. While it is
//      open the list is moved out to the client area itself and told where the nav ends, so no strip it
//      came from can clip it or hold it behind the page.
// Run: node .github/tests/phone-nav.js [baseUrl]
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const fs = require('fs'), path = require('path');
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const idx = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const navRule = /\.app-nav\{position:sticky;top:var\(--barH,56px\)[^}]*z-index:(\d+)\}/.exec(idx);
const upRule = /\.app-nav\.nav-up\{z-index:(\d+)\}/.exec(idx);
ok(!!navRule, 'the phone nav still has one rule that decides what it is drawn over');
ok(!!upRule, 'and one rule that lifts it while the list is open');
if (navRule) ok(+navRule[1] < 4, 'closed, it stays low so the page beneath it keeps every tap (' + navRule[1] + ')');
if (upRule) {
  const z = +upRule[1];
  ok(z > 40, 'open, it is drawn over the client area, so what opens inside it is seen (' + z + ')');
  ok(z < 49, 'and still under the mobile menu and every overlay above it (' + z + ')');
}
ok(/nav\.classList\.toggle\('nav-up'/.test(idx), 'and the page itself puts that lift on and takes it off');
ok(/\.app-nav-grp>\.app-nav-item \.nav-ar::after\{[^}]*width:4\dpx/.test(idx),
  'the arrow carries a finger-sized target, not an 11 px mark');

const ACCT = { ok: true, account_limit: { max: 3, used: 0 }, accounts: [{ account_id: 'a1', account_number: '2022',
  currency: 'USD', is_trading: true, balance: '1000', equity: '1000', display_status: 'ACTIVE',
  deposits: '1000', withdrawals: '0', risk_tier: 'GROWTH' }] };

(async () => {
  const b = await pw.chromium.launch({ args: ['--no-sandbox'] });
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 740 }]) {
    const label = vp.width + ' px';
    const p = await b.newPage({ viewport: vp, isMobile: true, hasTouch: true });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/(binance|coinbase|gold-api)/, r => r.abort());
    await p.route('**/api/v1/**', r => {
      const u = r.request().url();
      if (/\/customer\/accounts(\?|$)/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ACCT) });
      if (u.includes('/billing')) return r.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ACTIVE"}' });
      return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    });
    const sess = () => { const F = window.FTM; F.auth = Object.assign(F.auth || {}, { ready: () => true,
      getAccessToken: () => Promise.resolve('tok'), signOut: () => Promise.resolve() });
      F.session = { email: 'a@ftm.com', products: ['auto'], name: 'A' }; };
    await p.goto(BASE + '/'); await p.waitForTimeout(500); await p.evaluate(sess);
    await p.goto(BASE + '/'); await p.waitForTimeout(500); await p.evaluate(sess);
    await p.evaluate(() => FTM.loadLive().then(() => FTM.openArea('auto')));
    await p.waitForTimeout(2200);

    const mark = await p.evaluate(() => {
      const a = document.getElementById('navDash').querySelector('.nav-ar');
      if (!a) return null; const r = a.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    ok(!!mark, label + ': the Dashboard row carries the arrow');
    if (!mark) { await p.close(); continue; }

    // A finger is not a pixel. Every tap within about 18 px of the arrow must open the list.
    let opened = 0, infront = 0;
    for (const [dx, dy] of [[0, 0], [-16, 0], [16, 0], [0, 18], [0, -18], [-14, 14], [14, -14]]) {
      await p.evaluate(() => { const g = document.getElementById('navDash'); g.classList.remove('is-open'); });
      await p.touchscreen.tap(mark.x + dx, mark.y + dy);
      await p.waitForTimeout(320);
      const r = await p.evaluate(() => {
        const g = document.getElementById('navDash'), s = document.getElementById('navDashSub');
        if (!g.classList.contains('is-open')) return { open: false };
        const b = s.getBoundingClientRect();
        if (b.height < 80 || b.bottom < 0 || b.top > innerHeight) return { open: true, front: false };
        const pts = [[b.left + b.width / 2, b.top + 14], [b.left + b.width / 2, b.top + b.height / 2], [b.left + 30, b.bottom - 14]];
        return { open: true, front: pts.every(([x, y]) => { const e = document.elementFromPoint(Math.round(x), Math.round(y)); return !!e && s.contains(e); }) };
      });
      if (r.open) { opened++; if (r.front) infront++; }
    }
    ok(opened === 7, label + ': every tap on the arrow opens the list (' + opened + ' of 7)');
    ok(infront === opened, label + ': and the list is in front of the page every time, nothing over it (' + infront + ' of ' + opened + ')');

    // Owner 2 January 2027: "when I click on dashboard, it just automatically brings out the drop down. It shouldn't
    // be so. I should only see the drop down when I click the drop down arrow. When I click on dashboard, it should
    // just open dashboard for me." So a tap on the row opens the dashboard and leaves the list shut; the arrow opens it.
    const row = await p.evaluate(() => {
      const g = document.getElementById('navDash'), h = g.querySelector('.app-nav-item');
      g.classList.remove('is-open');
      const s = document.getElementById('navDashSub');
      s.classList.remove('sub-open'); if (s.parentNode !== g) g.appendChild(s);
      document.querySelector('#appView .app-nav-item[data-view="sessions"]').click();
      return true;
    });
    await p.waitForTimeout(400);
    const rowAt = await p.evaluate(() => { const r = document.getElementById('navDash').querySelector('.app-nav-item').getBoundingClientRect(); return { x: Math.round(r.left + 30), y: Math.round(r.top + r.height / 2) }; });
    await p.touchscreen.tap(rowAt.x, rowAt.y);
    await p.waitForTimeout(380);
    const byRow = await p.evaluate(() => {
      const g = document.getElementById('navDash'), s = document.getElementById('navDashSub');
      const v = document.querySelector('#appView .app-view[data-view="metrics"]');
      return { open: g.classList.contains('is-open'), h: Math.round(s.getBoundingClientRect().height), dash: !!v && !v.hidden };
    });
    ok(!byRow.open && byRow.h < 4, label + ': a tap on the Dashboard row leaves the list shut (' + byRow.h + ' px)');
    ok(byRow.dash, label + ': and opens the dashboard itself');

    // The arrow opens it, in front of the page and where the menu ends.
    await p.evaluate(() => document.getElementById('navDash').querySelector('.nav-ar').click());
    await p.waitForTimeout(380);
    const byAr = await p.evaluate(() => {
      const g = document.getElementById('navDash'), s = document.getElementById('navDashSub');
      const nav = document.querySelector('.app-nav'), b = s.getBoundingClientRect();
      const app = s.closest('.app');
      return { open: g.classList.contains('is-open'), h: Math.round(b.height),
        out: !!app && !nav.contains(s), flag: s.classList.contains('sub-open'),
        gap: Math.round(b.top - nav.getBoundingClientRect().bottom),
        front: (() => { const e = document.elementFromPoint(Math.round(b.left + b.width / 2), Math.round(b.top + 20)); return !!e && s.contains(e); })() };
    });
    ok(byAr.open && byAr.h > 80, label + ': the arrow opens the list (' + byAr.h + ' px tall)');
    ok(byAr.out && byAr.flag, label + ': and the open list is lifted out of the scrolling strip it lives in');
    ok(Math.abs(byAr.gap) <= 2, label + ': it hangs exactly where the menu ends (' + byAr.gap + ' px)');
    ok(byAr.front, label + ': with nothing drawn over it');

    // The arrow is how it closes.
    await p.evaluate(() => document.getElementById('navDash').querySelector('.nav-ar').click());
    await p.waitForTimeout(320);
    const shut = await p.evaluate(() => {
      const s = document.getElementById('navDashSub'), g = document.getElementById('navDash');
      return { open: g.classList.contains('is-open'), inNav: g.contains(s), h: Math.round(s.getBoundingClientRect().height) };
    });
    ok(!shut.open && shut.h < 4, label + ': the arrow closes it again (' + shut.h + ' px)');
    ok(shut.inNav, label + ': and it goes back where it came from');

    // The real complaint: a card in the client area must not cover it.
    const over = await p.evaluate(() => {
      const g = document.getElementById('navDash'), s = document.getElementById('navDashSub');
      if (!g.classList.contains('is-open')) g.querySelector('.nav-ar').click();
      const probe = document.createElement('div');
      probe.style.cssText = 'position:absolute;left:0;right:0;top:' + (scrollY + 180) + 'px;height:420px;z-index:40;background:#f00';
      (document.querySelector('.app-main') || document.body).appendChild(probe);
      const b = s.getBoundingClientRect();
      const e = document.elementFromPoint(Math.round(b.left + b.width / 2), Math.round(b.top + 20));
      const front = !!e && s.contains(e); probe.remove(); return front;
    });
    ok(over, label + ': a card in the client area cannot be drawn over the open list');

    // Tapping a choice must still take them there, and close the list behind them.
    await p.evaluate(() => { const g = document.getElementById('navDash'); if (!g.classList.contains('is-open')) g.querySelector('.nav-ar').click(); });
    await p.waitForTimeout(300);
    const went = await p.evaluate(async () => {
      const s = document.getElementById('navDashSub');
      const item = s.querySelector('.app-nav-item[data-view="accounts"]'); if (!item) return { none: true };
      item.click(); await new Promise(r => setTimeout(r, 700));
      const v = document.querySelector('.app-view:not([hidden])');
      return { view: v ? v.getAttribute('data-view') : '', open: document.getElementById('navDash').classList.contains('is-open') };
    });
    ok(went.view === 'accounts', label + ': choosing from the list takes them to that page (' + went.view + ')');
    ok(!went.open, label + ': and the list closes behind them');

    // With the list closed the nav must give the page back: a tap on a card below it is the card's.
    const back = await p.evaluate(() => {
      const nav = document.querySelector('.app-nav');
      if (!nav) return { none: true };
      const lifted = nav.classList.contains('nav-up');
      const r = nav.getBoundingClientRect();
      const e = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.bottom + 40));
      return { lifted, inNav: !!e && nav.contains(e), tag: e ? (e.className || e.tagName) : '' };
    });
    ok(!back.lifted, label + ': the nav drops back down once the list is closed');
    ok(!back.inNav, label + ': so what is under the nav takes its own taps (' + String(back.tag).slice(0, 40) + ')');
    ok(!errs.length, label + ': no script errors ' + (errs[0] || ''));
    await p.close();
  }
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'PHONE NAV OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
