// Paid traffic is measured, not guessed (13 December 2026, the first TikTok campaign).
// A person who taps a paid ad has never seen FTM. Opening the sign-up sheet over the whole homepage the
// moment they land may be the fastest route to an account, or it may be a wall in front of a stranger.
// Nobody knows, so the campaign itself answers it: a paid link (?start=ads, ?start=ttads, ?start=fbads)
// splits the visitor into two arms, recorded as their own rows in the staff console.
//   _a  the sign-up sheet opens at once, as it always has
//   _b  the homepage is shown; they create the account from Get started
// Organic links (?start=tt, ?start=ig ...) are untouched and still open the sheet.
// The arm is kept in localStorage ftm_ab so one person always sees the same FTM.
// Run: node .github/tests/paid-traffic.js [baseUrl]
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const land = async (b, start, arm) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await c.newPage();
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
  if (arm) await p.addInitScript(a => { try { localStorage.setItem('ftm_ab', a); } catch (e) {} }, arm);
  await p.goto(BASE + '/?start=' + start, { waitUntil: 'load' });
  await p.waitForTimeout(900);
  const r = await p.evaluate(() => {
    const ao = document.getElementById('authOverlay');
    let src = null; try { src = JSON.parse(localStorage.getItem('ftm_src') || 'null'); } catch (e) {}
    return {
      sheet: !!(ao && !ao.hidden),
      src: src && src.s,
      url: location.search,
      locked: document.body.style.overflow === 'hidden',
      heroSeen: (() => { const h = document.querySelector('.hero h1'); if (!h) return false; const q = h.getBoundingClientRect(); return q.top < innerHeight && q.bottom > 0; })()
    };
  });
  await c.close();
  return r;
};

(async () => {
  const b = await pw.chromium.launch();

  const a = await land(b, 'ttads', 'a');
  ok(a.src === 'ttads_a', 'arm A is recorded as its own source (' + a.src + ')');
  ok(a.sheet, 'arm A opens the sign-up sheet at once, as paid traffic always has');

  const z = await land(b, 'ttads', 'b');
  ok(z.src === 'ttads_b', 'arm B is recorded as its own source (' + z.src + ')');
  ok(!z.sheet && !z.locked, 'arm B lands on the homepage with nothing over it');
  ok(z.heroSeen, 'arm B sees the hero: the promise and Get started, before being asked for anything');
  ok(z.url.indexOf('start=') === -1, 'arm B still gets a clean address bar');

  const t = await land(b, 'tt', null);
  ok(t.src === 'tt', 'an organic TikTok link is unchanged and carries no arm (' + t.src + ')');
  ok(t.sheet, 'an organic link still opens the sign-up sheet');

  const u = await land(b, 'ads', null);
  ok(/^ads_[ab]$/.test(u.src || ''), 'a paid link with no arm yet picks one and keeps it (' + u.src + ')');

  const f = await land(b, 'fbads', 'b');
  ok(f.src === 'fbads_b' && !f.sheet, 'the split covers every paid code, not only TikTok (' + f.src + ')');

  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'PAID TRAFFIC OK');
  process.exit(fails ? 1 : 0);
})();
