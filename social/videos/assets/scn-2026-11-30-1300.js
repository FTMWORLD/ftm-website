window.NOCAP = 1;
const PH = n => '../assets/2026-11-30-1300/2026-11-30-1300-0' + n + '.jpg';
const STILL = (n, t, d, o) => IMG(PH(n), t, Object.assign({ z0: 1.03, dz: .1, d: d }, o || {})) + SHADE(.3, .86);
const say = (t, l1, l2, top, c2) => {
  const a = ease((t - .08) / .3), b = ease((t - .38) / .3);
  return `<div style="position:absolute;left:50px;right:50px;top:${top || 1150}px;text-align:center">
    <div style="font-size:76px;font-weight:900;letter-spacing:-.03em;line-height:1.08;white-space:nowrap;opacity:${a};transform:translateY(${(1 - a) * 24}px);text-shadow:0 8px 34px rgba(0,0,0,.85)">${l1}</div>
    ${l2 ? `<div style="font-size:76px;font-weight:900;letter-spacing:-.03em;line-height:1.08;white-space:nowrap;color:${c2 || '#E3B62F'};margin-top:10px;opacity:${b};transform:translateY(${(1 - b) * 24}px);text-shadow:0 8px 34px rgba(0,0,0,.85)">${l2}</div>` : ''}</div>`;
};
const tag = (t, x, i, col) => { const a = ease((t - .15 - i * .35) / .3); const r = (i % 2 ? 1 : -1) * (6 - 4 * a);
  return `<div style="display:inline-block;margin:12px;padding:22px 34px;border-radius:22px;background:rgba(255,255,255,.95);color:#0b1640;font-size:50px;font-weight:900;opacity:${a};transform:translateY(${(1 - a) * -60}px) rotate(${r}deg);box-shadow:0 18px 40px rgba(0,0,0,.35)"><span style="color:${col || '#E5323E'}">●</span> ${x}</div>`; };
