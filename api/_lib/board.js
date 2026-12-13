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
const keep = x => /^[a-z0-9]{4,12}$/.test(String(x || '')) ? String(x) : id();
const CLEAN = {
  holders: x => { const e = s(x.email, 160).toLowerCase(), sh = num(x.share); return { id: keep(x.id), name: s(x.name, 80) || 'Unnamed', group: x.group === 'public' ? 'public' : 'principal', share: sh != null && sh >= 0 && sh <= 100 ? sh : null, since: date(x.since), serial: s(x.serial, 12), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : '', birthday: date(x.birthday), role: s(x.role, 60), unit: s(x.unit, 60), note: s(x.note, 400) }; },
  investments: x => ({ id: keep(x.id), holder: s(x.holder, 12), date: date(x.date), amount: num(x.amount), cur: cur(x.cur), note: s(x.note, 200) }),
  payouts: x => ({ id: keep(x.id), holder: s(x.holder, 12), date: date(x.date), amount: num(x.amount), cur: cur(x.cur), kind: ['dividend', 'birthday bonus', 'payout'].indexOf(x.kind) !== -1 ? x.kind : 'payout', note: s(x.note, 200) }),
  prices: x => ({ id: keep(x.id), year: /^\d{4}$/.test(String(x.year)) ? String(x.year) : '', price: num(x.price), cur: cur(x.cur), note: s(x.note, 200) }),
  rules: x => ({ id: keep(x.id), text: s(x.text, 300) }),
  events: x => ({ id: keep(x.id), title: s(x.title, 100) || 'Event', date: date(x.date), rule: x.rule === 'last-saturday-december' ? x.rule : '', status: ['planned', 'decided', 'done', 'not yet decided'].indexOf(x.status) !== -1 ? x.status : 'planned', note: s(x.note, 300) }),
  seats: x => { const e = s(x.email, 160).toLowerCase(), o = +x.order; return { id: keep(x.id), title: s(x.title, 60) || 'Seat', short: s(x.short, 8), name: s(x.name, 80), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : '', unit: s(x.unit, 80), candidates: s(x.candidates, 200), memoriam: s(x.memoriam, 120), note: s(x.note, 300), order: isFinite(o) ? Math.max(0, Math.min(99, Math.round(o))) : 50 }; }
};
const KEYS = Object.keys(CLEAN);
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
    f.holders.forEach(h => { if (h.group !== 'public' && (/ubaka/i.test(h.name) || /^gospel$/i.test(String(h.name).trim()) || /The Ubakas/.test(h.note || ''))) { h.unit = 'The Ubakas'; if (/^gospel$/i.test(String(h.name).trim())) h.name = 'Gospel Ubaka'; } if (h.group !== 'public') h.name = String(h.name).replace(/\s*\([^)]*\)\s*$/, ''); });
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
module.exports = { get, save, clean, people, seats, SEATS, FILE, KEYS };
