/* GET /api/v1/customer/pay — what FTM pays this person as staff (owner 15 December 2026:
   "portfolio should show the total money you have from different places ... from FTM staff. That is if you
   are a paid staff. If not, it shows 0").
   The salary and every payment live on the team member's own row in the private bucket (staff/team.json),
   written only from the console by someone with the finance right. Here a person reads their own row and
   nothing else: no other name, no other salary, ever leaves this file. Somebody who is not staff, or who is
   staff but is not paid, gets the same honest answer: nothing. */
const { createClient } = require('@supabase/supabase-js');
const { verifyCustomer } = require('../../_lib/engineClient');
const StaffLib = require('../../_lib/staff');
const Fin = require('../../_lib/finance');
const Rev = require('../../_lib/revenue');

const EMPTY = { ok: true, staff: false, salary: null, paid: [], byCur: {}, job: null, due: 0, owed: 0, owedCur: 'EUR', gate: null };

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  const user = await verifyCustomer(req).catch(() => null);
  if (!user || !user.email) return res.status(401).json({ ok: false, error: 'UNAUTHENTICATED' });
  res.setHeader('Cache-Control', 'private, no-store');
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return res.status(200).json(EMPTY);
  try {
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const me = String(user.email).toLowerCase();
    const T = await StaffLib.team(admin);
    const row = (T || []).filter(m => String(m.email || '').toLowerCase() === me)[0];
    const isStaff = !!row || StaffLib.owners().indexOf(me) !== -1 || /@ftmwealthnation\.com$/.test(me);
    /* When FTM starts paying its salaries (owner 18 December 2026): once FTM revenue reaches 50,000. The figure
       is what FTM has taken in over its whole life, by the one rule in finance.js. */
    let gate = null;
    try { gate = Fin.gateOf('salaries', await Rev.totals(admin)); } catch (err) { console.error('FTM pay gate:', err.message); }
    if (!row) return res.status(200).json(Object.assign({}, EMPTY, { staff: isStaff, gate }));
    const paid = (Array.isArray(row.paid) ? row.paid : []).map(x => ({ date: x.date || null, amount: +x.amount || 0, cur: x.cur || 'EUR', note: x.note || '' }));
    const byCur = {};
    paid.forEach(x => { byCur[x.cur] = Math.round(((byCur[x.cur] || 0) + x.amount) * 100) / 100; });
    /* The console writes the salary to `salary` on the row; `pay` is what an older file called it. Reading the
       wrong name is why a salary that was set showed here as nothing (owner 18 December 2026). What FTM still
       owes comes from the one shared formula, the same one FTM staff > Finance reads. */
    const w = StaffLib.owedFor(row);
    return res.status(200).json({ ok: true, staff: isStaff, role: row.role || 'support', salary: w.salary, paid, byCur,
      job: row.job ? { title: String(row.job.title || ''), kind: row.job.kind || '', status: row.job.status || '', started: row.job.started || '' } : null,
      since: w.since, due: w.due, owed: w.owed, owedCur: w.cur, gate });
  } catch (e) {
    console.error('FTM customer pay:', e.message);
    return res.status(200).json(EMPTY);
  }
};
