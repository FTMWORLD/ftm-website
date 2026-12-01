window.GAP = 0.25;
window.NOCAP = 1;
// November results (owner 1 Dec 2026: "every month the 9:30 post is about how the last month was"). Own animation, real figures from
// /api/v1/community?dayresult=2026-11-30&preview=1 (cal, mtd) and the month's closed trades: +5.36%, best day +10.16% (12 Nov),
// profit factor 1.18, average win 1.17x the average loss, Gold, Bitcoin and Hang Seng 50 in profit. Percentages only.
const CAL = [0,0,0,-0.12,2.27,-3.43,0,-0.48,-3.38,0.96,-0.32,10.16,-0.29,0.64,0,0.17,2.55,1.2,1.7,-0.99,0,0,-1.39,3.16,-1.83,-1.04,-1.43,0.36,-0.56,-1.88];
const BG = (t, hue) => {
  const pts = []; for (let i = 0; i <= 40; i++) { const x = i * 27, y = 1500 - i * 18 - 60 * sin(i * .55 + t * 1.6) * (1 - i / 60); pts.push(x + ',' + y.toFixed(1)); }
  const sh = (t * 40) % 80;
  let dots = ''; for (let i = 0; i < 26; i++) { const x = (i * 211) % 1080, y = (1920 - ((t * (40 + i * 7) + i * 157) % 1920)); dots += `<i style="position:absolute;left:${x}px;top:${y}px;width:${4 + i % 4}px;height:${4 + i % 4}px;border-radius:50%;background:#D4AF37;opacity:${.25 + .2 * sin(t * 3 + i)}"></i>`; }
  return `<div style="position:absolute;inset:0;background:radial-gradient(80% 55% at 50% 45%,${hue || '#1d3590'} 0%,#122a7a 35%,#0b1640 70%,#050a24 100%)"></div>
    <div style="position:absolute;inset:-80px;opacity:.08;background-image:linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px);background-size:80px 80px;transform:translateY(${sh}px)"></div>
    <svg style="position:absolute;left:0;top:0" width="1080" height="1920"><polyline points="${pts.join(' ')}" fill="none" stroke="#D4AF37" stroke-width="5" opacity=".35"/></svg>${dots}`;
};
const CONF = (tt) => {  // confetti burst from the centre, tt = seconds since the burst
  const COL = ['#E3B62F', '#5fe39b', '#E5323E', '#ffffff', '#4f7dff', '#f6d77a']; let cf = '';
  for (let i = 0; i < 90; i++) { const r = (k) => ((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1 + 1) % 1;
    const x0 = 540 + (r(1) - .5) * 300, vx = (r(2) - .5) * 1500, vy = -900 - r(3) * 900, g = 1500;
    const x = x0 + vx * tt * (1 - Math.min(.6, tt * .25)), y = 980 + vy * tt + g * tt * tt * .5, rot = r(4) * 720 * tt + r(5) * 180, w = 14 + r(6) * 14, h = 8 + r(7) * 18;
    if (y < 2100) cf += `<i style="position:absolute;left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(0)}px;height:${h.toFixed(0)}px;background:${COL[i % 6]};border-radius:${i % 3 ? 3 : 50}px;transform:rotate(${rot.toFixed(0)}deg) scaleX(${Math.cos(tt * 9 + i).toFixed(2)});opacity:.95"></i>`; }
  return `<div style="position:absolute;inset:0">${cf}</div>`;
};
const pop = (t, d) => back((t - (d || 0)) / .35);
const big = (t, txt, col, top, size, d) => { const a = pop(t, d); return `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center;font-size:${size}px;font-weight:900;letter-spacing:-.05em;line-height:1;color:${col};text-shadow:0 0 90px ${col}66,0 18px 60px rgba(0,0,0,.5);opacity:${cl(a)};transform:scale(${.6 + .4 * a})">${txt}</div>`; };
const line = (t, txt, top, size, col, d) => { const a = ease((t - (d || 0)) / .25); return `<div style="position:absolute;left:30px;right:30px;top:${top}px;text-align:center;font-size:${size}px;font-weight:900;letter-spacing:-.03em;line-height:1.08;white-space:nowrap;color:${col || '#fff'};opacity:${a};transform:translateY(${(1 - a) * 40}px);text-shadow:0 8px 30px rgba(0,0,0,.6)">${txt}</div>`; };
const kick = (t, txt, top) => { const a = ease(t / .25); return `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center;opacity:${a}"><span style="display:inline-block;padding:16px 34px;border-radius:60px;border:3px solid rgba(227,182,47,.7);background:rgba(11,22,64,.7);color:#E3B62F;font-weight:900;font-size:40px;letter-spacing:.16em">${txt}</span></div>`; };
const cnt = (t, to, dur, dp, d) => (to * ease((t - (d || 0)) / dur)).toFixed(dp);
const SCN = {
  hook(t, d) {
    const flash = Math.max(0, 1 - t / .35);
    return BG(t) + CONF(Math.max(0, t - .05)) + kick(t, 'NOVEMBER · RESULTS', 520) + line(t, 'November is done.', 680, 92, '#fff', .1) + big(t, 'PROFIT.', '#5fe39b', 820, 230, .35)
      + line(t, 'FTM MACHINE closed it up.', 1110, 70, '#E3B62F', .7) + `<div style="position:absolute;inset:0;background:#fff;opacity:${flash * .5}"></div>`;
  },
  result(t, d) {
    const p = cnt(t, 5.36, 1.7, 2, .3);  // lands with "five point three six"; confetti + applause at 2.0 s (owner 1 Dec)
    return BG(t, '#1a4d6b') + (t > 2.0 ? CONF(t - 2.0) : '') + kick(t, 'ONE MONTH', 520) + big(t, '+' + p + '%', '#5fe39b', 700, 250, 0)
      + line(t, 'FTM master account', 1000, 62, '#dfe4ff', .5) + line(t, 'In one single month.', 1090, 76, '#E3B62F', .8);
  },
  auto(t, d) {
    return BG(t, '#1d3590') + kick(t, 'FTM MACHINE', 470) + line(t, 'All trades taken', 600, 92, '#fff', .15)
      + big(t, 'AUTOMATICALLY', '#E3B62F', 720, 118, .7) + line(t, "in our customers' accounts,", 900, 64, '#dfe4ff', 1.9)
      + line(t, 'while they live their life.', 990, 70, '#5fe39b', 2.9);
  },
  best(t, d) {
    let g = ''; CAL.forEach((v, i) => { const a = ease((t - i * .04) / .2), on = i === 11, col = v > 0 ? 'rgba(95,227,155,.85)' : v < 0 ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.12)';
      g += `<div style="width:118px;height:96px;border-radius:18px;background:${on ? '#E3B62F' : col};display:grid;place-items:center;font-weight:900;font-size:${on ? 30 : 28}px;color:${on ? '#0b1640' : '#fff'};opacity:${a};transform:scale(${on ? 1 + .12 * pop(t, 1.4) : .7 + .3 * a})${on ? ';box-shadow:0 0 60px #E3B62F' : ''}">${i + 1}</div>`; });
    return BG(t) + kick(t, 'BEST DAY · 12 NOVEMBER', 430) + `<div style="position:absolute;left:105px;top:560px;width:870px;display:grid;grid-template-columns:repeat(7,118px);gap:8px">${g}</div>`
      + big(t, '+10.16%', '#E3B62F', 1060, 190, 1.3) + line(t, 'In one day.', 1260, 76, '#fff', 1.7);
  },
  pf(t, d) {
    const w = 380 * ease((t - .5) / .6), l = 380 / 1.17 * ease((t - .5) / .6);
    return BG(t, '#24307a') + kick(t, 'PROFIT FACTOR', 470) + big(t, cnt(t, 1.18, .9, 2), '#E3B62F', 600, 240, 0)
      + `<div style="position:absolute;left:190px;top:900px;width:700px">
        <div style="display:flex;align-items:center;gap:20px;margin-bottom:26px"><b style="width:220px;font-size:44px;text-align:right">Avg win</b><i style="display:block;height:64px;width:${w}px;border-radius:14px;background:#5fe39b"></i></div>
        <div style="display:flex;align-items:center;gap:20px"><b style="width:220px;font-size:44px;text-align:right">Avg loss</b><i style="display:block;height:64px;width:${l}px;border-radius:14px;background:#ff6b74"></i></div></div>`
      + line(t, 'Wins bigger than losses.', 1150, 78, '#fff', 1.2);
  },
  gold(t, d) {
    const chip = (x, i) => { const a = pop(t, .4 + i * .3); return `<div style="margin:0 auto 22px;width:660px;padding:30px 40px;border-radius:34px;background:rgba(95,227,155,.14);border:3px solid #5fe39b;font-size:60px;font-weight:900;display:flex;justify-content:space-between;align-items:center;opacity:${cl(a)};transform:scale(${.7 + .3 * a})"><span>${x}</span><span style="color:#5fe39b">▲</span></div>`; };
    return BG(t) + kick(t, 'LED BY', 470) + `<div style="position:absolute;left:0;right:0;top:600px">${chip('Gold', 0)}${chip('Bitcoin', 1)}${chip('Hang Seng 50', 2)}</div>`
      + line(t, 'No fear. No greed.', 1180, 84, '#E3B62F', 1.4) + line(t, 'Fixed rules, 24/7.', 1290, 70, '#fff', 1.7);
  },
  proof(t, d) {
    return BG(t, '#1d3590') + line(t, 'Every trade.', 560, 110, '#fff', 0) + line(t, 'On our website.', 690, 110, '#E3B62F', .3)
      + `<div style="position:absolute;left:0;right:0;top:900px;text-align:center;opacity:${ease((t - .8) / .3)}"><div style="display:inline-block;padding:34px 50px;border-radius:36px;background:rgba(11,22,64,.75);border:3px solid rgba(227,182,47,.6)"><div style="font-size:150px;font-weight:900;color:#E3B62F;line-height:1">7 / 7</div><div style="font-size:46px;font-weight:800;margin-top:10px">profitable years · backtest 2020–2026</div></div></div>`;
  },
  cta(t, d) {
    const opt = (k, x, i) => { const a = ease((t - .5 - i * .25) / .3); return `<div style="display:flex;align-items:center;gap:22px;width:760px;margin:0 auto 20px;padding:22px 30px;border-radius:28px;background:rgba(5,10,34,.72);border:2px solid ${k === 'B' ? 'rgba(212,175,55,.9)' : 'rgba(255,255,255,.3)'};opacity:${a};transform:translateX(${(1 - a) * (k === 'B' ? 40 : -40)}px)"><b style="flex:none;width:84px;height:84px;border-radius:22px;display:grid;place-items:center;font-size:50px;background:${k === 'A' ? '#152a7a' : '#D4AF37'};color:${k === 'B' ? '#0b1640' : '#fff'}">${k}</b><span style="font-size:56px;font-weight:800;white-space:nowrap">${x}</span></div>`; };
    return BG(t) + line(t, "Don't miss December.", 600, 100, '#E3B62F', 0)
      + `<div style="position:absolute;left:0;right:0;top:800px;text-align:center">${opt('A', 'Keep watching', 0)}${opt('B', 'Start with FTM today', 1)}
        <div style="display:inline-block;margin-top:30px;padding:28px 60px;border-radius:70px;background:#E5323E;font-weight:900;font-size:52px;opacity:${ease((t - 1.1) / .3)};transform:scale(${1 + .04 * sin(t * 6)})">Tap the link in our bio</div></div>`;
  }
};
