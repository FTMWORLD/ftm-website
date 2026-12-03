window.GAP = 0.3;
window.NOCAP = 1;
const PICS = ["ad-ng-1/01.jpg", "ad-ng-1/03.jpg", "ad-ng-2/market.jpg", "ad-ng-1/04.jpg"];
const PH = n => '../assets/' + PICS[n - 1];
const STILL = (n, t, d, o) => IMG(PH(n), t, Object.assign({ z0: 1.03, dz: .1, d: d }, o || {})) + SHADE(.3, .88);
const TS = 'text-shadow:0 8px 34px rgba(0,0,0,.85)';
const say = (t, l1, l2, top, c2, sz) => {
  const a = ease((t - .06) / .28), b = ease((t - .34) / .28), f = sz || 74;
  return `<div style="position:absolute;left:50px;right:50px;top:${top || 1180}px;text-align:center">
    <div style="font-size:${f}px;font-weight:900;letter-spacing:-.03em;line-height:1.08;white-space:nowrap;opacity:${a};transform:translateY(${(1 - a) * 24}px);${TS}">${l1}</div>
    ${l2 ? `<div style="font-size:${f}px;font-weight:900;letter-spacing:-.03em;line-height:1.08;white-space:nowrap;color:${c2 || '#E3B62F'};margin-top:10px;opacity:${b};transform:translateY(${(1 - b) * 24}px);${TS}">${l2}</div>` : ''}</div>`;
};
const stamp = (t, x) => `<div style="position:absolute;left:0;right:0;top:420px;text-align:center;opacity:${ease((t - .1) / .3)}"><span style="display:inline-block;padding:12px 30px;border-radius:40px;background:rgba(5,10,34,.72);border:2px solid rgba(212,175,55,.75);color:#E3B62F;font-weight:800;font-size:38px;letter-spacing:.08em">${x}</span></div>`;
const SCN = {
  // Skeleton of a 3.2M-view TikTok: "Same job. Same raises. Eight years later, only one of them has a house."
  hook(t, d) { return STILL(1, t, d * 1.4) + stamp(t, 'JANUARY 2020') + say(t, 'Two friends.', 'Same job. Same salary.', 1150, '#fff'); },
  split(t, d) {
    const a = ease(t / .3), b = ease((t - .9) / .3);
    const half = (src, x, lab, o, col) => `<div style="position:absolute;left:${x}px;top:0;width:540px;height:1920px;overflow:hidden;opacity:${o}">${IMG(src, t, { z0: 1.25, dz: .06, d: d })}<div style="position:absolute;inset:0;background:rgba(5,9,31,.35)"></div>
      <div style="position:absolute;left:0;right:0;top:1130px;text-align:center;font-size:62px;font-weight:900;color:${col};${TS};line-height:1.1">${lab}</div></div>`;
    return `<div style="position:absolute;inset:0;background:#05091f"></div>` + half(PH(1), 0, 'Saved in<br>naira', a, '#fff') + half(PH(2), 540, 'Saved in<br>dollars', b, '#E3B62F') + `<div style="position:absolute;left:536px;top:0;width:8px;height:1920px;background:#E3B62F;opacity:${b}"></div>`; },
  naira(t, d) {
    const n = Math.round(cnt(t, 0, 77, 1.1));
    return STILL(3, t, d, { z0: 1.08 }) + stamp(t, 'NOVEMBER 2026') + say(t, 'The naira savings', `buy −${n}% dollars.`, 1120, '#E5323E') +
      `<div style="position:absolute;left:0;right:0;top:1400px;text-align:center;font-size:30px;font-weight:700;color:#dfe4ff;opacity:${ease((t - 1.2) / .4)}">CBN official rate, Jan 2020 → Nov 2026</div>`; },
  dollars(t, d) { return STILL(2, t, d, { z0: 1.06 }) + say(t, 'The dollar savings?', 'Still dollars.', 1180); },
  reveal(t, d) {
    const n = cnt(t, 0, 132410, 1.6), a = ease((t - .1) / .3), b = ease((t - 1.7) / .35);
    return `<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 42%,#1a3290 0%,#0b1640 55%,#05091f 100%)"></div>
      <div style="position:absolute;left:0;right:0;top:560px;text-align:center;opacity:${a}">
        <div style="font-size:40px;font-weight:800;letter-spacing:.14em;color:#dfe4ff">SAME RULES SINCE JAN 2020</div>
        <div style="font-size:46px;font-weight:800;color:#fff;margin-top:18px">tested on real market ticks</div>
        <div style="font-size:168px;font-weight:900;letter-spacing:-.04em;color:#E3B62F;margin-top:30px;line-height:1;${TS}">+${Math.round(n).toLocaleString('en-US')}%</div>
        <div style="font-size:38px;font-weight:800;color:#E3B62F;margin-top:18px;opacity:${b}">7 of 7 years in profit · FTM MACHINE</div>
        <div style="font-size:30px;font-weight:700;color:#dfe4ff;margin-top:12px;opacity:${b}">Backtest, Growth profile, Jan 2020 – Nov 2026. Not a promise.</div></div>`; },
  turn(t, d) { return STILL(4, t, d, { z0: 1.05 }) + say(t, 'Same job. Same salary.', 'Different decision.', 1180); },
  cta(t, d) {
    const opt = (k, x, i) => { const a = ease((t - .5 - i * .25) / .35); return `<div style="display:flex;align-items:center;gap:22px;width:760px;margin:0 auto 18px;padding:20px 28px;border-radius:28px;background:rgba(5,10,34,.72);border:2px solid ${k === 'B' ? 'rgba(212,175,55,.75)' : 'rgba(255,255,255,.28)'};opacity:${a};transform:translateX(${(1 - a) * (k === 'B' ? 40 : -40)}px)"><b style="flex:none;width:80px;height:80px;border-radius:22px;display:grid;place-items:center;font-size:48px;background:${k === 'A' ? '#152a7a' : '#D4AF37'};color:${k === 'B' ? '#0b1640' : '#fff'}">${k}</b><span style="font-size:52px;font-weight:800;white-space:nowrap">${x}</span></div>`; };
    return STILL(4, t + 4, 10, { z0: 1.12 }) + `<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,9,31,.2) 0%,rgba(5,9,31,.6) 42%,rgba(5,9,31,.92) 100%)"></div>
      <div style="position:absolute;left:0;right:0;top:50%;transform:translateY(-30%);text-align:center">
        <div style="font-size:34px;font-weight:800;letter-spacing:.14em;color:#E3B62F;margin-bottom:18px;opacity:${ease(t / .4)}">YOUR SAVINGS ARE IN… · TAP IN THE COMMENTS</div>
        ${opt('A', 'Naira', 0)}${opt('B', 'Dollars', 1)}
        <div style="display:inline-block;margin-top:24px;padding:26px 56px;border-radius:70px;background:#E5323E;font-weight:900;font-size:48px;opacity:${ease((t - 1.2) / .4)};transform:scale(${1 + .03 * sin(t * 5)})">Tap the link in our bio</div>
        <div style="margin-top:22px;font-weight:700;font-size:34px;color:#dfe4ff;opacity:${ease((t - 1.6) / .4)}">Send this to the friend still saving in naira</div></div>`;
  }
};
const cnt = (t, from, to, dur) => from + (to - from) * ease(Math.min(1, Math.max(0, t / dur)));
