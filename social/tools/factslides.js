/* Slides for slidevideo.py that FILL the phone screen (owner 3 Dec 2026: the 2 Dec 6 p.m. slides "were looking so tiny in the
   screen with a lot of space left"). Cause: slides were drawn on a 1680x2300 page with normal-size text, then slidevideo.py
   shrank them by half into the safe zone. These slides are drawn at the safe-zone size itself (840x1150), so nothing is shrunk,
   and every line is sized to use the full width.
   node social/tools/factslides.js '<json array of slides>' out-dir
   slide = { kicker, big, line, sub, tiles: [[figure, label], ...], cta, logo: true }  ->  out-dir/s1.jpg, s2.jpg, ... */
const fs = require('fs');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const W = 840, H = 1150;
const slides = JSON.parse(process.argv[2]), out = process.argv[3] || '.';
fs.mkdirSync(out, { recursive: true });
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const css = `*{margin:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden}
body{background:radial-gradient(closest-side at 50% 42%,#22389a,#16267a 55%,#0b1640);font-family:Inter,Arial,sans-serif;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:46px;text-align:center;padding:40px 34px}
.fit{white-space:nowrap;display:block}
.logo{display:flex;align-items:center;gap:20px;font-size:66px;font-weight:900}.logo i{width:96px;height:96px;border-radius:24px;background:#152a7a;display:grid;place-items:center;border:2px solid rgba(227,182,47,.45)}
.k{font-size:44px;font-weight:800;color:#E3B62F;letter-spacing:.06em}
.big{font-size:230px;font-weight:900;color:#E3B62F;line-height:.95;letter-spacing:-.03em;text-shadow:0 0 70px rgba(227,182,47,.35)}
.m{font-size:84px;font-weight:900;line-height:1.08;letter-spacing:-.02em}
.s{font-size:52px;font-weight:600;color:#dfe5ff;line-height:1.25}
.tiles{display:flex;flex-direction:column;gap:30px;width:100%}
.t{background:rgba(255,255,255,.08);border:3px solid rgba(227,182,47,.6);border-radius:40px;padding:34px 30px}
.t b{display:block;font-size:150px;font-weight:900;color:#E3B62F;line-height:1}.t span{display:block;font-size:50px;font-weight:700;color:#eef1ff;margin-top:10px}
.cta{background:#E5323E;border-radius:999px;padding:34px 60px;font-size:60px;font-weight:900}`;
const logo = '<div class="logo"><i><svg width="60" height="60" viewBox="0 0 24 24"><path d="M4 16l5-5 4 3 7-8" stroke="#E3B62F" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></i>FTM</div>';
const line = (cls, t) => t ? `<div class="${cls}">${String(t).split('\n').map(x => `<span class="fit">${esc(x)}</span>`).join('')}</div>` : '';
function body(s) {
  return (s.logo ? logo : '') + line('k', s.kicker) + line('big', s.big) + line('m', s.line)
    + (s.tiles ? `<div class="tiles">${s.tiles.map(([b, l]) => `<div class="t"><b class="fit">${esc(b)}</b><span class="fit">${esc(l)}</span></div>`).join('')}</div>` : '')
    + line('s', s.sub) + (s.cta ? `<div class="cta fit">${esc(s.cta)}</div>` : '');
}
(async () => {
  const b = await pw.chromium.launch();
  for (let i = 0; i < slides.length; i++) {
    const p = await b.newPage({ viewport: { width: W, height: H } });
    await p.setContent(`<style>${css}main{display:flex;flex-direction:column;align-items:center;gap:inherit;width:100%}</style><main>${body(slides[i])}</main>`);
    await p.evaluate(() => document.fonts && document.fonts.ready);
    // every line uses the width it has: too wide -> shrink to fit; the page too tall -> shrink everything a little
    await p.evaluate(({ W, H }) => {
      const max = W - 68, m = document.querySelector('main'), all = () => document.querySelectorAll('.fit,.k,.big,.m,.s,.t b,.t span,.cta,.logo');
      const sz = (e, f) => { e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * f + 'px'; };
      const fitW = () => document.querySelectorAll('.fit').forEach(e => { if (e.scrollWidth > max) sz(e, max / e.scrollWidth); });
      fitW();
      // grow everything until the words fill about 80% of the height (owner 3 Dec: no tiny text with empty space around it)
      for (let k = 0; k < 30 && m.offsetHeight < H * 0.78; k++) { all().forEach(e => sz(e, 1.05)); document.body.style.gap = (parseFloat(getComputedStyle(document.body).rowGap) * 1.05) + 'px'; fitW(); }
      for (let k = 0; k < 30 && m.offsetHeight > H - 60; k++) { all().forEach(e => sz(e, 0.95)); fitW(); }
    }, { W, H });
    await p.screenshot({ path: `${out}/s${i + 1}.jpg`, type: 'jpeg', quality: 94 });
    await p.close();
    console.log('ok ' + out + '/s' + (i + 1) + '.jpg');
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
