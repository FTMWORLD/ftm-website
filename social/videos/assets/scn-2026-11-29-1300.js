window.NOCAP = 1;
const PH = n => '../assets/2026-11-29-1300/2026-11-29-1300-0' + n + '.jpg';
const STILL = (n, t, d, o) => IMG(PH(n), t, Object.assign({ z0: 1.03, dz: .07, d: d }, o || {})) + SHADE(.25, .9);
const bub = (t, txt, me, i, gold) => { const a = ease((t - .1 - i * .5) / .3);
  return `<div style="display:flex;justify-content:${me ? 'flex-end' : 'flex-start'};margin:0 70px 22px;opacity:${a};transform:translateY(${(1 - a) * 26}px) scale(${.96 + .04 * a})">
    <div style="max-width:780px;padding:26px 34px;border-radius:${me ? '38px 38px 10px 38px' : '38px 38px 38px 10px'};background:${me ? 'linear-gradient(135deg,#152a7a,#0B1440)' : 'rgba(255,255,255,.95)'};color:${me ? '#fff' : '#0b1640'};border:${me ? '2px solid rgba(212,175,55,.7)' : '0'};font-size:50px;font-weight:800;line-height:1.18;box-shadow:0 14px 40px rgba(0,0,0,.35)">${gold ? txt.replace(/\[(.+?)\]/g, '<span style="color:#E3B62F">$1</span>') : txt}</div></div>`; };
const chat = (t, rows) => `<div style="position:absolute;left:0;right:0;top:1120px">${rows.map((r, i) => bub(t, r[0], r[1], i, r[1])).join('')}</div>`;
const SCN = {
  hook(t, d) { return STILL(2, t, d * 1.5) + chat(t, [['Wait… you get paid when I subscribe??', false]]); },
  ten(t, d) { return STILL(1, t, d) + chat(t, [['Yep. [10%] of every payment.', true]]); },
  renew(t, d) { return STILL(1, t + 3, d * 2, { z0: 1.07 }) + chat(t, [['And when I renew?', false]]); },
  renew2(t, d) { return STILL(3, t, d) + chat(t, [['[Every renewal] too.', true]]); },
  master(t, d) { return STILL(3, t + 3, d * 2, { z0: 1.07 }) + chat(t, [['10 paying customers →', true], ['Master affiliate: [20%]', true]]); },
  usdt(t, d) { return STILL(4, t, d) + chat(t, [['Paid monthly in [USDT].', true], ['Or invested in FTM.', true]]); },
  code(t, d) { return STILL(4, t + 3, d * 2, { z0: 1.07 }) + chat(t, [['[5% off] your 1st payment', true], ['with my code 😉', true]]); },
  cta(t, d) {
    const opt = (k, x, i) => { const a = ease((t - .5 - i * .25) / .35); return `<div style="display:flex;align-items:center;gap:22px;width:820px;margin:0 auto 18px;padding:20px 28px;border-radius:28px;background:rgba(5,10,34,.72);border:2px solid ${k === 'B' ? 'rgba(212,175,55,.75)' : 'rgba(255,255,255,.28)'};opacity:${a};transform:translateX(${(1 - a) * (k === 'B' ? 40 : -40)}px)"><b style="flex:none;width:80px;height:80px;border-radius:22px;display:grid;place-items:center;font-size:48px;background:${k === 'A' ? '#152a7a' : '#D4AF37'};color:${k === 'B' ? '#0b1640' : '#fff'}">${k}</b><span style="font-size:50px;font-weight:800;white-space:nowrap">${x}</span></div>`; };
    return STILL(5, t, 10, { z0: 1.06 }) + `<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,9,31,.15) 0%,rgba(5,9,31,.55) 42%,rgba(5,9,31,.92) 100%)"></div>
      <div style="position:absolute;left:0;right:0;top:50%;transform:translateY(-18%);text-align:center">
        <div style="font-size:30px;font-weight:800;letter-spacing:.14em;color:#E3B62F;margin-bottom:12px;opacity:${ease(t / .4)}">THE FTM AFFILIATE PROGRAMME</div>
        <div style="font-size:32px;font-weight:800;letter-spacing:.12em;color:#fff;margin-bottom:18px;opacity:${ease(t / .4)}">YOUR FIRST REFERRAL? · TAP IN THE COMMENTS</div>
        ${opt('A', 'A friend', 0)}${opt('B', 'Family', 1)}
        <div style="display:inline-block;margin-top:24px;padding:26px 56px;border-radius:70px;background:#E5323E;font-weight:900;font-size:48px;opacity:${ease((t - 1.2) / .4)};transform:scale(${1 + .03 * sin(t * 5)})">Tap the link in our bio</div>
        <div style="margin-top:22px;font-weight:700;font-size:34px;color:#dfe4ff;opacity:${ease((t - 1.6) / .4)}">Apply in your account · every trade at 6 p.m.</div></div>`;
  }
};
