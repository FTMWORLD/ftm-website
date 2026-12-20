window.GAP = 0.25;
window.NOCAP = 1;
// Trial reel re-cut of the November results (owner 20 Dec 2026: "Re-cut it first"). A past video that goes out again as a
// trial reel is re-cut, never re-uploaded: a new opening on a real person, a tighter run and a new closing vote. Same real
// figures as scn-2026-12-01-nov.js (/api/v1/community?dayresult=2026-11-30&preview=1): +5.36% the month, best day +10.16%
// on 12 November, Gold, Bitcoin and Hang Seng 50 in profit, backtest 7 of 7 years. Percentages only.
const CAL = [0,0,0,-0.12,2.27,-3.43,0,-0.48,-3.38,0.96,-0.32,10.16,-0.29,0.64,0,0.17,2.55,1.2,1.7,-0.99,0,0,-1.39,3.16,-1.83,-1.04,-1.43,0.36,-0.56,-1.88];
const BG = (t, hue) => {
  const pts = []; for (let i = 0; i <= 40; i++) { const x = i * 27, y = 1500 - i * 18 - 60 * sin(i * .55 + t * 1.6) * (1 - i / 60); pts.push(x + ',' + y.toFixed(1)); }
  const sh = (t * 40) % 80;
  let dots = ''; for (let i = 0; i < 26; i++) { const x = (i * 211) % 1080, y = (1920 - ((t * (40 + i * 7) + i * 157) % 1920)); dots += `<i style="position:absolute;left:${x}px;top:${y}px;width:${4 + i % 4}px;height:${4 + i % 4}px;border-radius:50%;background:#D4AF37;opacity:${.25 + .2 * sin(t * 3 + i)}"></i>`; }
  return `<div style="position:absolute;inset:0;background:radial-gradient(80% 55% at 50% 45%,${hue || '#1d3590'} 0%,#122a7a 35%,#0b1640 70%,#050a24 100%)"></div>
    <div style="position:absolute;inset:-80px;opacity:.08;background-image:linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px);background-size:80px 80px;transform:translateY(${sh}px)"></div>
    <svg style="position:absolute;left:0;top:0" width="1080" height="1920"><polyline points="${pts.join(' ')}" fill="none" stroke="#D4AF37" stroke-width="5" opacity=".35"/></svg>${dots}`;
};
const CONF = (tt) => {
  const COL = ['#E3B62F', '#5fe39b', '#E5323E', '#ffffff', '#4f7dff', '#f6d77a']; let cf = '';
  for (let i = 0; i < 90; i++) { const r = (k) => ((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1 + 1) % 1;
    const x0 = 540 + (r(1) - .5) * 300, vx = (r(2) - .5) * 1500, vy = -900 - r(3) * 900, g = 1500;
    const x = x0 + vx * tt * (1 - Math.min(.6, tt * .25)), y = 980 + vy * tt + g * tt * tt * .5, rot = r(4) * 720 * tt + r(5) * 180, w = 14 + r(6) * 14, h = 8 + r(7) * 18;
    if (y < 2100) cf += `<i style="position:absolute;left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(0)}px;height:${h.toFixed(0)}px;background:${COL[i % 6]};border-radius:${i % 3 ? 3 : 50}px;transform:rotate(${rot.toFixed(0)}deg) scaleX(${Math.cos(tt * 9 + i).toFixed(2)});opacity:.95"></i>`; }
  return `<div style="position:absolute;inset:0">${cf}</div>`;
};
const PHOTO = (src, t, d) => IMG('../assets/' + src, t, { z0: 1.05, dz: .11, d: d || 6 }) + SHADE(.42, .94) +
  `<div style="position:absolute;inset:0;background:rgba(5,9,31,.34)"></div>`;
const pop = (t, d) => back((t - (d || 0)) / .35);
const big = (t, txt, col, top, size, d) => { const a = pop(t, d); return `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center;font-size:${size}px;font-weight:900;letter-spacing:-.05em;line-height:1;color:${col};text-shadow:0 0 90px ${col}66,0 18px 60px rgba(0,0,0,.5);opacity:${cl(a)};transform:scale(${.6 + .4 * a})">${txt}</div>`; };
const line = (t, txt, top, size, col, d) => { const a = ease((t - (d || 0)) / .25); return `<div style="position:absolute;left:30px;right:30px;top:${top}px;text-align:center;font-size:${size}px;font-weight:900;letter-spacing:-.03em;line-height:1.08;white-space:nowrap;color:${col || '#fff'};opacity:${a};transform:translateY(${(1 - a) * 40}px);text-shadow:0 8px 30px rgba(0,0,0,.6)">${txt}</div>`; };
const kick = (t, txt, top) => { const a = ease(t / .25); return `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center;opacity:${a}"><span style="display:inline-block;padding:16px 34px;border-radius:60px;border:3px solid rgba(227,182,47,.7);background:rgba(11,22,64,.7);color:#E3B62F;font-weight:900;font-size:40px;letter-spacing:.16em">${txt}</span></div>`; };
const cnt = (t, to, dur, dp, d) => (to * ease((t - (d || 0)) / dur)).toFixed(dp);
const footer = (t, txt, top, d) => { const a = ease((t - (d || 0)) / .3); return `<div style="position:absolute;left:60px;right:60px;top:${top}px;text-align:center;opacity:${a};transform:translateY(${(1 - a) * 26}px)"><span style="display:inline-block;padding:20px 42px;border-radius:28px;background:rgba(5,10,34,.6);border:2px solid rgba(227,182,47,.45);color:#E3B62F;font-weight:800;font-size:54px;letter-spacing:-.01em">${txt}</span></div>`; };
const SCN = {
  hook(t, d) {
    return PHOTO('2026-11-23/letter-02.jpg', t, 4) + line(t, 'What did your money do?', 1020, 82, '#fff', .15)
      + line(t, 'Last month.', 1160, 100, '#E3B62F', .75);
  },
  result(t, d) {
    const p = cnt(t, 5.36, 1.7, 2, .3);
    return BG(t, '#1a4d6b') + (t > 2.0 ? CONF(t - 2.0) : '') + kick(t, 'FTM MACHINE', 440) + big(t, '+' + p + '%', '#5fe39b', 620, 300, 0)
      + line(t, 'In one single month.', 1010, 92, '#E3B62F', .8) + footer(t, 'November 2026', 1250, 1.3);
  },
  auto(t, d) {
    return BG(t, '#1d3590') + kick(t, 'FTM MACHINE', 420) + line(t, 'All trades taken', 560, 96, '#fff', .15)
      + big(t, 'AUTOMATICALLY', '#E3B62F', 690, 128, .7) + line(t, "in our customers' accounts,", 880, 68, '#dfe4ff', 1.9)
      + line(t, 'while they live their life.', 980, 76, '#5fe39b', 2.9) + footer(t, 'No emotions. Fixed rules.', 1250, 3.5);
  },
  best(t, d) {
    let g = ''; CAL.forEach((v, i) => { const a = ease((t - i * .03) / .18), on = i === 11, col = v > 0 ? 'rgba(95,227,155,.85)' : v < 0 ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.12)';
      g += `<div style="width:118px;height:96px;border-radius:18px;background:${on ? '#E3B62F' : col};display:grid;place-items:center;font-weight:900;font-size:${on ? 30 : 28}px;color:${on ? '#0b1640' : '#fff'};opacity:${a};transform:scale(${on ? 1 + .12 * pop(t, 1.1) : .7 + .3 * a})${on ? ';box-shadow:0 0 60px #E3B62F' : ''}">${i + 1}</div>`; });
    return BG(t) + kick(t, 'BEST DAY \u00b7 12 NOVEMBER', 400) + `<div style="position:absolute;left:105px;top:540px;width:870px;display:grid;grid-template-columns:repeat(7,118px);gap:8px">${g}</div>`
      + big(t, '+10.16%', '#E3B62F', 1080, 215, 1.0) + line(t, 'In one day.', 1310, 82, '#fff', 1.4);
  },
  gold(t, d) {
    const chip = (x, i) => { const a = pop(t, .3 + i * .28); return `<div style="margin:0 auto 26px;width:680px;padding:34px 44px;border-radius:34px;background:rgba(95,227,155,.14);border:3px solid #5fe39b;font-size:64px;font-weight:900;display:flex;justify-content:space-between;align-items:center;opacity:${cl(a)};transform:scale(${.7 + .3 * a})"><span>${x}</span><span style="color:#5fe39b">\u25b2</span></div>`; };
    return BG(t) + kick(t, 'ALL IN PROFIT', 420) + `<div style="position:absolute;left:0;right:0;top:570px">${chip('Gold', 0)}${chip('Bitcoin', 1)}${chip('Hang Seng 50', 2)}</div>`
      + line(t, 'No fear. No greed.', 1130, 92, '#E3B62F', 1.2) + footer(t, 'Around the clock.', 1300, 2.2);
  },
  proof(t, d) {
    return BG(t, '#1d3590') + line(t, 'Every trade.', 480, 118, '#fff', 0) + line(t, 'On our website.', 620, 118, '#E3B62F', .3)
      + `<div style="position:absolute;left:0;right:0;top:880px;text-align:center;opacity:${ease((t - .8) / .3)}"><div style="display:inline-block;padding:40px 58px;border-radius:40px;background:rgba(11,22,64,.75);border:3px solid rgba(227,182,47,.6)"><div style="font-size:190px;font-weight:900;color:#E3B62F;line-height:1">7 / 7</div><div style="font-size:50px;font-weight:800;margin-top:14px">profitable years \u00b7 backtest 2020\u20132026</div></div></div>`;
  },
  cta(t, d) {
    const opt = (k, x, i) => { const a = ease((t - .5 - i * .25) / .3); return `<div style="display:flex;align-items:center;gap:22px;width:760px;margin:0 auto 22px;padding:24px 32px;border-radius:28px;background:rgba(5,10,34,.78);border:2px solid ${k === 'B' ? 'rgba(212,175,55,.9)' : 'rgba(255,255,255,.3)'};opacity:${a};transform:translateX(${(1 - a) * (k === 'B' ? 40 : -40)}px)"><b style="flex:none;width:88px;height:88px;border-radius:22px;display:grid;place-items:center;font-size:52px;background:${k === 'A' ? '#152a7a' : '#D4AF37'};color:${k === 'B' ? '#0b1640' : '#fff'}">${k}</b><span style="font-size:58px;font-weight:800;white-space:nowrap">${x}</span></div>`; };
    return PHOTO('2026-11-23/letter-05.jpg', t, 6) + line(t, 'Working while you sleep?', 580, 90, '#E3B62F', 0)
      + `<div style="position:absolute;left:0;right:0;top:810px;text-align:center">${opt('A', 'Yes, show me', 0)}${opt('B', "I'll do it myself", 1)}
        <div style="display:inline-block;margin-top:34px;padding:30px 64px;border-radius:70px;background:#E5323E;font-weight:900;font-size:54px;opacity:${ease((t - 1.1) / .3)};transform:scale(${1 + .04 * sin(t * 6)})">Tap the link in our bio</div></div>`;
  }
};
