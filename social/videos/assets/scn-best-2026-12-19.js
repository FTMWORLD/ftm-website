/* The story the account tells, with a face on it. Owner, 19-20 December 2026: "our posts, our videos are not
   improving... highlight the fact that FTM has the power to come back from a drop... always try to highlight very
   important details... have a center of attention", and "the graph you kept on the screen remained just static...
   around the middle you could show buys and sells, how much you made from buy trades and from sell trades... or
   the pair we traded". Measured on 8 Dec: 65% of people leave inside three seconds, so frame one here is a real
   person's face and one spoken line, not a figure on navy.
   The body is the SAME object the Saturday video used: the live account's December curve, drawn once, falling to
   its low and climbing back, with every figure landing on the point of the curve it belongs to. The photographs
   carry the feeling; the curve carries the proof.
   DEC = [day, that day's %] straight from /api/v1/community (the site's own cal array), SIDE and MKTS from the
   week's own closed trades, chained exactly as social/tools/render.js chains them. Percentages only.
   Safe zone (owner 29 Nov): everything inside x 40-880, y 340-1300. */
const DEC = window.DEC || [[1, 1.61], [2, -4.21], [3, 3.64], [4, 3.04], [5, -0.46], [6, 0], [7, -2.17], [8, -1.11], [9, -6.32], [10, -1.74], [11, 5.54], [12, 0], [13, 0], [14, -0.8], [15, 3.23], [16, -0.82], [17, 0.26], [18, 5.75], [19, 0.18]];
const WEEKPCT = window.WEEKPCT || 7.88, MTD = window.MTD || 4.92, FLOAT = window.FLOAT || 0;
const SIDE = window.SIDE || {"BUY": {"n": 15, "pct": -1.61}, "SELL": {"n": 19, "pct": 9.45}};
const MKTS = window.MKTS || [{"market": "Gold", "dir": "SELL", "n": 2, "pct": 6.44}, {"market": "Hang Seng 50", "dir": "SELL", "n": 5, "pct": 2.57}, {"market": "US Tech 100", "dir": "SELL", "n": 8, "pct": 0.89}, {"market": "USD/JPY", "dir": "BUY", "n": 2, "pct": 0.85}, {"market": "Bitcoin", "dir": "BUY", "n": 1, "pct": -0.04}, {"market": "Hang Seng 50", "dir": "BUY", "n": 2, "pct": -0.51}, {"market": "Bitcoin", "dir": "SELL", "n": 4, "pct": -0.63}, {"market": "US Tech 100", "dir": "BUY", "n": 10, "pct": -1.9}];
const LOWDAY = window.LOWDAY || "10 December";
const PH = window.PH || {"shock": "2026-11-24-1300/2026-11-24-1300-04.jpg", "done": "2026-11-24-1300/2026-11-24-1300-05.jpg", "worry": "2026-11-24-1300/2026-11-24-1300-01.jpg", "calm": "2026-11-24-1300/2026-11-24-1300-06.jpg"};
const VOTE = window.VOTE || {"q": "On 10 December you would have…", "a": "Taken your money out", "b": "Held on"};

const CUM = (() => { let f = 1, o = []; DEC.forEach(([d, p]) => { f *= 1 + p / 100; o.push([d, (f - 1) * 100]); }); return o; })();
const LOWI = CUM.reduce((b, x, i) => (x[1] < CUM[b][1] ? i : b), 0);
const LOW = CUM[LOWI][1], LAST = CUM[CUM.length - 1][1];
const ZEROI = (() => { for (let i = LOWI; i < CUM.length; i++) if (CUM[i][1] >= 0) return i; return -1; })();
const fmt = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) + '%';

const BX = 112, BY = 690, BW = 736, BH = 510;
const TOP = Math.max(8, Math.ceil(Math.max(...CUM.map(c => c[1])) + 3)), BOT = Math.min(-9, Math.floor(LOW - 3));
const PX = i => BX + (BW * i) / Math.max(1, CUM.length - 1);
const PY = v => BY + BH - ((v - BOT) / (TOP - BOT)) * BH;
const Y0 = PY(0);

