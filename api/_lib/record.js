/* FTM's permanent record (owner 14 December 2026: "There should be records of basically everything. Everything.
   Every single thing." and "the board, let's say a board retires or is changed, records of all that should always
   remain").

   One append-only stream. Every day has its own file in the private community bucket at records/<YYYY-MM-DD>.json
   ({ items: [...] }). A day file is written to and read from, never trimmed and never deleted, so a record made today
   is still there in ten years. The old staff/log.json kept only the last 500 actions; it stays for the console's old
   calls, but this is the record that lasts.

   An entry is small and always the same shape:
     at     when it happened (ISO)
     kind   visit | member | staff | change | system
     who    who did it (an email for staff, a login id for a member, a day-key for a visitor)
     role   owner | staff | support | member | visitor | system
     what   a short verb, e.g. sign_up, login, connect_account, team_add, board_change
     target what it was done to (an email, an account number, a board seat...)
     detail one short line a person can read
     was    what it was before a change (only on kind "change")
     now    what it is after the change (only on kind "change")
     from   country, device, source of a visit

   Nothing here identifies a visitor. A visit's "who" is a salted hash of the address and browser that changes every
   day, so the same person is one visitor within a day and cannot be followed from one day to the next or back to a
   person. Members and staff are recorded by who they are, because they are signed in. */
const crypto = require('crypto');
const P = require('./push');
const DIR = 'records/';
const KINDS = ['visit', 'member', 'staff', 'change', 'system'];
const MAX_DAY = 20000;

const dayOf = (d) => new Date(d || Date.now()).toISOString().slice(0, 10);
const pathOf = (day) => DIR + day + '.json';
const cut = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);

/* The day key of a visitor: never stored anywhere else, never reversible, gone as a link tomorrow. */
function visitorKey(ip, ua, day) {
  const salt = String(process.env.SUPABASE_SERVICE_ROLE_KEY || 'ftm') + (day || dayOf());
  return crypto.createHmac('sha256', salt).update(String(ip || '') + '|' + String(ua || '')).digest('hex').slice(0, 12);
}

function clean(ev) {
  const e = {
    at: ev.at || new Date().toISOString(),
    kind: KINDS.indexOf(ev.kind) === -1 ? 'system' : ev.kind,
    who: cut(ev.who, 120),
    role: cut(ev.role, 16) || 'system',
    what: cut(ev.what, 40),
    target: cut(ev.target, 120),
    detail: cut(ev.detail, 240)
  };
  if (ev.was != null) e.was = cut(ev.was, 240);
  if (ev.now != null) e.now = cut(ev.now, 240);
  if (ev.from) {
    const f = {};
    ['country', 'device', 'source', 'page', 'lang'].forEach(k => { if (ev.from[k]) f[k] = cut(ev.from[k], 60); });
    if (Object.keys(f).length) e.from = f;
  }
  return e;
}

/* Add one or more entries to today's file (or to the day they happened on). Never throws: a record that cannot be
   written must not stop the thing the person was doing. */
async function add(admin, evs) {
  const list = (Array.isArray(evs) ? evs : [evs]).filter(Boolean).map(clean);
  if (!list.length || !admin) return 0;
  const byDay = {};
  list.forEach(e => { const d = dayOf(e.at); (byDay[d] = byDay[d] || []).push(e); });
  let done = 0;
  for (const day of Object.keys(byDay)) {
    for (let tries = 0; tries < 2; tries++) {
      try {
        const box = await P.read(admin, pathOf(day), { items: [] });
        const items = Array.isArray(box.items) ? box.items : [];
        if (items.length >= MAX_DAY) { done += byDay[day].length; break; }
        byDay[day].forEach(e => items.push(e));
        await P.write(admin, pathOf(day), { day, items });
        done += byDay[day].length; break;
      } catch (err) {
        if (tries) console.error('record add', day, err.message);
      }
    }
  }
  return done;
}

/* Every entry between two days, oldest first. Missing days are simply days with nothing in them. */
async function range(admin, fromDay, toDay) {
  const a = dayOf(fromDay || Date.now()), b = dayOf(toDay || Date.now());
  const days = [];
  for (let d = new Date(a + 'T00:00:00Z'); d.toISOString().slice(0, 10) <= b && days.length < 420; d.setUTCDate(d.getUTCDate() + 1)) days.push(d.toISOString().slice(0, 10));
  const out = [];
  for (const day of days) {
    const box = await P.read(admin, pathOf(day), null);
    if (box && Array.isArray(box.items)) box.items.forEach(e => out.push(e));
  }
  out.sort((x, y) => String(x.at).localeCompare(String(y.at)));
  return out;
}

/* What happened, counted by day and by hour, so the console can show a week at a glance. */
function summary(items) {
  const days = {}, hours = new Array(24).fill(0), kinds = {}, people = {};
  KINDS.forEach(k => { kinds[k] = 0; });
  (items || []).forEach(e => {
    const d = String(e.at).slice(0, 10), h = +String(e.at).slice(11, 13) || 0;
    const row = days[d] = days[d] || { day: d, all: 0, visit: 0, member: 0, staff: 0, change: 0, system: 0, hours: new Array(24).fill(0) };
    row.all++; if (row[e.kind] != null) row[e.kind]++;
    row.hours[h]++; hours[h]++;
    if (kinds[e.kind] != null) kinds[e.kind]++;
    if (e.kind !== 'visit' && e.who) people[e.who] = (people[e.who] || 0) + 1;
  });
  return {
    days: Object.keys(days).sort().map(k => days[k]),
    hours, kinds,
    people: Object.keys(people).sort((a, b) => people[b] - people[a]).slice(0, 20).map(k => ({ who: k, n: people[k] })),
    visitors: new Set((items || []).filter(e => e.kind === 'visit').map(e => e.who)).size,
    total: (items || []).length
  };
}

/* The first day FTM has a record for, so "All time" really means all of it. */
async function first(admin) {
  try {
    const r = await admin.storage.from(P.BUCKET).list('records', { limit: 1000, sortBy: { column: 'name', order: 'asc' } });
    if (r.error || !r.data) return null;
    const days = r.data.map(x => String(x.name || '').replace(/\.json$/, '')).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)).sort();
    return days[0] || null;
  } catch (e) { return null; }
}

module.exports = { add, range, summary, first, visitorKey, dayOf, KINDS, DIR, MAX_DAY };
