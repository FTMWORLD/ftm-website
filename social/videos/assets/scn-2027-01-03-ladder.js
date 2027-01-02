window.GAP = 0.15;
window.NOCAP = 1;
// The FTM Ladder (owner 2 January 2027): "what is the minimum to trade in FTM?" answered as a ladder: FTM Prop under 2,000 euros,
// your own trading account or FTM Investment from about 2,000 / 1,000, FTM shares, and the affiliate rail all the way up.
// Built in landscape for YouTube (LAND=1, 1920x1080) and in portrait for Reels and Shorts (the same scenes, laid out for 1080x1920).
// The people clips are the animated scenes of 26-27 November 2026 (social/videos/assets/2026-11-26-0930s, 2026-11-27-0930s,
// 2026-11-27-1300s, ad-ng-1), taken apart into 25 fps frames with
//   ffmpeg -i <clip>.mp4 -vf fps=25,scale=720:1280 -q:v 3 <CLIPDIR>/<key>/f%03d.jpg   (keys S_a..S_e, N_1 N_2 N_4 N_6, H_1 H_3 H_5 H_6, M_2 M_3 M_4)
const RW = window.CLIPDIR || '/tmp/claude-0/-home-user-ftm-website/bf2cab86-488a-5b85-ae97-884fa7cab310/scratchpad/clips/';
const L = location.hash === '#land';
const LW = L ? 1920 : 1080, LH = L ? 1080 : 1920;
if (L) { [document.documentElement, document.body].forEach(e => { e.style.width = '1920px'; e.style.height = '1080px'; }); document.querySelector('.brand').style.top = '30px'; document.getElementById('stage').style.setProperty('--safe-scale', '1'); }
const fr = (t, d) => 1 + Math.min(125, Math.floor(Math.max(0, t) / Math.max(1, d) * 125));
const CLIPSRC = (k, t, d) => RW + k + '/f' + String(fr(t, d)).padStart(3, '0') + '.jpg';
// a person: full-bleed in portrait; a tall card on the left of the screen in landscape
const PERSON = (k, t, d, side) => {
  if (!L) return IMG(CLIPSRC(k, t, d), t, { z0: 1.02, dz: .05, d: d }) + SHADE(.3, .9);
  const a = ease(t / .4), x = side === 'r' ? 1304 : 110;
  return `<div style="position:absolute;inset:0"><div style="position:absolute;left:${x}px;top:90px;width:506px;height:900px;border-radius:44px;overflow:hidden;border:3px solid rgba(227,182,47,.4);box-shadow:0 40px 120px rgba(0,0,0,.65);opacity:${a};transform:translateY(${(1 - a) * 30}px)"><img src="${CLIPSRC(k, t, d)}" style="width:100%;height:100%;object-fit:cover;transform:scale(${1.03 + .05 * cl(t / d)})"></div></div>`;
};
const BG = (t, hue) => {
  const pts = []; for (let i = 0; i <= 48; i++) { const x = i * (LW / 40), y = LH * .8 - i * (LH / 110) - 50 * sin(i * .5 + t * 1.5) * (1 - i / 70); pts.push(x + ',' + y.toFixed(1)); }
  const sh = (t * 36) % 80; let dots = '';
  for (let i = 0; i < 30; i++) { const x = (i * 263) % LW, y = LH - ((t * (38 + i * 6) + i * 151) % LH); dots += `<i style="position:absolute;left:${x}px;top:${y}px;width:${4 + i % 4}px;height:${4 + i % 4}px;border-radius:50%;background:#D4AF37;opacity:${.22 + .2 * sin(t * 3 + i)}"></i>`; }
  return `<div style="position:absolute;inset:0;background:radial-gradient(75% 60% at 50% 45%,${hue || '#1d3590'} 0%,#122a7a 35%,#0b1640 70%,#050a24 100%)"></div>
    <div style="position:absolute;inset:-80px;opacity:.08;background-image:linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px);background-size:80px 80px;transform:translateY(${sh}px)"></div>
    <svg style="position:absolute;left:0;top:0" width="${LW}" height="${LH}"><polyline points="${pts.join(' ')}" fill="none" stroke="#D4AF37" stroke-width="5" opacity=".3"/></svg><div style="position:absolute;inset:0">${dots}</div>`;
};
const CONF = (tt) => {
  const COL = ['#E3B62F', '#5fe39b', '#E5323E', '#ffffff', '#4f7dff', '#f6d77a']; let cf = '';
  for (let i = 0; i < 90; i++) { const r = (k) => ((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1 + 1) % 1;
    const x0 = LW / 2 + (r(1) - .5) * 300, vx = (r(2) - .5) * 1600, vy = -900 - r(3) * 900, g = 1500;
    const x = x0 + vx * tt * (1 - Math.min(.6, tt * .25)), y = LH * .5 + vy * tt + g * tt * tt * .5, rot = r(4) * 720 * tt + r(5) * 180, w = 14 + r(6) * 14, h = 8 + r(7) * 18;
    if (y < LH + 200) cf += `<i style="position:absolute;left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(0)}px;height:${h.toFixed(0)}px;background:${COL[i % 6]};border-radius:${i % 3 ? 3 : 50}px;transform:rotate(${rot.toFixed(0)}deg) scaleX(${Math.cos(tt * 9 + i).toFixed(2)});opacity:.95"></i>`; }
  return `<div style="position:absolute;inset:0">${cf}</div>`;
};
// text column: the whole width in portrait; the right of the person card in landscape (or the left when the card is on the right)
const COL = (side) => L ? (side === 'r' ? { l: 80, r: 1000 } : { l: 700, r: 100 }) : { l: 40, r: 40 };
const Y = (f) => Math.round(LH * f);
const line = (t, txt, yf, size, col, d, side) => { const a = ease((t - (d || 0)) / .25), c = COL(side); return `<div style="position:absolute;left:${c.l}px;right:${c.r}px;top:${Y(yf)}px;text-align:center;font-size:${size}px;font-weight:900;letter-spacing:-.03em;line-height:1.08;white-space:nowrap;color:${col || '#fff'};opacity:${a};transform:translateY(${(1 - a) * 40}px);text-shadow:0 8px 30px rgba(0,0,0,.6)">${txt}</div>`; };
const big = (t, txt, col, yf, size, d, side) => { const a = back((t - (d || 0)) / .35), c = COL(side); return `<div style="position:absolute;left:${c.l}px;right:${c.r}px;top:${Y(yf)}px;text-align:center;font-size:${size}px;font-weight:900;letter-spacing:-.05em;line-height:1;white-space:nowrap;color:${col};text-shadow:0 0 90px ${col}66,0 18px 60px rgba(0,0,0,.5);opacity:${cl(a)};transform:scale(${.6 + .4 * a})">${txt}</div>`; };
const kick = (t, txt, yf, d, side) => { const a = ease((t - (d || 0)) / .25), c = COL(side); return `<div style="position:absolute;left:${c.l}px;right:${c.r}px;top:${Y(yf)}px;text-align:center;opacity:${a}"><span style="display:inline-block;padding:14px 32px;border-radius:60px;border:3px solid rgba(227,182,47,.7);background:rgba(11,22,64,.7);color:#E3B62F;font-weight:800;font-size:34px;letter-spacing:.14em">${txt}</span></div>`; };
const cnt = (t, to, dur, d) => Math.round(to * ease((t - (d || 0)) / dur)).toLocaleString('en-US');
const row = (t, i, lab, val, col, yf, side) => { const a = ease((t - .3 - i * .5) / .4), c = COL(side); return `<div style="position:absolute;left:${c.l + 40}px;right:${c.r + 40}px;top:${Y(yf)}px;display:flex;justify-content:space-between;align-items:center;padding:24px 40px;border-radius:30px;background:rgba(5,10,34,.72);border:3px solid ${col};opacity:${cl(a)};transform:translateX(${(1 - a) * 60}px)"><span style="font-size:44px;font-weight:800;color:#dfe4ff">${lab}</span><span style="font-size:58px;font-weight:900;color:${col};letter-spacing:-.03em">${val}</span></div>`; };
const btn = (t, txt, yf, d) => { const a = ease((t - (d || 0)) / .3); return `<div style="position:absolute;left:0;right:0;top:${Y(yf)}px;text-align:center;opacity:${a}"><span style="display:inline-block;padding:28px 64px;border-radius:70px;background:#E5323E;font-weight:900;font-size:56px;white-space:nowrap;color:#fff;transform:scale(${1 + .04 * sin(t * 6)});box-shadow:0 20px 60px rgba(229,50,62,.4)">${txt}</span></div>`; };
// The ladder. lit = how many rungs are gold (0-3); who = climber position 0-3 (fraction allowed); full = draw the labels large
const RUNGS = ['FTM Prop', 'Trading · Investment', 'FTM shares'];
const ladder = (t, lit, who, o) => {
  o = o || {}; const a = ease(t / .6);
  const x0 = L ? 1400 : 110, w = L ? 380 : 360, top = L ? 120 : 420, hgt = L ? 840 : 1100;
  const ry = (i) => top + hgt - 150 - i * ((hgt - 300) / 2);
  let h = `<div style="position:absolute;left:${x0}px;top:${top}px;width:${w}px;height:${hgt}px;opacity:${a}">
    <div style="position:absolute;left:0;top:0;width:18px;height:100%;border-radius:9px;background:linear-gradient(180deg,#f6d77a,#b8901f);box-shadow:0 0 40px rgba(227,182,47,.35)"></div>
    <div style="position:absolute;right:0;top:0;width:18px;height:100%;border-radius:9px;background:linear-gradient(180deg,#f6d77a,#b8901f);box-shadow:0 0 40px rgba(227,182,47,.35)"></div>`;
  for (let i = 0; i < 3; i++) { const on = i < lit, g = ease((t - .3 - i * .25) / .3), y = ry(i) - top;
    h += `<div style="position:absolute;left:18px;right:18px;top:${y}px;height:22px;border-radius:11px;background:${on ? '#E3B62F' : 'rgba(255,255,255,.28)'};box-shadow:${on ? '0 0 50px rgba(227,182,47,.8)' : 'none'};opacity:${g};transform:scaleX(${g})"></div>`;
    const lab = `<div style="position:absolute;${L ? 'right:' + (w + 40) + 'px;text-align:right' : 'left:' + (w + 30) + 'px;text-align:left'};top:${y - 30}px;white-space:nowrap;font-size:${o.small ? 34 : 44}px;font-weight:900;color:${on ? '#E3B62F' : 'rgba(255,255,255,.55)'};opacity:${g}"><span style="display:inline-block;width:54px;height:54px;border-radius:50%;margin-right:14px;text-align:center;line-height:54px;font-size:30px;background:${on ? '#E3B62F' : 'rgba(255,255,255,.18)'};color:${on ? '#0b1640' : '#fff'}">${i + 1}</span>${RUNGS[i]}</div>`;
    h += lab; }
  if (o.rail) { const r = ease((t - 1) / .5); h += `<div style="position:absolute;left:${w + 26}px;top:${hgt * .5}px;transform:rotate(-90deg) translate(-50%,0);transform-origin:left top;white-space:nowrap;font-size:34px;font-weight:800;letter-spacing:.14em;color:#E3B62F;opacity:${r}">AFFILIATE · ALL THE WAY UP</div>`; }
  if (who != null) { const y = ry(Math.max(0, Math.min(2.0, who))) - top - 120, bob = 6 * sin(t * 4);
    h += `<div style="position:absolute;left:${w / 2 - 40}px;top:${y + bob}px;width:80px;height:130px;opacity:${ease((t - .5) / .3)}"><div style="width:48px;height:48px;border-radius:50%;background:#fff;margin:0 auto;box-shadow:0 0 30px rgba(255,255,255,.6)"></div><div style="width:64px;height:70px;border-radius:20px 20px 10px 10px;background:#E5323E;margin:8px auto 0"></div></div>`; }
  if (o.top) { const p = ease((t - 1.2) / .4); h += `<div style="position:absolute;left:50%;top:-110px;transform:translate(-50%,0) scale(${.6 + .4 * p});white-space:nowrap;font-size:40px;font-weight:900;color:#0b1640;background:#E3B62F;padding:14px 34px;border-radius:50px;opacity:${p}">${o.top}</div>`; }
  return h + '</div>';
};
const TC = L ? { l: 700, r: 100 } : { l: 40, r: 40 };
const PH = (src, t, d) => IMG(src, t, { z0: 1.04, dz: .1, d: d }) + SHADE(.45, .92);
const SCN = {
  hook(t, d) { return PERSON('S_a', t, d) + kick(t, 'PEOPLE ASK US EVERY DAY', .30, 0) + line(t, 'What is the minimum', .40, L ? 86 : 78, '#fff', .4) + line(t, 'to start with FTM?', .50, L ? 86 : 78, '#E3B62F', .8) + (t < .3 ? `<div style="position:absolute;inset:0;background:#fff;opacity:${1 - t / .3}"></div>` : ''); },
  answer(t, d) { return PERSON('N_2', t, d) + line(t, 'The honest answer,', .36, 70, '#fff', 0) + line(t, 'and a ladder from', .46, 70, '#fff', .5) + big(t, '€500 to a share of FTM', '#E3B62F', .56, L ? 78 : 68, 1.0); },
  quote(t, d) { return BG(t, '#0B1440') + `<div style="position:absolute;left:${L ? 300 : 70}px;right:${L ? 300 : 70}px;top:${Y(.30)}px;text-align:center;font-size:${L ? 64 : 60}px;font-weight:800;line-height:1.25;color:#fff;opacity:${ease(t / .4)}">“You don’t have to see the whole staircase.<br><span style="color:#E3B62F">Just take the first step.”</span></div>` + line(t, 'Martin Luther King Jr.', .64, 36, '#dfe4ff', 1.2) + (L ? '' : ''); },
  ladder(t, d) { return BG(t, '#152a7a') + ladder(t, 0, null, { center: true, rail: true }) + (L ? line(t, 'The FTM ladder', .12, 72, '#E3B62F', .3, 'r') + line(t, 'Three rungs. One rail.', .24, 52, '#fff', .9, 'r') + line(t, 'One direction: up.', .33, 52, '#fff', 1.4, 'r') : kick(t, 'THE FTM LADDER', .17, .3)); },
  truth(t, d) { return PERSON('M_3', t, d) + line(t, 'FTM MACHINE can trade', .36, 66, '#fff', 0) + line(t, 'a €500 account.', .46, 66, '#fff', .5) + line(t, 'Here is what we see.', .58, 58, '#E3B62F', 1.2); },
  follow(t, d) { return BG(t, '#0B1440') + kick(t, 'FROM ABOUT', .30, 0) + big(t, '€' + cnt(t, 2000, 1.2, .3), '#E3B62F', .40, L ? 200 : 170, .3) + line(t, 'your account follows the master', .62, 52, '#fff', 1.4) + line(t, 'trade for trade. 100%.', .70, 52, '#E3B62F', 1.9); },
  small(t, d) { return PERSON('N_4', t, d) + line(t, 'Under €2,000 it cannot', .36, 62, '#fff', 0) + line(t, 'copy every trade exactly.', .45, 62, '#fff', .5) + line(t, 'So: a structure, not a push.', .58, 56, '#E3B62F', 1.3); },
  rung1(t, d) { return BG(t, '#152a7a') + ladder(t, 1, 0, { center: true }) + (L ? line(t, 'Rung one', .18, 72, '#E3B62F', .3, 'r') + line(t, 'Under €2,000?', .30, 56, '#fff', .8, 'r') + line(t, 'Start with FTM Prop.', .39, 56, '#fff', 1.3, 'r') : kick(t, 'RUNG ONE · UNDER €2,000', .17, .3) + line(t, 'Start with FTM Prop.', .84, 58, '#E3B62F', 1.2)); },
  prop(t, d) { return BG(t, '#0B1440') + kick(t, 'FTM PROP · YOU PAY 1%', .18, 0) + row(t, 0, '€500', '50,000', '#E3B62F', .30) + row(t, 1, '€1,000', '100,000', '#E3B62F', .44) + row(t, 2, '€2,000', '200,000', '#E3B62F', .58) + line(t, 'FTM MACHINE trades the account.', .76, 44, '#dfe4ff', 1.8); },
  half(t, d) { return PERSON('S_e', t, d) + big(t, '50%', '#E3B62F', .34, L ? 190 : 160, .2) + line(t, 'of the profit is yours.', .56, 62, '#fff', .8) + line(t, '97% of challenges passed.', .67, 48, '#dfe4ff', 1.5); },
  why(t, d) { return PERSON('S_d', t, d) + line(t, 'You start with', .36, 66, '#fff', 0) + line(t, 'the capital of a firm,', .45, 66, '#E3B62F', .5) + line(t, 'not your rent.', .55, 66, '#fff', 1.0); },
  rules(t, d) { return BG(t, '#14506a') + line(t, 'Advice, not a rule.', .34, 76, '#E3B62F', 0) + line(t, 'Want a €500 account of your own?', .47, 52, '#fff', .7) + line(t, 'You can. The ladder is for', .56, 52, '#fff', 1.2) + line(t, 'whoever wants to follow it.', .64, 52, '#fff', 1.6); },
  rung2(t, d) { return BG(t, '#152a7a') + ladder(t, 2, 1, { center: true }) + (L ? line(t, 'Rung two', .18, 72, '#E3B62F', .3, 'r') + line(t, 'Your prop profits open', .30, 52, '#fff', .8, 'r') + line(t, 'your own trading account.', .39, 52, '#fff', 1.3, 'r') + line(t, 'From €2,000.', .50, 60, '#E3B62F', 1.8, 'r') : kick(t, 'RUNG TWO · FROM €2,000', .17, .3) + line(t, 'Your own trading account.', .84, 56, '#E3B62F', 1.2)); },
  own(t, d) { return PERSON('N_6', t, d) + line(t, 'Your money. Your name.', .36, 64, '#fff', 0) + line(t, 'Your own broker.', .45, 64, '#fff', .5) + line(t, 'FTM MACHINE trades it.', .57, 60, '#E3B62F', 1.1) + line(t, 'You watch every trade.', .66, 52, '#dfe4ff', 1.6); },
  invest(t, d) { return PERSON('H_5', t, d) + kick(t, 'SAME RUNG', .30, 0) + line(t, 'FTM Investment', .40, 72, '#E3B62F', .4) + line(t, 'from €1,000.', .50, 64, '#fff', .9) + line(t, 'No broker. FTM manages it.', .61, 50, '#dfe4ff', 1.4) + line(t, 'Half of the profit is yours.', .69, 50, '#dfe4ff', 1.9); },
  rung3(t, d) { return BG(t, '#152a7a') + ladder(t, 3, 2, { center: true }) + (L ? line(t, 'Rung three', .18, 72, '#E3B62F', .3, 'r') + line(t, 'You are growing now.', .30, 52, '#fff', .8, 'r') + line(t, 'Become an owner.', .39, 56, '#fff', 1.3, 'r') + line(t, 'FTM shares.', .50, 64, '#E3B62F', 1.8, 'r') : kick(t, 'RUNG THREE', .17, .3) + line(t, 'Become an owner. FTM shares.', .84, 54, '#E3B62F', 1.2)); },
  shares(t, d) { return PERSON('H_6', t, d) + kick(t, '1% OF FTM PUBLIC SHARES', .30, 0) + big(t, '€5,000', '#E3B62F', .39, L ? 170 : 150, .4) + line(t, 'FTM’s goal for 2030:', .60, 52, '#fff', 1.3) + line(t, 'a one trillion dollar company.', .68, 52, '#dfe4ff', 1.8); },
  affiliate(t, d) { return PERSON('S_c', t, d, 'r') + kick(t, 'AT EVERY RUNG', .30, 0, 'r') + line(t, 'Be an FTM affiliate.', .40, 68, '#E3B62F', .4, 'r') + line(t, '10% of every payment', .51, 56, '#fff', .9, 'r') + line(t, 'from people you bring in.', .59, 56, '#fff', 1.3, 'r') + line(t, 'Paid every month.', .70, 48, '#dfe4ff', 1.8, 'r'); },
  story1(t, d) { return PERSON('S_b', t, d) + kick(t, 'SAY YOU HAVE', .30, 0) + big(t, '€600', '#E3B62F', .39, L ? 170 : 150, .4) + line(t, 'today.', .60, 60, '#fff', 1.0); },
  story2(t, d) { return BG(t, '#0B1440') + ladder(t, 1, 0, { center: true, small: true }) + (L ? line(t, '€500 opens a 50,000 prop account.', .22, 46, '#fff', .3, 'r') + line(t, 'FTM MACHINE trades it.', .31, 46, '#fff', .9, 'r') + line(t, 'Half of every profit is yours.', .40, 46, '#E3B62F', 1.4, 'r') : line(t, '€500 → a 50,000 prop account.', .84, 46, '#fff', .3) + line(t, 'Half of every profit is yours.', .90, 46, '#E3B62F', 1.2)); },
  story3(t, d) { return BG(t, '#0B1440') + ladder(t, 2, 1.1, { center: true, small: true }) + (L ? line(t, 'Those profits reach €2,000.', .22, 46, '#fff', .3, 'r') + line(t, 'Now your own account', .31, 46, '#fff', .9, 'r') + line(t, 'follows the master exactly.', .40, 46, '#E3B62F', 1.4, 'r') : line(t, 'At €2,000: your own account.', .84, 46, '#fff', .3) + line(t, 'It follows the master exactly.', .90, 46, '#E3B62F', 1.2)); },
  story4(t, d) { return BG(t, '#0B1440') + ladder(t, 3, 2.2, { center: true, small: true, top: 'Owner' }) + (L ? line(t, 'It grows. You take a share.', .22, 46, '#fff', .3, 'r') + line(t, 'From a €600 start', .31, 46, '#fff', .9, 'r') + line(t, 'to an owner of FTM.', .40, 46, '#E3B62F', 1.4, 'r') : line(t, 'From €600 to an owner of FTM.', .86, 46, '#E3B62F', .3)); },
  steps(t, d) { return BG(t, '#14506a') + kick(t, 'YOUR FIRST STEP, TODAY', .16, 0) + row(t, 0, '1', 'Create your account', '#E3B62F', .28) + row(t, 1, '2', 'Choose your prop size', '#E3B62F', .42) + row(t, 2, '3', 'Card, transfer, USDT, Bitcoin', '#E3B62F', .56) + line(t, 'FTM MACHINE trades. Every trade in your client area.', .74, L ? 40 : 34, '#dfe4ff', 1.9); },
  proof(t, d) { return BG(t, '#0B1440') + (t > 1.6 ? CONF(t - 1.6) : '') + kick(t, 'WHY CLIMB AT ALL · 2020 TO 2026', .18, 0) + row(t, 0, 'Years in profit', '7 of 7', '#5fe39b', .30) + big(t, '+' + cnt(t, 183, 1.2, 1.2) + '% a year', '#E3B62F', .48, L ? 150 : 120, 1.2) + line(t, 'on average, Portfolio Growth', .70, 46, '#dfe4ff', 2.2); },
  auto(t, d) { return PERSON('M_4', t, d) + line(t, 'All trades taken automatically,', .40, 58, '#fff', 0) + line(t, 'while they live their life.', .49, 58, '#E3B62F', .7); },
  open(t, d) { return BG(t, '#14506a') + line(t, 'Every trade is', .38, 84, '#fff', 0) + line(t, 'on our website', .48, 84, '#E3B62F', .6); },
  recap(t, d) { return BG(t, '#152a7a') + ladder(t, 3, 2.6, { center: true, rail: true, top: 'You' }) + (L ? line(t, 'Prop.', .16, 60, '#fff', .3, 'r') + line(t, 'Trading or Investment.', .25, 60, '#fff', .8, 'r') + line(t, 'Shares.', .34, 60, '#fff', 1.3, 'r') + line(t, 'Affiliate, all the way up.', .45, 52, '#E3B62F', 1.8, 'r') : kick(t, 'THE FTM LADDER', .17, .3)); },
  cta(t, d) { return BG(t, '#0B1440') + line(t, 'Take your first step today.', .30, L ? 76 : 64, '#fff', 0) + line(t, L ? 'ftmwealthnation.com' : 'Create your account', .44, L ? 96 : 72, '#E3B62F', .6) + btn(t, L ? 'Create your account' : 'Tap the link in our bio', .60, 1.1); },
  sig(t, d) { const a = ease(t / .35), g = ease((t - .45) / .35), p = ease((t - .9) / .35);
    return `<div style="position:absolute;inset:0;background:radial-gradient(80% 55% at 50% 46%,#1d3590 0%,#122a7a 35%,#0b1640 70%,#050a24 100%)"></div>
    <div style="position:absolute;left:50%;top:50%;width:900px;height:900px;margin:-450px 0 0 -450px;border-radius:50%;background:radial-gradient(closest-side,rgba(227,182,47,${.28 * a}),rgba(227,182,47,0))"></div>
    <div style="position:absolute;left:0;right:0;top:${Y(L ? .22 : .33)}px;text-align:center;opacity:${a};transform:scale(${.8 + .2 * back(t / .45)})">${LOGO(L ? 180 : 220)}</div>
    <div style="position:absolute;left:0;right:0;top:${Y(L ? .48 : .47)}px;text-align:center;font-size:${L ? 84 : 96}px;font-weight:900;letter-spacing:-.03em;white-space:nowrap;opacity:${g};transform:translateY(${(1 - g) * 30}px)">FTM Wealth Nation</div>
    <div style="position:absolute;left:0;right:0;top:${Y(L ? .60 : .54)}px;text-align:center;font-size:${L ? 52 : 58}px;font-weight:800;color:#E3B62F;white-space:nowrap;opacity:${p};transform:translateY(${(1 - p) * 30}px)">Invest today, secure tomorrow.</div>
    <div style="position:absolute;left:50%;top:${Y(L ? .70 : .59)}px;height:5px;width:${520 * p}px;margin-left:${-260 * p}px;background:#E3B62F;border-radius:3px"></div>`; }
};