/* ---- the photograph scenes: one person, four moments, the same person throughout ---- */
const PHOTO = (src, t, d) => IMG('../assets/' + src, t, { z0: 1.05, dz: .11, d: d }) + SHADE(.42, .94) +
  `<div style="position:absolute;inset:0;background:rgba(5,9,31,.34)"></div>`;
const say1 = (t, txt, top, size, col, d) => { const a = ease((t - (d || 0)) / .25);
  return `<div style="position:absolute;left:40px;right:40px;top:${top}px;text-align:center;font-size:${size}px;font-weight:900;letter-spacing:-.03em;line-height:1.06;white-space:nowrap;color:${col || '#fff'};opacity:${a};transform:translateY(${(1 - a) * 38}px);text-shadow:0 10px 34px rgba(0,0,0,.75)">${txt}</div>`; };
const tagline = (t, txt, top, d) => { const a = ease((t - (d || 0)) / .3);
  return `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center;opacity:${a}"><span style="display:inline-block;padding:16px 36px;border-radius:60px;border:3px solid rgba(227,182,47,.75);background:rgba(11,22,64,.72);color:#E3B62F;font-weight:900;font-size:40px;letter-spacing:.14em;white-space:nowrap">${txt}</span></div>`; };
const flash = t => `<div style="position:absolute;inset:0;background:#fff;opacity:${Math.max(0, 1 - t / .3) * .45}"></div>`;

