/* One-off announcements to every member, sent by the daily news-cron instead of waiting for someone to press Send in
   the staff console (owner 10 Dec 2026: "Post them, send them the emails yourself ... I don't have the time").

   Each announcement is a file in data/announcements, so its exact words are reviewable in git before they go out.
   It is sent at most once per confirmed account, ever: the ids already served are kept in Supabase storage and
   written after every single send, so a crash, a timeout or a second cron hop can only resume, never repeat. A lock
   keeps two hops from overlapping. Same email design as every other FTM notice (navy footer, logo, unsubscribe). */
const fs = require('fs');
const path = require('path');
const P = require('./push');
const Notices = require('./notices');

const DIR = path.join(__dirname, '..', '..', 'data', 'announcements');
const keyOf = id => 'notices/announce-' + String(id).replace(/[^a-z0-9_-]/gi, '').slice(0, 48) + '.json';

/* Every announcement file that is complete enough to send. A half-written file is skipped, never sent. */
function queued(dir) {
  let names = [];
  try { names = fs.readdirSync(dir || DIR).filter(f => /\.json$/.test(f)).sort(); } catch (e) { return []; }
  const out = [];
  for (const f of names) {
    let a = null;
    try { a = JSON.parse(fs.readFileSync(path.join(dir || DIR, f), 'utf8')); } catch (e) { continue; }
    if (a && a.id && a.subject && a.title && a.text) out.push(a);
  }
  return out;
}

async function confirmed(admin) {
  const users = [];
  for (let page = 1; page <= 50; page++) {
    const r = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (r.error) throw new Error(r.error.message);
    users.push(...(r.data.users || []));
    if ((r.data.users || []).length < 1000) break;
  }
  return users.filter(u => u.email && u.email_confirmed_at);
}

async function send(admin, o) {
  o = o || {};
  // o.now lets the test drive the clock, so "stopped by its deadline and resumed" is checked without relying on timing
  const now = o.now || Date.now;
  const deadline = o.deadline || (now() + 25000), log = [];
  const list = queued(o.dir);
  if (!list.length) return { more: false, log };
  let more = false, users = null;
  for (const a of list) {
    const key = keyOf(a.id);
    const S = Object.assign({ done: [], sent: 0, failed: 0, finished: false }, (await P.read(admin, key, null)) || {});
    if (S.finished) continue;
    const lock = await P.read(admin, key.replace('.json', '-lock.json'), null);
    if (!o.chain && lock && lock.until > now()) { log.push(a.id + ': already being sent'); continue; }
    await P.write(admin, key.replace('.json', '-lock.json'), { until: deadline + 40000 });
    if (!users) users = await confirmed(admin);
    const have = new Set(S.done), queue = users.filter(u => !have.has(u.id));
    if (!queue.length) { S.finished = true; await P.write(admin, key, S); log.push(a.id + ': everyone has it (' + S.sent + ' sent)'); continue; }
    for (const u of queue) {
      if (now() > deadline) { more = true; break; }
      let via = null;
      try { via = (await Notices.custom(admin, u, { subject: a.subject, title: a.title, text: a.text, button: a.button || '', link: a.link || '' })).via; }
      catch (e) { console.error('announce', String(e && e.message || e).slice(0, 120)); }
      if (via) S.sent++; else S.failed++;
      // written after every send, so an interrupted run can only resume
      S.done.push(u.id); have.add(u.id);
      await P.write(admin, key, S);
    }
    if (!more && S.done.length >= users.length) S.finished = true;
    await P.write(admin, key, S);
    log.push(a.id + ': ' + S.sent + ' sent, ' + S.failed + ' failed, ' + (S.finished ? 'done' : 'more to go'));
  }
  return { more, log };
}

module.exports = { send, queued, keyOf, DIR };
