/* POST /api/v1/track: one record of one visit to the website (owner 14 December 2026: "I need FTM to be able to get
   records of basically everyone that basically just has one tap of viewing the website").

   The browser sends this once per visit, when the person leaves the page or after they have stayed a while. It says
   which page they came in on, how many pages they opened, how long they stayed, where they came from and the language
   of their browser. It carries nothing that names anyone, and the site sets nothing in the browser for it.

   The server adds the country and the kind of device, and files the visit under a key that is a salted one-way hash of
   the address and browser FOR THAT DAY ONLY. So the same person counts once within a day, and the key cannot be
   followed to the next day or turned back into a person. This is what the privacy policy calls counting visits
   without cookies and without identifying anyone.

   The record itself goes to the permanent record (api/_lib/record.js), which is never trimmed. */
const { createClient } = require('@supabase/supabase-js');
const Rec = require('../_lib/record');

const recent = new Map();
const PAGES = { '/': 'Home', '/index.html': 'Home', '/performance.html': 'Trust engine', '/terms.html': 'Terms', '/privacy.html': 'Privacy' };

function deviceOf(ua) {
  const u = String(ua || '').toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(u)) return 'tablet';
  if (/mobi|iphone|android|phone/.test(u)) return 'phone';
  if (/bot|crawl|spider|slurp|preview|headless|monitor|curl|wget/.test(u)) return 'robot';
  return 'computer';
}
function pageOf(p) {
  const path = String(p || '/').split('?')[0].split('#')[0].slice(0, 60);
  return PAGES[path] || path;
}
function sourceOf(src, ref) {
  const s = String(src || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20);
  if (s) return s;
  const r = String(ref || '').toLowerCase();
  if (!r) return 'direct';
  if (/google|bing|duckduckgo|yahoo|ecosia|brave/.test(r)) return 'search';
  if (/instagram/.test(r)) return 'instagram';
  if (/facebook|fb\.com/.test(r)) return 'facebook';
  if (/tiktok/.test(r)) return 'tiktok';
  if (/youtube|youtu\.be/.test(r)) return 'youtube';
  if (/linkedin|lnkd/.test(r)) return 'linkedin';
  if (/t\.me|telegram/.test(r)) return 'telegram';
  if (/x\.com|twitter/.test(r)) return 'x';
  try { return new URL(r).hostname.replace(/^www\./, '').slice(0, 40); } catch (e) { return 'link'; }
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  let b = req.body || {};
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ua = String(req.headers['user-agent'] || '');
  const now = Date.now(), hits = (recent.get(ip) || []).filter(t => now - t < 60000);
  if (hits.length >= 12) return res.status(204).end();
  hits.push(now); recent.set(ip, hits);
  if (recent.size > 5000) recent.clear();

  const device = deviceOf(ua);
  if (device === 'robot') return res.status(204).end();

  const pages = Math.max(1, Math.min(200, parseInt(b.n, 10) || 1));
  const secs = Math.max(0, Math.min(86400, parseInt(b.t, 10) || 0));
  const mins = secs >= 60 ? Math.round(secs / 60) + ' min' : secs + ' s';
  const country = String(req.headers['x-vercel-ip-country'] || req.headers['cf-ipcountry'] || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
  const source = sourceOf(b.s, b.r);
  const page = pageOf(b.p);

  try {
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    await Rec.add(admin, {
      kind: 'visit',
      who: Rec.visitorKey(ip, ua, Rec.dayOf()),
      role: 'visitor',
      what: b.m ? 'visit_member' : 'visit',
      target: page,
      detail: (pages === 1 ? 'first page of the visit' : 'page ' + pages + ' of the visit') + ' · ' + mins + ' · from ' + source,
      from: { country: country || '', device, source, page, lang: String(b.l || '').slice(0, 8) }
    });
  } catch (e) { console.error('track', e.message); }
  return res.status(204).end();
};
