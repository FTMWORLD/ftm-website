/* The monthly statement PDF attached to the monthly statement email (owner 1 Dec 2026: "attached to the email should also be
   the PDF, to see extensively all the trades"). The same statement as "Download statement (PDF)" in the client area: the same
   layout (index.html, statement build()), the same rows (engine deals, deposits, withdrawals and adjustments, with the running
   balance from the engine balance) and the same time-weighted return (ftm-calc.js seg). FTM document standard: navy band with
   the logo and the document name on top, a slim navy band with "Invest today, secure tomorrow." in gold at the bottom of
   every page. Rendered with headless Chromium; every language's script comes from the Noto fonts in api/_fonts.
   build(h, o) -> html; Renderer: open() once per run, pdf(html) per statement, close() at the end. */
const fs = require('fs'), path = require('path'), os = require('os');

const FONTS = path.join(__dirname, '..', '_fonts');
const RTL = new Set(['ar', 'he', 'fa', 'ur']);
const LOCALE = { zh: 'zh-CN', 'zh-tw': 'zh-TW', en: 'en-GB' };
const CJK = { ja: 'Noto Sans JP', ko: 'Noto Sans KR', 'zh-tw': 'Noto Sans TC' };
const FAMILIES = ['Noto Sans', 'Noto Sans Arabic', 'Noto Sans Hebrew', 'Noto Sans Devanagari', 'Noto Sans Bengali', 'Noto Sans Gujarati', 'Noto Sans Gurmukhi', 'Noto Sans Kannada',
  'Noto Sans Malayalam', 'Noto Sans Tamil', 'Noto Sans Telugu', 'Noto Sans Sinhala', 'Noto Sans Myanmar', 'Noto Sans Khmer', 'Noto Sans Thai', 'Noto Sans Ethiopic'];

