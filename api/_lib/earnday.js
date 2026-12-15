/* Earn daily - the second way to earn inside Subscribe and earn (owner 15 December 2026).

   "There are two ways to earn from subscribe and earn. When the account starts paying, we'll pay all the
   people who have an account with us. And also, subscribe daily. You can be earning daily."

   The first way is the follow record in customer/earn.js: when our channels get monetised that money comes
   back to the members who followed. This file is the second way: a member does the daily media support on
   FTM's own accounts and is paid for the day.

   HOW A DAY IS PAID (owner 15 December 2026)
   "We pay her EUR 1. And in order to complete that EUR 1, it's determined by how many stars she gets.
    Following has 1 star, which is permanent... Commenting and every other thing has 1 star. If she gets all
    the stars, she gets EUR 1 for that day."

   So each action is worth one star, and the day pays the full rate only for a full card:

       euros for a day = rate x (stars earned / stars available that day)

   The day's rate and the actions are stored, not typed into the code, so the owner can change them in the
   staff console without a release. Stars available can be fewer than five on a day FTM posts nothing, and
   then a smaller card still pays the whole day - the member cannot like a post that does not exist.

   HOW A STAR IS EARNED, AND WHAT WE CAN HONESTLY KNOW
   No social network will tell us who liked a post or who followed an account; those lists are closed. What
   a network does tell us, on our own posts, is who COMMENTED. So a star is in one of these states:

     auto      a machine read it from the platform (the comment star, once that platform is connected)
     declared  the member says they did it. It counts towards the day and is paid in the monthly payout
               unless a reviewer rejects it. The staff console shows every declared star for spot checks.
     rejected  a reviewer looked and it was not done. It does not count and is never paid.

   Nothing here is ever presented as proof of a like or a follow. The honest words are used throughout:
   "checked" only where a machine checked it, "said" where the member said it.

   Stored in the private bucket at staff/earn-daily.json, never in this public repository: it carries email
   addresses and money. A member only ever receives their own rows. */

const P = require('./push');

const FILE = 'staff/earn-daily.json';

/* The five daily actions. One star each (owner 15 December 2026). `auto` marks the ones a machine can
   check once that platform is connected; the rest are declared and spot-checked. */
const ACTIONS = [
  { k: 'follow',  auto: true,  perm: true },
  { k: 'like',    auto: false, perm: false },
  { k: 'comment', auto: true,  perm: false },
  { k: 'share',   auto: false, perm: false },
  { k: 'repost',  auto: false, perm: false }
];
const ACTION_KEYS = ACTIONS.map(a => a.k);

/* The networks a member can register a handle on. Comments can be read on some of these and not others;
   `readable` says which, so the page never promises a check we cannot do. */
const NETWORKS = [
  { k: 'instagram', readable: true  },
  { k: 'facebook',  readable: true  },
  { k: 'tiktok',    readable: false },
  { k: 'youtube',   readable: true  },
  { k: 'linkedin',  readable: false },
  { k: 'telegram',  readable: true  }
];
const NETWORK_KEYS = NETWORKS.map(n => n.k);

const DEFAULT_RATE = 1;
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

/* Berlin, the clock the rest of FTM runs on, so a day here is the same day as the posts and the emails. */
function today(now) {
  const d = now instanceof Date ? now : new Date();
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: process.env.FTM_TZ || 'Europe/Berlin' }).format(d); }
  catch (e) { return d.toISOString().slice(0, 10); }
}

function cleanPerson(r) {
  const h = {};
  NETWORK_KEYS.forEach(k => { const v = handle(r && r.handles && r.handles[k]); if (v) h[k] = v; });
  const st = ['pending', 'active', 'paused', 'ended'].indexOf(String(r && r.status)) !== -1 ? String(r.status) : 'pending';
  return {
    email: mail(r && r.email), name: text(r && r.name, 80), handles: h, status: st,
    rate: r && r.rate != null ? money(r.rate) : DEFAULT_RATE,
    /* The networks where someone has confirmed by eye that the member really follows FTM. The follow star
       is paid for these and nothing else: a tap on our own Follow button is not a follow. */
    following: Array.isArray(r && r.following) ? r.following.filter(x => NETWORK_KEYS.indexOf(String(x)) !== -1).map(String) : [],
    joined: when(r && r.joined) || new Date().toISOString(),
    decidedBy: text(r && r.decidedBy, 120), note: text(r && r.note, 200)
  };
}

