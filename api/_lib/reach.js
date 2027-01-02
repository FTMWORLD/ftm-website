/* Nobody goes a week without hearing from FTM (owner 20 December 2026: "every single email that has signed up or
   logged in FTM, we should always find a way to reach them minimum every week. Okay, something somehow should cause
   an email to happen to them").

   Most members are reached by something true for them: the week result of their own accounts (results.js, Saturday),
   the monthly statement, a birthday, an approval, a renewal, the monthly letter. The people who fall through are the
   ones with no account of their own - they get no result email, because there are no figures of theirs to send.
   This is the sweep that catches them, and anyone else the week's own emails did not reach: on Sunday it reads who
   the week result already went to and writes to everybody else, once, with FTM MACHINE's own week and what changed
   on FTM that week.

   It never sends twice: the week result's own list (results/own-week-<date>.json) and this sweep's list
   (reach/week-<date>.json) are both counted, so a member is written to once a week by one of the two, never by both.
   Resumable like every other FTM send: it writes its list as it goes and carries on where it stopped. */
const P = require('./push');
const R = require('./results');
const Letter = require('./letter');
const Person = require('./person');
const Tpl = require('./passwordEmail');
const Mail = require('./mail');

const TZ = process.env.FTM_TZ || 'Europe/Berlin';
const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const p = t => '<p style="font-size:15px;line-height:1.6;color:#1a2246;margin:0 0 14px;">' + t + '</p>';
const box = t => '<p style="font-size:16px;line-height:1.5;color:#0b1640;margin:0 0 12px;padding:14px 16px;border:1px solid #D4AF37;border-radius:10px;background:#fbf7e8;"><b>' + t + '</b></p>';
const BTN = (href, t) => '<p style="margin:22px 0 8px;"><a href="' + esc(href) + '" style="display:inline-block;background:#E5323E;color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:999px;">' + esc(t) + '</a></p>';
const site = () => (process.env.SITE_URL || 'https://www.ftmwealthnation.com').replace(/\/$/, '');

/* The Saturday that closed the week we are reporting, in FTM time. */
function weekKey(ms) {
  const P0 = R.parts(ms, TZ);
  /* On a Saturday the week that closed today is still being emailed, so the sweep works on the Saturday before. */
  const back = (P0.wd + 1) % 7 || 7;
  const t = new Date(Date.UTC(P0.y, P0.m - 1, P0.d - back));
  return 'week-' + R.ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

async function users(admin) {
  const out = [];
  for (let page = 1; page <= 50; page++) {
    const r = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (r.error) throw new Error(r.error.message);
    out.push(...(r.data.users || []));
    if ((r.data.users || []).length < 1000) break;
  }
  return out;
}

/* What changed on FTM that members can see, newest first, from the file the monthly letter reads. */
function changes(n) {
  try {
    const list = require('../../data/changes.json') || [];
    return list.slice(-n).reverse().map(x => String(x.text || x.what || '')).filter(Boolean);
  } catch (e) { return []; }
}

async function weekFigure(admin) {
  try {
    const post = ((await P.read(admin, 'posts.json', { posts: [] })).posts || []).filter(x => x && x.res && /^week-/.test(x.res)).pop();
    if (post && post.card && typeof post.card.pct === 'number') return post.card.pct;
  } catch (e) {}
  return null;
}

/* Owner 2 January 2027: the FTM ladder (where to start, by what a person has) goes into the free-account emails and,
   from time to time, into what every member gets: every fourth week of the year the sweep adds one paragraph. */
function ladderWeek(now) { const d = new Date(now || Date.now()); const w = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 6048e5); return w % 4 === 1; }

async function letterFor(admin, u, box0, fig, what) {
  const lang = Letter.langOf(u, box0);
  const name = (await Person.firstFor(admin, u).catch(() => '')) || '';
  const W = { subject: 'This week at FTM', title: 'This week at FTM',
    hi: name ? 'Hello ' + name + ',' : 'Hello,',
    l1: 'Here is FTM MACHINE\u2019s week on the FTM master account, the account every FTM member can watch.',
    none: 'FTM MACHINE traded through the week on the FTM master account, the account every FTM member can watch. Open your client area to see every trade it took.',
    week: 'The week on the FTM master account',
    l2: 'Every trade is on our website, open to anyone, with the date, the market and the result.',
    chg: 'New on FTM this week',
    cta: 'Open my client area',
    ladder: 'Where do you start? The FTM ladder: under 2,000 euros an FTM prop account (500 euros opens a 50,000 account, half of the profit is yours); from about 2,000 euros your own trading account or FTM Investment from 1,000 euros; then FTM shares. At every rung you can be an FTM affiliate.' };
  const w = (!lang || lang === 'en' || !process.env.ANTHROPIC_API_KEY) ? W
    : await (async () => { try { const L = require('./letter'); if (!L.LANG_EN[lang]) return W; return Object.assign({}, W, await L.translate(W, lang)); } catch (e) { return W; } })();
  const figure = fig == null ? '' : (fig > 0 ? '+' : fig < 0 ? '-' : '') + Math.abs(fig).toFixed(2) + '%';
  const body = p(esc(w.hi))
    + (figure ? p(esc(w.l1)) + box(esc(w.week) + ': ' + esc(figure)) + p(esc(w.l2)) : p(esc(w.none)))
    + (what.length ? box(esc(w.chg) + ': ' + esc(what[0])) : '')
    + (ladderWeek() ? p(esc(w.ladder)) : '')
    + BTN(site() + '/', w.cta);
  return { subject: w.subject, html: Tpl.shell(w.title, body) };
}

/* o: { key?, deadline?, dry?, only? } */
async function run(admin, o) {
  o = o || {};
  const deadline = o.deadline || (Date.now() + 25000);
  const key = o.key || weekKey(Date.now());
  const log = []; let more = false;
  const own = await P.read(admin, 'results/own-' + key + '.json', null);
  const reached = new Set((own && own.done) || []);
  const S = Object.assign({ done: [], sent: 0, failed: 0 }, await P.read(admin, 'reach/' + key + '.json', null) || {});
  const had = new Set(S.done);
  const fig = await weekFigure(admin), what = changes(1);
  let now = 0;
  const all = o.users || await users(admin);
  for (const u of all) {
    if (Date.now() > deadline) { more = true; break; }
    if (!u || !u.email || !u.id) continue;
    if (reached.has(u.id) || had.has(u.id)) continue;
    if (o.only && String(o.only).toLowerCase() !== String(u.email).toLowerCase()) continue;
    try {
      const box0 = await P.getBox(admin, P.midOf(u.id)).catch(() => null);
      const m = await letterFor(admin, u, box0, fig, what);
      if (!o.dry) await Mail.sendMail({ to: u.email, subject: m.subject, html: m.html });
      S.sent++; now++; log.push(u.email + ' reached');
    } catch (e) { S.failed++; log.push(u.email + ' failed: ' + String(e.message || '').slice(0, 60)); }
    S.done.push(u.id); had.add(u.id);
    if (S.done.length % 20 === 0 && !o.dry) await P.write(admin, 'reach/' + key + '.json', S);
  }
  if (!o.dry) await P.write(admin, 'reach/' + key + '.json', S);
  /* `sent` is what this run sent, `total` what the week has sent so far: a run that finds nothing left to do
     must be able to say so. */
  return { key, more, sent: now, total: S.sent, failed: S.failed, already: reached.size, log };
}

module.exports = { ladderWeek, run, weekKey, letterFor, changes };
