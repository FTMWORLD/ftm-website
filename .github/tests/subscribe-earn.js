// Subscribe and earn (owner 14 December 2026): "every of our social media page ... just like when you want to
// watch Netflix, those first initial pictures you see, and then you see things written about the movie. So
// anybody can go there, subscribe, share and like. When those accounts get monetized and can pay, we'll pay it
// back to every FTM customer ... when they subscribe, it helps us track the FTM account and pay them."
// Also the same day: Auto Trading, Investment, FTM shares, FTM affiliates, FTM prop, FTM staff and Subscribe
// and earn are written in GOLD in the menu.
// Run: node .github/tests/subscribe-earn.js [baseUrl]
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const fs = require('fs');
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const idx = fs.readFileSync(__dirname + '/../../index.html', 'utf8');
const app = fs.readFileSync(__dirname + '/../../ftm-app.js', 'utf8');
const earn = fs.readFileSync(__dirname + '/../../api/v1/customer/earn.js', 'utf8');

ok(/data-view="earn"/.test(idx), 'the menu has Subscribe and earn');
ok(/earn:\s*\{t:'Subscribe and earn'/.test(app), 'the page has its own title and line');
ok(/verifyCustomer/.test(earn) && /r\.email === email/.test(earn), 'a member can only ever read their own follows');
ok(!/follows\.push[\s\S]{0,200}\)\s*;\s*\n\s*\}\s*\n\s*return/.test(earn) || /some\(r => r\.email === email && r\.network === network\)/.test(earn), 'following twice is noted once');

