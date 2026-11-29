window.NOCAP = 1;
const PH = n => '../assets/2026-11-30-0930/2026-11-30-0930-0' + n + '.jpg';
const STILL = (n, t, d, o) => IMG(PH(n), t, Object.assign({ z0: 1.03, dz: .1, d: d }, o || {})) + SHADE(.28, .86);
const say = (t, l1, l2, top, c2) => {
  const a = ease((t - .08) / .3), b = ease((t - .38) / .3);
  return `<div style="position:absolute;left:50px;right:50px;top:${top || 1180}px;text-align:center">
    <div style="font-size:74px;font-weight:900;letter-spacing:-.03em;line-height:1.08;white-space:nowrap;opacity:${a};transform:translateY(${(1 - a) * 24}px);text-shadow:0 8px 34px rgba(0,0,0,.85)">${l1}</div>
    ${l2 ? `<div style="font-size:74px;font-weight:900;letter-spacing:-.03em;line-height:1.08;white-space:nowrap;color:${c2 || '#E3B62F'};margin-top:10px;opacity:${b};transform:translateY(${(1 - b) * 24}px);text-shadow:0 8px 34px rgba(0,0,0,.85)">${l2}</div>` : ''}</div>`;
};
const cnt = (t, from, to, dur) => from + (to - from) * ease(Math.min(1, Math.max(0, t / dur)));
const SCN = {
  hook(t, d) { return STILL(1, t, d * 1.5) + say(t, 'Have you opened', 'your pension letter?', 1150); },
  quiet(t, d) { return STILL(2, t, d, { z0: 1.06, dz: .12 }) + say(t, 'The number at the bottom.', 'Most people go quiet.', 1180, '#ff8a92'); },
  stat(t, d) { const a = ease(t / .3);
    return STILL(3, t, d) + `<div style="position:absolute;left:0;right:0;top:1000px;text-align:center">
      <div style="font-size:230px;font-weight:900;letter-spacing:-.05em;line-height:1;color:#E3B62F;opacity:${a};transform:scale(${.9 + .1 * a});text-shadow:0 10px 50px rgba(0,0,0,.6)">${Math.round(cnt(t, 0, 35, .9))}%</div>
      <div style="margin-top:16px;font-size:56px;font-weight:900;white-space:nowrap;text-shadow:0 6px 30px rgba(0,0,0,.85);opacity:${ease((t - .3) / .3)}">think their retirement is on track.</div>
      <div style="margin-top:10px;font-size:36px;font-weight:700;color:#c9d0ee;opacity:${ease((t - .5) / .3)}">US Federal Reserve · 2025</div></div>`; },
  kids(t, d) { return STILL(4, t, d, { dx: -18 }) + say(t, 'The kids keep growing.', 'Time keeps moving.', 1200); },
  machine(t, d) {
    const chip = (x, i) => { const a = ease((t - 1 - i * .3) / .3); return `<span style="display:inline-block;margin:8px;padding:14px 28px;border-radius:40px;background:rgba(5,10,34,.74);border:2px solid rgba(212,175,55,.65);font-size:38px;font-weight:800;opacity:${a};transform:translateY(${(1 - a) * 16}px)">${x}</span>`; };
    return STILL(5, t, d) + say(t, 'FTM MACHINE trades for you.', 'Fixed rules. Day and night.', 1120) + `<div style="position:absolute;left:50px;right:50px;top:1390px;text-align:center">${chip('Your own account', 0)}${chip('Pause any time', 1)}${chip('Every trade shown', 2)}</div>`; },
  cta(t, d) {
    const opt = (k, x, i) => { const a = ease((t - .5 - i * .25) / .35); return `<div style="display:flex;align-items:center;gap:22px;width:760px;margin:0 auto 18px;padding:20px 28px;border-radius:28px;background:rgba(5,10,34,.72);border:2px solid ${k === 'B' ? 'rgba(212,175,55,.75)' : 'rgba(255,255,255,.28)'};opacity:${a};transform:translateX(${(1 - a) * (k === 'B' ? 40 : -40)}px)"><b style="flex:none;width:80px;height:80px;border-radius:22px;display:grid;place-items:center;font-size:48px;background:${k === 'A' ? '#152a7a' : '#D4AF37'};color:${k === 'B' ? '#0b1640' : '#fff'}">${k}</b><span style="font-size:52px;font-weight:800;white-space:nowrap">${x}</span></div>`; };
    return STILL(5, t + 4, 10, { z0: 1.12 }) + `<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,9,31,.2) 0%,rgba(5,9,31,.6) 42%,rgba(5,9,31,.92) 100%)"></div>
      <div style="position:absolute;left:0;right:0;top:50%;transform:translateY(-30%);text-align:center">
        <div style="font-size:34px;font-weight:800;letter-spacing:.14em;color:#E3B62F;margin-bottom:18px;opacity:${ease(t / .4)}">IN 2040 YOU'LL BE… · TAP IN THE COMMENTS</div>
        ${opt('A', 'Under 50', 0)}${opt('B', 'Over 50', 1)}
        <div style="display:inline-block;margin-top:24px;padding:26px 56px;border-radius:70px;background:#E5323E;font-weight:900;font-size:48px;opacity:${ease((t - 1.2) / .4)};transform:scale(${1 + .03 * sin(t * 5)})">Tap the link in our bio</div>
        <div style="margin-top:22px;font-weight:700;font-size:34px;color:#dfe4ff;opacity:${ease((t - 1.6) / .4)}">Create your account · watch every trade</div></div>`;
  }
};
