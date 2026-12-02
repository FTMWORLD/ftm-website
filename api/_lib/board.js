/* FTM board (owner 2 Dec 2026): the shareholders of Follow The Market Ltd., kept in the staff console.
   Stored in staff/board.json. Owners only. Each shareholder: name, email, birthday, share and a note.
   The birthday cron (api/v1/birthday-cron.js) also greets shareholders on their birthday. */
const P = require('./push');
const FILE = 'staff/board.json';
function id() { return Math.random().toString(36).slice(2, 10); }
function clean(x) {
  const s = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
  const email = s(x.email, 160).toLowerCase(), bd = s(x.birthday, 10), sh = x.share === '' || x.share == null ? null : +x.share;
  return {
    id: /^[a-z0-9]{4,12}$/.test(String(x.id || '')) ? String(x.id) : id(),
    name: s(x.name, 80) || 'Unnamed',
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '',
    birthday: /^\d{4}-\d{2}-\d{2}$/.test(bd) || /^--\d{2}-\d{2}$/.test(bd) ? bd : null,
    share: sh != null && isFinite(sh) && sh >= 0 && sh <= 100 ? Math.round(sh * 100) / 100 : null,
    role: s(x.role, 60), note: s(x.note, 300)
  };
}
async function get(admin) {
  const f = await P.read(admin, FILE, null);
  return f && Array.isArray(f.people) ? f : { people: [], updated: null, by: null };
}
async function save(admin, people, by) {
  if (!Array.isArray(people) || people.length > 200) return { ok: false, error: 'BAD_LIST' };
  const out = { people: people.map(clean), updated: new Date().toISOString(), by: String(by || '') };
  await P.write(admin, FILE, out);
  return Object.assign({ ok: true }, out);
}
module.exports = { get, save, clean, FILE };
