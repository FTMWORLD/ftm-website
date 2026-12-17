/* GET /api/v1/site — what the owner has changed on the live site from the staff console (Technicals).
   Without a query: the wording and which song, as JSON, cached briefly so it costs the visitor almost nothing.
   With ?music=<v>: the song itself, so the <audio> element can play it. Nothing here is private: it is
   exactly what every visitor's page already shows or plays. */
const { createClient } = require('@supabase/supabase-js');
const Site = require('../_lib/site');

function admin() { return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY); }

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ ok: false, error: 'METHOD' }); }
  if (req.query && req.query.music) {
    try {
      const buf = await Site.getMusic(admin());
      if (!buf) return res.status(404).end();
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Accept-Ranges', 'none');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.status(200).end(buf);
    } catch (e) { return res.status(404).end(); }
  }
  try {
    const doc = await Site.read(admin());
    res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
    return res.status(200).json(Site.pub(doc));
  } catch (e) {
    res.setHeader('Cache-Control', 'public, max-age=30');
    return res.status(200).json({ words: {}, music: { on: false, v: '', vol: 0.5 } });
  }
};
