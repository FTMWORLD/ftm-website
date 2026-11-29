window.NOCAP = 1;
window.GAP = 0.4;
const RW = '../assets/ad-ng-1/', PH = '../assets/ad-ng-2/';
const CLIP = (k, t, d, o) => { const n = 126, f = 1 + Math.min(n - 1, Math.floor(Math.max(0, t) / Math.max(1, d) * (n - 1))); return IMG(RW + k + '/f' + String(f).padStart(3, '0') + '.jpg', t, Object.assign({ z0: 1.02, dz: .05, d: d }, o || {})) + SHADE(.22, .8); };
const STILL = (f, t, d, o) => IMG(PH + f, t, Object.assign({ z0: 1.04, dz: .1, d: d }, o || {})) + SHADE(.22, .8);
const say = (t, l1, l2, top, c2) => {
  const a = ease((t - .05) / .35), b = ease((t - .45) / .35);
  return `<div style="position:absolute;left:50px;right:50px;top:${top || 1180}px;text-align:center">
    <div style="font-size:84px;font-weight:900;letter-spacing:-.03em;line-height:1.06;white-space:nowrap;opacity:${a};transform:translateY(${(1 - a) * 20}px);text-shadow:0 8px 34px rgba(0,0,0,.85)">${l1}</div>
    ${l2 ? `<div style="font-size:84px;font-weight:900;letter-spacing:-.03em;line-height:1.06;white-space:nowrap;color:${c2 || '#E3B62F'};margin-top:8px;opacity:${b};transform:translateY(${(1 - b) * 20}px);text-shadow:0 8px 34px rgba(0,0,0,.85)">${l2}</div>` : ''}</div>`;
};
const SCN = {
  hook(t, d) { return CLIP('m1', t, d * 1.6, { f: 'saturate(.85)' }) + say(t, 'Up at five.', 'Lagos traffic.', 1180, '#ff8a92'); },
  fuel(t, d) { return STILL('fuel.jpg', t, d, { dx: -14, f: 'saturate(.85)' }) + say(t, 'Hours in', 'fuel queues.', 1180, '#ff8a92'); },
  shop(t, d) { return STILL('market.jpg', t, d, { dx: 14, f: 'saturate(.9)' }) + say(t, 'On your feet', 'till night.', 1180, '#ff8a92'); },
  missed(t, d) { return CLIP('m2', t, d * 1.3, { f: 'saturate(.8)' }) + say(t, 'And the market moves', 'without you.', 1180, '#ff8a92'); },
  machine(t, d) { const w = ease((t - .2) / .8);
    return CLIP('m3', t, d * 1.1, { f: `saturate(${.85 + .3 * w}) brightness(${1 + .08 * w})` }) + say(t, 'Now FTM MACHINE', 'works for you.', 1150) + `<div style="position:absolute;left:0;right:0;top:1400px;text-align:center;opacity:${ease((t - .9) / .3)}"><span style="display:inline-block;padding:14px 30px;border-radius:40px;background:rgba(5,10,34,.75);border:2px solid rgba(212,175,55,.7);font-size:40px;font-weight:800">Day and night · Fixed rules</span></div>`; },
  cta(t, d) {
    return CLIP('m4', t, d * 1.2, { f: 'saturate(1.15) brightness(1.06)' }) + `<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,9,31,0) 0%,rgba(5,9,31,.35) 45%,rgba(5,9,31,.9) 100%)"></div>
      <div style="position:absolute;left:0;right:0;top:50%;transform:translateY(-12%);text-align:center">
        <div style="font-size:84px;font-weight:900;letter-spacing:-.03em;opacity:${ease(t / .35)};text-shadow:0 8px 30px rgba(0,0,0,.7)">More time</div>
        <div style="font-size:84px;font-weight:900;letter-spacing:-.03em;color:#E3B62F;margin-bottom:30px;opacity:${ease((t - .3) / .35)};text-shadow:0 8px 30px rgba(0,0,0,.7)">for family.</div>
        <div style="display:inline-block;padding:26px 64px;border-radius:70px;background:#E5323E;font-weight:900;font-size:54px;opacity:${ease((t - .7) / .3)};transform:scale(${1 + .04 * sin(t * 6)})">Learn more</div>
        <div style="margin-top:24px;font-weight:700;font-size:36px;color:#dfe4ff;opacity:${ease((t - .9) / .3)}">FTM MACHINE · ftmwealthnation.com</div>
        <div style="margin-top:16px;font-weight:600;font-size:23px;color:#aab3d8;opacity:${ease((t - 1) / .3)}">Capital at risk. Trading can lose money. Past results do not guarantee future results.</div></div>`;
  }
};
