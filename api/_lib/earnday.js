/* Earn daily - the second way to earn inside Subscribe and earn (owner 15 December 2026).

   "There are two ways to earn from subscribe and earn. When the account starts paying, we'll pay all the
   people who have an account with us. And also, subscribe daily. You can be earning daily."

   The first way is the follow record in customer/earn.js: when our channels get monetised that money comes
   back to the members who followed. This file is the second way: a member does the daily media support on
   FTM's own accounts and is paid for the day.

   THE DAY'S WORK (owner 15 December 2026, second message)
   "When they click on watch, it opens a page where every video we did for that day is available... you
    can't skip. It skips to the next by itself after it watches. And before the next video, you must have
    to like, comment, share and repost... When the person completes the task, they get a star... You can
    get 8 stars. X is not available, so currently 7 stars."

   So the star is not a verb any more, it is a CHANNEL. Every channel we are on is worth one star a day.

   THE STAR COUNTS ITSELF (owner 15 December 2026, third message)
   "When I click watch, it should be the video posted on Facebook, so that from there the customer can like,
    share, comment, repost, and do everything that is there ... And they don't need to click I did it. They click
    on watch and it opens for them to watch. Then the screen can dictate if they waited till the end of the video.
    Once they come out from the video, then it will update done by itself."

   So Watch opens FTM's REAL POST on that channel, where the like, the comment, the share and the repost already
   live. Nothing is ever clicked to confirm: the page times how long the member is away, and when that is at
   least as long as the video, the star is recorded by itself. On FTM Community the video is ours, so the player
   says when it ended and the star is machine-checked. Eight channels when X is live, seven until then.

   HOW A DAY PAYS (owner 15 December 2026, third message)
   "I said they shouldn't get to know a full day of stars, how much it pays. That is left for FTM staff in the
    back end ... in the background, the engine works with $1 a day for now. When we change it can change. So that
    $1 is divided into the stars on that day, the total stars on that day ... according to how many each has, they
    see it on their balance as this is how much you have. So they don't see how much $1 earns."

   So FTM puts up ONE FIXED AMOUNT A DAY - the pot - and that pot is shared between every star every member
   earned that day:

       euros for one member's day = pot x (their stars that day / everyone's stars that day)

   The pot is stored and changed in the staff console, never typed in code, and it NEVER reaches a member: the
   dashboard carries their stars and their money, never the pot, never a price per star. FTM's cost for a day is
   therefore the pot, whether one member earns a star or two hundred do.

   WHAT WE CAN HONESTLY KNOW
   The watching is ours: the video is on our own page, our player decides when it has really been watched,
   and the server only accepts a video that FTM published that day. On the FTM Community feed the liking,
   commenting and sharing are ours as well. Outside, no network will tell us who liked, shared or reposted;
   on our own posts they do tell us who COMMENTED, which is the first step a machine can take over. So every
   recorded step is in one of these states:

     auto      a machine read it (watching on our page, anything on the FTM Community feed, and comments
               on the channels whose API we hold a key for)
     declared  the member says they did it. It counts towards the day and is paid in the monthly payout
               unless a reviewer rejects it. The console shows every declared step for spot checks.
     rejected  a reviewer looked and it was not done. It does not count and is never paid.

   Nothing here is ever presented as proof. "Checked" only where a machine checked it, "said" where the
   member said it.

   Stored in the private bucket at staff/earn-daily.json, never in this public repository: it carries email
   addresses and money. A member only ever receives their own rows. */

const P = require('./push');

const FILE = 'staff/earn-daily.json';

let SCHED = []; try { SCHED = require('../../data/community-schedule.json'); } catch (e) { SCHED = []; }

/* Every channel is one star a day. `live` says whether we are on it yet: X is not ours yet, so today the
   day is worth seven stars, and eight the moment the owner switches X on in the console. `acts` are the
   things a person can do there besides watching; a channel without an action simply does not ask for it. */
