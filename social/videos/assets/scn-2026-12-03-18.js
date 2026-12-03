window.GAP = 0.15;
window.NOCAP = 1;
// 6 p.m. result, Thu 3 Dec 2026 (owner 3 Dec: "today we made profit... also add the floating"). Real figures, percentages only:
// last 24 hours (Wed 18:00 - Thu 18:00 Berlin) +2.34% (site's shared seg, /api/v1/community?dayresult=2026-12-03&preview=1&last24=1);
// open trades right now +3.92% of the balance, 11 trades (engine floating).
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
    const flash = Math.max(0, 1 - t / .3);
    return BG(t) + (t > .9 ? CONF(t - .9) : '') + kick(t, 'LAST 24 HOURS ON FTM', 600) + line(t, 'Wednesday 6 p.m. to Thursday 6 p.m.', 760, 58, '#dfe4ff', .1)
      + big(t, 'PROFIT.', '#5fe39b', 900, 270, .8) + `<div style="position:absolute;inset:0;background:#fff;opacity:${flash * .45}"></div>`;
  },
  result(t, d) {
    const p = cnt(t, 2.34, 1.4, 2, .2);
    return BG(t, '#1a4d6b') + (t > 1.6 ? CONF(t - 1.6) : '') + kick(t, 'CLOSED · LAST 24 HOURS', 580) + big(t, '+' + p + '%', '#5fe39b', 760, 300, 0)
      + line(t, 'Closed in profit.', 1130, 104, '#E3B62F', 1.6);
  },
  auto(t, d) {
    return BG(t, '#1d3590') + kick(t, 'FTM MACHINE', 560) + line(t, 'All trades taken', 700, 104, '#fff', .1)
      + big(t, 'AUTOMATICALLY', '#E3B62F', 840, 132, .6) + line(t, "in our customers' accounts,", 1040, 72, '#dfe4ff', 1.6)
      + line(t, 'while they live their life.', 1140, 78, '#5fe39b', 2.5);
  },
  live(t, d) {
    let bars = ''; for (let i = 0; i < 11; i++) { const a = pop(t, .9 + i * .09), h = 60 + 70 * Math.abs(sin(i * 1.7)) + 18 * sin(t * 3 + i);
      bars += `<div style="width:52px;height:${(h * a).toFixed(0)}px;border-radius:12px 12px 6px 6px;background:linear-gradient(180deg,#5fe39b,#1f9e64);opacity:${Math.min(1, a)};align-self:flex-end"></div>`; }
    const p = cnt(t, 3.92, 1.3, 2, 2.6), pulse = .5 + .5 * sin(t * 6);
    return BG(t, '#14506a') + kick(t, '● LIVE · STILL OPEN', 520)
      + `<div style="position:absolute;left:0;right:0;top:640px;display:flex;justify-content:center;gap:18px;height:200px">${bars}</div>`
      + line(t, '11 open trades', 880, 96, '#fff', .9) + big(t, '+' + p + '%', '#5fe39b', 1010, 250, 2.6)
      + line(t, 'Running in profit right now.', 1290, 70, '#E3B62F', 3.4);
  },
  proof(t, d) {
    return BG(t, '#1d3590') + line(t, 'Every trade.', 720, 136, '#fff', 0) + line(t, 'On our website.', 880, 136, '#E3B62F', .35)
      + `<div style="position:absolute;left:0;right:0;top:1110px;text-align:center;opacity:${ease((t - .8) / .3)}"><span style="display:inline-block;padding:26px 52px;border-radius:60px;background:rgba(11,22,64,.75);border:3px solid rgba(227,182,47,.6);font-size:54px;font-weight:800">ftmwealthnation.com</span></div>`;
  },
  cta(t, d) {
    const opt = (k, x, i) => { const a = ease((t - 1.2 - i * .25) / .3); return `<div style="display:flex;align-items:center;gap:22px;width:760px;margin:0 auto 20px;padding:22px 30px;border-radius:28px;background:rgba(5,10,34,.72);border:2px solid ${k === 'B' ? 'rgba(212,175,55,.9)' : 'rgba(255,255,255,.3)'};opacity:${a};transform:translateX(${(1 - a) * (k === 'B' ? 40 : -40)}px)"><b style="flex:none;width:84px;height:84px;border-radius:22px;display:grid;place-items:center;font-size:50px;background:${k === 'A' ? '#152a7a' : '#D4AF37'};color:${k === 'B' ? '#0b1640' : '#fff'}">${k}</b><span style="font-size:58px;font-weight:800;white-space:nowrap">${x}</span></div>`; };
    return BG(t) + line(t, 'All taken by FTM MACHINE.', 520, 76, '#fff', 0) + line(t, 'No emotions. Fixed rules.', 625, 72, '#E3B62F', .4)
      + `<div style="position:absolute;left:0;right:0;top:800px;text-align:center"><div style="font-size:46px;font-weight:800;letter-spacing:.06em;color:#dfe4ff;margin-bottom:22px;opacity:${ease((t - 1) / .3)}">Tomorrow at 6 p.m. you are…</div>${opt('A', 'Still watching', 0)}${opt('B', 'In with FTM', 1)}
        <div style="display:inline-block;margin-top:30px;padding:30px 64px;border-radius:70px;background:#E5323E;font-weight:900;font-size:58px;opacity:${ease((t - 1.9) / .3)};transform:scale(${1 + .04 * sin(t * 6)})">Tap the link in our bio</div></div>`;
  }
};
