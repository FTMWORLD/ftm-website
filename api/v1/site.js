/* GET /api/v1/site?page=home|app|other — what the owner has changed on the live site (staff console > Technicals)
   and the one song that page plays today.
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
  const page = ({ home: 'home', app: 'app', other: 'other' })[String((req.query && req.query.page) || 'home')] || 'home';
  try {
    const doc = await Site.read(admin());
    /* Short, because the song changes with the day in Berlin, and never shared between pages. */
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.setHeader('Vary', 'Accept-Encoding');
    return res.status(200).json(Site.pub(doc, page));
  } catch (e) {
    const D = require('../_lib/daymusic'), d = D.forPage(page);
    res.setHeader('Cache-Control', 'public, max-age=30');
    return res.status(200).json({ words: {}, music: { mode: 'day', v: d.song.id, src: d.song.src, title: d.song.title, why: d.why, vol: 0.5, own: false } });
  }
};