/* ---- the board and the curve: one object, drawn once ---- */
function board(t) {
  let o = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0"><defs>
   <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#132a7a"/><stop offset=".5" stop-color="#0b1640"/><stop offset="1" stop-color="#050a26"/></linearGradient>
   <linearGradient id="red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E5323E" stop-opacity=".52"/><stop offset="1" stop-color="#E5323E" stop-opacity=".04"/></linearGradient>
   <linearGradient id="grn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2fbf71" stop-opacity=".55"/><stop offset="1" stop-color="#2fbf71" stop-opacity=".05"/></linearGradient>
   <clipPath id="above"><rect x="${BX - 30}" y="${BY - 60}" width="${BW + 60}" height="${Math.max(1, Y0 - BY + 60)}"/></clipPath>
   <clipPath id="below"><rect x="${BX - 30}" y="${Y0}" width="${BW + 60}" height="${Math.max(1, BY + BH - Y0 + 60)}"/></clipPath>
   <filter id="glow"><feGaussianBlur stdDeviation="10" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
   <rect width="${W}" height="${H}" fill="url(#sky)"/>
   <ellipse cx="540" cy="${BY + BH / 2}" rx="620" ry="430" fill="#1d3590" opacity="${.20 + .05 * sin(t * 1.1)}"/>`;
  for (let i = 0; i < 22; i++) { const x = 60 + ((i * 331 + t * 16) % 960), y = 380 + (i * 173) % 880; o += `<circle cx="${x}" cy="${y}" r="${1.5 + i % 3}" fill="#E3B62F" opacity="${.07 + .08 * sin(t * 1.6 + i)}"/>`; }
  for (let i = 0; i <= 4; i++) { const y = BY + (BH * i) / 4; o += `<line x1="${BX}" y1="${y}" x2="${BX + BW}" y2="${y}" stroke="#fff" stroke-width="1.5" opacity=".07"/>`; }
  o += `<line x1="${BX}" y1="${Y0}" x2="${BX + BW}" y2="${Y0}" stroke="#aeb7dc" stroke-width="3" stroke-dasharray="10 12" opacity=".6"/>
   <text x="46" y="${Y0 + 10}" font-family="Inter" font-weight="800" font-size="28" fill="#aeb7dc" opacity=".9">0%</text>
   <text x="${BX + 8}" y="${BY + BH - 14}" font-family="Inter" font-weight="700" font-size="26" fill="#7f8ab8">1 DEC</text>
   <text x="${BX + BW - 8}" y="${BY + BH - 14}" text-anchor="end" font-family="Inter" font-weight="700" font-size="26" fill="#7f8ab8">TODAY</text>`;
  return o;
}

function curve(n, t, o) {
  o = o || {};
  const m = Math.max(0, Math.min(CUM.length - 1, n));
  const pts = []; for (let i = 0; i <= Math.floor(m); i++) pts.push([PX(i), PY(CUM[i][1])]);
  const fi = Math.floor(m), fr = m - fi;
  if (fr > 0 && fi + 1 < CUM.length) pts.push([PX(fi) + (PX(fi + 1) - PX(fi)) * fr, PY(CUM[fi][1] + (CUM[fi + 1][1] - CUM[fi][1]) * fr)]);
  const head = pts[pts.length - 1], d = pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  const area = `${d} ${head[0].toFixed(1)},${Y0} ${BX},${Y0}`;
  let s = `<polygon points="${area}" fill="url(#red)" clip-path="url(#below)"/><polygon points="${area}" fill="url(#grn)" clip-path="url(#above)"/>
   <polyline points="${d}" fill="none" stroke="#E5323E" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)" clip-path="url(#below)"/>
   <polyline points="${d}" fill="none" stroke="#2fbf71" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)" clip-path="url(#above)"/>`;
  if (o.lowMark && m >= LOWI) {
    const p = ease((m - LOWI) / 0.8), b = .6 + .4 * sin(t * 5);
    s += `<circle cx="${PX(LOWI)}" cy="${PY(LOW)}" r="${15 + 6 * b}" fill="#E5323E" opacity="${p}"/>
     <circle cx="${PX(LOWI)}" cy="${PY(LOW)}" r="${32 + 14 * b}" fill="none" stroke="#E5323E" stroke-width="4" opacity="${p * .7}"/>
     <text x="${PX(LOWI)}" y="${PY(LOW) + 86}" text-anchor="middle" font-family="Inter" font-weight="900" font-size="62" fill="#ff6b74" opacity="${p}">${fmt(LOW)}</text>
     <text x="${PX(LOWI)}" y="${PY(LOW) + 128}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="29" fill="#aeb7dc" opacity="${p}">${LOWDAY}</text>`;
  }
  if (o.zero && ZEROI > 0 && m >= ZEROI) {
    const p = ease((m - ZEROI) / 0.7);
    s += `<circle cx="${PX(ZEROI)}" cy="${Y0}" r="${18 + 70 * (1 - p)}" fill="none" stroke="#E3B62F" stroke-width="6" opacity="${cl(p * (1 - p) * 4)}"/>
     <text x="${Math.max(BX + 130, Math.min(PX(ZEROI) - 40, BX + BW - 130))}" y="${Y0 - 58}" text-anchor="middle" font-family="Inter" font-weight="900" font-size="46" fill="#E3B62F" opacity="${p}">BACK UP</text>`;
  }
  s += `<circle cx="${head[0]}" cy="${head[1]}" r="${12 + 4 * sin(t * 7)}" fill="#fff"/>
   <circle cx="${head[0]}" cy="${head[1]}" r="${24 + 10 * sin(t * 7)}" fill="none" stroke="#fff" stroke-width="3" opacity=".45"/>`;
  return s;
}

const TITLE = (a, b, op) => `<text x="540" y="430" text-anchor="middle" font-family="Inter" font-weight="900" font-size="70" fill="#fff" opacity="${op}">${a}</text>` +
  (b ? `<text x="540" y="516" text-anchor="middle" font-family="Inter" font-weight="900" font-size="70" fill="#E3B62F" opacity="${op}">${b}</text>` : '');
const PANEL = (kicker, big, col) => `<g transform="translate(540,470)"><rect x="-396" y="-128" width="792" height="258" rx="36" fill="#0b1640" stroke="${col}" stroke-width="4" opacity=".96"/>
  <text x="0" y="-58" text-anchor="middle" font-family="Inter" font-weight="800" font-size="32" fill="${col}" letter-spacing="6">${kicker}</text>
  <text x="0" y="74" text-anchor="middle" font-family="Inter" font-weight="900" font-size="146" fill="${col}">${big}</text></g>`;
