/* /api/v1/customer/earn-daily - the Earn daily package inside Subscribe and earn (owner 15 December 2026).

   "There should be a package in the subscribe and earn called earn daily. So that's where you have this
   possibility to get these stars every day and earn from."

   And, the same day: "They click on watch and it opens for them to watch. Then the screen can dictate if they
   waited till the end of the video. Once they come out from the video, then it will update done by itself."

   api/_lib/earnday.js holds the model and does the arithmetic; this route is the door a member comes
   through, and it never lets anyone see or write another person's rows.

   GET                                             my page: the open days, their posts, my money
   POST {action:'join', name, handles}             apply. The place is open at once.
   POST {action:'handles', handles}                change my usernames
   POST {action:'watched', net, vid, secs, date}   I opened FTM's post there and stayed to the end
   POST {action:'step', net, vid, step, date}      I liked / commented / shared / reposted it there
   POST {action:'undo', net, vid, step, date}      take back something I said

   THE WHOLE WEEK, NOT THE DAY (owner 18 December 2026)
   "If I miss completing yesterday's task the day before yesterday, I should be able to complete it anytime
    within the week ... payments are made at the end of the week, Saturdays ... as long as payment has not been
    made, the money allocated can still be distributed to how many stars we have."
   So `date` may be any day of the pay week that is still unpaid (api/_lib/earnday.js openOn): Saturday to
   Friday, paid at 18:00 FTM time on the Saturday after it, the same edge as the week's result post and the
   week's member email. It defaults to today. A day's pot is divided by the stars that day really holds, so a
   star finished on Friday for Monday simply re-divides Monday: nothing was paid, nothing is taken back.

   The rules the server keeps, whatever the page sends:
     - only my own rows, only a day of the open pay week, only while my place is open;
     - only a video FTM really published on that day, and only a channel FTM is on;
     - the videos are done in order: nothing counts on video two until video one is watched on that
       channel. That is the "you cannot skip" rule, kept on the server and not only in the player;
     - a visit shorter than the video does not count, so coming straight back earns nothing.
   Watching on our own FTM Community feed is recorded as checked, because our own player says when the video
   ended; a visit to somebody else's network is recorded as said, and a reviewer can reject it. NOTHING here
   tells a member what a star is worth: the pot is FTM's own figure (api/_lib/earnday.js). */

const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const { verifyCustomer } = require('../../_lib/engineClient');
const E = require('../../_lib/earnday');
const P = require('../../_lib/push');

/* Did this member really like, or really comment on, FTM's own post of that video on the FTM Community feed?
   The feed names a member the way the community itself does (api/v1/community.js midOf), so the answer is read
   from the feed's own rows, never from what the page says. */
async function onOurFeed(admin, user, vid, step) {
  const key = crypto.createHmac('sha256', String(process.env.SUPABASE_SERVICE_ROLE_KEY || '')).update('ftm-community-v1').digest();
  const mid = crypto.createHmac('sha256', key).update(String(user.id)).digest('hex').slice(0, 16);
  const feed = await P.read(admin, 'posts.json', { posts: [] });
  const post = (feed.posts || []).filter(x => x && x.sched === vid)[0];
  if (!post) return false;
  if (step === 'like') return (post.lk || []).indexOf(mid) !== -1;
  return (post.c || []).some(c => c && c.a === mid);
}

/* Owner 18 December 2026: "I liked, I commented, I shared also to my WhatsApp. But yes, it doesn't write
   completed. My task also doesn't write, like it says 2/4." On our own feed the machine, not the member, says
   the like and the comment happened, so the page must never wait for a second tap in Sub-Earn. Every time the
   member opens their Sub-Earn page we read our own feed once and write in whatever is already true there.
   It only ever ADDS what the feed itself proves, for this member, on days still open. */