const SCN = {
  hook(t, d) { const a = ease(t / .25);
    return STILL(2, t, d * 1.5) + `<div style="position:absolute;left:0;right:0;top:1060px;text-align:center">
      <div style="display:inline-block;padding:14px 34px;border-radius:40px;background:#E5323E;font-weight:900;font-size:40px;letter-spacing:.12em;opacity:${a};transform:scale(${.9 + .1 * a})">CYBER MONDAY</div>
      <div style="margin-top:26px;font-size:80px;font-weight:900;letter-spacing:-.03em;white-space:nowrap;opacity:${ease((t - .3) / .3)};text-shadow:0 8px 34px rgba(0,0,0,.85)">Everyone is buying</div>
      <div style="font-size:80px;font-weight:900;letter-spacing:-.03em;color:#E3B62F;white-space:nowrap;opacity:${ease((t - .55) / .3)};text-shadow:0 8px 34px rgba(0,0,0,.85)">something today.</div></div>`; },
  gadget(t, d) { const g = ease((t - 1.5) / .5);
    return STILL(2, t + 2, d * 2, { z0: 1.1, f: `grayscale(${g * .8})` }) + `<div style="position:absolute;left:40px;right:40px;top:980px;text-align:center">${tag(t, 'A new phone', 0)}${tag(t, 'New shoes', 1)}${tag(t, 'One more gadget', 2)}</div>`
      + `<div style="position:absolute;left:0;right:0;top:1420px;text-align:center;font-size:74px;font-weight:900;color:#ff8a92;white-space:nowrap;opacity:${g};text-shadow:0 8px 34px rgba(0,0,0,.85)">Forgotten by January.</div>`; },
  time(t, d) { return STILL(1, t, d, { dx: -14 }) + say(t, 'This year,', 'buy back your time.', 1160); },
  machine(t, d) {
    const m = ['Gold', 'Bitcoin', 'US Tech 100', 'USD/JPY', 'Hang Seng 50'];
    const chip = (x, i) => { const a = ease((t - .6 - i * .22) / .3); return `<span style="display:inline-block;margin:8px;padding:14px 26px;border-radius:40px;background:rgba(5,10,34,.78);border:2px solid rgba(212,175,55,.65);font-size:38px;font-weight:800;opacity:${a};transform:translateY(${(1 - a) * 16}px)">${x}</span>`; };
    const ang = (t * 60) % 360;
    return STILL(1, t + 3, d * 2, { z0: 1.12 }) + `<div style="position:absolute;inset:0;background:rgba(5,9,31,.45)"></div>
      <div style="position:absolute;left:0;right:0;top:640px;text-align:center"><div style="display:inline-grid;place-items:center;width:300px;height:300px;border-radius:50%;background:conic-gradient(#E3B62F ${ang}deg,rgba(255,255,255,.1) ${ang}deg);box-shadow:0 0 60px rgba(227,182,47,.35)"><div style="width:250px;height:250px;border-radius:50%;background:#0b1640;display:grid;place-items:center;font-size:84px;font-weight:900">24/7</div></div></div>`
      + say(t, 'FTM MACHINE trades for you.', 'While you get on with life.', 1060) + `<div style="position:absolute;left:40px;right:40px;top:1300px;text-align:center">${m.map(chip).join('')}</div>`; },
  sale(t, d) { const a = ease(t / .3), n = Math.round(50 * ease(Math.min(1, t / .9)));
    return STILL(1, t + 5, d * 2, { z0: 1.15 }) + `<div style="position:absolute;inset:0;background:rgba(5,9,31,.5)"></div><div style="position:absolute;left:0;right:0;top:880px;text-align:center">
      <div style="font-size:46px;font-weight:800;letter-spacing:.1em;color:#E3B62F;opacity:${a}">EVERY PLAN · UP TO</div>
      <div style="font-size:260px;font-weight:900;letter-spacing:-.05em;line-height:1.05;color:#fff;transform:scale(${.9 + .1 * a});text-shadow:0 10px 50px rgba(0,0,0,.6)">${n}%<span style="font-size:110px;color:#E3B62F"> off</span></div>
      <div style="margin-top:10px;font-size:44px;font-weight:800;color:#dfe4ff;opacity:${ease((t - .5) / .3)}">On FTM MACHINE · until 1 January 2028</div></div>`; },
  cta(t, d) {
    const opt = (k, x, i) => { const a = ease((t - .5 - i * .25) / .35); return `<div style="display:flex;align-items:center;gap:22px;width:780px;margin:0 auto 18px;padding:20px 28px;border-radius:28px;background:rgba(5,10,34,.72);border:2px solid ${k === 'B' ? 'rgba(212,175,55,.75)' : 'rgba(255,255,255,.28)'};opacity:${a};transform:translateX(${(1 - a) * (k === 'B' ? 40 : -40)}px)"><b style="flex:none;width:80px;height:80px;border-radius:22px;display:grid;place-items:center;font-size:48px;background:${k === 'A' ? '#152a7a' : '#D4AF37'};color:${k === 'B' ? '#0b1640' : '#fff'}">${k}</b><span style="font-size:52px;font-weight:800;white-space:nowrap">${x}</span></div>`; };
    return STILL(2, t + 4, 10, { z0: 1.12 }) + `<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,9,31,.2) 0%,rgba(5,9,31,.6) 42%,rgba(5,9,31,.92) 100%)"></div>
      <div style="position:absolute;left:0;right:0;top:50%;transform:translateY(-30%);text-align:center">
        <div style="font-size:34px;font-weight:800;letter-spacing:.14em;color:#E3B62F;margin-bottom:18px;opacity:${ease(t / .4)}">YOUR CYBER MONDAY BUY?</div>
        ${opt('A', 'Another gadget', 0)}${opt('B', 'My time back', 1)}
        <div style="display:inline-block;margin-top:24px;padding:26px 56px;border-radius:70px;background:#E5323E;font-weight:900;font-size:48px;opacity:${ease((t - 1.2) / .4)};transform:scale(${1 + .03 * sin(t * 5)})">Tap the link in our bio</div>
        <div style="margin-top:22px;font-weight:700;font-size:34px;color:#dfe4ff;opacity:${ease((t - 1.6) / .4)}">Create your account · watch every trade</div></div>`;
  }
};
