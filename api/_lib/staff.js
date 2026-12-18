/* FTM staff roles. Only a login whose email is confirmed can be staff.
   owner   : the FTM mailbox ftmwebnation@gmail.com, addresses in FTM_COMMUNITY_ADMINS, or a team member made owner.
             Owners manage the team (staff console > Team).
   staff   : any @ftmwealthnation.com login, or a team member with role staff. Every console tool.
   support : a team member with role support. Customers, problems and one-to-one fixes and emails; no group sends,
             no FTM news posts, no payments, no team.
   The team list lives in the private community bucket at staff/team.json and is changed only from the console. */
const P = require('./push');
const TEAM = 'staff/team.json';
let cache = { at: 0, members: null };
function owners() { return ('ftmwebnation@gmail.com,' + String(process.env.FTM_COMMUNITY_ADMINS || '')).toLowerCase().split(',').map(x => x.trim()).filter(Boolean); }
async function team(admin, fresh) {
  if (!fresh && cache.members && Date.now() - cache.at < 30000) return cache.members;
  const t = await P.read(admin, TEAM, { members: [] }); cache = { at: Date.now(), members: Array.isArray(t.members) ? t.members : [] }; return cache.members;
}
async function saveTeam(admin, members) { await P.write(admin, TEAM, { members }); cache = { at: Date.now(), members }; }
async function role(admin, user) {
  const e = String((user && user.email) || '').toLowerCase();
  if (!e || !(user && user.email_confirmed_at)) return null;
  if (owners().indexOf(e) !== -1) return 'owner';
  let m = null; try { m = (await team(admin)).find(x => x.email === e); } catch (err) { m = null; }
  if (m) return ['owner', 'staff', 'support'].indexOf(m.role) !== -1 ? m.role : 'support';
  if (/@ftmwealthnation\.com$/.test(e)) return 'staff';
  return null;
}
function isStaff(user) {
  const e = String((user && user.email) || '').toLowerCase();
  return !!e && !!(user && user.email_confirmed_at) && (/@ftmwealthnation\.com$/.test(e) || owners().indexOf(e) !== -1);
}
/* Rights only owners have, unless an owner grants them to a team member (owner 2 Dec 2026):
   finance = change Finance and services, team = add or change team members, shares = see and change Shares,
   aff_master = make an affiliate a master. Everyone on the team can see the other sections. */
// shares_view = may read the shareholders; shares = may read and change them (owner 3 Dec 2026)
const PERMS = ['finance', 'team', 'shares_view', 'shares', 'aff_master'];
async function perms(admin, user, r) {
  if (r === 'owner') return PERMS.slice();
  const e = String((user && user.email) || '').toLowerCase();
  let m = null; try { m = (await team(admin)).find(x => x.email === e); } catch (err) { m = null; }
  return ((m && m.perms) || []).filter(x => PERMS.indexOf(x) !== -1);
}
/* WHAT FTM STILL OWES A PERSON FOR THEIR WORK (owner 18 December 2026: "every month it should show that FTM
   has to pay me 2,000 ... and in the withdrawal for the FTM staff back end, we can then see, okay, this is the
   amount we have to pay this week. So that when we click paid, it can also update in the system everywhere").
   ONE formula, read by the member's own Portfolio (api/v1/customer/pay.js) and by the console's Withdrawals
   page (api/v1/staff.js), so the two can never disagree.
     salaryOf  - the salary on the row, whichever name an older file used.
     salaryDue - what it has earned in whole pay periods since the work started, the first period included.
     owedFor   - that, less what has already been paid in the same currency, never below nothing. */
function salaryOf(row) {
  const r = row && row.salary && +row.salary.amount > 0 ? row.salary : (row && row.pay && +row.pay.amount > 0 ? row.pay : null);
  return r ? { amount: +r.amount, cur: r.cur || 'EUR', cycle: r.cycle || 'month' } : null;
}
/* The day the pay started: the employment record, else the first payment, else this month. */
function payFrom(row) {
  const j = row && row.job && String(row.job.started || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(j)) return j;
  const first = (Array.isArray(row && row.paid) ? row.paid : []).map(x => String(x && x.date || ''))
    .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()[0];
  return first || new Date().toISOString().slice(0, 8) + '01';
}
function salaryDue(s, start, now) {
  if (!s || !(+s.amount > 0)) return 0;
  const a = +s.amount, t = now instanceof Date ? now : new Date();
  if (s.cycle === 'once') return a;
  const d0 = new Date(String(start) + 'T00:00:00Z');
  if (!isFinite(+d0)) return a;
  if (s.cycle === 'year') return a * Math.max(1, t.getUTCFullYear() - d0.getUTCFullYear() + 1);
  if (s.cycle === 'week') {
    const w = Math.floor((Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate())) / 6048e5);
    return a * Math.max(1, w + 1);
  }
  return a * Math.max(1, (t.getUTCFullYear() - d0.getUTCFullYear()) * 12 + (t.getUTCMonth() - d0.getUTCMonth()) + 1);
}
function owedFor(row, now) {
  const s = salaryOf(row);
  if (!s) return { salary: null, since: payFrom(row), due: 0, paid: 0, owed: 0, cur: 'EUR' };
  const since = payFrom(row), due = Math.round(salaryDue(s, since, now) * 100) / 100;
  const paid = Math.round((Array.isArray(row.paid) ? row.paid : [])
    .filter(x => (x && x.cur ? x.cur : 'EUR') === s.cur).reduce((a, x) => a + (+x.amount || 0), 0) * 100) / 100;
  return { salary: s, since, due, paid, owed: Math.max(0, Math.round((due - paid) * 100) / 100), cur: s.cur };
}

// The last day of a contract: the day before the same date N months later (1 Jan + 12 months ends 31 Dec).
function jobEnds(started, months) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(started || '')) || !months) return '';
  const [y, m, d] = String(started).split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + Number(months), d));
  t.setUTCDate(t.getUTCDate() - 1);
  return t.toISOString().slice(0, 10);
}

module.exports = { role, perms, PERMS, isStaff, team, saveTeam, owners, jobEnds, salaryOf, payFrom, salaryDue, owedFor, _reset: () => { cache = { at: 0, members: null }; } };
