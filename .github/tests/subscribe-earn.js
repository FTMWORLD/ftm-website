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
    ok(v.n === 7, name + ': all seven FTM channels are on the page (' + v.n + ')');
    ok(v.posters === v.n && v.words === v.n, name + ': every one has its picture and its line, like a film shelf');
    ok(v.follow === v.n && v.share === v.n, name + ': every one can be followed and shared');
    ok(v.links.every(h => /^https:\/\//.test(h)), name + ': every Follow opens the real channel');
    ok(/money comes back to FTM members/i.test(v.text), name + ': the page says why to follow — the money comes back to FTM members');
    ok(v.over === 0 && v.scrollW <= v.docW + 1, name + ': nothing hangs off the screen');
    ok(/Subscribe and earn/i.test(v.head), name + ': the page carries its own heading (' + v.head + ')');
    await c.close();
  }
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'SUBSCRIBE AND EARN OK');
  process.exit(fails ? 1 : 0);
})();
