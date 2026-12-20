/* POST /api/v1/auth-email {email, mode} — sends FTM's own branded account emails instead of Supabase's:
     signup  free account: "Welcome to FTM, create your password" (creates the account)
     login   6-digit login code plus a one-tap login button
     reset   forgot password: "Choose a new password" (only if the account exists)
   Always answers {ok:true} for a valid email, so it cannot be used to find out who has an account. */

const { createClient } = require('@supabase/supabase-js');
const { sendPasswordEmail, sendLoginEmail, sendResetEmail } = require('../_lib/passwordEmail');
const disposable = require('../_lib/disposable');

const recent = new Map(); // best-effort limit on a warm instance: 5 per email per hour
/* And a ceiling per sender address, so the form cannot be used to email strangers in bulk. It used to be 8 an hour,
   which locked out whole countries: most people in Nigeria, India and Indonesia reach the internet through a mobile
   carrier that puts thousands of customers behind ONE address, so the ninth person to open an account on that carrier
   got nothing (owner 20 December 2026: "they don't receive any code"). What actually protects a stranger is the limit
   per email address above; this one only bounds a flood, together with the hourly cap below. */
const perIp = new Map();
let hourKey = '', hourCount = 0; // and at most 300 account emails per hour per instance

async function findUser(admin, email) {
  for (let page = 1; page <= 20; page++) {
    const r = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (r.error) throw new Error(r.error.message);
    const hit = (r.data.users || []).find(u => String(u.email || '').toLowerCase() === email);
    if (hit) return hit;
    if ((r.data.users || []).length < 1000) break;
  }
  return null;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const email = String(body.email || '').trim().toLowerCase().slice(0, 200);
  const mode = String(body.mode || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json({ ok: false, error: 'INVALID_EMAIL' });
  if (!/^(signup|login|reset)$/.test(mode)) return res.status(400).json({ ok: false, error: 'INVALID_MODE' });
  // throwaway inboxes (euploading.com, mailinator.com …) cannot open an account (owner 3 Dec 2026: fake sign-ups)
  if (mode === 'signup' && disposable(email)) { console.error('auth-email: throwaway domain', email.split('@')[1]); return res.status(400).json({ ok: false, error: 'INVALID_EMAIL', reason: 'DISPOSABLE' }); }

  if (body.website) return res.status(200).json({ ok: true }); // hidden field only bots fill in
  const now = Date.now(), hits = (recent.get(email) || []).filter(t => now - t < 3600000);
  // Already sent five times this hour: FTM sends nothing more, and SAYS SO. It used to answer a bare {ok:true},
  // so the page told the person to check an email that was never sent.
  if (hits.length >= 5) return res.status(200).json({ ok: true, sent: 'already' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const ipHits = (perIp.get(ip) || []).filter(t => now - t < 3600000);
  if (ipHits.length >= 60) { console.error('auth-email: sender limit', ip.slice(0, 20)); return res.status(429).json({ ok: false, error: 'TOO_MANY' }); }
  const hk = new Date().toISOString().slice(0, 13); if (hk !== hourKey) { hourKey = hk; hourCount = 0; }
  if (++hourCount > 300) { console.error('auth-email: hourly cap reached'); return res.status(429).json({ ok: false, error: 'TOO_MANY' }); }
  hits.push(now); recent.set(email, hits); ipHits.push(now); perIp.set(ip, ipHits);

  /* Which mailer actually took it, so a person saying "no email arrived" is answered from the record instead of
     guessed at: 'ftm' is FTM's own branded email, 'supabase' means our mailer refused and the login service sent the
     bare link instead (owner 14 December 2026: "there should be records of basically everything"). */
  let via = '', keep = null;
  try {
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    keep = admin;
    const user = await findUser(admin, email);
    const name = user && user.user_metadata && user.user_metadata.full_name || '';
    if (mode === 'signup') {
      // Someone who already has a password and signs up again gets a login code instead of a new password.
      if (user && user.user_metadata && user.user_metadata.password_set) via = (await sendLoginEmail(admin, email, { name }) || {}).via || '';
      else {
        const r = await sendPasswordEmail(admin, email, { free: true, name });
        via = (r && r.via) || '';
        // where the sign-up came from (?start=ig|fb|tt|yt|wa... links in bios and posts), kept once, never overwritten
        const src = String(body.src || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20);
        const uid = (user && user.id) || (r && r.userId);
        // and the country they signed up from (owner 11 Dec 2026: "where are the people in FTM coming from?").
        // Vercel reads it from the connection, so it costs nothing and needs nothing from the person. It is kept
        // once, never overwritten, and only ever used as a fallback: the Know Your Customer country wins.
        const cc = String(req.headers['x-vercel-ip-country'] || '').toUpperCase().slice(0, 2);
        const had = (user && user.user_metadata) || {};
        const add = {};
        if (src && !had.ftm_src) { add.ftm_src = src; add.ftm_src_at = new Date().toISOString(); }
        if (/^[A-Z]{2}$/.test(cc) && !had.ftm_cc) add.ftm_cc = cc;
        if (uid && Object.keys(add).length) {
          try { await admin.auth.admin.updateUserById(uid, { user_metadata: Object.assign({}, had, add) }); } catch (e) { console.error('auth-email: sign-up details not saved', e.message); }
        }
        // FTM affiliate link (?ref=CODE): the new member belongs to that affiliate (first affiliate wins, never themselves)
        const ref = String(body.ref || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
        if (ref) { try { await require('../_lib/affiliate').attribute(admin, email, ref, 'link'); } catch (e) { console.error('auth-email: affiliate not saved', e.message); } }
      }
    } else if (mode === 'login') {
      via = (await sendLoginEmail(admin, email, { name }) || {}).via || '';
    } else if (user) {
      via = (await sendResetEmail(admin, email, { name }) || {}).via || '';
    }
  } catch (e) {
    console.error('auth-email:', mode, 'failed for', email, e.message);
    return res.status(502).json({ ok: false, error: 'EMAIL_FAILED' });
  }
  // the free sign-up pop-up never shows again to this internet address (signed up or logged in)
  try { await require('../_lib/nudge').mark(createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY), ip, mode === 'signup' ? 'signed' : 'customer'); } catch (e) {}
  if (keep) {
    try { await require('../_lib/record').add(keep, { kind: 'member', who: email, role: 'member', what: 'account_email',
      target: mode, detail: 'sent through ' + (via || 'our mailer') }); } catch (e) {}
  }
  // 'backup' = our own mailer refused and the login service sent the bare link; the page then tells the truth.
  return res.status(200).json({ ok: true, sent: 'yes', via: via === 'supabase' ? 'backup' : 'ftm' });
};