const UNDER = (s, op, col) => `<text x="540" y="1272" text-anchor="middle" font-family="Inter" font-weight="800" font-size="46" fill="${col || '#fff'}" opacity="${op}">${s}</text>`;
/* the confetti burst lands on the word, not before it (owner 1 Dec) */
const CONF = (tt) => { const COL = ['#E3B62F', '#5fe39b', '#E5323E', '#ffffff', '#4f7dff', '#f6d77a']; let cf = '';
  for (let i = 0; i < 90; i++) { const r = (k) => ((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1 + 1) % 1;
    const x0 = 540 + (r(1) - .5) * 300, vx = (r(2) - .5) * 1500, vy = -900 - r(3) * 900, g = 1500;
    const x = x0 + vx * tt * (1 - Math.min(.6, tt * .25)), y = 760 + vy * tt + g * tt * tt * .5, rot = r(4) * 720 * tt + r(5) * 180, w = 14 + r(6) * 14, h = 8 + r(7) * 18;
    if (y < 2100) cf += `<i style="position:absolute;left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(0)}px;height:${h.toFixed(0)}px;background:${COL[i % 6]};border-radius:${i % 3 ? 3 : 50}px;transform:rotate(${rot.toFixed(0)}deg) scaleX(${Math.cos(tt * 9 + i).toFixed(2)});opacity:.95"></i>`; }
  return `<div style="position:absolute;inset:0">${cf}</div>`; };

const SCN = {
  hook(t, d) {
    return PHOTO(PH.shock, t, d) + say1(t, 'You sold at the bottom.', 790, 86, '#fff', 0)
      + say1(t, 'Everyone has.', 912, 96, '#E3B62F', .85) + flash(t);
  },
  drop(t, d) {
    const n = 1 + Math.min(LOWI, ease(t / (d * .70)) * LOWI);
    return board(t) + curve(n, t, { lowMark: t > d * .58 }) + TITLE('December went', 'the wrong way.', ease(t / .45)) + '</svg>';
  },
  quit(t, d) {
    return PHOTO(PH.done, t, d) + say1(t, 'This is where', 782, 80, '#fff', 0)
      + say1(t, 'people stop.', 886, 96, '#ff8a92', .55) + tagline(t, 'AND IT STAYS A LOSS', 1086, 1.25);
  },
  climb(t, d) {
    const n = LOWI + Math.min(CUM.length - 1 - LOWI, ease(t / (d * .76)) * (CUM.length - 1 - LOWI));
    return board(t) + curve(n, t, { zero: 1 }) + TITLE('FTM MACHINE', 'felt nothing.', ease(t / .45)) +
      UNDER('Same rules. No emotions.', ease((t - .7) / .5), '#aeb7dc') + '</svg>';
  },
  week(t) {
    const g = ease(t / 1.2);
    return board(t) + curve(CUM.length - 1, t, { zero: 1 }) + PANEL('LAST WEEK', fmt(WEEKPCT * g), '#2fbf71') +
      UNDER(`${fmt(LOW)} to ${fmt(MTD)} this month.`, ease((t - 1.2) / .5)) + '</svg>' +
      (t > 1.15 ? CONF(t - 1.15) : '');
  },
  side(t) {
    const g = ease(t / 1.0), card = (x, kick, v, n, col) => {
      const h = 236, w = 368;
      return `<g transform="translate(${x},470)"><rect x="${-w / 2}" y="-118" width="${w}" height="${h}" rx="30" fill="#0b1640" stroke="${col}" stroke-width="4" opacity=".96"/>
       <text x="0" y="-56" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30" fill="${col}" letter-spacing="5">${kick}</text>
       <text x="0" y="40" text-anchor="middle" font-family="Inter" font-weight="900" font-size="${Math.abs(v) >= 10 ? 76 : 86}" fill="${col}">${fmt(v * g)}</text>
       <text x="0" y="90" text-anchor="middle" font-family="Inter" font-weight="700" font-size="28" fill="#aeb7dc">${n} trades</text></g>`;
    };
    return board(t) + curve(CUM.length - 1, t, {}) +
      card(296, 'SELLS', SIDE.SELL.pct, SIDE.SELL.n, SIDE.SELL.pct >= 0 ? '#2fbf71' : '#ff6b74') +
      card(784, 'BUYS', SIDE.BUY.pct, SIDE.BUY.n, SIDE.BUY.pct >= 0 ? '#2fbf71' : '#ff6b74') +
      UNDER(SIDE.SELL.n + SIDE.BUY.n + ' trades. Same rules on both sides.', ease((t - .9) / .5)) + '</svg>';
  },
  mkts(t) {
    const rows = MKTS.slice(0, 3).map((m, i) => {
      const p = ease((t - i * .42) / .5), y = 390 + i * 86, col = m.pct >= 0 ? '#2fbf71' : '#ff6b74';
      return `<g opacity="${p}" transform="translate(0,${(1 - p) * 18})">
        <rect x="112" y="${y - 44}" width="736" height="72" rx="20" fill="#0b1640" stroke="rgba(227,182,47,.45)" stroke-width="2"/>
        <text x="140" y="${y + 4}" font-family="Inter" font-weight="800" font-size="40" fill="#fff">${m.market} · ${m.dir}</text>
        <text x="820" y="${y + 4}" text-anchor="end" font-family="Inter" font-weight="900" font-size="44" fill="${col}">${fmt(m.pct)}</text></g>`;
    }).join('');
    return board(t) + curve(CUM.length - 1, t, {}) + rows +
      `<text x="540" y="700" text-anchor="middle" font-family="Inter" font-weight="800" font-size="34" fill="#E3B62F" opacity="${ease((t - 1.3) / .5)}">Every trade is on our website.</text>` + '</svg>';
  },
  auto(t, d) {
    return PHOTO(PH.calm, t, d) + say1(t, 'Every trade taken', 778, 78, '#fff', 0)
      + say1(t, 'automatically.', 880, 94, '#E3B62F', .6)
      + say1(t, 'While our customers live their life.', 1040, 54, '#dfe4ff', 1.5);
  },
  cta(t, d) {
    const p = 1 + .04 * sin(t * 5);
    const opt = (k, x, i) => { const e = ease((t - .45 - i * .26) / .3);
      return `<div style="display:flex;align-items:center;gap:26px;width:860px;margin:0 auto 26px;padding:24px 34px;border-radius:32px;background:rgba(5,10,34,.8);border:3px solid ${k === 'B' ? 'rgba(212,175,55,.95)' : 'rgba(255,255,255,.34)'};opacity:${e};transform:translateX(${(1 - e) * (k === 'A' ? -46 : 46)}px)"><b style="flex:none;width:92px;height:92px;border-radius:24px;display:grid;place-items:center;font-size:56px;font-weight:900;background:${k === 'B' ? '#D4AF37' : '#152a7a'};color:${k === 'B' ? '#0b1640' : '#fff'}">${k}</b><span style="font-size:${x.length > 17 ? 54 : 62}px;font-weight:800;white-space:nowrap">${x}</span></div>`; };
    return PHOTO(PH.worry, t, d)
      + `<div style="position:absolute;left:0;right:0;top:420px;text-align:center;font-size:${VOTE.q.length > 28 ? 52 : 58}px;font-weight:900;color:#fff;white-space:nowrap;text-shadow:0 10px 34px rgba(0,0,0,.75);opacity:${ease(t / .3)}">${VOTE.q}</div>`
      + `<div style="position:absolute;left:0;right:0;top:560px;text-align:center">${opt('A', VOTE.a, 0)}${opt('B', VOTE.b, 1)}</div>`
      + say1(t, 'Every trade is on our website.', 950, 60, '#E3B62F', 1.15)
      + `<div style="position:absolute;left:0;right:0;top:1090px;text-align:center;opacity:${ease((t - 1.45) / .3)}"><span style="display:inline-block;padding:32px 62px;border-radius:70px;background:#E5323E;font-weight:900;font-size:58px;white-space:nowrap;transform:scale(${p})">Tap the link in our bio</span></div>`;
  }
};
