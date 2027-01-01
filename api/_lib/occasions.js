/* FTM greets its members on the days the world celebrates (owner 1 January 2027: "FTM must be sensitive to seasons,
   to times, to news, to events... always you begin with the particular event happening... and then look for a way to
   link it to FTM").

   What today is comes from the same calendar as the site's music (data/daymusic.json, the public holidays of all 207
   countries, nothing typed by hand): a world day (kept by at least eight countries: New Year, Christmas, Easter, Eid,
   Diwali, the Lunar New Year, Workers' Day) is sent to every member; a national day goes to the members of that
   country (the country they signed up from, until Know Your Customer gives a better one). Days of mourning and
   remembrance are never greeted.

   Every greeting starts with the day and then leads back to FTM: on New Year's Day what FTM MACHINE did last year
   (the real figures of the FTM master account from the December letter and the seven-year record) and what the new
   year holds; on every other day the month so far when it is in profit, and the one truth every day shares: FTM
   MACHINE keeps working while the member celebrates. One email per person per occasion per year, in their language,
   resumable like every FTM send. The daily job is /api/v1/occasion-cron. */
const P = require('./push');
const Day = require('./daymusic');
const Letter = require('./letter');
const Person = require('./person');
const Mail = require('./mail');
const Tpl = require('./passwordEmail');

const SITE = () => (process.env.SITE_URL || 'https://www.ftmwealthnation.com').replace(/\/$/, '');
const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const p = t => '<p style="font-size:15.5px;line-height:1.6;color:#3d4566;margin:0 0 14px;">' + t + '</p>';
const big = t => '<p style="margin:0 0 14px;font-size:24px;line-height:1.3;font-weight:bold;color:#0b1640;">' + t + '</p>';
const box = t => '<p style="font-size:16px;line-height:1.5;color:#0b1640;margin:0 0 12px;padding:14px 16px;border:1px solid #D4AF37;border-radius:10px;background:#fbf7e8;"><b>' + t + '</b></p>';
const BTN = (href, t) => '<p style="margin:22px 0 8px;"><a href="' + esc(href) + '" style="display:inline-block;background:#E5323E;color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 26px;border-radius:999px;font-size:15px;">' + esc(t) + '</a></p>';
const pct = v => (v > 0 ? '+' : v < 0 ? '-' : '') + Math.abs(+v).toFixed(2) + '%';

/* The greeting for a kind of day. {day} = the day's own name from the calendar, {name} = the member's first name. */
const WORDS = {
  newyear: { subject: 'Happy New Year from FTM', hi: 'Happy New Year, {name}!', hi0: 'Happy New Year!',
    wish: 'Everyone at FTM wishes you a year of good health, peace and growth.' },
  noel: { subject: 'Merry Christmas from FTM', hi: 'Merry Christmas, {name}!', hi0: 'Merry Christmas!',
    wish: 'Everyone at FTM wishes you warm days with the people you love.' },
  easter: { subject: 'Happy {day} from FTM', hi: 'Happy {day}, {name}!', hi0: 'Happy {day}!',
    wish: 'Everyone at FTM wishes you a peaceful and joyful day.' },
  eid: { subject: '{day} Mubarak from FTM', hi: '{day} Mubarak, {name}!', hi0: '{day} Mubarak!',
    wish: 'Everyone at FTM wishes you and your family a blessed day.' },
  diwali: { subject: 'Happy {day} from FTM', hi: 'Happy {day}, {name}!', hi0: 'Happy {day}!',
    wish: 'Everyone at FTM wishes you light, prosperity and joy.' },
  lunar: { subject: 'Happy Lunar New Year from FTM', hi: 'Happy Lunar New Year, {name}!', hi0: 'Happy Lunar New Year!',
    wish: 'Everyone at FTM wishes you a year of fortune, health and peace.' },
  peace: { subject: 'Happy {day} from FTM', hi: 'Happy {day}, {name}!', hi0: 'Happy {day}!',
    wish: 'Everyone at FTM wishes you a good day.' },
  nat: { subject: 'Happy {day} from FTM', hi: 'Happy {day}, {name}!', hi0: 'Happy {day}!',
    wish: 'Everyone at FTM celebrates with you today.' }
};
const COMMON = {
  work: 'While you celebrate, FTM MACHINE keeps working: in the market around the clock, with fixed rules and no emotions.',
  month: 'The FTM master account this month',
  every: 'Every trade is on our website, open to anyone, with the date, the market and the result.',
  cta: 'Open my client area'
};
/* The picture that flashes at the top of the email (owner 1 January 2027: "the New Year has fireworks... something that
   just flashes in their screen"): a looping animation FTM drew itself, served from the site. */
