/* FTM shares (owner 2 Dec 2026): the shareholders of Follow The Market Ltd. in the staff console (tab "Shares").
   Stored only in the private bucket at staff/shares.json, never in this public repository. Owners (or a team member
   given the "shares" right) see and change it. Collections:
     holders     principal or public shareholder: name, group, share %, since (YYYY-MM), serial, email, birthday, role, note
     investments money a holder put in: holder id, date, amount, currency, note
     payouts     money paid to a holder: holder id, date, amount, currency, kind (dividend, birthday bonus, payout), note
     prices      share price per year: year, price of 1%, currency
     rules       short text rules (when payouts happen, how the price rises)
     events      meetings and dates: title, date or "last Saturday of December", status, note
     seats       the executive board of FTM (owner 13 Dec 2026): title, the person's name, email, the unit they
                 carry and a note. Shown at the top of the staff console's Board tab, above the company figures,
                 so that opening Board shows who runs FTM before it shows what FTM did. A seat with no name
                 reads "Not named yet" and is not hidden: an empty seat is information.
   The birthday cron (api/v1/birthday-cron.js) greets holders with an email and a birthday on their birthday. */
const P = require('./push');
const FILE = 'staff/shares.json';
const CURS = ['EUR', 'USD', 'GBP', 'NGN'];
function id() { return Math.random().toString(36).slice(2, 10); }
const s = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const num = v => { if (v === '' || v == null) return null; const x = +v; return isFinite(x) ? Math.round(x * 100) / 100 : null; };
const date = v => { const d = s(v, 10); return /^\d{4}-\d{2}(-\d{2})?$/.test(d) || /^--\d{2}-\d{2}$/.test(d) ? d : null; };
const cur = v => CURS.indexOf(String(v || '').toUpperCase()) !== -1 ? String(v).toUpperCase() : 'EUR';
const GROUPS = ['principal', 'public', 'early'];
const keep = x => /^[a-z0-9]{4,12}$/.test(String(x || '')) ? String(x) : id();
const CLEAN = {
  holders: x => { const e = s(x.email, 160).toLowerCase(), sh = num(x.share), ls = num(x.lost); return { id: keep(x.id), name: s(x.name, 80) || 'Unnamed', group: GROUPS.indexOf(x.group) !== -1 ? x.group : 'principal', share: sh != null && sh >= 0 && sh <= 100 ? sh : null, since: date(x.since), serial: s(x.serial, 12), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : '', birthday: date(x.birthday), role: s(x.role, 60), unit: s(x.unit, 60), lost: ls != null && ls >= 0 ? ls : null, lostCur: cur(x.lostCur), note: s(x.note, 400) }; },
  investments: x => ({ id: keep(x.id), holder: s(x.holder, 12), date: date(x.date), amount: num(x.amount), cur: cur(x.cur), note: s(x.note, 200) }),
  payouts: x => ({ id: keep(x.id), holder: s(x.holder, 12), date: date(x.date), amount: num(x.amount), cur: cur(x.cur), kind: ['dividend', 'birthday bonus', 'payout'].indexOf(x.kind) !== -1 ? x.kind : 'payout', note: s(x.note, 200) }),
  prices: x => ({ id: keep(x.id), year: /^\d{4}$/.test(String(x.year)) ? String(x.year) : '', price: num(x.price), cur: cur(x.cur), note: s(x.note, 200) }),
  rules: x => ({ id: keep(x.id), text: s(x.text, 300) }),
  claims: x => { const e = s(x.email, 160).toLowerCase(), ls = num(x.lost); return { id: keep(x.id), name: s(x.name, 80) || 'Unnamed', email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : '', lost: ls != null && ls >= 0 ? ls : null, cur: cur(x.cur), when: date(x.when), proof: s(x.proof, 300), status: ['pending', 'verified', 'rejected'].indexOf(x.status) !== -1 ? x.status : 'pending', holder: s(x.holder, 12), by: s(x.by, 160), at: s(x.at, 40), note: s(x.note, 300) }; },
  events: x => ({ id: keep(x.id), title: s(x.title, 100) || 'Event', date: date(x.date), rule: x.rule === 'last-saturday-december' ? x.rule : '', status: ['planned', 'decided', 'done', 'not yet decided'].indexOf(x.status) !== -1 ? x.status : 'planned', note: s(x.note, 300) }),
  seats: x => { const e = s(x.email, 160).toLowerCase(), o = +x.order, ph = s(x.photo, 12).replace(/[^a-f0-9]/g, ''); return { id: keep(x.id), title: s(x.title, 60) || 'Seat', short: s(x.short, 8), name: s(x.name, 80), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : '', unit: s(x.unit, 80), candidates: s(x.candidates, 200), memoriam: s(x.memoriam, 120), note: s(x.note, 300), photo: ph, order: isFinite(o) ? Math.max(0, Math.min(99, Math.round(o))) : 50 }; }
};
const KEYS = Object.keys(CLEAN);
/* Owner 15 December 2026: "there are a group of people who lost money in FTM when we were having different
   passions that we are failing ... they will be part of people who I will give them 10% of FTM public shares.
   All of them join together equal to 10%. So when ... money is allocated, 10% of the public share dividend
   goes to them and the shares amongst them. And they see it in their portfolio."
   So the early members are a third group of holders. The public pot (the share of every euro the board's rule
   gives the public holders) is divided EARLY_PCT to the early group and the rest to the ordinary public
   holders. Inside the early group each member's part follows what they lost, and an equal part where no loss
   is recorded, so nobody is left out by a missing figure. */
