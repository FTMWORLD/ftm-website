/* Saturday 19 December 2026 weekly result. Owner, 19 Dec: "our posts are not improving... the same pattern, the
   same song, the same sluggish way... always try to highlight very important details... have a center of attention."
   So this video is NOT a deck of slides. It is ONE object: the December curve of the live account, drawn once and
   never cut away from. It falls to its low on 10 December, holds there, climbs back and crosses zero. Every figure
   lands ON the curve at the point it belongs to, so the shape carries the story and the numbers only confirm it.
   DEC = [day, that day's %] straight from /api/v1/community (the site's own cal array); the cumulative line is the
   same chaining the site uses, so the picture is the account's real December, not a drawing.
   Safe zone (owner 29 Nov): everything lives inside x 40-880, y 340-1300 - under the brand mark (top 240) and
   above the caption card (#cap, top 1330). */
const DEC = window.DEC || [[1, 1.61], [2, -4.21], [3, 3.64], [4, 3.04], [5, -0.46], [6, 0], [7, -2.17], [8, -1.11], [9, -6.32], [10, -1.74], [11, 5.54], [12, 0], [13, 0], [14, -0.8], [15, 3.23], [16, -0.82], [17, 0.26], [18, 5.75], [19, 0]];
const WEEKPCT = window.WEEKPCT || 7.68, MTD = window.MTD || 4.73, FLOAT = window.FLOAT || 5.64;
/* Owner, 19 Dec: "around the middle of the video you could show something... buys and sells, how much you made
   from buy trades and how much from sell trades... or the pair we traded". SIDE and MKTS are that, taken from the
   week's own closed trades: each trade's % on the balance at that moment, chained inside its group, exactly as
   social/tools/render.js groups them. Percentages only, no money, no lot size, no entry time, and never the whole
   trade list - the full list stays on the website, which is where we want the person to go. */
const SIDE = window.SIDE || {"BUY": {"n": 15, "pct": -1.61}, "SELL": {"n": 19, "pct": 9.47}};
const MKTS = window.MKTS || [{"market": "Gold", "dir": "SELL", "n": 2, "pct": 6.45}, {"market": "Hang Seng 50", "dir": "SELL", "n": 5, "pct": 2.57}, {"market": "US Tech 100", "dir": "SELL", "n": 8, "pct": 0.89}, {"market": "USD/JPY", "dir": "BUY", "n": 2, "pct": 0.85}, {"market": "Bitcoin", "dir": "BUY", "n": 1, "pct": -0.04}, {"market": "Hang Seng 50", "dir": "BUY", "n": 2, "pct": -0.51}, {"market": "Bitcoin", "dir": "SELL", "n": 4, "pct": -0.63}, {"market": "US Tech 100", "dir": "BUY", "n": 10, "pct": -1.9}];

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

/* the curve, revealed up to index `n` (fractional). Everything in the video hangs off this one function. */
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
     <text x="${PX(LOWI)}" y="${PY(LOW) + 128}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="29" fill="#aeb7dc" opacity="${p}">10 December</text>`;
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

const SCN = {
  hook(t, d) {
    const n = 1 + Math.min(LOWI - 1, ease(t / (d * .72)) * (LOWI - 1));
    return board(t) + curve(n, t, { lowMark: t > d * .62 }) + TITLE('December went', 'the wrong way.', ease(t / .45)) + '</svg>';
  },
  hold(t) {
    const b = .5 + .5 * sin(t * 4);
    return board(t) + `<rect width="${W}" height="${H}" fill="#E5323E" opacity="${.05 + .05 * b}"/>` + curve(LOWI, t, { lowMark: 1 }) +
      TITLE('Most people', 'switch it off here.', ease(t / .45)) + '</svg>';
  },
  climb(t, d) {
    const n = LOWI + Math.min(CUM.length - 1 - LOWI, ease(t / (d * .78)) * (CUM.length - 1 - LOWI));
    return board(t) + curve(n, t, { zero: 1 }) + TITLE('FTM MACHINE', 'changed nothing.', ease(t / .45)) +
      UNDER('Same rules. No emotions.', ease((t - .6) / .5), '#aeb7dc') + '</svg>';
  },
  week(t) {
    const g = ease(t / 1.2);
    return board(t) + curve(CUM.length - 1, t, { zero: 1 }) + PANEL('THIS WEEK', fmt(WEEKPCT * g), '#2fbf71') +
      UNDER(`${fmt(LOW)} to ${fmt(MTD)} this month.`, ease((t - 1.2) / .5)) + '</svg>';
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
      const p = ease((t - i * .45) / .5), y = 390 + i * 86, col = m.pct >= 0 ? '#2fbf71' : '#ff6b74';
      return `<g opacity="${p}" transform="translate(0,${(1 - p) * 18})">
        <rect x="112" y="${y - 44}" width="736" height="72" rx="20" fill="#0b1640" stroke="rgba(227,182,47,.45)" stroke-width="2"/>
        <text x="140" y="${y + 4}" font-family="Inter" font-weight="800" font-size="40" fill="#fff">${m.market} · ${m.dir}</text>
        <text x="820" y="${y + 4}" text-anchor="end" font-family="Inter" font-weight="900" font-size="44" fill="${col}">${fmt(m.pct)}</text></g>`;
    }).join('');
    return board(t) + curve(CUM.length - 1, t, {}) + rows +
      `<text x="540" y="700" text-anchor="middle" font-family="Inter" font-weight="800" font-size="34" fill="#E3B62F" opacity="${ease((t - 1.3) / .5)}">Every trade is on our website.</text>` + '</svg>';
  },
  flo(t) {
    const g = ease(t / 1.2);
    return board(t) + curve(CUM.length - 1, t, {}) + PANEL('STILL OPEN RIGHT NOW', fmt(FLOAT * g), '#E3B62F') +
      UNDER('In profit, this minute.', ease((t - 1.1) / .5)) + '</svg>';
  },
  auto(t) {
    return board(t) + curve(CUM.length - 1, t, {}) + TITLE('Every trade taken', 'automatically.', ease(t / .45)) +
      UNDER('While our customers live their life.', ease((t - .7) / .5), '#aeb7dc') + '</svg>';
  },
  cta(t) {
    const p = 1 + .04 * sin(t * 5);
    return board(t) + curve(CUM.length - 1, t, {}) + TITLE('Every trade is', 'on our website.', ease(t / .45)) +
      `<g transform="translate(540,1250) scale(${p})"><rect x="-382" y="-54" width="764" height="108" rx="54" fill="#E5323E"/>
       <text x="0" y="18" text-anchor="middle" font-family="Inter" font-weight="800" font-size="41" fill="#fff">Create your account · link in bio</text></g>` + '</svg>';
  }
};
