/* /api/v1/customer/earn-daily - the Earn daily package inside Subscribe and earn (owner 15 December 2026).

   "There should be a package in the subscribe and earn called earn daily. So that's where you have this
   possibility to get these stars every day and earn from."

   And, the same day: "They click on watch and it opens for them to watch. Then the screen can dictate if they
   waited till the end of the video. Once they come out from the video, then it will update done by itself."

   api/_lib/earnday.js holds the model and does the arithmetic; this route is the door a member comes
   through, and it never lets anyone see or write another person's rows.

   GET                                             my page: today's posts, today's channels, my money
   POST {action:'join', name, handles}             apply. Pending until FTM opens the place.
   POST {action:'handles', handles}                change my usernames
   POST {action:'watched', net, vid, secs}         I opened FTM's post there and stayed to the end
   POST {action:'undo', net, vid}                  take back something I said today

   The rules the server keeps, whatever the page sends:
     - only my own rows, only for today, only while my place is open;
     - only a video FTM really published today, and only a channel FTM is on;
     - the videos are done in order: nothing counts on video two until video one is watched on that
       channel. That is the "you cannot skip" rule, kept on the server and not only in the player;
     - a visit shorter than the video does not count, so coming straight back earns nothing.
   Watching on our own FTM Community feed is recorded as checked, because our own player says when the video
   ended; a visit to somebody else's network is recorded as said, and a reviewer can reject it. NOTHING here
   tells a member what a star is worth: the pot is FTM's own figure (api/_lib/earnday.js). */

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
    return res.status(200).json({ ok: true, joined: false, store: false, networks: E.NETWORKS, live: E.NETWORKS.filter(n => n.live).map(n => n.k), steps: E.STEPS, minWatch: E.MIN_WATCH });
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
      const now = new Date().toISOString();
      doc.people.push({
        email, name: String(b.name || user.name || '').trim().slice(0, 80), handles: readHandles(b.handles),
        status: 'pending', joined: now, told: now
      });
      await E.write(admin, doc);
      /* Owner 15 December 2026: "I didn't get any email that says congratulations, you'll be registered for
         ... Such emails should exist." So the application is answered at once, by email. */
      try {
        await require('../../_lib/notices').custom(admin, user, {
          subject: 'FTM has your Sub-Earn application',
          title: 'Your Sub-Earn application is with FTM',
          text: 'Thank you. FTM has your application for Subscribe and earn.\n\nWe open each place by hand, and your first day starts the day we open it. You will get an email the moment it is open.\n\nNothing else is needed from you.',
          button: 'Open Sub-Earn', link: 'https://www.ftmwealthnation.com/?open=earn'
        });
      } catch (e) { console.error('FTM earn-daily apply mail:', String(e && e.message || e).slice(0, 120)); }
      return res.status(200).json(E.dashboard(doc, email));
    }

    const person = me();
    if (!person) return res.status(400).json({ ok: false, error: 'NOT_JOINED' });

    if (act === 'handles') {
      person.handles = readHandles(b.handles);
      await E.write(admin, doc);
      return res.status(200).json(E.dashboard(doc, email));
    }

    if (act === 'watched' || act === 'step' || act === 'undo') {
      if (person.status !== 'active') return res.status(403).json({ ok: false, error: 'NOT_ACTIVE' });
      const date = E.today();
      const net = String(b.net || ''), id = E.vid(b.vid);
      if (doc.live.indexOf(net) === -1) return res.status(400).json({ ok: false, error: 'CHANNEL_UNKNOWN' });
      const list = E.videosOn(date);
      const at = list.findIndex(v => v.id === id);
      if (at === -1) return res.status(400).json({ ok: false, error: 'NOT_TODAYS_VIDEO' });

      const mine = s => s.email === email && s.date === date && s.net === net && s.vid === id && s.step === 'watch';

      if (act === 'undo') {
        const before = doc.steps.length;
        doc.steps = doc.steps.filter(s => !(mine(s) && s.state === 'declared'));
        if (doc.steps.length !== before) await E.write(admin, doc);
        return res.status(200).json(E.dashboard(doc, email));
      }

      /* No skipping: every earlier video of the day must be watched on this channel first. */
      const have = v => doc.steps.some(s => s.email === email && s.date === date && s.net === net && s.vid === v && s.step === 'watch' && s.state !== 'rejected');
      for (let i = 0; i < at; i++) { if (!have(list[i].id)) return res.status(400).json({ ok: false, error: 'EARLIER_VIDEO_FIRST' }); }

      /* The screen says how long the member was with the post. Shorter than the video is not watching it:
         `dur` is what our own copy of that video lasts. Where the page knows it, that is the bar (a short
         video asks for a short visit); where it does not, the bar is MIN_WATCH. A visit this short is only
         ever recorded as `declared` outside our own feed, so a reviewer still has the last word. */
      const secs = Math.max(0, Math.round(Number(b.secs) || 0));
      const dur = Math.max(0, Math.round(Number(b.dur) || 0));
      const need = dur > 0 ? Math.max(5, Math.min(dur, 600) - 2) : E.MIN_WATCH;
      if (secs < need) return res.status(400).json({ ok: false, error: 'NOT_WATCHED', need: need });
      if (doc.steps.some(mine)) return res.status(200).json(E.dashboard(doc, email));

      /* Our own feed is checked by a machine, because our own player says when the video ended. A visit to
         somebody else's network is what the member says, and the console shows every one for a spot check. */
      const ours = (E.netOf(net) || {}).ours;
      const state = ours ? 'auto' : 'declared';
      doc.steps.push(E.cleanStep({ email, date, net, vid: id, step: 'watch', state, at: new Date().toISOString(), by: state === 'auto' ? 'ftm' : email, secs }));
      await E.write(admin, doc);
      return res.status(200).json(E.dashboard(doc, email));
    }

    return res.status(400).json({ ok: false, error: 'ACTION_UNKNOWN' });
  } catch (e) {
    console.error('FTM earn-daily:', String(e && e.message || e).slice(0, 200));
    return res.status(500).json({ ok: false, error: 'INTERNAL_SERVER_ERROR' });
  }
};