const EARLY_PCT = 10;
/* What one holder gets of their group's pot, as a percentage of that pot. */
function sliceOf(holders, h) {
  const list = (holders || []).filter(x => x.group === h.group);
  if (h.group === 'early') {
    const lost = list.reduce((a, x) => a + (+x.lost > 0 ? +x.lost : 0), 0);
    if (lost > 0 && +h.lost > 0) return Math.round(+h.lost / lost * 10000) / 100;
    if (lost > 0) return 0;
    return list.length ? Math.round(1 / list.length * 10000) / 100 : 0;
  }
  const tot = list.reduce((a, x) => a + (+x.share > 0 ? +x.share : 0), 0);
  return tot > 0 && +h.share > 0 ? Math.round(+h.share / tot * 10000) / 100 : 0;
}
/* The share of every euro FTM takes in that reaches this holder's group, before their own slice of it. */
function groupPctOf(group, split) {
  const pct = k => { if (Array.isArray(split)) { const r = split.filter(s => s.key === k)[0]; return r ? +r.pct || 0 : 0; } return +(split && split[k]) || 0; };
  const pub = pct('public');
  if (group === 'early') return Math.round(pub * EARLY_PCT) / 100;
  if (group === 'public') return Math.round(pub * (100 - EARLY_PCT)) / 100;
  return pct('principal');
}
/* The name a group carries on a page. */
function groupName(group, split) {
  if (group === 'early') return 'Founding members';
  const k = group === 'public' ? 'public' : 'principal';
  if (Array.isArray(split)) { const r = split.filter(s => s.key === k)[0]; return r ? r.name : k; }
  return k;
}
/* What one holder really owns of FTM, as a percentage of the whole company, counted and never typed.
   A principal or public shareholder carries that figure on their own row. A founding member does not: the
   founding members hold a tenth of the public shares together and divide it by what each of them put in, so
   their percentage is their slice of that pot (owner 18 December 2026: "they share it according to how much
   they invested ... what is 2.5% of 10%? That's what you should be showing there for them"). Without this a
   founding member's page said 0% and valued their shares at nothing. */
function pctOfFtm(holders, h, split) {
  if (!h) return 0;
  if (h.group === 'early') return Math.round(groupPctOf('early', split) * sliceOf(holders, h)) / 100;
  return +h.share || 0;
}
/* Every group a member belongs to, with their slice of each (owner 18 December 2026: a member who is both a
   founding member and a public shareholder is counted in BOTH, "I don't know how you calculated that her share
   having 8% as public shareholder, and also some percentage as founding member resulted to her having 0.6%").
   ONE formula: the shares page, the Portfolio and the payout API all read their figures from here.
   `pct` is that part's share of every euro that enters FTM. */