let fontCss = null;
function fonts() {
  if (fontCss != null) return fontCss;
  let css = '';
  try { for (const d of fs.readdirSync(FONTS)) { const f = path.join(FONTS, d, 'font.css'); if (fs.existsSync(f)) css += fs.readFileSync(f, 'utf8').replace(/url\(\.\/files\//g, 'url(file://' + path.join(FONTS, d, 'files') + '/'); } } catch (e) { css = ''; }
  return (fontCss = css);
}
function stack(lang) {
  const c = CJK[lang] || 'Noto Sans SC', rest = ['Noto Sans SC', 'Noto Sans TC', 'Noto Sans JP', 'Noto Sans KR'].filter(x => x !== c);
  return FAMILIES.concat([c], rest).map(x => "'" + x + "'").join(',') + ',sans-serif';
}
function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

/* The client area's money format (index.html F.moneyIn): the member's language for the digits (Latin digits), a trailing € for EUR,
   a leading symbol otherwise. */
function numLoc(loc) { try { return Intl.NumberFormat.supportedLocalesOf([loc]).length ? loc + '-u-nu-latn' : 'en-GB'; } catch (e) { return 'en-GB'; } }
function moneyIn(n, dp, currency, loc) {
  if (n == null || isNaN(n)) return '—';
  dp = dp || 0;
  const v = Math.abs(n).toLocaleString(numLoc(loc || 'en-GB'), { minimumFractionDigits: dp, maximumFractionDigits: dp }), sign = n < 0 ? '-' : '';
  if (!currency) return sign + v;
  let sym; try { sym = new Intl.NumberFormat('de-DE', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).formatToParts(0).filter(p => p.type === 'currency')[0].value; } catch (e) { return sign + v + ' ' + currency; }
  return sign + (currency === 'EUR' ? v + sym : (/^[A-Za-z]{2,}$/.test(sym) ? sym + ' ' + v : sym + v));
}

/* The statement rows, as the client area builds them: every engine deal (closing deals = trades, opening deals with a cost =
   commission), adjustments and the deposits/withdrawals, oldest first; `after` = the balance after the row, counted back from the
   engine's current balance (M.balance). Falls back to the closed trades when the engine's deal list is incomplete. */
function events(h) {
  const es = h.es || {}, ev = [];
  const useE = !!(es.deals && es.deals.length && (es.historyTotal == null || (es.rows || 0) >= es.historyTotal * 0.98));
  if (useE) { es.deals.forEach(x => ev.push({ t: x.t, s: x.seq, k: x.open ? 'fee' : 'trade', amt: x.pl, sym: x.symbol, side: x.side, lots: x.lots, pos: x.pos })); (es.adj || []).forEach(x => ev.push({ t: x.t, s: x.seq, k: 'adj', amt: x.amt, type: x.type })); }
  else (h.closed || []).forEach(t => { if (t.closeTime && t.pl != null) ev.push({ t: +new Date(t.closeTime), k: 'trade', amt: t.pl, sym: t.symbol, side: String(t.dir || '').toUpperCase(), lots: t.lots, lab: t.label }); });
  (es.flows || []).forEach(f => ev.push({ t: f.t, s: f.seq, k: f.amt > 0 ? 'in' : 'out', amt: f.amt }));
  ev.sort((a, b) => (a.t - b.t) || ((a.s || 0) - (b.s || 0)));
  let run = h.M && h.M.balance != null ? +h.M.balance : 0;
  for (let i = ev.length - 1; i >= 0; i--) { ev[i].after = run; run -= ev[i].amt; }
  return { ev, start: run };
}

/* o: { lang, t: async English -> member's language, a, b (ms, the period [a, b)), from, to ('YYYY-MM-DD'), tz, cur, acct, name, cid } */
async function build(h, o) {
  const lang = String(o.lang || 'en').toLowerCase(), loc = LOCALE[lang] || lang, tz = o.tz || 'Europe/Berlin', cur = o.cur || '', va = o.acct || {};
  const L = {}; const words = ['Account statement', 'Client', 'Client ID', 'Account', 'Currency', 'Generated', 'Reference', 'Opening balance', 'Deposits', 'Withdrawals', 'Trading result',
    'Dividends, tax & adjustments', 'Closing balance', 'Performance', 'Return', 'Highest balance', 'Lowest balance', 'Account balance', 'Deposit', 'Withdrawal',
    'Time-weighted: deposits and withdrawals never count as profit or loss.', 'By market', 'Market', 'Trades', 'Amount', 'Account activity', 'Date', 'Details', 'Running balance',
    'Figures come straight from the FTM engine.', 'Win rate', 'Sell', 'Buy', 'Deposited', 'Withdrawn', 'Commission', 'Dividend', 'Tax', 'Credit', 'Interest', 'Adjustment'];
  for (const w of words) L[w] = o.t ? await o.t(w) : w;
  const tr = w => L[w] || w;
  const all = events(h), E = all.ev, a = o.a, b = o.b;
  const rows = E.filter(e => e.t >= a && e.t < b), before = E.filter(e => e.t < a);
  const open = before.length ? before[before.length - 1].after : all.start, close = rows.length ? rows[rows.length - 1].after : open;
  const dl = t => { try { return new Date(t).toLocaleDateString(loc, { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return new Date(t).toISOString().slice(0, 10); } };
  const fd = t => { try { return new Date(t).toLocaleString(loc, { timeZone: tz, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return new Date(t).toISOString().slice(0, 16).replace('T', ' '); } };
  const dY = v => { const q = String(v || '').split('-').map(Number); try { return new Date(Date.UTC(q[0], q[1] - 1, q[2], 12)).toLocaleDateString(loc, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return v; } };
  const now = o.now || Date.now(), rTo = Math.min(b - 1, now), range = o.from && o.to ? dY(o.from) + ' – ' + dY(o.to) : dl(a) + ' – ' + dl(rTo);
  let dep = 0, wd = 0, res = 0, adjT = 0, nT = 0, nW = 0; const pRes = {}, pKeys = [];
  rows.forEach((e, ix) => { if (e.k === 'in') dep += e.amt; else if (e.k === 'out') wd += -e.amt; else if (e.k === 'adj') adjT += e.amt; else { res += e.amt; const pk = e.pos || ('#' + ix); if (pRes[pk] === undefined) { pRes[pk] = { v: 0, c: false }; pKeys.push(pk); } pRes[pk].v += e.amt; if (e.k === 'trade') pRes[pk].c = true; } });
  pKeys.forEach(pk => { if (!pRes[pk].c) return; nT++; if (pRes[pk].v > 0.004) nW++; });
  const M = n => moneyIn(n, 2, cur, loc), S = n => (n > 0 ? '+' : (n < 0 ? '-' : '')) + moneyIn(Math.abs(n), 2, cur, loc), N = x => '<bdi dir="ltr">' + esc(x) + '</bdi>';
  const det = e => { if (e.k === 'adj') { const T = String(e.type || ''); return tr(/^DIVIDEND/.test(T) ? 'Dividend' : (T === 'TAX' ? 'Tax' : (T === 'CREDIT' ? 'Credit' : (/^COMMISSION/.test(T) ? 'Commission' : (T === 'INTEREST' ? 'Interest' : 'Adjustment'))))); }
    if (e.k === 'in') return tr('Deposited'); if (e.k === 'out') return tr('Withdrawn'); if (e.k === 'fee') return tr('Commission') + (e.sym ? ' · ' + e.sym : '');
    return (e.sym || '') + ' · ' + (/SELL/.test(String(e.side || '')) ? tr('Sell') : tr('Buy')) + (e.lots != null ? ' · ' + (+e.lots).toFixed(2) : ''); };
  const ym = String(o.from || '').slice(0, 7).replace('-', '');
  const ref = 'FTM-' + String(va.accountId || va.number || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase() + '-' + ym + '-' + rows.length;
  const dir = RTL.has(lang) ? 'rtl' : 'ltr';
  const css = '@page{size:A4;margin:14mm 14mm 18mm}*{box-sizing:border-box}body{margin:0;font-family:' + stack(lang) + ';color:#0B1440;font-size:11.5px;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
    + '.hd{background:#0B1440;color:#fff;border-radius:14px;padding:20px 24px;display:flex;justify-content:space-between;align-items:center;gap:16px}.lg{display:flex;align-items:center;gap:10px;font-weight:800;font-size:22px;letter-spacing:-.02em}'
    + '.hd h1{margin:0;font-size:18px;color:#E3B62F;font-weight:800}.meta{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0}'
    + '.meta div{border:1px solid #e3e6f0;border-radius:10px;padding:9px 12px}.meta span,.sum span{display:block;font-size:9.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#6b7393}.meta b{display:block;margin-top:3px;font-size:12px;overflow-wrap:anywhere}'
    + '.sum{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:0;border:1px solid #e3e6f0;border-radius:12px;overflow:hidden;margin-bottom:18px}.sum div{padding:12px;border-inline-end:1px solid #e3e6f0}.sum div:last-child{border:0;background:#fbf6e4}.sum b{display:block;margin-top:4px;font-size:14px;font-variant-numeric:tabular-nums}'
    + 'table{width:100%;border-collapse:collapse}th{text-align:start;font-size:9.5px;letter-spacing:.06em;text-transform:uppercase;color:#6b7393;border-bottom:2px solid #0B1440;padding:7px 6px}td{padding:7px 6px;border-bottom:1px solid #eceef5;font-variant-numeric:tabular-nums}tr{break-inside:avoid}thead{display:table-header-group}'
    + '.pf{border:1px solid #e3e6f0;border-radius:12px;padding:14px 14px 10px;margin-bottom:18px;break-inside:avoid}.pf-k{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:10px}.pf-k span{display:block;font-size:9.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#6b7393}.pf-k b{display:block;margin-top:3px;font-size:15px;font-variant-numeric:tabular-nums}.pf-k small{display:block;font-size:10px;color:#6b7393}.pf-c{display:block;width:100%;height:auto}.pf-n{margin:6px 0 0;font-size:10px;color:#6b7393}.pf-n i{display:inline-block;vertical-align:middle;margin:0 4px 0 8px}.pf-n i:first-child{margin-left:0}.pf-n .ln{width:16px;height:2px;background:#0B1440}.pf-n .dt{width:8px;height:8px;border-radius:50%}.pf-n .dt.in{background:#15803d}.pf-n .dt.out{background:#c81e2b}'
    + '.lg .lg-m{width:38px;height:38px;flex:none;display:block}.sh .shd{font-weight:600;color:#6b7393;font-size:11.5px;margin-inline-start:6px}.sh{font-size:13px;margin:6px 0 8px;color:#0B1440;break-after:avoid;page-break-after:avoid}.bm{margin-bottom:18px}.bm tr.tt td{font-weight:800;border-top:2px solid #0B1440}.n{text-align:end;white-space:nowrap}.up{color:#15803d}.dn{color:#c81e2b}.ft{margin-top:18px;padding-top:10px;border-top:2px solid #D4AF37;display:flex;justify-content:space-between;gap:12px;color:#6b7393;font-size:10px}';
  const chart = (() => {
    let t0 = a, t1 = Math.min(b, now); if (t1 <= t0) t1 = t0 + 864e5;
    let P = [[t0, open]]; rows.forEach(e => P.push([e.t, e.after])); P.push([t1, close]);
    if (Math.abs(open) < 0.005 && rows.length) { t0 = rows[0].t; P = P.slice(1); if (t1 <= t0) t1 = t0 + 864e5; }
    const vals = P.map(x => x[1]), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    const hiP = P.reduce((m, x) => x[1] > m[1] ? x : m, P[0]), loP = P.reduce((m, x) => x[1] < m[1] ? x : m, P[0]);
    const pad = (hi - lo) * 0.08 || Math.max(1, Math.abs(hi) * 0.02), y0 = lo - pad, y1 = hi + pad, W = 700, H = 210, Lm = 72, R = 12, T = 12, B = 26;
    const X = t => Lm + (W - Lm - R) * (t - t0) / (t1 - t0), Y = v => T + (H - T - B) * (y1 - v) / (y1 - y0);
    let d = 'M' + X(P[0][0]).toFixed(1) + ' ' + Y(P[0][1]).toFixed(1); for (let i = 1; i < P.length; i++) d += ' H' + X(P[i][0]).toFixed(1) + ' V' + Y(P[i][1]).toFixed(1);
    const area = d + ' V' + (H - B) + ' H' + X(t0).toFixed(1) + ' Z'; let grid = '';
    for (let k = 0; k <= 4; k++) { const v = y0 + (y1 - y0) * k / 4, yy = Y(v).toFixed(1); grid += '<line x1="' + Lm + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '" stroke="#eceef5"/><text x="' + (Lm - 8) + '" y="' + (+yy + 4) + '" text-anchor="end" font-size="10" fill="#6b7393">' + esc(moneyIn(v, 0, cur, loc)) + '</text>'; }
    const xl = '<text x="' + Lm + '" y="' + (H - 6) + '" font-size="10" fill="#6b7393">' + esc(o.from && t0 === a ? dY(o.from) : dl(t0)) + '</text><text x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end" font-size="10" fill="#6b7393">' + esc(o.to && t1 >= b - 1 ? dY(o.to) : dl(Math.min(t1, b - 1))) + '</text>' + (t1 - t0 > 20 * 864e5 ? '<text x="' + ((Lm + W - R) / 2) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="10" fill="#6b7393">' + esc(dl((t0 + t1) / 2)) + '</text>' : '');
    const dots = rows.filter(e => e.k === 'in' || e.k === 'out').map(e => '<circle cx="' + X(e.t).toFixed(1) + '" cy="' + Y(e.after).toFixed(1) + '" r="4" fill="' + (e.k === 'in' ? '#15803d' : '#c81e2b') + '" stroke="#fff" stroke-width="1.5"/>').join('');
    const sg = h.M && h.M.seg ? h.M.seg(a, b) : null, pc = sg ? sg.pct : null, hasF = rows.some(e => e.k === 'in' || e.k === 'out');
    const cx = (Lm + W - R) / 2, cy = (T + H - B) / 2, sz = 64;
    const wm = '<g opacity=".08" transform="translate(' + (cx - sz - 34).toFixed(1) + ',' + (cy - sz / 2).toFixed(1) + ')"><rect width="' + sz + '" height="' + sz + '" rx="16" fill="#0B1440"/><path d="M4 17l5-5 4 3 7-8" transform="translate(8,8) scale(2)" fill="none" stroke="#D4AF37" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><text x="' + (sz + 12) + '" y="' + (sz / 2 + 16) + '" font-size="46" font-weight="800" letter-spacing="-1.5" fill="#0B1440">FTM</text></g>';
    return '<h2 class="sh">' + esc(tr('Performance')) + ' <span class="shd">' + esc(range) + '</span></h2><div class="pf"><div class="pf-k"><div><span>' + esc(tr('Return')) + '</span><b class="' + (pc > 0 ? 'up' : (pc < 0 ? 'dn' : '')) + '">' + (pc == null ? '—' : (pc > 0 ? '+' : (pc < 0 ? '-' : '')) + Math.abs(pc).toFixed(2) + '%') + '</b></div><div><span>' + esc(tr('Highest balance')) + '</span><b>' + N(M(hiP[1])) + '</b><small>' + esc(dl(hiP[0])) + '</small></div><div><span>' + esc(tr('Lowest balance')) + '</span><b>' + N(M(loP[1])) + '</b><small>' + esc(dl(loP[0])) + '</small></div></div>'
      + '<svg class="pf-c" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" direction="ltr"><defs><linearGradient id="stG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D4AF37" stop-opacity=".28"/><stop offset="1" stop-color="#D4AF37" stop-opacity="0"/></linearGradient></defs>' + grid + wm + '<path d="' + area + '" fill="url(#stG)"/><path d="' + d + '" fill="none" stroke="#0B1440" stroke-width="2" stroke-linejoin="round"/>' + dots + xl + '</svg>'
      + '<p class="pf-n"><i class="ln"></i>' + esc(tr('Account balance')) + (hasF ? ' <i class="dt in"></i>' + esc(tr('Deposit')) + ' <i class="dt out"></i>' + esc(tr('Withdrawal')) : '') + ' · ' + esc(tr('Time-weighted: deposits and withdrawals never count as profit or loss.')) + '</p></div>';
  })();
  const byMarket = (() => {
    const by = {}, ks = []; rows.forEach(e => { if (e.k !== 'trade' && e.k !== 'fee') return; const k = e.sym || '—'; if (!by[k]) { by[k] = { n: 0, amt: 0 }; ks.push(k); } by[k].amt += e.amt; if (e.k === 'trade') by[k].n++; });
    if (!ks.length) return ''; ks.sort((x, y) => by[y].amt - by[x].amt); const tot = ks.reduce((s, k) => s + by[k].amt, 0);
    return '<h2 class="sh">' + esc(tr('By market')) + '</h2><table class="bm"><thead><tr><th>' + esc(tr('Market')) + '</th><th class="n">' + esc(tr('Trades')) + '</th><th class="n">' + esc(tr('Amount')) + '</th></tr></thead><tbody>'
      + ks.map(k => { const x = by[k]; return '<tr><td>' + esc(k) + '</td><td class="n">' + x.n + '</td><td class="n ' + (x.amt > 0 ? 'up' : (x.amt < 0 ? 'dn' : '')) + '">' + N(S(x.amt)) + '</td></tr>'; }).join('')
      + '<tr class="tt"><td>' + esc(tr('Trading result')) + '</td><td class="n">' + nT + '</td><td class="n ' + (tot > 0 ? 'up' : (tot < 0 ? 'dn' : '')) + '">' + N(S(tot)) + '</td></tr></tbody></table>';
  })();
  const logo = '<svg class="lg-m" width="38" height="38" viewBox="0 0 38 38" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="38" height="38" rx="10" fill="#1F3A93"/><path d="M4 18 10 11l4 4 6-8" transform="translate(7,7)" fill="none" stroke="#D4AF37" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const html = '<!doctype html><html lang="' + esc(lang) + '" dir="' + dir + '"><head><meta charset="utf-8"><title>' + esc(tr('Account statement') + ' · ' + range) + '</title><style>' + fonts() + css + '</style></head><body>'
    + '<div class="hd"><div class="lg" dir="ltr">' + logo + 'FTM</div><div style="text-align:end"><h1>' + esc(tr('Account statement')) + '</h1></div></div>'
    + '<div class="meta"><div><span>' + esc(tr('Client')) + '</span><b>' + esc(o.name || '—') + '</b></div><div><span>' + esc(tr('Client ID')) + '</span><b>' + esc(o.cid || '—') + '</b></div><div><span>' + esc(tr('Account')) + '</span><b>' + esc(((va.name || '') + ' ' + (va.number || '')).trim() || '—') + '</b></div><div><span>' + esc(tr('Currency')) + '</span><b>' + esc(cur || '—') + '</b></div><div><span>' + esc(tr('Generated')) + '</span><b>' + esc(fd(now)) + '</b></div><div><span>' + esc(tr('Reference')) + '</span><b>' + esc(ref) + '</b></div></div>'
    + '<div class="sum"><div><span>' + esc(tr('Opening balance')) + '</span><b>' + N(M(open)) + '</b></div><div><span>' + esc(tr('Deposits')) + '</span><b class="up">' + N(S(dep)) + '</b></div><div><span>' + esc(tr('Withdrawals')) + '</span><b class="dn">' + N(S(-wd)) + '</b></div><div><span>' + esc(tr('Trading result')) + '</span><b class="' + (res > 0 ? 'up' : (res < 0 ? 'dn' : '')) + '">' + N(S(res)) + '</b></div>' + (Math.abs(adjT) >= 0.005 ? '<div><span>' + esc(tr('Dividends, tax & adjustments')) + '</span><b class="' + (adjT > 0 ? 'up' : 'dn') + '">' + N(S(adjT)) + '</b></div>' : '') + '<div><span>' + esc(tr('Closing balance')) + '</span><b>' + N(M(close)) + '</b></div></div>'
    + chart + byMarket + (byMarket ? '<h2 class="sh">' + esc(tr('Account activity')) + '</h2>' : '')
    + '<table><thead><tr><th>' + esc(tr('Date')) + '</th><th>' + esc(tr('Details')) + '</th><th class="n">' + esc(tr('Amount')) + '</th><th class="n">' + esc(tr('Running balance')) + '</th></tr></thead><tbody>'
    + rows.map(e => '<tr><td>' + esc(fd(e.t)) + '</td><td>' + esc(det(e)) + '</td><td class="n ' + (e.amt > 0 ? 'up' : (e.amt < 0 ? 'dn' : '')) + '">' + N(S(e.amt)) + '</td><td class="n">' + N(M(e.after)) + '</td></tr>').join('')
    + '</tbody></table><div class="ft"><span>' + esc(tr('Figures come straight from the FTM engine.')) + '</span><span>' + esc(tr('Trades')) + ': ' + nT + ' · ' + esc(tr('Win rate')) + ': ' + (nT ? (nW / nT * 100).toFixed(2) : '0.00') + '%</span></div></body></html>';
  return { html, file: 'FTM-statement-' + String(o.from || '').slice(0, 7) + (va.number ? '-' + String(va.number).replace(/[^A-Za-z0-9]/g, '') : '') + '.pdf', sum: { open, close, dep, wd, res, adj: adjT, trades: nT, rows: rows.length } };
}

const FOOT = '<div style="width:100%;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;"><div style="background:#0b1640;color:#D4AF37;height:10mm;display:flex;align-items:center;justify-content:center;font-family:Arial,Helvetica,sans-serif;font-weight:700;font-size:10pt;">Invest today, secure tomorrow.</div></div>';

/* One headless Chromium per run, reused for every statement of the run. */
function Renderer() {
  let browser = null, dir = null;
  async function open() {
    if (browser) return;
    const chromium = require('@sparticuz/chromium'), puppeteer = require('puppeteer-core');
    browser = await puppeteer.launch({ args: chromium.args, executablePath: process.env.FTM_CHROME || await chromium.executablePath(), headless: true });
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ftm-st-'));
  }
  async function pdf(html) {
    await open();
    const f = path.join(dir, Math.random().toString(36).slice(2) + '.html'); fs.writeFileSync(f, html);
    const page = await browser.newPage();
    try {
      await page.goto('file://' + f, { waitUntil: 'load', timeout: 20000 });
      await page.evaluate(() => document.fonts.ready);
      return Buffer.from(await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: '<div></div>', footerTemplate: FOOT, margin: { top: '14mm', right: '14mm', bottom: '18mm', left: '14mm' } }));
    } finally { await page.close().catch(() => {}); try { fs.unlinkSync(f); } catch (e) {} }
  }
  async function close() { if (browser) { const b0 = browser; browser = null; await b0.close().catch(() => {}); } }
  return { open, pdf, close };
}

module.exports = { build, events, moneyIn, Renderer, FOOT };
