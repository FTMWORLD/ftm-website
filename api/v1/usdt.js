/* /api/v1/usdt — USDT (TRC-20) subscription payments straight to FTM's address (rules in api/_lib/usdt.js).
   POST {action:'quote', plan, email?, code?}            price for this customer (5% off a first payment with an affiliate code)
   POST {action:'order', plan, email, name?, code?, lang} creates the order: its exact USDT amount, the address, a QR code
   POST {action:'claim', id, tx}                          the customer pastes a transaction id the automatic check has not seen
   GET  ?id=<order>                                       the order's status (checks the blockchain first)
   GET  ?sweep=1                                          safety net: match every open order (also called by a schedule) */
const { createClient } = require('@supabase/supabase-js');
const U = require('../_lib/usdt');

module.exports = async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return res.status(503).json({ ok: false, error: 'NOT_CONFIGURED' });
  const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  try {
    if (req.method === 'GET') {
      const q = req.query || {};
      if (q.sweep) { const r = await U.sweep(admin, { force: true }); return res.status(200).json({ ok: true, open: r.open || 0, matched: r.matched || [], skipped: r.skipped }); }
      const id = String(q.id || ''); if (!/^[0-9a-f]{12}$/.test(id)) return res.status(400).json({ ok: false, error: 'ID' });
      const r = await U.status(admin, id); return res.status(r.ok ? 200 : 404).json(r);
    }
    if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    // A logged-in member pays for their own account: the session's email wins over anything typed.
    let uid = null, sessionEmail = null;
    if (req.headers && req.headers.authorization) { const u = await require('../_lib/engineClient').verifyCustomer(req).catch(() => null); if (u) { uid = u.id; sessionEmail = u.email; } }
    if (b.action === 'quote') { const r = await U.quote(admin, String(b.plan || ''), sessionEmail || b.email, b.code); return res.status(r.ok ? 200 : 400).json(r); }
    if (b.action === 'order') {
      const r = await U.createOrder(admin, { plan: String(b.plan || ''), email: sessionEmail || b.email, name: b.name, code: b.code, lang: b.lang, uid });
      if (!r.ok) return res.status(400).json(r);
      const o = r.order, qr = await U.qrSvg(r.address);
      return res.status(200).json({ ok: true, order: o, address: r.address, network: 'TRON (TRC-20)', qr, trust: 'https://link.trustwallet.com/send?coin=195&address=' + r.address + '&amount=' + o.usdt + '&token_id=' + U.USDT_CONTRACT, reused: !!r.reused });
    }
    if (b.action === 'claim') { const id = String(b.id || ''); if (!/^[0-9a-f]{12}$/.test(id)) return res.status(400).json({ ok: false, error: 'ID' }); const r = await U.claim(admin, id, b.tx); return res.status(r.ok ? 200 : 400).json(r); }
    return res.status(400).json({ ok: false, error: 'ACTION' });
  } catch (e) {
    console.error('usdt', e.message);
    return res.status(500).json({ ok: false, error: /RATE_UNAVAILABLE/.test(e.message) ? 'RATE_UNAVAILABLE' : 'INTERNAL', message: String(e.message || '').slice(0, 120) });
  }
};