function partsFor(holders, mine, split) {
  const keys = [];
  (mine || []).forEach(h => { const g = GROUPS.indexOf(h.group) !== -1 ? h.group : 'public'; if (keys.indexOf(g) === -1) keys.push(g); });
  return keys.map(g => {
    const rows = mine.filter(h => (GROUPS.indexOf(h.group) !== -1 ? h.group : 'public') === g);
    const gp = groupPctOf(g, split);
    const sl = Math.round(rows.reduce((a, h) => a + sliceOf(holders, h), 0) * 100) / 100;
    return { group: g, name: groupName(g, split), groupPct: gp, slicePct: sl, pct: Math.round(gp * sl) / 100,
      own: rows.reduce((a, h) => a + pctOfFtm(holders, h, split), 0) };
  }).sort((a, b) => b.pct - a.pct);
}
/* The three share departments of FTM, counted from the record and never typed (owner 20 December 2026: "there
   are 3 shares departments in FTM: principal shareholders, public shareholders, and founding members ... the
   founding members should be part of their figures should also reflect in shareholders ... that 5% is shared
   between all the public shareholders, which is founding members inclusive because they're also part of public
   shareholders"). A founding member holds the same class of share as a public shareholder; what differs is only
   the cut each department is given of every euro of income profit, which is the board's rule in
   api/_lib/finance.js: principal 10%, public 5%, and the founding members are paid out of that same 5%.
     people     how many shareholders the department has
     pct        what the department holds of FTM, added up from its rows and never typed
     incomePct  the department's share of every euro of income profit
     ofPublic   true where the department is paid out of the public 5%
   One list: the staff console's figures, the Board tab and the tests all count from here, so adding or removing
   a shareholder anywhere changes every figure at once. */
function departments(holders, split) {
  const H = holders || [];
  const g0 = h => GROUPS.indexOf(h.group) !== -1 ? h.group : 'principal';
  return GROUPS.map(g => {
    const rows = H.filter(h => g0(h) === g);
    return { group: g, name: groupName(g, split), people: rows.length,
      pct: Math.round((g === 'early' ? groupPctOf(g, split) * rows.reduce((a, h) => a + sliceOf(H, h), 0) / 100
        : rows.reduce((a, h) => a + (+h.share || 0), 0)) * 100) / 100,
      incomePct: groupPctOf(g, split), ofPublic: g === 'public' || g === 'early',
      withEmail: rows.filter(h => h.email).length, linked: rows.filter(h => h.email && h.has_login).length };
  });
}
/* Every shareholder of FTM, all three departments together (owner 20 December 2026: the figure that counted only
   the principal and the public shareholders left the founding members out of the company's own figures). */
function shareholders(holders) { return (holders || []).length; }
/* The share of every euro FTM takes in that these parts are given, as one percentage. */
function revPctOf(parts) { return Math.round((parts || []).reduce((a, q) => a + (+q.groupPct || 0) * (+q.slicePct || 0), 0)) / 100; }

function clean(doc) { const out = {}; KEYS.forEach(k => { out[k] = (Array.isArray(doc && doc[k]) ? doc[k] : []).slice(0, 2000).map(CLEAN[k]); }); return out; }
/* The seats FTM is run from (owner 13 Dec 2026). Titles only. No person is ever named in this file: THIS
   REPOSITORY IS PUBLIC, and the board, its candidates and its late members are the company's own business. The
   names live in the private document the console writes (staff/shares.json), the same place the share figures
   live. Media sits under Finance, by the owner's instruction of the same day.
     candidates  names being considered for a seat that has nobody in it yet, as one line
     memoriam    a past holder who has died, shown in red under the seat */
