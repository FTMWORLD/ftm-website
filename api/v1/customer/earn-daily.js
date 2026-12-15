/* /api/v1/customer/earn-daily - the Earn daily package inside Subscribe and earn (owner 15 December 2026).

   "There should be a package in the subscribe and earn called earn daily. So that's where you have this
   possibility to get these stars every day and earn from."

   And, the same day: "When they click on watch, it opens a page where every video we did for that day is
   available... you can't skip. It skips to the next by itself after it watches. And before the next video,
   you must have to like, comment, share and repost. When the person completes the task, they get a star."

   api/_lib/earnday.js holds the model and does the arithmetic; this route is the door a member comes
   through, and it never lets anyone see or write another person's rows.

   GET                                             my page: today's playlist, today's channels, the money
   POST {action:'join', name, handles}             apply. Pending until FTM opens the place.
   POST {action:'handles', handles}                change my usernames
   POST {action:'step', net, vid, step, secs}      record one step of the day's work
   POST {action:'undo', net, vid, step}            take back something I said today

   The rules the server keeps, whatever the page sends:
     - only my own rows, only for today, only while my place is open;
     - only a video FTM really published today, and only a step that channel has;
     - the video must be watched before anything else is recorded on it;
     - the videos are done in order: nothing counts on video two until video one is finished on that
       channel. That is the "you cannot skip" rule, kept on the server and not only in the player.
   Watching on our own page and everything on our own FTM Community feed are recorded as checked; what
   happens on somebody else's network is recorded as said, and a reviewer can reject it. */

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
    return res.status(200).json({ ok: true, joined: false, store: false, networks: E.NETWORKS, live: E.NETWORKS.filter(n => n.live).map(n => n.k), rate: E.DEFAULT_RATE, steps: E.STEPS });
  }

  try {
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const doc = await E.read(admin);
    const me = () => doc.people.filter(p => p.email === email)[0] || null;

    if (req.method === 'GET') return res.status(200).json(E.dashboard(doc, email));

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
        status: 'pending', rate: null, joined: new Date().toISOString()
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

    if (act === 'step' || act === 'undo') {
      if (person.status !== 'active') return res.status(403).json({ ok: false, error: 'NOT_ACTIVE' });
      const date = E.today();
      const net = String(b.net || ''), what = String(b.step || ''), id = E.vid(b.vid);
      if (doc.live.indexOf(net) === -1) return res.status(400).json({ ok: false, error: 'CHANNEL_UNKNOWN' });
      if (E.stepsFor(net).indexOf(what) === -1) return res.status(400).json({ ok: false, error: 'STEP_UNKNOWN' });
      const list = E.videosOn(date);
      const at = list.findIndex(v => v.id === id);
      if (at === -1) return res.status(400).json({ ok: false, error: 'NOT_TODAYS_VIDEO' });

      const mine = s => s.email === email && s.date === date && s.net === net && s.vid === id && s.step === what;

      if (act === 'undo') {
        const before = doc.steps.length;
        doc.steps = doc.steps.filter(s => !(mine(s) && s.state === 'declared'));
        if (doc.steps.length !== before) await E.write(admin, doc);
        return res.status(200).json(E.dashboard(doc, email));
      }

      /* No skipping: every earlier video of the day must be finished on this channel first, and this
         video must have been watched before anything else on it counts. */
      const have = (v, st) => doc.steps.some(s => s.email === email && s.date === date && s.net === net && s.vid === v && s.step === st && s.state !== 'rejected');
      const need = E.stepsFor(net);
      for (let i = 0; i < at; i++) { if (need.some(st => !have(list[i].id, st))) return res.status(400).json({ ok: false, error: 'EARLIER_VIDEO_FIRST' }); }
      if (what !== 'watch' && !have(id, 'watch')) return res.status(400).json({ ok: false, error: 'WATCH_IT_FIRST' });

      const secs = Math.max(0, Math.round(Number(b.secs) || 0));
      if (what === 'watch' && secs < 5) return res.status(400).json({ ok: false, error: 'NOT_WATCHED' });
      if (doc.steps.some(mine)) return res.status(200).json(E.dashboard(doc, email));

      /* Our own page and our own feed are checked by a machine; another network's like is only said. */
      const ours = (E.netOf(net) || {}).ours;
      const state = (what === 'watch' || ours) ? 'auto' : 'declared';
      doc.steps.push(E.cleanStep({ email, date, net, vid: id, step: what, state, at: new Date().toISOString(), by: state === 'auto' ? 'ftm' : email, secs }));
      await E.write(admin, doc);
      return res.status(200).json(E.dashboard(doc, email));
    }

    return res.status(400).json({ ok: false, error: 'ACTION_UNKNOWN' });
  } catch (e) {
    console.error('FTM earn-daily:', String(e && e.message || e).slice(0, 200));
    return res.status(500).json({ ok: false, error: 'INTERNAL_SERVER_ERROR' });
  }
};
