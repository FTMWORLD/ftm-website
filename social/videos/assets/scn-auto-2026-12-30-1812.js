window.GAP = 0.15;
window.NOCAP = 1;
// The worst year was still a profit year. | social/plan/trust-facts.json f53; perf-data.js SA['1000000'].g2.yearly (All in one, $1,000,000 account, Growth): 2020 +60.51, 2021 +40.00, 2022 +62.32, 2023 +49.58, 2024 +38.61, 2025 +56.87, 2026 +54.75; the lowest is 2024. Verified from the data file on 29 December 2026.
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
const pop = (t, d) => back((t - (d || 0)) / .35);
const big = (t, txt, col, top, size, d) => { const a = pop(t, d); return `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center;font-size:${size}px;font-weight:900;letter-spacing:-.05em;line-height:1;white-space:nowrap;color:${col};text-shadow:0 0 90px ${col}66,0 18px 60px rgba(0,0,0,.5);opacity:${cl(a)};transform:scale(${.6 + .4 * a})">${txt}</div>`; };
const line = (t, txt, top, size, col, d) => { const a = ease((t - (d || 0)) / .25); return `<div style="position:absolute;left:30px;right:30px;top:${top}px;text-align:center;font-size:${size}px;font-weight:900;letter-spacing:-.03em;line-height:1.08;white-space:nowrap;color:${col || '#fff'};opacity:${a};transform:translateY(${(1 - a) * 40}px);text-shadow:0 8px 30px rgba(0,0,0,.6)">${txt}</div>`; };
const kick = (t, txt, top, d) => { const a = ease((t - (d || 0)) / .25); return `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center;opacity:${a}"><span style="display:inline-block;padding:16px 34px;border-radius:60px;border:3px solid rgba(227,182,47,.7);background:rgba(11,22,64,.7);color:#E3B62F;font-weight:900;font-size:40px;letter-spacing:.16em;white-space:nowrap">${txt}</span></div>`; };
const pill = (t, txt, top, d) => { const a = ease((t - (d || 0)) / .3); return `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center;opacity:${a}"><span style="display:inline-block;padding:24px 50px;border-radius:60px;background:rgba(11,22,64,.78);border:3px solid rgba(227,182,47,.6);font-size:52px;font-weight:800;white-space:nowrap">${txt}</span></div>`; };
const cnt = (t, to, dur, dp, d, sep) => { const v = to * ease((t - (d || 0)) / dur); return sep ? Math.round(v).toLocaleString('en-US') : v.toFixed(dp); };
const bar = (t, i, lab, txt, h, w, col) => { const a = ease((t - .5 - i * .22) / .45); return `<div style="display:flex;flex-direction:column;align-items:center;gap:12px;opacity:${cl(a * 1.5)}"><div style="font-size:${Math.min(40, w * .42)}px;font-weight:900;color:${col};white-space:nowrap">${txt}</div><div style="width:${w}px;height:${(h * a).toFixed(0)}px;border-radius:14px 14px 6px 6px;background:linear-gradient(180deg,${col},${col}88)"></div><div style="font-size:34px;font-weight:800;color:#dfe4ff">${lab}</div></div>`; };
const vs = (t, top, l1, v1, c1, l2, v2, c2, rd) => { const a = ease((t - .2) / .35), b = back((t - rd) / .4);
  const box = (lab, val, col, o, s, x) => `<div style="width:440px;padding:40px 20px;border-radius:40px;background:rgba(5,10,34,.72);border:3px solid ${col};text-align:center;opacity:${cl(o)};transform:translateY(${(1 - cl(o)) * 40}px) scale(${s})"><div style="font-size:40px;font-weight:800;color:#dfe4ff;white-space:nowrap">${lab}</div><div style="font-size:${String(val).length > 7 ? 96 : 120}px;font-weight:900;color:${col};letter-spacing:-.04em;margin-top:16px;white-space:nowrap;text-shadow:0 0 60px ${col}55">${val}</div></div>`;
  return `<div style="position:absolute;left:0;right:0;top:${top}px;display:flex;justify-content:center;gap:40px">${box(l1, v1, c1, a, 1, -1)}${box(l2, v2, c2, b, .9 + .1 * cl(b), 1)}</div>`; };
