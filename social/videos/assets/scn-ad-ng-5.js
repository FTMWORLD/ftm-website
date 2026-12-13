window.NOCAP = 1;
window.GAP = 0.22;
const RW = '../assets/ad-ng-1/', PH = '../assets/ad-ng-2/';
const CLIP = (k, t, d, o) => { const n = 126, f = 1 + Math.min(n - 1, Math.floor(Math.max(0, t) / Math.max(1, d) * (n - 1))); return IMG(RW + k + '/f' + String(f).padStart(3, '0') + '.jpg', t, Object.assign({ z0: 1.03, dz: .07, d: d }, o || {})); };
const STILL = (f, t, d, o) => IMG((/\//.test(f) ? '' : PH) + f, t, Object.assign({ z0: 1.05, dz: .12, d: d }, o || {}));
const FLASH = t => `<div style="position:absolute;inset:0;background:#fff;opacity:${Math.max(0, .5 - t * 5)}"></div>`;
const VEIL = (a, b) => `<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(4,8,28,${a}) 0%,rgba(4,8,28,${a * .25}) 26%,rgba(4,8,28,${b * .55}) 62%,rgba(4,8,28,${b}) 100%)"></div>`;
const pop = (t, s) => { const a = back(cl((t - s) / .26)); return { o: cl((t - s) / .16), s: .72 + .28 * a, y: (1 - a) * 26 }; };
const say = (t, l1, l2, c2, top) => {
  const A = pop(t, .04), B = pop(t, .34);
  return `<div style="position:absolute;left:40px;right:40px;top:${top || 1030}px;text-align:center">
    <div style="font-size:96px;font-weight:900;letter-spacing:-.035em;line-height:1.02;white-space:nowrap;opacity:${A.o};transform:translateY(${A.y}px) scale(${A.s});text-shadow:0 10px 40px rgba(0,0,0,.9)">${l1}</div>
    ${l2 ? `<div style="font-size:96px;font-weight:900;letter-spacing:-.035em;line-height:1.02;white-space:nowrap;color:${c2 || '#E3B62F'};margin-top:10px;opacity:${B.o};transform:translateY(${B.y}px) scale(${B.s});text-shadow:0 10px 40px rgba(0,0,0,.9)">${l2}</div>` : ''}</div>`;
};
const badge = (t, s, txt, col) => `<div style="position:absolute;left:0;right:0;top:1290px;text-align:center;opacity:${ease((t - s) / .25)};transform:scale(${.9 + .1 * back(cl((t - s) / .3))})"><span style="display:inline-block;padding:16px 36px;border-radius:44px;background:rgba(5,10,34,.8);border:2.5px solid ${col || 'rgba(212,175,55,.85)'};font-size:42px;font-weight:800;white-space:nowrap">${txt}</span></div>`;
const SCN = {
  hook(t, d) {
    return CLIP('m1', t, d * 1.3, { f: 'saturate(.95) contrast(1.05)' }) + VEIL(.45, .9) + FLASH(t)
      + say(t, 'You work all day.', 'The market never sleeps.', '#E3B62F', 980);
  },
  queue(t, d) {
    return STILL('fuel.jpg', t, d, { dx: -16, f: 'saturate(.9)' }) + VEIL(.45, .9) + FLASH(t)
      + say(t, 'Traffic. Work. Family.', 'No time to invest.', '#ff8a92', 980);
  },
  night(t, d) {
    return CLIP('m3', t, d * 1.3, { f: 'saturate(.95)' }) + VEIL(.45, .9) + FLASH(t)
      + say(t, 'Nobody watches it', 'every hour.', '#ff8a92', 980);
  },
  machine(t, d) {
    const w = ease((t - .15) / .7);
    return CLIP('m2', t, d * 1.25, { f: `saturate(${.95 + .25 * w}) brightness(${1 + .08 * w})` }) + VEIL(.45, .9) + FLASH(t)
      + say(t, 'FTM MACHINE does.', 'Day and night.', '#E3B62F', 980) + badge(t, .75, 'No emotions · Fixed rules');
  },
  proof(t, d) {
    const g = cl((t - .25) / 1.1), n = Math.round(132410 * ease(g));
    return STILL(RW + '02.jpg', t, d, { dx: 12, f: 'saturate(1.02)' }) + VEIL(.5, .92) + FLASH(t)
      + `<div style="position:absolute;left:0;right:0;top:870px;text-align:center">
        <div style="font-size:48px;font-weight:800;color:#cfd7ff;letter-spacing:.01em;opacity:${ease(t / .3)}">7 years tested</div>
        <div style="font-size:150px;font-weight:900;color:#E3B62F;letter-spacing:-.045em;line-height:1;margin-top:10px;text-shadow:0 12px 44px rgba(0,0,0,.85);transform:scale(${1 + .05 * (1 - ease(g))})">+${n.toLocaleString('en-US')}%</div>
        <div style="font-size:52px;font-weight:800;margin-top:18px;opacity:${ease((t - 1.15) / .3)}">Every trade is on our website.</div></div>`;
  },
  auto(t, d) {
    return CLIP('m4', t, d * 1.25, { f: 'saturate(1.08) brightness(1.04)' }) + VEIL(.42, .9) + FLASH(t)
      + say(t, 'Taken automatically,', 'while you work or sleep.', '#E3B62F', 980);
  },
  cta(t, d) {
    const b = ease((t - .25) / .3);
    return STILL(RW + '04.jpg', t, d, { dx: -10, f: 'saturate(1.12) brightness(1.06)' })
      + `<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(4,8,28,.45) 0%,rgba(4,8,28,.3) 30%,rgba(4,8,28,.82) 70%,rgba(4,8,28,.96) 100%)"></div>` + FLASH(t)
      + `<div style="position:absolute;left:0;right:0;top:880px;text-align:center">
        <div style="font-size:92px;font-weight:900;letter-spacing:-.035em;line-height:1.04;opacity:${ease(t / .3)}">Start today.</div>
        <div style="display:inline-block;margin-top:34px;padding:28px 70px;border-radius:72px;background:#E5323E;font-weight:900;font-size:56px;opacity:${b};transform:scale(${(.9 + .1 * back(cl((t - .25) / .35))) * (1 + .03 * sin(t * 7))});box-shadow:0 20px 60px rgba(229,50,62,.45)">Learn more</div>
        <div style="margin-top:28px;font-weight:800;font-size:40px;color:#dfe4ff;opacity:${ease((t - .45) / .3)}">ftmwealthnation.com</div>
        <div style="margin-top:22px;font-weight:600;font-size:30px;line-height:1.35;color:#aab3d8;opacity:${ease((t - .2) / .3)}">Capital at risk. Trading can lose money.<br>Past results do not guarantee future results.</div></div>`;
  }
};
