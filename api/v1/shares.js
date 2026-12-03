/* GET /api/v1/shares — the logged-in customer's own FTM shareholding (owner 3 Dec 2026).
   The staff "Shares" list (private bucket, api/_lib/board.js) holds every shareholder with an email. When the
   customer's login email is on a row, their client area shows a shareholder page (their share, value, payments,
   dividends, dates) instead of the "buy a share" pop-up. Only the caller's own rows ever leave the server. */
const { createClient } = require('@supabase/supabase-js');
const { verifyCustomer } = require('../_lib/engineClient');
const board = require('../_lib/board');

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
    res.setHeader('Cache-Control', 'private, no-store');
    return res.status(200).json({ ok: true, holder: {
      name: h0.name, group: mine.some(h => h.group !== 'public') ? 'principal' : 'public',
      share: Math.round(mine.reduce((a, h) => a + (+h.share || 0), 0) * 100) / 100, since, serial: mine.map(h => h.serial).filter(Boolean).join(', '), role: h0.role || '', unit: h0.unit || ''
    }, investments: own(d.investments), payouts: own(d.payouts), prices: (d.prices || []).map(p => ({ year: p.year, price: p.price, cur: p.cur })),
      rules: (d.rules || []).map(r => r.text), events: (d.events || []).map(e => ({ title: e.title, date: e.date, rule: e.rule, status: e.status })) });
  } catch (e) {
    console.error('FTM shares:', e.message);
    return res.status(500).json({ ok: false, error: 'INTERNAL_SERVER_ERROR' });
  }
};