const cta = (t, top, q, a, b, c, od) => {
  const opt = (k, x, i) => { const e = ease((t - od - i * .25) / .3); return `<div style="display:flex;align-items:center;gap:22px;width:780px;margin:0 auto 22px;padding:22px 30px;border-radius:28px;background:rgba(5,10,34,.72);border:2px solid ${k === 'B' ? 'rgba(212,175,55,.9)' : 'rgba(255,255,255,.3)'};opacity:${e};transform:translateX(${(1 - e) * (k === 'A' ? -40 : 40)}px)"><b style="flex:none;width:84px;height:84px;border-radius:22px;display:grid;place-items:center;font-size:50px;background:${k === 'B' ? '#D4AF37' : '#152a7a'};color:${k === 'B' ? '#0b1640' : '#fff'}">${k}</b><span style="font-size:${x.length > 18 ? 50 : 58}px;font-weight:800;white-space:nowrap">${x}</span></div>`; };
  return `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center"><div style="font-size:${q.length > 30 ? 40 : 46}px;font-weight:800;letter-spacing:.04em;color:#dfe4ff;margin-bottom:24px;white-space:nowrap;opacity:${ease((t - od + .2) / .3)}">${q}</div>${opt('A', a, 0)}${opt('B', b, 1)}${c ? opt('C', c, 2) : ''}
    <div style="display:inline-block;margin-top:26px;padding:30px 64px;border-radius:70px;background:#E5323E;font-weight:900;font-size:58px;white-space:nowrap;opacity:${ease((t - od - .8) / .3)};transform:scale(${1 + .04 * sin(t * 6)})">Tap the link in our bio</div></div>`; };
const SCN = {
  hook(t, d) { return BG(t,"#14506a") + kick(t,"EVERYONE SHOWS",789,0) + line(t,"their best year.",919,92,"#fff",0.7) + `<div style="position:absolute;inset:0;background:#fff;opacity:${Math.max(0,1-t/.3)*.45}"></div>`; },
  ask(t, d) { return BG(t,"#0B1440") + line(t,"Here is",792,70,"#dfe4ff",0) + line(t,"our worst one.",903,104,"#E3B62F",0.5); },
  figure(t, d) { return BG(t,"#152a7a") + (t>1.5?CONF(t-1.5):"") + pill(t,"2024, the lowest of seven years",720,0) + big(t,"+"+cnt(t,38.61,1.6,2,0.3,false)+"%","#E3B62F",864,226,0.3); },
  account(t, d) { return BG(t,"#123f6b") + line(t,"Seven years. None in loss.",633,72,"#fff",0) + `<div style="position:absolute;left:0;right:0;top:746px;height:430px;display:flex;justify-content:center;align-items:flex-end;gap:18px">${bar(t,0,"2020","+60%",321,110,"#5fe39b")+bar(t,1,"2021","+40%",223,110,"#5fe39b")+bar(t,2,"2022","+62%",330,110,"#5fe39b")+bar(t,3,"2023","+50%",269,110,"#5fe39b")+bar(t,4,"2024","+39%",216,110,"#5fe39b")+bar(t,5,"2025","+57%",304,110,"#5fe39b")+bar(t,6,"2026","+55%",294,110,"#5fe39b")}</div>`; },
  rules(t, d) { return BG(t,"#14506a") + kick(t,"SAME FIXED RULES",798,0) + line(t,"worst year or best.",928,76,"#dfe4ff",0.8); },
  auto(t, d) { return BG(t,"#123f6b") + line(t,"Taken automatically",810,76,"#fff",0) + line(t,"while they live their life",927,66,"#dfe4ff",0.7); },
  open(t, d) { return BG(t,"#0B1440") + line(t,"Every trade is",796,84,"#fff",0) + line(t,"on our website",922,84,"#E3B62F",0.6); },
  cta(t, d) { return BG(t,"#0B1440") + line(t,"Tap the link in our bio",505,80,"#fff",0) + cta(t,627,"What was your worst year in the market?","A loss","A small profit","I was not in it",1.0); }
};