const GOLD = /#D4AF37|#E3B62F/;
(async () => {
  const b = await pw.chromium.launch();
  const page = async (w, h) => {
    const c = await b.newContext({ viewport: { width: w, height: h } });
    const p = await c.newPage();
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    await p.route('**/api/v1/customer/earn*', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, follows: [] }) }));
    await p.goto(BASE + '/?preview=split', { waitUntil: 'load' });
    await p.waitForTimeout(1200);
    await p.evaluate(() => FTM.loadLive().then(() => FTM.openArea('auto'))).catch(() => {});
    await p.waitForTimeout(2500);
    await p.evaluate(() => { const a = document.getElementById('appView'); if (a) { a.hidden = false; a.style.display = ''; } });
    await p.waitForTimeout(600);
    return { c, p };
  };
  const gold = async (p, sel) => p.evaluate(s => {
    const e = document.querySelector(s); if (!e) return 'missing';
    return getComputedStyle(e).color;
  }, sel);
  const isGold = v => /rgb\(\s*(212,\s*175,\s*55|227,\s*182,\s*47)\s*\)/.test(v);

  for (const [w, h, name] of [[1440, 900, 'laptop'], [390, 844, 'phone']]) {
    const { c, p } = await page(w, h);
    const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 80)));
    // gold menu
    for (const [sel, label] of [['.app-nav-item.nav-shares>span', 'FTM shares'], ['.app-nav-item.nav-aff>span', 'FTM affiliates'],
      ['.app-nav-item.nav-prop>span', 'FTM prop'], ['.app-nav-item.nav-earn>span', 'Subscribe and earn']]) {
      const v = await gold(p, '#appView ' + sel);
      ok(isGold(v), name + ': ' + label + ' is written in gold (' + v + ')');
    }
    const sw = await p.evaluate(() => [...document.querySelectorAll('#appView .prod-switch button')].map(b => getComputedStyle(b).color));
    ok(sw.length >= 2 && sw.every(v => /rgb\(\s*(212,\s*175,\s*55|227,\s*182,\s*47)\s*\)/.test(v)), name + ': Auto Trading and Investment are gold (' + sw.join(' ') + ')');

    // the page itself
    await p.evaluate(() => { const n = document.querySelector('.app-nav-item[data-view="earn"]'); if (n) { n.scrollIntoView(); n.click(); } });
    await p.waitForTimeout(900);
    const v = await p.evaluate(() => {
      const V = document.getElementById('earnView'), W = document.documentElement.clientWidth;
      const cards = [...V.querySelectorAll('.ea-card')];
      const over = cards.filter(e => { const r = e.getBoundingClientRect(); return r.right > W + 1 || r.left < -1; }).length;
      return { n: cards.length, nets: cards.map(e => e.dataset.net),
        posters: cards.filter(e => e.querySelector('.ea-post svg')).length,
        words: cards.filter(e => (e.querySelector('.ea-body p') || {}).textContent).length,
        follow: cards.filter(e => e.querySelector('[data-go]')).length,
        share: cards.filter(e => e.querySelector('[data-share]')).length,
        links: cards.map(e => (e.querySelector('[data-go]') || {}).href || ''),
        text: V.textContent || '', over, scrollW: document.documentElement.scrollWidth, docW: W,
        head: (document.getElementById('pageTitle') || {}).textContent || '' };
    });
    ok(!errs.length, name + ': no script errors' + (errs.length ? ' (' + errs[0] + ')' : ''));
    ok(v.n === 8, name + ': all eight FTM channels are on the page, FTM Community included (' + v.n + ')');
    ok(v.nets[0] === 'community', name + ': our own feed comes first (' + v.nets.join(',') + ')');
    ok(v.posters === v.n && v.words === v.n, name + ': every one has its picture and its line, like a film shelf');
    ok(v.follow === v.n && v.share === v.n, name + ': every one can be followed and shared');
    ok(v.links.filter(h => h).every(h => /^https:\/\//.test(h)), name + ': every Follow opens the real channel');
    // FTM Community is our own page, so its Follow opens the Community view instead of leaving the site.
    const comm = await p.evaluate(async () => {
      const b = document.querySelector('#earnView .ea-card[data-net="community"] [data-go]');
      if (!b) return { err: 'no button' };
      b.click(); await new Promise(r => setTimeout(r, 700));
      const on = document.querySelector('#appView .app-nav-item.is-on');
      return { tag: b.tagName, view: on ? on.dataset.view : '' };
    });
    ok(comm.tag === 'BUTTON' && comm.view === 'community', name + ': following our own feed opens the Community page (' + JSON.stringify(comm) + ')');
    ok(/money comes back to FTM members/i.test(v.text), name + ': the page says why to follow — the money comes back to FTM members');
    ok(v.over === 0 && v.scrollW <= v.docW + 1, name + ': nothing hangs off the screen');
    ok(/Subscribe and earn/i.test(v.head), name + ': the page carries its own heading (' + v.head + ')');

    /* Owner, 14 December 2026: "dashboard should have an arrow, this drop down arrow. When you drop it
       down, then you can see accounts, performance ... so that it can give space for other things below."
       Owner, 18 December 2026: "from the mobile view on the client area, the dashboard should have an arrow
       beside it ... a drop down of account, performance, calendar, sessions, okay, and charts. Leaderboard
       and community should still be on that row with FTM shares, affiliate, pro." So the group carries five
       items on both, and on a phone it starts closed to give the row its space back. */
    const nav = await p.evaluate(async () => {
      const g = document.getElementById('navDash'), sub = document.getElementById('navDashSub');
      if (!g || !sub) return { err: 'no group' };
      const kids = [...sub.querySelectorAll('.app-nav-item')].map(b => b.dataset.view);
      const all = [...document.querySelectorAll('#appView .app-nav .app-nav-item')].map(b => b.dataset.view);
      const open0 = Math.round(sub.getBoundingClientRect().height);
      const ar = g.querySelector('.nav-ar');
      let shut = null, again = null;
      if (ar && getComputedStyle(ar).display !== 'none') {
        ar.click(); await new Promise(r => setTimeout(r, 500));
        shut = Math.round(sub.getBoundingClientRect().height);
        ar.click(); await new Promise(r => setTimeout(r, 500));
        again = Math.round(sub.getBoundingClientRect().height);
      }
      return { kids, all, open0, shut, again, phone: !(ar && getComputedStyle(ar).display !== 'none') };
    });
    ok(nav.kids.join(',') === 'accounts,perf,calendar,sessions,charts', name + ': Accounts, Performance, Calendar, Sessions and Charts sit under Dashboard (' + nav.kids.join(',') + ')');
    ok(nav.all.indexOf('port') === 0 && nav.all.indexOf('cashier') === 1 && nav.all.indexOf('metrics') === 2 && nav.all.indexOf('charts') === 7 && nav.all.indexOf('board') === 8, name + ': the menu keeps its order (' + nav.all.slice(0, 9).join(',') + ')');
    ok(nav.all.length >= 12, name + ': every item is still in the menu (' + nav.all.length + ')');
    const shutH = Math.min(nav.open0, nav.shut), openH = Math.max(nav.open0, nav.shut);
    ok(nav.shut !== null && shutH <= 2 && openH > 40 && nav.again === nav.open0, name + ': the arrow closes and opens the group (' + [nav.open0, nav.shut, nav.again].join(' > ') + ')');
    if (name === 'phone') ok(nav.open0 <= 2, name + ': the group starts closed, so the row keeps its space (' + nav.open0 + ')');
    else ok(nav.open0 > 40, name + ': the group starts open on a laptop (' + nav.open0 + ')');
    await c.close();
  }
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'SUBSCRIBE AND EARN OK');
  process.exit(fails ? 1 : 0);
})();
