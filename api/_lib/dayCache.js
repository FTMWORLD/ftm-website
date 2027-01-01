/* One shared cache for the master account's day results (/api/v1/community?dayresult=).
   1 Dec 2026, FTM MACHINE: the website's day-result reads loaded the master's full statistics (/stats, 3 to 4 pages)
   from every serverless instance every 10 minutes (158 engine calls in one night); each load logs a throw-away
   terminal into the master account, and the broker then refused the master's logins. Now the day results of the
   last 45 days are built from ONE master load and kept in the community bucket (cache/dayresults.json); every
   instance reads that file, so the master's statistics are loaded at most once an hour, plus one refresh in the hour
   after 18:00 Berlin for the 6 p.m. post (see previewRefresh). A short lock keeps
   several instances from rebuilding at the same moment: they serve the previous result instead. */
const R = require('./results');
const FILE = 'cache/dayresults.json', LOCKF = 'cache/dayresults-lock.json';
const TTL = 3600e3, LOCK = 180e3, WINDOW_DAYS = 45;
/* preview=1 (the 6 p.m. post and the owner's preview) reads the cache as it is, except once: the first preview read in the
   hour after 18:00 Berlin rebuilds when the cache was built before 18:00, because trades close up to the last minute
   (owner 23 Nov) and that post is the one thing that needs the numbers of the last hour (FTM MACHINE, 1 Dec). */
function sixPm(now) { const [y, m, d] = new Date(now).toLocaleDateString('en-CA', { timeZone: R.TZ }).split('-').map(Number); return R.midnight(y, m, d, R.TZ) + 18 * 3600e3; }
function previewRefresh(W, now) { const six = sixPm(now); return now >= six && now < six + 3600e3 && (!W || !W.at || W.at < six); }

function dayData(h, day, now) {
  const [y, m, d] = day.split('-').map(Number), nx = new Date(Date.UTC(y, m - 1, d + 1));
  const c = R.dayCard(h, 'USD', y, m, d);
  let mtd = null, balance = null, cal = null, last24 = null;
  const zb = R.midnight(nx.getUTCFullYear(), nx.getUTCMonth() + 1, nx.getUTCDate(), R.TZ);
  const sg = h.M.seg(R.midnight(y, m, 1, R.TZ), zb);
  if (sg && isFinite(sg.pct)) mtd = +sg.pct.toFixed(2);
  const bv = h.M.balAt ? h.M.balAt(Math.min(zb, now)) : null; if (bv != null && isFinite(bv)) balance = +(+bv).toFixed(2);
  cal = []; for (let i = 1; i <= d; i++) { const a2 = R.midnight(y, m, i, R.TZ), n2 = new Date(Date.UTC(y, m - 1, i + 1)), z2 = R.midnight(n2.getUTCFullYear(), n2.getUTCMonth() + 1, n2.getUTCDate(), R.TZ), s2 = h.M.seg(a2, z2), k = R.realized(h, a2, z2).length;
    cal.push({ date: R.ymd ? R.ymd(y, m, i) : y + '-' + String(m).padStart(2, '0') + '-' + String(i).padStart(2, '0'), pct: s2 && isFinite(s2.pct) ? +s2.pct.toFixed(2) : 0, n: k }); }
  // the 6 p.m. post (owner 23 Nov): 18:00 the day before to 18:00 this day, Berlin time, with the same shared seg as every view
  const z3 = zb - 6 * 3600e3, a3 = R.midnight(y, m, d, R.TZ) - 6 * 3600e3, s3 = h.M.seg(a3, Math.min(z3, now)), n3 = R.realized(h, a3, z3).length;
  last24 = { from: a3, to: z3, pct: s3 && isFinite(s3.pct) ? +s3.pct.toFixed(2) : 0, n: n3 };
  // all time (owner 1 January 2027: the home page's live line says what FTM MACHINE made and traded since the account began, not last month)
  let all = null;
  try { const za = Math.min(zb, now), sa = h.M.seg(null, za); if (sa && isFinite(sa.pct)) all = { pct: +sa.pct.toFixed(2), n: R.realized(h, 0, za).length }; } catch (e) { all = null; }
  return { c, mtd, balance, cal, last24, all };
}
function build(h, day, now) {
  const days = {}, today = new Date(now).toLocaleDateString('en-CA', { timeZone: R.TZ });
  const list = new Set([day]); for (let i = 0; i <= WINDOW_DAYS; i++) list.add(new Date(now - i * 864e5).toLocaleDateString('en-CA', { timeZone: R.TZ }));
  for (const k of list) { try { days[k] = dayData(h, k, now); } catch (e) { /* a day the history cannot build is simply absent */ } }
  return { at: now, today, days };
}
/* S = store(admin) (read/write JSON in the bucket), master = () => Promise<{ h, reader }> (ONE engine load), day = 'YYYY-MM-DD'.
   o.preview: see previewRefresh. Resolves { data, from: 'cache' | 'stale' | 'fresh', h?, reader? }; data is null only when nothing can be served. */
async function get(S, master, day, o) {
  const now = (o && o.now) || Date.now();
  let W = null; try { W = await S.read(FILE, null); } catch (e) { W = null; }
  const has = W && W.days && W.days[day];
  if (has && now - W.at < TTL && !(o && o.preview && previewRefresh(W, now))) return { data: W.days[day], from: 'cache' };
  let lock = null; try { lock = await S.read(LOCKF, null); } catch (e) { lock = null; }
  if (has && lock && now - lock.at < LOCK) return { data: W.days[day], from: lock.failed ? 'offline' : 'stale', at: W.at };
  try { await S.write(LOCKF, { at: now }); } catch (e) { /* no lock: still only this instance's one load */ }
  /* the engine unreachable (10 Dec 2026): serve the day we already hold rather than nothing, so the homepage's live
     results and the social day reads stay up through an outage. Not for preview reads: the 6 p.m. and Saturday posts
     must fail loudly rather than publish figures from before the outage. */
  let mm; try { mm = await master(); } catch (e) {
    try { await S.write(LOCKF, { at: now, failed: true }); } catch (e2) { /* the next instance simply tries again */ }
    if (has && !(o && o.preview)) return { data: W.days[day], from: 'offline', at: W.at };
    throw e;
  }
  const N = build(mm.h, day, now);
  try { await S.write(FILE, N); } catch (e) { /* the result is still served */ }
  return { data: N.days[day] || null, from: 'fresh', h: mm.h, reader: mm.reader };
}
module.exports = { get, build, dayData, TTL, LOCK, FILE, LOCKF, WINDOW_DAYS, previewRefresh };