const SEATS = [
  { title: 'Chief Executive Officer', short: 'CEO', order: 10, unit: 'Direction of the company' },
  { title: 'Chief Operating Officer', short: 'COO', order: 20, unit: 'Operations' },
  { title: 'Chief Advisory Officer', short: 'CAO', order: 30, unit: 'Advice to the board' },
  { title: 'Chief Financial Officer', short: 'CFO', order: 40, unit: 'Finance. Media reports here.' },
  { title: 'Chief Legal Officer', short: 'CLO', order: 50, unit: 'Legal and compliance' },
  { title: 'Government Liaison', short: 'GOV', order: 60, unit: 'The direct line to government, at all times' }
];
const EMPTY = () => Object.assign(clean({}), { events: [CLEAN.events({ title: 'End of year meeting', rule: 'last-saturday-december', status: 'not yet decided', note: 'Every year on the last Saturday of December. Start year to be decided by the owner.' })] }, { seats: SEATS.map(CLEAN.seats) });
async function get(admin) {
  const f = await P.read(admin, FILE, null);
  if (f && Array.isArray(f.holders) && !f.holders.some(h => h.unit)) {
    // owner 2 Dec 2026: the family is one principal row, The Ubakas, that opens to each member (Gospel included)
    f.holders.forEach(h => { if (h.group === 'principal' && (/ubaka/i.test(h.name) || /^gospel$/i.test(String(h.name).trim()) || /The Ubakas/.test(h.note || ''))) { h.unit = 'The Ubakas'; if (/^gospel$/i.test(String(h.name).trim())) h.name = 'Gospel Ubaka'; } if (h.group === 'principal') h.name = String(h.name).replace(/\s*\([^)]*\)\s*$/, ''); });
  }
  if (f && Array.isArray(f.holders)) { if (!Array.isArray(f.seats) || !f.seats.length) f.seats = SEATS.map(CLEAN.seats); return f; }
  return Object.assign(EMPTY(), { updated: null, by: null });
}
async function save(admin, doc, by) {
  if (!doc || typeof doc !== 'object') return { ok: false, error: 'BAD_DATA' };
  const out = Object.assign(clean(doc), { updated: new Date().toISOString(), by: String(by || '') });
  await P.write(admin, FILE, out);
  return Object.assign({ ok: true }, out);
}
/* For the birthday cron: everyone with an email and a birthday. */
async function people(admin) { const d = await get(admin); return (d.holders || []).filter(h => h.email && h.birthday).map(h => ({ name: h.name, email: h.email, birthday: h.birthday })); }
/* The Board tab shows the seats to every member of staff; share figures stay behind the "shares" right. */
async function seats(admin) { const d = await get(admin); return (d.seats || []).slice().sort((a, b) => a.order - b.order); }
/* The face beside the name (owner 23 December 2026: "beside the names of my board members ... in their space
   will show their face"). A face is personal data, so no image is ever written into this repository: the
   bytes live in the private bucket at board/<seat id>.jpg, and the seat keeps only a short version token so
   the browser picks up a new photo at once. A seat with no photo of its own falls back to the FTM Community
   photo of the person whose email the seat carries, which that person keeps up to date themselves. */
const PHOTO = id => 'board/' + String(id).replace(/[^a-z0-9]/g, '').slice(0, 12) + '.jpg';
async function putPhoto(admin, seatId, buf) {
  const r = await admin.storage.from(P.BUCKET).upload(PHOTO(seatId), buf, { upsert: true, contentType: 'image/jpeg', cacheControl: '0' });
  if (r.error) throw new Error(r.error.message);
}
async function getPhoto(admin, seatId) {
  try {
    const r = await admin.storage.from(P.BUCKET).download(PHOTO(seatId));
    if (r.error || !r.data) return null;
    return Buffer.from(await r.data.arrayBuffer());
  } catch (e) { return null; }
}
async function dropPhoto(admin, seatId) { try { await admin.storage.from(P.BUCKET).remove([PHOTO(seatId)]); } catch (e) {} }
module.exports = { get, save, clean, people, seats, putPhoto, getPhoto, dropPhoto, PHOTO, sliceOf, groupPctOf, groupName, pctOfFtm, partsFor, revPctOf, departments, shareholders, SEATS, GROUPS, EARLY_PCT, FILE, KEYS };