const ART = { newyear: '/email-fireworks.gif' };
const NY = {
  h_last: 'How FTM MACHINE did in {year}',
  last: 'On the FTM master account, the account every FTM member can watch, FTM MACHINE closed {year} at {pct}, with {n} trades, every one of them taken automatically.',
  last0: 'On the FTM master account, the account every FTM member can watch, FTM MACHINE closed {year} at {pct}, every trade taken automatically.',
  record: 'Seven years, every year in profit. Every trade is on our website.',
  h_next: 'What {year} holds',
  next: 'The same fixed rules, and FTM MACHINE working in your account while you live your life.'
};

/* What today asks FTM to greet. world: to everyone; nat: to the members of those countries. */
function todays(at) {
  const t = Day.today(at), out = [];
  (t.events || []).forEach(e => {
    if (!e || !e.t || e.s === 'remember') return;
    const kind = e.nat ? 'nat' : (WORDS[e.s] ? e.s : (e.n >= 8 ? 'peace' : ''));
    if (!kind) return;
    if (kind === 'nat') { const cc = String(e.c || e.cc || '').split(' ').filter(Boolean); if (!cc.length) return; out.push({ key: t.md + ':' + e.t.replace(/\W+/g, '_') + ':' + cc.join('_'), kind, day: e.t.replace(/,.*$/, ''), cc, year: t.day.slice(0, 4) }); }
    else if (e.n >= 8) out.push({ key: t.md + ':' + kind, kind, day: e.t.replace(/,.*$/, ''), cc: null, year: t.day.slice(0, 4) });
  });
  return { day: t.day, year: t.day.slice(0, 4), list: out };
}

/* Last year's real figures from the December letter (the same engine figures the letter and the dashboards use). */
async function lastYear(admin, year) {
  try {
    const y = String(+year - 1), ix = await Letter.readIndex(admin);
    const dec = ix.items.filter(x => x.month === y + '-12').pop();
    const L = dec && await Letter.get(admin, dec.id);
    if (!L || !L.figs || L.figs.ytd_pct == null) return null;
    let n = 0, all = true;
    for (let m = 1; m <= 12; m++) {
      const row = ix.items.filter(x => x.month === y + '-' + String(m).padStart(2, '0')).pop();
      const M = row && (row.id === dec.id ? L : await Letter.get(admin, row.id));
      if (M && M.figs && M.figs.trades != null) n += +M.figs.trades; else all = false;
    }
    return { year: y, pct: +L.figs.ytd_pct, trades: all ? n : null };
  } catch (e) { return null; }
}

/* The month so far on the FTM master account, read from the same day card the homepage shows (yesterday in FTM time),
   and only when it is in profit. */
