// The market strip in the client area (owner 14 December 2026: "in that small blue space, I want news to be
// going ... signs of markets, profits, loss, things about markets we are trading, flowing from one end of the
// laptop to the other. Do not increase or reduce anything. Everything being at its ease").
// So the strip has to live INSIDE the navy space that is already there between the top bar and the first card:
// it takes no room of its own, and nothing above or below it moves by a single pixel. This test holds that.
// It also holds that every figure in it is one of the website's own shared figures, never a typed-in number.
// Run: node .github/tests/app-ticker.js [baseUrl]
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const fs = require('fs');
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const idx = fs.readFileSync(__dirname + '/../../index.html', 'utf8');
ok(/\.app-tick\{[^}]*position:absolute/.test(idx), 'the strip is laid over the space that is already there, so it adds no height');
ok(/\.app-tick\{[^}]*pointer-events:none/.test(idx), 'the strip never swallows a tap meant for what is under it');
ok(/prefers-reduced-motion:reduce\)\{\.app-tick-in\{animation:none/.test(idx), 'it stops moving for people who ask for less movement');
ok(/m\.seg\(from,to\)/.test(idx), 'its percentages come from the shared figure (FTM.metrics().seg), never a second formula');

(async () => {
  const b = await pw.chromium.launch();
  const look = async (w, h, name) => {
    const c = await b.newContext({ viewport: { width: w, height: h } });
    const p = await c.newPage();
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 90)));
    await p.goto(BASE + '/?preview=split', { waitUntil: 'load' });
    await p.waitForTimeout(1200);
    await p.evaluate(() => FTM.loadLive().then(() => FTM.openArea('auto'))).catch(() => {});
    await p.waitForTimeout(2500);
    await p.evaluate(() => { const a = document.getElementById('appView'); if (a) { a.hidden = false; a.style.display = ''; } });
    await p.waitForTimeout(1000);
    const v = await p.evaluate(() => {
      const r = e => { const x = e.getBoundingClientRect(); return { t: Math.round(x.top), b: Math.round(x.bottom), h: Math.round(x.height), w: Math.round(x.width) }; };
      const t = document.getElementById('appTick'), inn = document.getElementById('appTickIn');
      const bar = document.querySelector('#appView .app-bar');
      const view = document.querySelector('#appView .app-content .app-view:not([hidden])');
      const first = view ? [...view.children].find(e => e.getBoundingClientRect().height > 0) : null;
      // the same page with the strip taken out: nothing may move
      const before = first ? Math.round(first.getBoundingClientRect().top) : null;
      t.style.display = 'none';
      const after = first ? Math.round(first.getBoundingClientRect().top) : null;
      t.style.display = '';
      return { tick: r(t), inner: r(inn), items: inn.children.length, text: (inn.textContent || '').trim(),
        barBottom: Math.round(bar.getBoundingClientRect().bottom), before, after,
        docW: document.documentElement.clientWidth, scrollW: document.documentElement.scrollWidth };
    });
    ok(!errs.length, name + ': no script errors' + (errs.length ? ' (' + errs[0] + ')' : ''));
    ok(v.tick.w === v.docW, name + ': it runs from one end of the screen to the other (' + v.tick.w + ' of ' + v.docW + ')');
    ok(v.tick.h > 0 && v.tick.h <= 20, name + ': it stays inside the thin space (' + v.tick.h + 'px)');
    ok(v.tick.t === v.barBottom, name + ': it sits right under the top bar (' + v.tick.t + ' vs ' + v.barBottom + ')');
    ok(v.before === v.after, name + ': nothing below it moves — the first card is at ' + v.after + ' with or without it');
    ok(v.scrollW <= v.docW + 1, name + ': it never makes the page scroll sideways');
    ok(v.inner.t >= v.tick.t && v.inner.b <= v.tick.b + 1, name + ': the words sit inside the space, not clipped above or below');
    ok(/XAUUSD/.test(v.text) && /BTCUSD/.test(v.text), name + ': it names the markets FTM MACHINE trades');
    ok(!/\$|€/.test(v.text), name + ': no money amounts, percentages only');
    // 29 December 2026 (the owner's iPad): the strip was drawn over the white card and over the menu, white on white.
    // Its words must sit on a dark band, never on something light, and the first card must start below it.
    const band = await p.evaluate(() => {
      const t = document.getElementById('appTick'); const r = t.getBoundingClientRect(); if (r.height === 0) return null;
      const body = document.querySelector('#appView .app-body'); const ps = getComputedStyle(body, '::before');
      if (!ps || ps.content === 'none' || ps.content === 'normal') return { has: false };
      const m = (ps.backgroundColor.match(/\d+/g) || []).map(Number);
      const dark = m.length >= 3 && (m[0] + m[1] + m[2]) < 300 && (m.length < 4 || m[3] > 0.5);
      const view = document.querySelector('#appView .app-content .app-view:not([hidden])');
      const first = view ? [...view.children].find(e => e.getBoundingClientRect().height > 0) : null;
      return { has: true, dark, h: parseFloat(ps.height), w: parseFloat(ps.width), tickH: r.height, docW: document.documentElement.clientWidth,
        firstTop: first ? Math.round(first.getBoundingClientRect().top) : null, bottom: Math.round(r.bottom) };
    });
    if (band && (band.has || w > 860)) { ok(band.has && band.dark && band.h >= band.tickH && Math.abs(band.w - band.docW) <= 1, name + ': the words sit on a dark band from end to end ' + JSON.stringify(band));
      ok(band.firstTop === null || band.firstTop >= band.bottom, name + ': the first card starts below the band (' + band.firstTop + ' vs ' + band.bottom + ')'); }
    await c.close();
  };
  await look(1440, 900, 'laptop');
  await look(1024, 768, 'iPad landscape');
  await look(390, 844, 'iPhone 13');
  await look(360, 640, 'small phone');
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'APP TICKER OK');
  process.exit(fails ? 1 : 0);
})();