const NETWORKS = [
  { k: 'community', name: 'FTM Community', live: true,  ours: true,  readable: true,  acts: ['like', 'comment', 'share'] },
  { k: 'facebook',  name: 'Facebook',      live: true,  ours: false, readable: true,  acts: ['like', 'comment', 'share', 'repost'] },
  { k: 'instagram', name: 'Instagram',     live: true,  ours: false, readable: true,  acts: ['like', 'comment', 'share', 'repost'] },
  { k: 'tiktok',    name: 'TikTok',        live: true,  ours: false, readable: false, acts: ['like', 'comment', 'share', 'repost'] },
  { k: 'youtube',   name: 'YouTube',       live: true,  ours: false, readable: true,  acts: ['like', 'comment', 'share'] },
  { k: 'linkedin',  name: 'LinkedIn',      live: true,  ours: false, readable: false, acts: ['like', 'comment', 'share', 'repost'] },
  { k: 'telegram',  name: 'Telegram',      live: true,  ours: false, readable: true,  acts: ['like', 'comment', 'share'] },
  { k: 'x',         name: 'X',             live: false, ours: false, readable: false, acts: ['like', 'comment', 'share', 'repost'] }
];
const NETWORK_KEYS = NETWORKS.map(n => n.k);
/* FTM's own page on each channel. Owner 18 December 2026: "I clicked Facebook and it opened the Facebook video
   there. It should take me to the Facebook page where the video is posted, exactly there ... We are trying to
   get them to watch our posts on social media, not just to watch it on the website here." Where we know the
   exact post we open the post; where we do not yet, we open OUR PAGE on that channel, never our own player.
   The console can overwrite any of these (doc.profiles), so a new handle is a tap, not a release. */