async function monthSoFar(at) {
  try {
    const d = new Date((at || Date.now()) - 864e5);
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    const r = await Promise.race([fetch(SITE() + '/api/v1/community?dayresult=' + day), new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT')), 6000))]);
    const j = r.ok ? await r.json() : null;
    return j && j.ok && typeof j.mtd === 'number' && j.mtd > 0 && String(j.date || '').slice(0, 7) === day.slice(0, 7) ? j.mtd : null;
  } catch (e) { return null; }
}

function fill(s, v) { return String(s || '').replace(/\{(\w+)\}/g, (m, k) => (v[k] == null ? m : String(v[k]))); }

/* The words of one occasion in one language, translated once per run. */
async function wordsFor(occ, lang, memo) {
  const W = Object.assign({}, WORDS[occ.kind], COMMON, occ.kind === 'newyear' ? NY : {});
  Object.keys(W).forEach(k => { W[k] = fill(W[k], { day: occ.day }); });
  if (!lang || lang === 'en' || !process.env.ANTHROPIC_API_KEY || !Letter.LANG_EN[lang]) return W;
  const k = occ.key + ':' + lang;
  if (!memo[k]) memo[k] = (async () => { try { return Object.assign({}, W, await Letter.translate(W, lang)); } catch (e) { return W; } })();
  return memo[k];
}

function emailFor(occ, w, name, figs) {
  const y = +occ.year, v = { name: esc(name), year: y - 1 };
  const art = ART[occ.kind] ? '<img src="' + SITE() + ART[occ.kind] + '" width="600" alt="" style="display:block;width:100%;max-width:600px;height:auto;border-radius:12px;margin:0 0 18px;">' : '';
  let body = art + big(esc(fill(name ? w.hi : w.hi0, v))) + p(esc(w.wish));
  if (occ.kind === 'newyear') {
    if (figs.last) {
      body += '<p style="font-size:18px;font-weight:bold;color:#0b1640;margin:24px 0 10px;">' + esc(fill(w.h_last, v)) + '</p>'
        + box(esc(fill(figs.last.trades != null ? w.last : w.last0, { year: y - 1, pct: pct(figs.last.pct), n: figs.last.trades })))
        + p(esc(w.record));
    } else body += p(esc(w.record));
    body += '<p style="font-size:18px;font-weight:bold;color:#0b1640;margin:24px 0 10px;">' + esc(fill(w.h_next, { year: y })) + '</p>' + p(esc(w.next));
  } else {
    body += p(esc(w.work));
    if (figs.mtd != null && figs.mtd > 0) body += box(esc(w.month) + ': ' + pct(figs.mtd)) + p(esc(w.every));
  }
  body += BTN(SITE() + '/?app=1', w.cta);
  const subject = fill(w.subject, v);
  return { subject, html: Tpl.shell(subject, body, { head: true, pre: fill(w.wish, v) }) };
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
function countryOf(u) { const m = (u && u.user_metadata) || {}; return String(m.kyc_cc || m.ftm_cc || '').toUpperCase().slice(0, 2); }

/* One run. o: { now, users, send, deadline, dry } for tests. State: occasions/<year>.json { sent: { key: [uid...] } }. */
async function run(admin, o) {
  o = o || {}; const now = o.now || Date.now(), deadline = o.deadline || (Date.now() + 40000), log = [];
  const T = todays(now), send = o.send || (m => Mail.sendMail(m));
  if (!T.list.length) return { day: T.day, sent: 0, more: false, log: ['nothing to greet on ' + T.day] };
  const STATE = 'occasions/' + T.year + '.json';
  const S = Object.assign({ sent: {} }, await P.read(admin, STATE, null) || {});
  const all = o.users || await users(admin), memo = {};
  const figs = {};
  let n = 0, more = false;
  for (const occ of T.list) {
    const done = new Set(S.sent[occ.key] || []);
    const to = all.filter(u => u && u.email && u.id && u.email_confirmed_at && !done.has(u.id) && (!occ.cc || occ.cc.indexOf(countryOf(u)) !== -1));
    if (!to.length) { log.push(occ.key + ': everyone greeted'); continue; }
    if (occ.kind === 'newyear' && figs.last === undefined) figs.last = await lastYear(admin, T.year);
    if (occ.kind !== 'newyear' && figs.mtd === undefined) figs.mtd = o.mtd !== undefined ? o.mtd : await monthSoFar(now);
    for (const u of to) {
      if (Date.now() > deadline) { more = true; break; }
      let lang = 'en'; try { lang = Letter.langOf(u, await P.getBox(admin, P.midOf(u.id)).catch(() => null)); } catch (e) { lang = 'en'; }
      try {
        const name = (await Person.firstFor(admin, u).catch(() => '')) || '';
        const m = emailFor(occ, await wordsFor(occ, lang, memo), name, figs);
        if (!o.dry) { await send({ to: u.email, subject: m.subject, html: m.html }); await require('./record').add(admin, { kind: 'member', who: u.email, role: 'member', what: 'occasion_email', target: occ.day, detail: lang }).catch(() => {}); }
        n++; log.push(occ.key + ' ' + u.email + ' ' + lang);
      } catch (e) { log.push(occ.key + ' ' + u.email + ' failed: ' + String(e.message || '').slice(0, 60)); }
      done.add(u.id); S.sent[occ.key] = [...done];
      if (done.size % 20 === 0 && !o.dry) await P.write(admin, STATE, S);
    }
    if (more) break;
  }
  if (!o.dry) await P.write(admin, STATE, S);
  log.push('occasions ' + T.day + ': ' + n + ' sent');
  return { day: T.day, list: T.list, sent: n, more, log };
}

module.exports = { run, todays, emailFor, wordsFor, lastYear, WORDS, COMMON, NY, ART };
