/* GET /api/v1/occasion-cron — run daily by a Vercel cron (see vercel.json). Greets members on the days the world
   celebrates (api/_lib/occasions.js): New Year, Christmas, Eid, Diwali, the Lunar New Year, national days. Once per
   person per occasion per year; a second firing on the same day finds nothing left and sends nothing.
   If CRON_SECRET is set in Vercel, only the cron can call it. */
const { createClient } = require('@supabase/supabase-js');
const O = require('../_lib/occasions');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== 'Bearer ' + secret) return res.status(401).json({ ok: false });
  try {
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const r = await O.run(admin, { deadline: Date.now() + 45000 });
    console.log('occasion-cron', r.day, 'sent', r.sent, JSON.stringify(r.log.slice(-10)));
    return res.status(200).json({ ok: true, day: r.day, sent: r.sent, more: r.more });
  } catch (e) { console.error('occasion-cron', e.message); return res.status(500).json({ ok: false, error: String(e.message || '').slice(0, 120) }); }
};