async function syncOurFeed(admin, user, doc, email, now) {
  const net = 'community', acts = (E.netOf(net) || { acts: [] }).acts.filter(a => a === 'like' || a === 'comment');
  const person = doc.people.filter(p => p.email === email)[0];
  if (!person || person.status !== 'active' || !acts.length) return false;
  const days = E.openDays(now);
  if (!days.length) return false;
  const want = [];
  days.forEach(date => {
    E.videosOn(date, now).forEach(v => {
      acts.forEach(step => {
        const has = doc.steps.some(r => r.email === email && r.date === date && r.net === net && r.vid === v.id && r.step === step);
        if (!has) want.push({ date, vid: v.id, step });
      });
    });
  });
  if (!want.length) return false;
  const key = crypto.createHmac('sha256', String(process.env.SUPABASE_SERVICE_ROLE_KEY || '')).update('ftm-community-v1').digest();
  const mid = crypto.createHmac('sha256', key).update(String(user.id)).digest('hex').slice(0, 16);
  const feed = await P.read(admin, 'posts.json', { posts: [] }).catch(() => null);
  if (!feed) return false;
  const by = {};
  (feed.posts || []).forEach(x => { if (x && x.sched) by[x.sched] = x; });
  let added = 0;
  want.forEach(w => {
    const post = by[w.vid]; if (!post) return;
    const real = w.step === 'like' ? (post.lk || []).indexOf(mid) !== -1 : (post.c || []).some(c => c && c.a === mid);
    if (!real) return;
    doc.steps.push(E.cleanStep({ email, date: w.date, net, vid: w.vid, step: w.step, state: 'auto', at: new Date().toISOString(), by: 'ftm' }));
    added++;
  });
  if (added) await E.write(admin, doc);
  return added > 0;
}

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

    if (req.method === 'GET') {
      await syncOurFeed(admin, user, doc, email).catch(e => console.error('FTM earn feed sync:', e.message));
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
      const now = new Date().toISOString();
      /* Owner 17 December 2026: "my approval should never hold any application ... I want people to open an
         account." The place is open the moment it is asked for; the console can pause or end it afterwards. */
      doc.people.push({
        email, name: String(b.name || user.name || '').trim().slice(0, 80), handles: readHandles(b.handles),
        status: 'active', joined: now, told: now, welcomed: now
      });
      await E.write(admin, doc);
      /* Owner 15 December 2026: "I didn't get any email that says congratulations, you'll be registered for
         ... Such emails should exist." So the application is answered at once, by email. */
      try {
        await require('../../_lib/notices').custom(admin, user, {
          subject: 'Your Sub-Earn place is open',
          title: 'Your Sub-Earn place is open',
          text: 'Welcome. Your place in Subscribe and earn is open, and today already counts.\n\nEvery channel FTM is on is worth one star a day: open FTM\u2019s post there, watch it to the end, then like it, comment on it, share it and repost it. Finish a channel and its star is yours.\n\nFTM puts up the same amount every day and shares it between every star earned that day. Your money is in your client area, under Sub-Earn.',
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
      /* Any day of the week that has not been paid yet, today when the page says nothing (owner 18 Dec 2026). */
      const date = E.day(b.date) || E.today();
      if (!E.openOn(date)) return res.status(400).json({ ok: false, error: 'WEEK_PAID' });
      const net = String(b.net || ''), id = E.vid(b.vid);
      if (doc.live.indexOf(net) === -1) return res.status(400).json({ ok: false, error: 'CHANNEL_UNKNOWN' });
      const list = E.videosOn(date);
      const at = list.findIndex(v => v.id === id);
      if (at === -1) return res.status(400).json({ ok: false, error: 'NOT_TODAYS_VIDEO' });

      const step = E.STEPS.indexOf(String(b.step || '')) !== -1 ? String(b.step) : 'watch';
      const mine = st => s => s.email === email && s.date === date && s.net === net && s.vid === id && s.step === st;
      const did = (st, v) => doc.steps.some(s => s.email === email && s.date === date && s.net === net && s.vid === (v || id) && s.step === st && s.state !== 'rejected');

      if (act === 'undo') {
        const before = doc.steps.length;
        doc.steps = doc.steps.filter(s => !(mine(step)(s) && s.state === 'declared'));
        if (doc.steps.length !== before) await E.write(admin, doc);
        return res.status(200).json(E.dashboard(doc, email));
      }

      /* Everything but the watching happens on FTM's post: liking it, commenting on it, sharing it, reposting
         it. On the FTM Community feed those are ours, so a machine reads the feed and only records what is
         really there (owner 17 December 2026: "they should open it in the FTM community page so they can be
         able to like, comment, and share"). On somebody else's network no API will tell us, so it is what the
         member says, and a reviewer can reject it. */
      if (act === 'step') {
        if (step === 'watch') return res.status(400).json({ ok: false, error: 'STEP_UNKNOWN' });
        if (E.stepsFor(net).indexOf(step) === -1) return res.status(400).json({ ok: false, error: 'STEP_UNKNOWN' });
        if (!did('watch')) return res.status(400).json({ ok: false, error: 'WATCH_IT_FIRST' });
        if (doc.steps.some(mine(step))) return res.status(200).json(E.dashboard(doc, email));
        let state = 'declared';
        if ((E.netOf(net) || {}).ours && (step === 'like' || step === 'comment')) {
          const real = await onOurFeed(admin, user, id, step).catch(() => null);
          if (real !== true) return res.status(400).json({ ok: false, error: step === 'like' ? 'LIKE_IT_FIRST' : 'COMMENT_FIRST' });
          state = 'auto';
        }
        doc.steps.push(E.cleanStep({ email, date, net, vid: id, step, state, at: new Date().toISOString(), by: state === 'auto' ? 'ftm' : email }));
        await E.write(admin, doc);
        return res.status(200).json(E.dashboard(doc, email));
      }

      /* No skipping: every earlier video of that day must be watched on this channel first. */
      for (let i = 0; i < at; i++) { if (!did('watch', list[i].id)) return res.status(400).json({ ok: false, error: 'EARLIER_VIDEO_FIRST' }); }

      /* The screen says how long the member was with the post. Shorter than the video is not watching it:
         `dur` is what our own copy of that video lasts. Where the page knows it, that is the bar (a short
         video asks for a short visit); where it does not, the bar is MIN_WATCH. A visit this short is only
         ever recorded as `declared` outside our own feed, so a reviewer still has the last word. */
      const secs = Math.max(0, Math.round(Number(b.secs) || 0));
      const dur = Math.max(0, Math.round(Number(b.dur) || 0));
      const need = dur > 0 ? Math.max(4, Math.min(dur, 600) - 2) : E.MIN_WATCH;
      if (secs < need) return res.status(400).json({ ok: false, error: 'NOT_WATCHED', need: need });
      if (doc.steps.some(mine('watch'))) return res.status(200).json(E.dashboard(doc, email));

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
