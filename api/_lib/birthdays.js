/* Birthday emails (owner 2 Dec 2026). Members give their birthday on the KYC page (saved on their login as
   user_metadata.birthday, YYYY-MM-DD); shareholders are on the FTM board (staff/board.json). The daily job
   /api/v1/birthday-cron sends each of them one birthday email on the day (Europe/Berlin), in their language.
   29 February birthdays are greeted on 28 February in other years. One email per person per year. */
const P = require('./push');
const Mail = require('./mail');
const Tpl = require('./passwordEmail');
const Person = require('./person');
const SITE = 'https://www.ftmwealthnation.com';
const STATE = 'birthdays/state.json';

function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function berlinDay(now) { const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now)); return p; }
function leap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
/* Is the birthday (YYYY-MM-DD or --MM-DD) today? today = 'YYYY-MM-DD' in Berlin. */
function isToday(bd, today) {
  const m = String(bd || '').match(/(\d{2})-(\d{2})$/); if (!m) return false;
  const md = m[1] + '-' + m[2], y = +today.slice(0, 4), t = today.slice(5);
  if (md === t) return true;
  return md === '02-29' && !leap(y) && t === '02-28';
}
function firstName(n, email) { return Person.first(n) || Person.fromEmail(email); }

async function emailFor(name, lang) {
  const t = x => P.tr(lang, x);
  const title = await t('Happy birthday from FTM');
  const body = '<p style="margin:0 0 14px;font-size:22px;line-height:1.35;font-weight:bold;color:#0b1640;">' + esc(name ? (await t('Happy birthday, {}!')).replace('{}', name) : await t('Happy birthday!')) + ' &#x1F382;</p>'
    + '<p style="margin:0 0 14px;font-size:15.5px;line-height:1.6;color:#3d4566;">' + esc(await t('Everyone at FTM wishes you a wonderful day and a year full of good health, joy and growth.')) + '</p>'
    + '<p style="margin:0 0 22px;font-size:15.5px;line-height:1.6;color:#3d4566;">' + esc(await t('Thank you for being part of FTM Wealth Nation.')) + '</p>'
    + '<a href="' + SITE + '/?app=1" style="display:inline-block;background:#E5323E;color:#ffffff;font-weight:bold;text-decoration:none;padding:13px 26px;border-radius:99px;">' + esc(await t('Open your FTM account')) + '</a>';
  return { subject: title, html: Tpl.shell(title, body, { head: true }) };
}

/* One run. o.now, o.users, o.board, o.send for tests. */
async function run(admin, o) {
  o = o || {}; const now = o.now || Date.now(), today = berlinDay(now), year = today.slice(0, 4), log = [];
  const Letter = require('./letter');
  const send = o.send || (m => Mail.sendMail(m));
  let users = o.users;
  if (!users) { users = []; for (let page = 1; page <= 50; page++) { const r = await admin.auth.admin.listUsers({ page, perPage: 1000 }); if (r.error) throw new Error(r.error.message); users.push(...(r.data.users || [])); if ((r.data.users || []).length < 1000) break; } }
  const board = o.board || { people: await require('./board').people(admin) };
  const S = await P.read(admin, STATE, { year, sent: [] });
  if (S.year !== year) { S.year = year; S.sent = []; }
  const sent = new Set(S.sent || []); let n = 0;
  const people = [];
  for (const u of users) { const md = u.user_metadata || {}; if (u.email && u.email_confirmed_at && isToday(md.birthday, today)) people.push({ key: 'u:' + u.id, email: u.email, name: await Person.firstFor(admin, u), u }); }
  (board.people || []).forEach(x => { if (x.email && isToday(x.birthday, today) && !people.some(p => p.email === x.email)) people.push({ key: 'sh:' + x.email, email: x.email, name: firstName(x.name, x.email) }); });
  for (const p of people) {
    if (sent.has(p.key)) continue;
    let lang = 'en'; if (p.u) { try { lang = Letter.langOf(p.u, await P.getBox(admin, P.midOf(p.u.id)).catch(() => null)); } catch (e) { lang = 'en'; } }
    const m = await emailFor(p.name, lang);
    try { await send({ to: p.email, subject: m.subject, html: m.html }); sent.add(p.key); n++; log.push('birthday ' + p.email); } catch (e) { log.push('failed ' + p.email); }
  }
  S.sent = [...sent]; await P.write(admin, STATE, S);
  log.push('birthday emails: ' + n + ' sent today (' + today + ')');
  return { log, sent: n };
}

module.exports = { run, isToday, emailFor, berlinDay };
