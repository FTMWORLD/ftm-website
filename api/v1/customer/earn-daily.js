/* /api/v1/customer/earn-daily - the Earn daily package inside Subscribe and earn (owner 15 December 2026).

   "There should be a package in the subscribe and earn called earn daily. So that's where you have this
   possibility to get these stars every day and earn from."

   A member applies, FTM approves, and from then on each day they do the media support they earn stars, and
   the stars turn into money. api/_lib/earnday.js holds the model and does the arithmetic; this route is
   only the door a member comes through, and it never lets anyone see another person's rows.

   GET                                       my own Earn daily page: today, the month, the total, the history
   POST {action:'join', name, handles}       apply. Starts as pending until FTM approves it.
   POST {action:'handles', handles}          change my usernames
   POST {action:'star', what, network}       say I did one of today's actions
   POST {action:'undo', what}                take back something I said today

   A member can only ever write their own rows, only for today, and only for an action that is actually
   available today. Everything they say is marked "declared" and is visible to a reviewer in the staff
   console, so a spot check can reject it. Nothing a member taps is ever called proof. */

const { createClient } = require('@supabase/supabase-js');
const { verifyCustomer } = require('../../_lib/engineClient');
const E = require('../../_lib/earnday');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  const user = await verifyCustomer(req).catch(() => null);
  if (!user || !user.email) return res.status(401).json({ ok: false, error: 'UNAUTHENTICATED' });
  res.setHeader('Cache-Control', 'private, no-store');

  const email = E.mail(user.email);
  if (!email) return res.status(400).json({ ok: false, error: 'EMAIL_UNKNOWN' });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(200).json({ ok: true, joined: false, store: false, networks: E.NETWORKS, actions: E.ACTION_KEYS, rate: E.DEFAULT_RATE });
  }

  try {
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const doc = await E.read(admin);
    const me = () => doc.people.filter(p => p.email === email)[0] || null;

    if (req.method === 'GET') {
      /* The follow star is permanent, so it is written on the first read of each day rather than waiting
         for the member to tap something they already did once and for all. */
      const person = me();
      if (person && person.status === 'active' && E.ensureFollowStar(doc, person, E.today())) await E.write(admin, doc);
      return res.status(200).json(E.dashboard(doc, email));
    }

    const b = (req.body && typeof req.body === 'object') ? req.body : {};
    const act = String(b.action || '');
    const readHandles = src => {
      const out = {};
      E.NETWORK_KEYS.forEach(k => { const v = E.handle(src && src[k]); if (v) out[k] = v; });
      return out;
    };

    if (act === 'join') {
      if (me()) return res.status(200).json(E.dashboard(doc, email));
      doc.people.push({
        email, name: String(b.name || user.name || '').trim().slice(0, 80), handles: readHandles(b.handles),
        status: 'pending', rate: doc.rate, following: [], joined: new Date().toISOString()
      });
      await E.write(admin, doc);
      return res.status(200).json(E.dashboard(doc, email));
    }

    const person = me();
    if (!person) return res.status(400).json({ ok: false, error: 'NOT_JOINED' });

    if (act === 'handles') {
      person.handles = readHandles(b.handles);
      await E.write(admin, doc);
      return res.status(200).json(E.dashboard(doc, email));
    }

    if (act === 'star' || act === 'undo') {
      if (person.status !== 'active') return res.status(403).json({ ok: false, error: 'NOT_ACTIVE' });
      const what = String(b.what || '');
      if (E.ACTION_KEYS.indexOf(what) === -1) return res.status(400).json({ ok: false, error: 'ACTION_UNKNOWN' });
      const date = E.today();
      const available = E.availableOn(doc, person, date);
      if (available.indexOf(what) === -1) return res.status(400).json({ ok: false, error: 'NOT_AVAILABLE_TODAY' });
      /* The follow star is FTM's to give, never the member's to claim. */
      if (what === 'follow') return res.status(400).json({ ok: false, error: 'FOLLOW_IS_CHECKED_BY_FTM' });

      const mine = s => s.email === email && s.date === date && s.action === what;
      if (act === 'undo') {
        const before = doc.stars.length;
        doc.stars = doc.stars.filter(s => !(mine(s) && s.state === 'declared'));
        if (doc.stars.length !== before) await E.write(admin, doc);
        return res.status(200).json(E.dashboard(doc, email));
      }
      if (doc.stars.some(mine)) return res.status(200).json(E.dashboard(doc, email));
      const network = E.NETWORK_KEYS.indexOf(String(b.network)) !== -1 ? String(b.network) : '';
      doc.stars.push(E.cleanStar({
        email, date, action: what, network, state: 'declared',
        at: new Date().toISOString(), by: email, evidence: String(b.evidence || '').slice(0, 300)
      }));
      await E.write(admin, doc);
      return res.status(200).json(E.dashboard(doc, email));
    }

    return res.status(400).json({ ok: false, error: 'ACTION_UNKNOWN' });
  } catch (e) {
    console.error('FTM earn-daily:', String(e && e.message || e).slice(0, 200));
    return res.status(500).json({ ok: false, error: 'INTERNAL_SERVER_ERROR' });
  }
};