const PROFILES = {
  community: '',
  facebook: 'https://www.facebook.com/1317460198120687',
  instagram: 'https://www.instagram.com/ftm_wealth_nation',
  tiktok: 'https://www.tiktok.com/@ftm_wealth_nation',
  youtube: 'https://www.youtube.com/channel/UCZGQ7Mx-qpDOF-JF6St1qOQ',
  linkedin: 'https://www.linkedin.com/in/ftm-wealth-nation-14a6b5451',
  telegram: 'https://t.me/FTMstrategy',
  x: 'https://x.com/ftmwealthnation'
};
function profilesOf(doc) {
  const out = {};
  NETWORK_KEYS.forEach(k => { if (PROFILES[k]) out[k] = PROFILES[k]; });
  const d = doc && doc.profiles;
  if (d && typeof d === 'object') NETWORK_KEYS.forEach(k => { const u = String(d[k] || ''); if (/^https:\/\//.test(u)) out[k] = u.slice(0, 300); });
  return out;
}
const STEPS = ['watch', 'like', 'comment', 'share', 'repost'];

/* What FTM puts up for one day, shared between every star earned that day. Staff change it in the console. */
const DEFAULT_POT = 1;
/* The shortest a member can be away and still have watched it, when we do not know the video's length. */
const MIN_WATCH = 12;
const STATES = ['auto', 'declared', 'rejected'];

const mail = v => {
  const e = String(v == null ? '' : v).trim().toLowerCase().slice(0, 160);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : '';
};
const day = v => { const s = String(v || '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; };
const when = v => { const d = new Date(String(v || '')); return isFinite(+d) ? d.toISOString() : null; };
const text = (v, n) => String(v == null ? '' : v).trim().slice(0, n || 80);
/* A handle as the person types it, without the @ and without a URL around it. */
const handle = v => text(String(v == null ? '' : v).trim().replace(/^https?:\/\/[^\s/]+\//i, '').replace(/^@+/, '').replace(/\/.*$/, ''), 60);
const money = v => { const n = Math.round(Number(v) * 100) / 100; return isFinite(n) && n >= 0 ? n : 0; };
const vid = v => text(String(v == null ? '' : v).replace(/[^A-Za-z0-9._-]/g, ''), 80);

/* Berlin, the clock the rest of FTM runs on, so a day here is the same day as the posts and the emails. */
const TZ = () => process.env.FTM_TZ || 'Europe/Berlin';
function today(now) {
  const d = now instanceof Date ? now : new Date();
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ() }).format(d); }
  catch (e) { return d.toISOString().slice(0, 10); }
}

/* THE PAY WEEK (owner 18 December 2026)
   "If I miss completing yesterday's task the day before yesterday, I should be able to complete it anytime
    within the week. So obviously, payments are made at the end of the week, Saturdays. So every day from this
    Saturday 6 p.m. to Saturday next Saturday 6 p.m. anyone can complete any task that week. Because as long as
    payment has not been made, the money allocated can still be distributed to how many stars we have."

   So a day's work is no longer locked to that day. A day belongs to a pay week, the week runs Saturday to
   Friday, and it is paid at 18:00 FTM time on the Saturday that follows it - the same 18:00 Saturday edge the
   week's result post and the week's member email use (api/_lib/results.js). Until that moment every day in the
   week is still open, and because the day's pot is divided by the stars the day really holds, a star finished
   late simply re-divides that day: nothing has been paid yet, so nothing has to be taken back. */
const PAY_HOUR = 18;
/* What a clock in FTM time shows at that instant, as a comparable number. */
function shownAt(ms) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: TZ(), year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const o = {}; f.formatToParts(new Date(ms)).forEach(x => { o[x.type] = x.value; });
  return Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour, +o.minute);
}
/* The instant 18:00 FTM time falls on that calendar date, summer time included. */
function payInstant(date) {
  const d = day(date); if (!d) return 0;
  const [y, m, dd] = d.split('-').map(Number), want = Date.UTC(y, m - 1, dd, PAY_HOUR, 0);
  let t = want;
  for (let i = 0; i < 3; i++) t -= shownAt(t) - want;
  return t;
}
const addDay = (date, n) => { const t = new Date(String(date) + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
/* The Saturday that opened the pay week a day belongs to. Saturday opens its own week, Sunday to Friday
   belong to the Saturday before them, so every day belongs to exactly one week and none falls between two. */
function weekOf(date) { const d = day(date); if (!d) return ''; const wd = new Date(d + 'T00:00:00Z').getUTCDay(); return addDay(d, -((wd + 1) % 7)); }
/* The seven days of a pay week, Saturday first. */
function weekDays(start) { const s = day(weekOf(start)); return s ? [0, 1, 2, 3, 4, 5, 6].map(i => addDay(s, i)) : []; }
/* When that day's week is paid: 18:00 FTM time on the Saturday after it. */
function paidAt(date) { const w = weekOf(date); return w ? payInstant(addDay(w, 7)) : 0; }
/* Can this day still be worked on? Only a day that has happened, and only while its week is unpaid. */
function openOn(date, now) {
  const d = day(date); if (!d) return false;
  return d <= today(now) && (now ? +now : Date.now()) < paidAt(d);
}

/* Everything FTM published on that date, newest last, straight from the posting plan the socials run on
   (data/community-schedule.json). The member's page plays exactly this list and the server accepts a
   recorded step only for a video that is in it, so nobody can be paid for a video we did not publish. */
function videosOn(date, now) {
  const d = day(date); if (!d) return [];
  const until = now ? +now : Date.now();
  const safe = u => typeof u === 'string' && /^\/social\/posts\/[\w\/.-]+\.(mp4|jpg|png)(\?v=\d+)?$/.test(u);
  return (Array.isArray(SCHED) ? SCHED : [])
    .filter(s => s && s.id && s.at && safe(s.video) && Date.parse(s.at) <= until && today(new Date(Date.parse(s.at))) === d)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .map(s => ({
      id: vid(s.id), at: new Date(Date.parse(s.at)).toISOString(),
      video: s.video, poster: safe(s.poster) ? s.poster : null,
      text: String(s.text || '').slice(0, 600),
      links: (s.links && typeof s.links === 'object')
        ? NETWORK_KEYS.reduce((o, k) => { const u = String(s.links[k] || ''); if (/^https:\/\//.test(u)) o[k] = u.slice(0, 300); return o; }, {})
        : {}
    }));
}

/* The newest post covers, so each channel's card can wear a real FTM post instead of a flat colour
   (owner 15 December 2026: "put a background cover of videos we posted ... instead of like that little
   backgrounds for the social medias"). */
function recentCovers(now, n) {
  const until = now ? +now : Date.now();
  const safe = u => typeof u === 'string' && /^\/social\/posts\/[\w\/.-]+\.(jpg|png)(\?v=\d+)?$/.test(u);
  return (Array.isArray(SCHED) ? SCHED : [])
    .filter(s => s && s.at && safe(s.poster) && Date.parse(s.at) <= until)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .map(s => s.poster)
    .filter((u, i, a) => a.indexOf(u) === i)
    .slice(0, n || 10);
}

function cleanPerson(r) {
  const h = {};
  NETWORK_KEYS.forEach(k => { const v = handle(r && r.handles && r.handles[k]); if (v) h[k] = v; });
  /* Owner 17 December 2026: "my approval should never hold any application ... the approval should always go.
     Yes, later I can come to my staff area and see, okay, this got approved. I can decide to decline later."
     So there is no waiting state at all: everyone who asks is open at once, including the people who were left
     waiting before today, and the console can still pause or end a place afterwards. */
  const raw = String(r && r.status);
  const st = ['active', 'paused', 'ended'].indexOf(raw) !== -1 ? raw : 'active';
  return {
    email: mail(r && r.email), name: text(r && r.name, 80), handles: h, status: st,
    joined: when(r && r.joined) || new Date().toISOString(),
    told: when(r && r.told) || null,
    welcomed: when(r && r.welcomed) || null,
    decidedBy: text(r && r.decidedBy, 120), note: text(r && r.note, 200)
  };
}

/* One confirmed step: this member, this day, this channel, this video, this thing done. */
function cleanStep(r) {
  return {
    email: mail(r && r.email), date: day(r && r.date),
    net: NETWORK_KEYS.indexOf(String(r && r.net)) !== -1 ? String(r.net) : '',
    vid: vid(r && r.vid),
    step: STEPS.indexOf(String(r && r.step)) !== -1 ? String(r.step) : '',
    state: STATES.indexOf(String(r && r.state)) !== -1 ? String(r.state) : 'declared',
    at: when(r && r.at) || new Date().toISOString(),
    by: text(r && r.by, 120), secs: Math.max(0, Math.round(Number(r && r.secs) || 0))
  };
}

function cleanPayout(r) {
  return {
    email: mail(r && r.email), from: day(r && r.from), to: day(r && r.to),
    days: Math.max(0, Math.round(Number(r && r.days) || 0)), euros: money(r && r.euros),
    paidAt: when(r && r.paidAt) || new Date().toISOString(), by: text(r && r.by, 120), note: text(r && r.note, 200)
  };
}

function clean(doc) {
  const d = doc && typeof doc === 'object' ? doc : {};
  const live = Array.isArray(d.live) ? d.live.filter(x => NETWORK_KEYS.indexOf(String(x)) !== -1).map(String) : null;
  const links = {};
  if (d.links && typeof d.links === 'object') Object.keys(d.links).slice(0, 4000).forEach(k => {
    const m = String(k).match(/^([A-Za-z0-9._-]{1,80})\|([a-z]{1,16})$/), u = String(d.links[k] || '');
    if (m && NETWORK_KEYS.indexOf(m[2]) !== -1 && /^https:\/\//.test(u)) links[m[1] + '|' + m[2]] = u.slice(0, 300);
  });
  return {
    /* One fixed amount a day, shared between every star earned that day. `rate` is what it was called before
       15 December 2026, when a day paid one member alone; an older file is read straight into the pot. */
    pot: d.pot != null ? money(d.pot) : d.rate != null ? money(d.rate) : DEFAULT_POT,
    /* Where FTM's post of that video lives on that channel: "<video id>|<channel>" to the post's address.
       Watch opens this, so the member likes, comments, shares and reposts on the post itself. */
    links: links,
    /* FTM's own page per channel, when the console has set one; otherwise the built-in address is used. */
    profiles: (d.profiles && typeof d.profiles === 'object')
      ? NETWORK_KEYS.reduce((o, k) => { const u = String(d.profiles[k] || ''); if (/^https:\/\//.test(u)) o[k] = u.slice(0, 300); return o; }, {})
      : {},
    /* The channels that count today. Stored, so switching X on is a tap in the console, not a release. */
    live: live && live.length ? live : NETWORKS.filter(n => n.live).map(n => n.k),
    people: (Array.isArray(d.people) ? d.people : []).slice(0, 5000).map(cleanPerson).filter(p => p.email),
    steps: (Array.isArray(d.steps) ? d.steps : []).slice(0, 600000).map(cleanStep).filter(s => s.email && s.date && s.net && s.vid && s.step),
    payouts: (Array.isArray(d.payouts) ? d.payouts : []).slice(0, 50000).map(cleanPayout).filter(p => p.email),
    updated: when(d.updated) || null
  };
}

const read = admin => P.read(admin, FILE, null).then(clean);
const write = (admin, doc) => { doc.updated = new Date().toISOString(); return P.write(admin, FILE, doc); };

const netOf = k => NETWORKS.filter(n => n.k === k)[0] || null;
/* What a channel asks for on one video (owner 17 December 2026: "each of those media accounts ... the person
   should repost, share, like, comment, and as well watch the video for how long it is"). Watching to the end is
   the first step, never the whole star: the star is the whole task on that channel. On FTM Community the liking
   and the commenting are ours and a machine confirms them; elsewhere the member says so on the post's own page
   and a reviewer can still reject it. */
const stepsFor = k => { const n = netOf(k); return n ? ['watch'].concat(n.acts) : ['watch']; };

/* The channels that can earn a star on that date: the ones we are on, and only if we published that day. */
function availableOn(doc, person, date, now) {
  if (!videosOn(date, now).length) return [];
  return doc.live.filter(k => !!netOf(k));
}

/* Every day a member can still finish, newest first: a day FTM published on whose week is not paid yet. The
   longest this can be is the Saturday of a week plus the Saturday that closes it, so a fortnight is plenty. */
function openDays(now) {
  const out = [];
  let d = today(now);
  for (let i = 0; i < 15; i++, d = addDay(d, -1)) {
    if (openOn(d, now) && videosOn(d, now).length) out.push(d);
  }
  return out;
}

/* How many stars each member earned on that date, and how many were earned in all. The pot is divided by the
   total, so one member's money depends on the day as a whole, exactly as the owner set it on 15 December 2026. */
function starsOn(doc, date, now) {
  const vids = videosOn(date, now).map(v => v.id);
  const live = doc.live.filter(k => !!netOf(k));
  if (!vids.length || !live.length) return { total: 0, per: {} };
  /* Only the people who did something that day can have a star, so the day is counted from its own rows. */
  const got = {}, who = [];
  doc.steps.forEach(s => {
    if (s.date !== date || s.state === 'rejected') return;
    if (!got[s.email]) { got[s.email] = {}; who.push(s.email); }
    got[s.email][s.net + '|' + s.vid + '|' + s.step] = 1;
  });
  const known = {}; doc.people.forEach(p => { known[p.email] = 1; });
  const per = {};
  who.forEach(e => {
    if (!known[e]) return;
    let n = 0;
    live.forEach(k => { const need = stepsFor(k); if (vids.every(id => need.every(st => got[e][k + '|' + id + '|' + st]))) n++; });
    if (n) per[e] = n;
  });
  return { total: Object.keys(per).reduce((a, e) => a + per[e], 0), per: per };
}

/* One day for one member: every channel, every video, what is done and what their share of the day is worth.
   `all` is the whole day's stars, passed in by the caller so a long history is counted once, not once a day. */
function dayFor(doc, person, date, now, all) {
  const vids = videosOn(date, now);
  const avail = availableOn(doc, person, date, now);
  const mine = doc.steps.filter(s => s.email === person.email && s.date === date && s.state !== 'rejected');
  const got = {}; mine.forEach(s => { got[s.net + '|' + s.vid + '|' + s.step] = s; });

  const nets = avail.map(k => {
    const need = stepsFor(k);
    const videos = vids.map(v => ({
      id: v.id,
      steps: need.map(st => ({ step: st, state: (got[k + '|' + v.id + '|' + st] || {}).state || 'open' }))
    }));
    const left = videos.reduce((a, v) => a + v.steps.filter(s => s.state === 'open').length, 0);
    return { net: k, need, videos, left, done: left === 0 && videos.length > 0 };
  });

  const earned = nets.filter(n => n.done).map(n => n.net);
  const day = all && all[date] ? all[date] : starsOn(doc, date, now);
  const euros = day.total > 0 ? money(doc.pot * earned.length / day.total) : 0;
  /* `open` is what the owner asked for on 18 December 2026: the day is workable until its week is paid. */
  return { date, available: avail, earned, nets, videos: vids.length, euros, shared: day.total,
    week: weekOf(date), closes: paidAt(date) ? new Date(paidAt(date)).toISOString() : null, open: openOn(date, now) };
}

/* Every day from the member's first day to today, newest first, with what each one paid. */
function history(doc, person, upto, limit, now) {
  const end = upto || today(now);
  const joined = day(person.joined ? String(person.joined).slice(0, 10) : '') || end;
  /* A member who took their place in the middle of the week can still finish the days before it, so the
     history always reaches back to the first day that is still open (owner 18 December 2026). */
  const op = openDays(now), earliest = op.length ? op[op.length - 1] : end;
  const start = joined <= earliest ? joined : earliest;
  const out = [];
  const d = new Date(end + 'T00:00:00Z');
  const first = new Date(start + 'T00:00:00Z');
  const all = {};
  for (let i = 0; i < (limit || 400) && +d >= +first; i++) {
    const k = d.toISOString().slice(0, 10);
    all[k] = starsOn(doc, k, now);
    out.push(dayFor(doc, person, k, now, all));
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return out;
}

function totals(days) {
  const earned = days.reduce((a, x) => a + x.euros, 0);
  const full = days.filter(x => x.available.length && x.earned.length === x.available.length).length;
  const worked = days.filter(x => x.earned.length).length;
  return {
    euros: money(earned), days: worked, fullDays: full,
    stars: days.reduce((a, x) => a + x.earned.length, 0),
    possible: days.reduce((a, x) => a + x.available.length, 0)
  };
}

/* The pay week as the member reads it: its first and last day, when it is paid, and what it holds so far.
   Days still open are marked, because until the week is paid a day's share can still change. */
function weekFor(days, start, now) {
  const from = weekOf(start), list = weekDays(from);
  const mine = days.filter(d => list.indexOf(d.date) !== -1);
  return {
    from, to: list[6], closes: new Date(payInstant(addDay(from, 7))).toISOString(),
    stars: mine.reduce((a, d) => a + d.earned.length, 0),
    possible: mine.reduce((a, d) => a + d.available.length, 0),
    euros: money(mine.reduce((a, d) => a + d.euros, 0)),
    open: mine.filter(d => d.open && d.available.length).map(d => d.date),
    paid: !((now ? +now : Date.now()) < payInstant(addDay(from, 7)))
  };
}

function paidTo(doc, email) { return money(doc.payouts.filter(p => p.email === email).reduce((a, p) => a + p.euros, 0)); }

/* What Earn daily owes EVERY member together, and what FTM has already paid of it (owner 20 December 2026:
   "I do not see in the finance things related to other form of money FTM has to pay ... How about the end
   daily?"). It is the member's own figures, added up - the same history, the same totals, the same paidTo -
   so the staff console and a member's page can never disagree. */
function owedAll(doc, now) {
  const date = today(now);
  let earned = 0, paid = 0, stars = 0, waiting = 0, active = 0;
  const rows = [];
  (doc.people || []).forEach(p => {
    if (!p.email) return;
    if (p.status === 'active') active++;
    const all = totals(history(doc, p, date, 400, now));
    const got = paidTo(doc, p.email), owe = money(all.euros - got);
    earned += all.euros; paid += got; stars += all.stars;
    if (owe > 0) waiting++;
    rows.push({ email: p.email, name: p.name || '', status: p.status, joined: p.joined,
      stars: all.stars, earned: all.euros, paid: got, owed: owe });
  });
  rows.sort((a, b) => b.owed - a.owed || b.earned - a.earned);
  return { earned: money(earned), paid: money(paid), owed: money(earned - paid),
    people: rows.length, active, waiting, stars, pot: money(doc.pot), rows };
}

/* The day's videos as a member sees them, each one carrying the address of FTM's post on every channel, so
   Watch opens the post itself. A staff link (the console) wins over one written into the posting plan. */
function playlistFor(doc, date, now) {
  return videosOn(date, now).map(v => {
    const links = Object.assign({}, v.links);
    NETWORK_KEYS.forEach(k => { const u = doc.links[v.id + '|' + k]; if (u) links[k] = u; });
    return Object.assign({}, v, { links });
  });
}

/* What a member sees on their own Earn daily page. THE POT IS NEVER IN HERE (owner 15 December 2026: "they
   shouldn't get to know a full day of stars, how much it pays. That is left for FTM staff in the back end").
   A member sees their stars and their money, and nothing that would let them work the pot out. */
function dashboard(doc, email, now) {
  const person = doc.people.filter(p => p.email === email)[0] || null;
  const date = today(now);
  /* Every day that is still open carries its own playlist, so the page can open any of them without asking
     again (owner 18 December 2026: any task of the week, any time in the week). */
  const open = openDays(now), lists = {};
  open.forEach(d => { lists[d] = playlistFor(doc, d, now); });
  const base = { ok: true, networks: NETWORKS, live: doc.live, steps: STEPS, minWatch: MIN_WATCH,
    playlist: playlistFor(doc, date, now), playlists: lists, open, covers: recentCovers(now), profiles: profilesOf(doc) };
  if (!person) return Object.assign(base, { joined: false });
  const days = history(doc, person, date, 400, now);
  const month = days.filter(d => d.date.slice(0, 7) === date.slice(0, 7));
  const paid = paidTo(doc, email);
  const all = totals(days);
  const strip = d => ({ date: d.date, available: d.available, earned: d.earned, nets: d.nets, videos: d.videos,
    euros: d.euros, week: d.week, closes: d.closes, open: d.open });
  return Object.assign(base, {
    joined: true, status: person.status, name: person.name, handles: person.handles,
    today: strip(days[0] && days[0].date === date ? days[0] : dayFor(doc, person, date, now)),
    week: weekFor(days, date, now),
    days: days.filter(d => d.open && d.available.length).map(strip),
    month: totals(month), all, paid, owed: money(all.euros - paid),
    history: days.slice(0, 60).map(strip)
  });
}

module.exports = {
  FILE, NETWORKS, NETWORK_KEYS, STEPS, DEFAULT_POT, MIN_WATCH, STATES,
  mail, day, handle, money, vid, today, clean, cleanStep, read, write,
  videosOn, playlistFor, recentCovers, netOf, stepsFor, availableOn, starsOn, dayFor, history, totals, paidTo, owedAll, dashboard,
  PAY_HOUR, payInstant, addDay, weekOf, weekDays, paidAt, openOn, openDays, weekFor, PROFILES, profilesOf
};
