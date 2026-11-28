window.NOCAP = 1;
const PH = n => '../assets/2026-11-29-0930/2026-11-29-0930-0' + n + '.jpg';
const STILL = (n, t, d, o) => IMG(PH(n), t, Object.assign({ z0: 1.03, dz: .08, d: d }, o || {})) + SHADE(.35, .88);
const cnt = (t, to, dur) => to * ease(Math.min(1, Math.max(0, t / dur)));
const YR = [[2020, 103.84], [2021, 56.35], [2022, 280.94], [2023, 210.65], [2024, 98.74], [2025, 317.94], [2026, 215.21]];
const say = (t, l1, l2, top, c2) => { const a = ease((t - .1) / .3), b = ease((t - .4) / .3);
  return `<div style="position:absolute;left:50px;right:50px;top:${top || 1240}px;text-align:center">
    <div style="font-size:66px;font-weight:900;letter-spacing:-.03em;line-height:1.08;white-space:nowrap;opacity:${a};transform:translateY(${(1 - a) * 24}px);text-shadow:0 8px 34px rgba(0,0,0,.8)">${l1}</div>
    ${l2 ? `<div style="font-size:66px;font-weight:900;letter-spacing:-.03em;line-height:1.08;white-space:nowrap;color:${c2 || '#E3B62F'};margin-top:10px;opacity:${b};transform:translateY(${(1 - b) * 24}px);text-shadow:0 8px 34px rgba(0,0,0,.8)">${l2}</div>` : ''}</div>`; };
const year = (t, y, v, note, col) => { const a = ease(t / .3);
  return `<div style="position:absolute;left:0;right:0;top:960px;text-align:center">
    <div style="font-size:64px;font-weight:800;color:#c9d0ee;opacity:${a}">${y}</div>
    <div style="font-size:200px;font-weight:900;letter-spacing:-.05em;line-height:1.05;color:${col || '#E3B62F'};font-variant-numeric:tabular-nums;text-shadow:0 10px 50px rgba(0,0,0,.6)">+${cnt(t, v, .9).toFixed(2)}%</div>
    <div style="margin-top:10px;font-size:54px;font-weight:900;white-space:nowrap;text-shadow:0 6px 30px rgba(0,0,0,.85);opacity:${ease((t - .3) / .3)}">${note}</div>
    <div style="margin-top:14px;font-size:30px;font-weight:700;color:#c9d0ee">Backtest 2020–2026 · Portfolio · Growth</div></div>`; };
