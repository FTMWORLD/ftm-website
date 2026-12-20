/* /api/v1/usdt — crypto subscription payments straight to FTM's own address (rules in api/_lib/usdt.js).
   Owner 13 December 2026: "We are accepting only USDT and Bitcoin". Every call takes coin:'usdt'|'btc'; without one it
   is USDT, as it was when USDT was the only coin.
   GET  ?coins=1                                          which coins can be paid with right now
   POST {action:'quote', plan, coin?, email?, code?}      price for this customer (5% off a first payment with an affiliate code)
   POST {action:'order', plan, coin?, email, name?, code?, lang} creates the order: its exact amount, the address, a QR code
   POST {action:'invest', eur, coin?, email, name?, lang}  the same for an FTM Investment deposit (minimum 1,000 EUR)
   POST {action:'prop', size, style, coin?, email, name?, lang} the same for an FTM prop account (owner 20 Dec 2026)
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
      if (q.coins) { const list = await U.coins(admin); return res.status(200).json({ ok: true, coins: list }); }
      if (q.sweep) { const r = await U.sweep(admin, { force: true }); return res.status(200).json({ ok: true, open: r.open || 0, matched: r.matched || [], skipped: r.skipped }); }
      const id = String(q.id || ''); if (!/^[0-9a-f]{12}$/.test(id)) return res.status(400).json({ ok: false, error: 'ID' });
      const r = await U.status(admin, id); return res.status(r.ok ? 200 : 404).json(r);
    }
    if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    // A logged-in member pays for their own account: the session's email wins over anything typed.
    let uid = null, sessionEmail = null;
    if (req.headers && req.headers.authorization) { const u = await require('../_lib/engineClient').verifyCustomer(req).catch(() => null); if (u) { uid = u.id; sessionEmail = u.email; } }
    if (b.action === 'quote') { const r = await U.quote(admin, String(b.plan || ''), sessionEmail || b.email, b.code, b.coin); return res.status(r.ok ? 200 : 400).json(r); }
    if (b.action === 'order') {
      const r = await U.createOrder(admin, { plan: String(b.plan || ''), coin: b.coin, email: sessionEmail || b.email, name: b.name, code: b.code, lang: b.lang, uid });
      if (!r.ok) return res.status(400).json(r);
      const o = r.order, c = r.coin, qr = await U.qrSvg(c.qr(r.address, o.amount));
      return res.status(200).json({ ok: true, order: o, address: r.address, coin: c.key, label: c.label, network: c.network, only: c.only, qr, trust: c.link(r.address, o.amount), reused: !!r.reused });
    }
    if (b.action === 'invest') {
      const r = await U.createInvestOrder(admin, { eur: b.eur, coin: b.coin, email: sessionEmail || b.email, name: b.name, lang: b.lang, uid });
      if (!r.ok) return res.status(400).json(r);
      const o = r.order, c = r.coin, qr = await U.qrSvg(c.qr(r.address, o.amount));
      return res.status(200).json({ ok: true, order: o, address: r.address, coin: c.key, label: c.label, network: c.network, only: c.only, qr, trust: c.link(r.address, o.amount), reused: !!r.reused });
    }
    if (b.action === 'prop') {
      const r = await U.createPropOrder(admin, { size: b.size, style: b.style, coin: b.coin, email: sessionEmail || b.email, name: b.name, lang: b.lang, uid });
      if (!r.ok) return res.status(400).json(r);
      const o = r.order, c = r.coin, qr = await U.qrSvg(c.qr(r.address, o.amount));
      return res.status(200).json({ ok: true, order: o, address: r.address, coin: c.key, label: c.label, network: c.network, only: c.only, qr, trust: c.link(r.address, o.amount), reused: !!r.reused });
    }
    if (b.action === 'claim') { const id = String(b.id || ''); if (!/^[0-9a-f]{12}$/.test(id)) return res.status(400).json({ ok: false, error: 'ID' }); const r = await U.claim(admin, id, b.tx); return res.status(r.ok ? 200 : 400).json(r); }
    return res.status(400).json({ ok: false, error: 'ACTION' });
  } catch (e) {
    console.error('usdt', e.message);
    return res.status(500).json({ ok: false, error: /RATE_UNAVAILABLE/.test(e.message) ? 'RATE_UNAVAILABLE' : 'INTERNAL', message: String(e.message || '').slice(0, 120) });
  }
};
