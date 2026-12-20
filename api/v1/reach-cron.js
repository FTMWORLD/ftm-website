/* GET /api/v1/reach-cron — run every day by a Vercel cron (see vercel.json). Writes to every member the week's own
   emails did not reach, so no FTM member goes a week without hearing from FTM (owner 20 December 2026).
   Resumable: it sends for as long as the request may run and carries on at the next firing.
   If CRON_SECRET is set in Vercel, only the cron can call it. */
const { createClient } = require('@supabase/supabase-js');
const Reach = require('../_lib/reach');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== 'Bearer ' + secret) return res.status(401).json({ ok: false });
  try {
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const r = await Reach.run(admin, { deadline: Date.now() + 45000 });
    console.log('reach-cron', r.key, 'sent', r.sent, 'failed', r.failed, 'already reached', r.already, JSON.stringify(r.log.slice(-10)));
    return res.status(200).json({ ok: true, key: r.key, sent: r.sent, failed: r.failed, more: r.more });
  } catch (e) { console.error('reach-cron', e.message); return res.status(500).json({ ok: false, error: String(e.message || '').slice(0, 120) }); }
};