const SCN = {
  hook(t, d) { return STILL(1, t, d * 1.6) + say(t, '7 years.', '7 profitable years.', 1180); },
  y2020(t, d) { return STILL(1, t + 2, d * 2, { z0: 1.08 }) + year(t, 2020, 103.84, 'A pandemic.'); },
  y2022(t, d) { return STILL(2, t, d) + year(t, 2022, 280.94, 'Markets fell all year.'); },
  y2025(t, d) { return STILL(2, t + 3, d * 1.6, { z0: 1.09 }) + year(t, 2025, 317.94, 'The best year.'); },
  bars(t, d) { const H = 520, W = 860, bw = 92, gap = (W - 7 * bw) / 6;
    const bars = YR.map(([y, v], i) => { const g = ease((t - .15 - i * .12) / .45), h = Math.max(4, H * (v / 317.94) * g);
      return `<div style="position:absolute;left:${i * (bw + gap)}px;bottom:70px;width:${bw}px;height:${h}px;border-radius:14px 14px 4px 4px;background:linear-gradient(180deg,#E3B62F,#a8841f)"></div>
        <div style="position:absolute;left:${i * (bw + gap) - 20}px;width:${bw + 40}px;bottom:${70 + h + 10}px;text-align:center;font-size:26px;font-weight:800;opacity:${g}">+${Math.round(v)}%</div>
        <div style="position:absolute;left:${i * (bw + gap) - 10}px;width:${bw + 20}px;bottom:20px;text-align:center;font-size:28px;font-weight:700;color:#c9d0ee">${y}</div>`; }).join('');
    return STILL(3, t, d) + `<div style="position:absolute;left:110px;top:720px;width:${W}px;height:${H + 140}px">${bars}</div>
      <div style="position:absolute;left:0;right:0;top:1440px;text-align:center"><div style="font-size:64px;font-weight:900;white-space:nowrap;text-shadow:0 6px 30px rgba(0,0,0,.85)">Every year in profit.</div>
      <div style="margin-top:12px;font-size:30px;font-weight:700;color:#c9d0ee">Backtest 2020–2026 · 2026 so far</div></div>`; },
  dip(t, d) { return STILL(3, t + 3, d * 1.6, { z0: 1.09 }) + `<div style="position:absolute;left:0;right:0;top:1000px;text-align:center">
    <div style="font-size:54px;font-weight:900;white-space:nowrap;text-shadow:0 6px 30px rgba(0,0,0,.85)">Deepest fall from a high</div>
    <div style="font-size:190px;font-weight:900;letter-spacing:-.05em;color:#ff8a92;font-variant-numeric:tabular-nums;text-shadow:0 10px 50px rgba(0,0,0,.6)">−${cnt(t, 36.91, .8).toFixed(2)}%</div>
    <div style="font-size:58px;font-weight:900;color:#E3B62F;white-space:nowrap;opacity:${ease((t - .4) / .3)}">We show that too.</div></div>`; },
  trades(t, d) { return STILL(2, t + 5, d * 2, { z0: 1.1 }) + `<div style="position:absolute;left:0;right:0;top:1000px;text-align:center">
    <div style="font-size:200px;font-weight:900;letter-spacing:-.05em;color:#E3B62F;font-variant-numeric:tabular-nums;text-shadow:0 10px 50px rgba(0,0,0,.6)">${Math.round(cnt(t, 6209, .9)).toLocaleString('en-US')}</div>
    <div style="font-size:58px;font-weight:900;white-space:nowrap;text-shadow:0 6px 30px rgba(0,0,0,.85)">trades, every one on our trust engine.</div></div>`; },
  cta(t, d) {
    const opt = (k, x, i) => { const a = ease((t - .5 - i * .25) / .35); return `<div style="display:flex;align-items:center;gap:22px;width:820px;margin:0 auto 18px;padding:20px 28px;border-radius:28px;background:rgba(5,10,34,.72);border:2px solid ${k === 'B' ? 'rgba(212,175,55,.75)' : 'rgba(255,255,255,.28)'};opacity:${a};transform:translateX(${(1 - a) * (k === 'B' ? 40 : -40)}px)"><b style="flex:none;width:80px;height:80px;border-radius:22px;display:grid;place-items:center;font-size:48px;background:${k === 'A' ? '#152a7a' : '#D4AF37'};color:${k === 'B' ? '#0b1640' : '#fff'}">${k}</b><span style="font-size:50px;font-weight:800;white-space:nowrap">${x}</span></div>`; };
    return STILL(3, t + 6, 10, { z0: 1.1 }) + `<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,9,31,.2) 0%,rgba(5,9,31,.6) 42%,rgba(5,9,31,.92) 100%)"></div>
      <div style="position:absolute;left:0;right:0;top:50%;transform:translateY(-30%);text-align:center">
        <div style="font-size:32px;font-weight:800;letter-spacing:.14em;color:#E3B62F;margin-bottom:18px;opacity:${ease(t / .4)}">WHICH YEAR WOULD YOU START? · TAP IN THE COMMENTS</div>
        ${opt('A', '2020', 0)}${opt('B', 'Today', 1)}
        <div style="display:inline-block;margin-top:24px;padding:26px 56px;border-radius:70px;background:#E5323E;font-weight:900;font-size:48px;opacity:${ease((t - 1.2) / .4)};transform:scale(${1 + .03 * sin(t * 5)})">Tap the link in our bio</div>
        <div style="margin-top:22px;font-weight:700;font-size:34px;color:#dfe4ff;opacity:${ease((t - 1.6) / .4)}">Create your account · every trade at 6 p.m.</div></div>`;
  }
};
