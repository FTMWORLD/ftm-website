/* GET /api/v1/birthday-cron — run daily by a Vercel cron (see vercel.json). Sends the FTM birthday email to members
   (birthday from the KYC page) and shareholders (FTM board) on their birthday (api/_lib/birthdays.js).
   If CRON_SECRET is set in Vercel, only the cron can call it. */
const { createClient } = require('@supabase/supabase-js');
const B = require('../_lib/birthdays');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== 'Bearer ' + secret) return res.status(401).json({ ok: false });
  try {
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const r = await B.run(admin);
    console.log('birthday-cron', JSON.stringify(r.log.slice(-20)));
    return res.status(200).json({ ok: true, sent: r.sent });
  } catch (e) { console.error('birthday-cron', e.message); return res.status(500).json({ ok: false, error: String(e.message || '').slice(0, 120) }); }
};