function cleanStar(r) {
  return {
    email: mail(r && r.email), date: day(r && r.date),
    action: ACTION_KEYS.indexOf(String(r && r.action)) !== -1 ? String(r.action) : '',
    network: NETWORK_KEYS.indexOf(String(r && r.network)) !== -1 ? String(r.network) : '',
    state: STATES.indexOf(String(r && r.state)) !== -1 ? String(r.state) : 'declared',
    at: when(r && r.at) || new Date().toISOString(),
    by: text(r && r.by, 120), evidence: text(r && r.evidence, 300)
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
  return {
    rate: d.rate != null ? money(d.rate) : DEFAULT_RATE,
    actions: Array.isArray(d.actions) && d.actions.length
      ? d.actions.filter(x => ACTION_KEYS.indexOf(String(x)) !== -1).map(String) : ACTION_KEYS.slice(),
    /* Days on which FTM published nothing, so only the follow star was available. */
    quiet: Array.isArray(d.quiet) ? d.quiet.map(day).filter(Boolean).slice(0, 4000) : [],
    people: (Array.isArray(d.people) ? d.people : []).slice(0, 5000).map(cleanPerson).filter(p => p.email),
    stars: (Array.isArray(d.stars) ? d.stars : []).slice(0, 400000).map(cleanStar).filter(s => s.email && s.date && s.action),
    payouts: (Array.isArray(d.payouts) ? d.payouts : []).slice(0, 50000).map(cleanPayout).filter(p => p.email),
    updated: when(d.updated) || null
  };
}

const read = admin => P.read(admin, FILE, null).then(clean);
const write = (admin, doc) => { doc.updated = new Date().toISOString(); return P.write(admin, FILE, doc); };

/* How many stars a member could earn on that date. The follow star only counts for someone who has been
   confirmed as really following, and on a day FTM published nothing the other four are not available. */
function availableOn(doc, person, date) {
  const quiet = doc.quiet.indexOf(date) !== -1;
  return doc.actions.filter(a => {
    if (a === 'follow') return person.following.length > 0;
    return !quiet;
  });
}

/* One day for one member: the stars that count, the stars still open, and what the day is worth. */
function dayFor(doc, person, date) {
  const avail = availableOn(doc, person, date);
  const mine = doc.stars.filter(s => s.email === person.email && s.date === date && avail.indexOf(s.action) !== -1);
  const byAction = {};
  mine.forEach(s => { const cur = byAction[s.action]; if (!cur || cur.state === 'rejected') byAction[s.action] = s; });
  const earned = avail.filter(a => byAction[a] && byAction[a].state !== 'rejected');
  const rate = person.rate != null ? person.rate : doc.rate;
  const euros = avail.length ? money(rate * earned.length / avail.length) : 0;
  return {
    date, rate, available: avail, earned,
    stars: avail.map(a => ({
      action: a,
      state: byAction[a] ? byAction[a].state : 'open',
      network: byAction[a] ? byAction[a].network : '',
      at: byAction[a] ? byAction[a].at : null
    })),
    euros
  };
}

/* The follow star is permanent: once someone has confirmed the member really follows FTM, it is theirs
   every day without tapping anything (owner 15 December 2026: "following has 1 star, which is
   permanent"). This writes it for a date if it is not there yet. */
function ensureFollowStar(doc, person, date) {
  if (!person.following.length) return false;
  if (doc.actions.indexOf('follow') === -1) return false;
  if (doc.stars.some(s => s.email === person.email && s.date === date && s.action === 'follow')) return false;
  doc.stars.push(cleanStar({
    email: person.email, date, action: 'follow', network: person.following[0],
    state: 'auto', at: new Date().toISOString(), by: 'ftm', evidence: 'following confirmed'
  }));
  return true;
}

/* Every day from the member's first day to today, newest first, with what each one paid. */
function history(doc, person, upto, limit) {
  const end = upto || today();
  const start = day(person.joined ? String(person.joined).slice(0, 10) : '') || end;
  const out = [];
  const d = new Date(end + 'T00:00:00Z');
  const first = new Date(start + 'T00:00:00Z');
  for (let i = 0; i < (limit || 400) && +d >= +first; i++) {
    out.push(dayFor(doc, person, d.toISOString().slice(0, 10)));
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

function paidTo(doc, email) { return money(doc.payouts.filter(p => p.email === email).reduce((a, p) => a + p.euros, 0)); }

/* What a member sees on their own Earn daily page. */
function dashboard(doc, email, now) {
  const person = doc.people.filter(p => p.email === email)[0] || null;
  if (!person) return { ok: true, joined: false, networks: NETWORKS, actions: doc.actions, rate: doc.rate };
  const date = today(now);
  const days = history(doc, person, date, 400);
  const month = days.filter(d => d.date.slice(0, 7) === date.slice(0, 7));
  const paid = paidTo(doc, email);
  const all = totals(days);
  return {
    ok: true, joined: true, status: person.status, name: person.name, handles: person.handles,
    following: person.following, rate: person.rate != null ? person.rate : doc.rate,
    networks: NETWORKS, actions: doc.actions,
    today: dayFor(doc, person, date),
    month: totals(month), all, paid, owed: money(all.euros - paid),
    history: days.slice(0, 60)
  };
}

module.exports = {
  FILE, ACTIONS, ACTION_KEYS, NETWORKS, NETWORK_KEYS, DEFAULT_RATE, STATES,
  mail, day, handle, money, today, clean, cleanStar, read, write,
  availableOn, dayFor, ensureFollowStar, history, totals, paidTo, dashboard
};
