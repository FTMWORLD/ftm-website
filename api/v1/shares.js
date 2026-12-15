/* GET /api/v1/shares — the logged-in customer's own FTM shareholding (owner 3 Dec 2026).
   The staff "Shares" list (private bucket, api/_lib/board.js) holds every shareholder with an email. When the
   customer's login email is on a row, their client area shows a shareholder page (their share, value, payments,
   dividends, dates) instead of the "buy a share" pop-up. Only the caller's own rows ever leave the server.

   Owner 15 December 2026: "every euro divided ... principal shareholders get 100 euro, which is 10%. So as we
   grow, that 10% is then shared according to the share owners ... Then they see their share in their pages and
   in their portfolios." So the answer also carries the income side: what FTM has taken in (money only, never a
   payer), the share of it their group is given by the board's rule in api/_lib/finance.js (principal 10%,
   public 5%, of which a tenth belongs to the founding members), and what part of that group's pot is theirs — their shareholding inside their own group. It is
   counted again every time the page is opened, so nobody types a figure and it can never go out of date. */
const { createClient } = require('@supabase/supabase-js');
const { verifyCustomer } = require('../_lib/engineClient');
const board = require('../_lib/board');
const Fin = require('../_lib/finance');
const Rev = require('../_lib/revenue');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  const user = await verifyCustomer(req).catch(() => null);
  if (!user || !user.email) return res.status(401).json({ ok: false, error: 'UNAUTHENTICATED' });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return res.status(200).json({ ok: true, holder: null });
  try {
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const d = await board.get(admin), me = String(user.email).toLowerCase();
    const mine = (d.holders || []).filter(h => h.email && String(h.email).toLowerCase() === me);
    if (!mine.length) return res.status(200).json({ ok: true, holder: null });
    const ids = mine.map(h => h.id);
    const own = L => (L || []).filter(x => ids.indexOf(x.holder) !== -1).map(x => ({ date: x.date, amount: x.amount, cur: x.cur, kind: x.kind, note: x.note }));
    const since = mine.map(h => h.since).filter(Boolean).sort()[0] || null;
    const h0 = mine.slice().sort((a, b) => (+b.share || 0) - (+a.share || 0))[0];
    const share = Math.round(mine.reduce((a, h) => a + (+h.share || 0), 0) * 100) / 100;
    const group = mine.some(h => h.group === 'principal') ? 'principal' : mine.some(h => h.group === 'early') ? 'early' : 'public';
    /* the board's rule, never a number typed here; the founding members hold a tenth of the public pot */
    const groupPct = board.groupPctOf(group, Fin.SPLIT);
    const slicePct = Math.round(mine.filter(h => h.group === group).reduce((a, h) => a + board.sliceOf(d.holders, h), 0) * 100) / 100;
    const lost = mine.reduce((a, h) => a + (+h.lost || 0), 0);
    let income = null;
    try {
      const rev = await Rev.payments(admin);
      if (rev && rev.list) {
        const L = rev.list;
        income = {
          at: rev.at, payments: L.length, first: L.length ? L[L.length - 1].at : null,
          byCur: Rev.byCurrency(L), group, groupPct: groupPct, groupName: board.groupName(group, Fin.SPLIT),
          slicePct: slicePct
        };
      }
    } catch (e) { console.error('FTM shares income:', e.message); }
    res.setHeader('Cache-Control', 'private, no-store');
    return res.status(200).json({ ok: true, holder: {
      name: h0.name, group, share, since, serial: mine.map(h => h.serial).filter(Boolean).join(', '), role: h0.role || '', unit: h0.unit || '',
      lost: lost > 0 ? lost : null, lostCur: lost > 0 ? (mine.filter(h => +h.lost > 0)[0] || {}).lostCur || 'EUR' : null
    }, income, investments: own(d.investments), payouts: own(d.payouts), prices: (d.prices || []).map(p => ({ year: p.year, price: p.price, cur: p.cur })),
      rules: (d.rules || []).map(r => r.text), events: (d.events || []).map(e => ({ title: e.title, date: e.date, rule: e.rule, status: e.status })) });
  } catch (e) {
    console.error('FTM shares:', e.message);
    return res.status(500).json({ ok: false, error: 'INTERNAL_SERVER_ERROR' });
  }
};
