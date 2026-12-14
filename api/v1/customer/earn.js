/* /api/v1/customer/earn - Subscribe and earn (owner 14 December 2026).

   "When that account, any of those social media accounts, gets monetised and can pay, we'll pay it back to
   every FTM customer. So when they subscribe, it helps us to track also the FTM account and pay them their
   money." This route is that record: which member followed which FTM channel, and when.

   GET                                 the caller's own follows
   POST {action:'followed', network}   note that they followed one. Tapping twice notes it once.

   It records a tap on our own Follow button, which is the only thing a website can honestly know: no social
   network tells us who followed. So it is a list of members who went to the channel, in the order they did,
   and it is never presented to anyone as proof of a subscription.

   Stored in the private bucket at staff/earn.json, never in this public repository: it carries email
   addresses. A member only ever receives their own rows. */
const { createClient } = require('@supabase/supabase-js');
const { verifyCustomer } = require('../../_lib/engineClient');
const P = require('../../_lib/push');

const FILE = 'staff/earn.json';
const NETS = ['community', 'facebook', 'instagram', 'tiktok', 'youtube', 'linkedin', 'telegram', 'x'];
const mail = v => { const e = String(v == null ? '' : v).trim().toLowerCase().slice(0, 160); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : ''; };
const when = v => { const d = new Date(String(v || '')); return isFinite(+d) ? d.toISOString() : null; };

function clean(doc) {
  const rows = Array.isArray(doc && doc.follows) ? doc.follows : [];
  return { follows: rows.slice(0, 50000).map(r => ({
    email: mail(r.email), network: NETS.indexOf(String(r.network)) !== -1 ? String(r.network) : '',
    at: when(r.at) || new Date().toISOString()
  })).filter(r => r.email && r.network) };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  const user = await verifyCustomer(req).catch(() => null);
  if (!user || !user.email) return res.status(401).json({ ok: false, error: 'UNAUTHENTICATED' });
  res.setHeader('Cache-Control', 'private, no-store');
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return res.status(200).json({ ok: true, follows: [], store: false });
  const email = mail(user.email);
  try {
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const doc = clean(await P.read(admin, FILE, null));
    const mine = () => doc.follows.filter(r => r.email === email).map(r => ({ network: r.network, at: r.at }));
    if (req.method === 'GET') return res.status(200).json({ ok: true, follows: mine() });

    const b = (req.body && typeof req.body === 'object') ? req.body : {};
    if (String(b.action || '') !== 'followed') return res.status(400).json({ ok: false, error: 'ACTION_UNKNOWN' });
    const network = NETS.indexOf(String(b.network)) !== -1 ? String(b.network) : null;
    if (!network) return res.status(400).json({ ok: false, error: 'NETWORK_UNKNOWN' });
    if (!doc.follows.some(r => r.email === email && r.network === network)) {
      doc.follows.push({ email, network, at: new Date().toISOString() });
      doc.updated = new Date().toISOString();
      await P.write(admin, FILE, doc);
    }
    return res.status(200).json({ ok: true, follows: mine() });
  } catch (e) {
    console.error('FTM earn:', String(e && e.message || e).slice(0, 200));
    return res.status(500).json({ ok: false, error: 'INTERNAL_SERVER_ERROR' });
  }
};
