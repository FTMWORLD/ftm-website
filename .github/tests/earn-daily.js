// Earn daily, the paid package inside Subscribe and earn (owner 15 December 2026, third message):
// "When I click watch, it should be the video posted on Facebook, so that from there the customer can like,
//  share, comment, repost ... And they don't need to click I did it ... Once they come out from the video,
//  then it will update done by itself." And: "they shouldn't get to know a full day of stars, how much it
//  pays ... in the background, the engine works with $1 a day for now ... that $1 is divided into the number
//  of stars that day, and according to how many each has, they see it on their balance."
// And (owner 17 December 2026): "each of those media accounts ... the person should repost, share, like,
// comment, and as well watch the video for how long it is", and "my approval should never hold any
// application ... the approval should always go".
// So a star is a CHANNEL and the WHOLE task on it: watch FTM's post there to the end, then like it, comment on
// it, share it and repost it. On the FTM Community feed the liking and the commenting are ours and a machine
// reads them from the feed itself; elsewhere the member says so and a reviewer can reject it. A place opens the
// moment it is asked for. FTM puts up ONE amount a day, shared between every star everybody earned that day,
// and no member ever sees that amount.
// And (owner 18 December 2026): "If I miss completing yesterday's task the day before yesterday, I should be
// able to complete it anytime within the week ... payments are made at the end of the week, Saturdays ... every
// day from this Saturday 6 p.m. to Saturday next Saturday 6 p.m. anyone can complete any task that week ...
// as long as payment has not been made, the money allocated can still be distributed to how many stars we have."
// So a day is no longer locked to itself: it belongs to a pay week, Saturday to Friday, paid at 18:00 FTM time
// on the Saturday after it, and every day of an unpaid week can still be finished. A star finished late simply
// re-divides that day, because nothing has been paid out yet.
// A: the arithmetic (api/_lib/earnday.js). B: the member door. D: the console. C: the page and the player.
// Run: node .github/tests/earn-daily.js (site on :8765)
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const path = require('path');
const num = s => +String(s == null ? '' : s).replace(/[^\d.,-]/g, '').replace(/,/g, '');

// ---------- the day's playlist: our own posting plan, replaced here by a known one ----------
// data/community-schedule.json is the real plan the socials run on. The test puts its own plan in its place so the
// days are known, and so the test says nothing about whatever FTM happens to be posting this week.
const DAY = 86400000, NOWMS = Date.now() - 5000;
const at = (back, n) => new Date(NOWMS - back * DAY - n * 1000).toISOString();
const post = (back, n, tag) => ({ id: 'v' + tag, at: at(back, n), text: 'FTM video ' + tag,
  video: '/social/posts/v2/vid-' + tag + '-nc.mp4', poster: '/social/posts/v2/vid-' + tag + '-cover.jpg',
  links: { instagram: 'https://www.instagram.com/p/' + tag + '/', tiktok: 'https://www.tiktok.com/@ftm/video/' + tag,
            youtube: 'https://www.youtube.com/shorts/' + tag } });
const SCHEDULE = [
  post(0, 2, 'a'), post(0, 1, 'b'),          // today: two videos
  post(1, 2, 'c'), post(1, 1, 'd'),          // yesterday: two
  post(2, 2, 'e'),                           // two days ago: one
  /* three days ago: nothing was published */
  post(4, 2, 'f'), post(4, 1, 'g')
];
(() => { const f = require.resolve(path.join(__dirname, '..', '..', 'data', 'community-schedule.json'));
  require.cache[f] = { id: f, filename: f, loaded: true, exports: SCHEDULE, children: [], paths: [] }; })();

const E = require(path.join(__dirname, '..', '..', 'api', '_lib', 'earnday.js'));
const StaffLib = require(path.join(__dirname, '..', '..', 'api', '_lib', 'staff.js'));
const NOW = new Date(NOWMS);
const D = n => E.today(new Date(NOWMS - n * DAY));
const LIVE = E.NETWORKS.filter(n => n.live).map(n => n.k);

// ---------- the fixture ----------
const ME = 'sister@ftm.com', OTHER = 'someone@ftm.com';
/* The whole task on that channel, for each of those videos: watching it and then everything the channel asks
   for. `only` fills just some of the steps, which is how a half-finished channel is made. */
function fill(email, back, net, ids, state, only) {
  const steps = only || E.stepsFor(net);
  const out = [];
  ids.forEach(id => steps.forEach(step => out.push({
    email, date: D(back), net, vid: id, step,
    state: state || ((E.netOf(net) || {}).ours ? 'auto' : 'declared'),
    at: D(back) + 'T08:00:00.000Z', by: 'ftm', secs: 30
  })));
  return out;
}
function fixture() {
  let steps = [];
  LIVE.forEach(k => { steps = steps.concat(fill(ME, 1, k, ['vc', 'vd'])); });   // yesterday: every channel, both videos
  steps = steps.concat(fill(ME, 0, 'community', ['va', 'vb']), fill(ME, 0, 'instagram', ['va', 'vb']));
  steps = steps.concat(fill(ME, 2, 'community', ['ve']));
  steps = steps.concat(fill(ME, 2, 'facebook', ['ve'], 'rejected'));
  steps = steps.concat(fill(OTHER, 1, 'instagram', ['vc']));                    // started yesterday, never finished
  steps = steps.concat(fill(ME, 0, 'youtube', ['va', 'vb'], null, ['watch']));   // watched everywhere, nothing else done
  return E.clean({
    pot: 1, live: LIVE.slice(),
    people: [
      { email: ME, name: 'FTM media', handles: { instagram: 'ftm.media', tiktok: 'ftmmedia' }, status: 'active', joined: D(4) + 'T00:00:00.000Z' },
      { email: OTHER, name: 'Someone', status: 'active', joined: D(4) + 'T00:00:00.000Z' }
    ],
    steps,
    payouts: [{ email: ME, from: D(4), to: D(2), days: 2, euros: 1, paidAt: D(1) + 'T09:00:00.000Z', by: 'owner' }]
  });
}
const doc = fixture(), me = doc.people.filter(p => p.email === ME)[0];

// ---------- A: the arithmetic ----------
ok(E.NETWORKS.length === 8 && LIVE.length === 7 && E.netOf('x').live === false,
  'A: eight channels, seven of them live, because X is not ours yet ' + JSON.stringify({ all: E.NETWORKS.length, live: LIVE.length }));
ok(E.stepsFor('instagram').join(',') === 'watch,like,comment,share,repost' &&
   E.stepsFor('community').join(',') === 'watch,like,comment,share' &&
   E.NETWORK_KEYS.every(k => E.stepsFor(k)[0] === 'watch'),
  'A: a star is the whole task on that channel, watching first ' + E.stepsFor('instagram').join(','));
const pl = E.videosOn(D(0), NOW);
ok(pl.length === 2 && pl[0].id === 'va' && pl[1].id === 'vb' && pl[0].video === '/social/posts/v2/vid-a-nc.mp4',
  'A: the day\u2019s playlist is what FTM really published that day, in order ' + JSON.stringify(pl.map(v => v.id)));
ok(E.videosOn(D(3), NOW).length === 0 && E.videosOn('whenever', NOW).length === 0, 'A: a day with no post has no playlist, and a date we cannot read has none either');

const st0 = E.starsOn(doc, D(0), NOW);
ok(st0.total === 2 && st0.per[ME] === 2 && st0.per[OTHER] === undefined,
  'A: the day\u2019s stars are counted across everybody, and an unfinished channel earns none ' + JSON.stringify(st0));
const d0 = E.dayFor(doc, me, D(0), NOW);
ok(d0.available.length === 7 && d0.earned.length === 2 && d0.euros === 1 && d0.shared === 2,
  'A: the whole pot goes to the only member earning today, however few stars they have ' + JSON.stringify({ a: d0.available.length, e: d0.earned, eur: d0.euros }));
const d1 = E.dayFor(doc, me, D(1), NOW);
ok(d1.earned.length === 7 && d1.euros === 1, 'A: a full day of seven stars is the same pot, because the pot is the day ' + JSON.stringify({ e: d1.earned.length, eur: d1.euros }));
const d2 = E.dayFor(doc, me, D(2), NOW);
ok(d2.earned.join(',') === 'community' && d2.euros === 1,
  'A: a rejected watch costs that channel\u2019s star ' + JSON.stringify({ e: d2.earned, eur: d2.euros }));
const d3 = E.dayFor(doc, me, D(3), NOW);
ok(d3.available.length === 0 && d3.nets.length === 0 && d3.euros === 0,
  'A: a day FTM published nothing has no star at all, and does not count against anybody ' + JSON.stringify({ a: d3.available, eur: d3.euros }));
const cm = d0.nets.filter(n => n.net === 'community')[0], tk = d0.nets.filter(n => n.net === 'tiktok')[0];
ok(cm.done === true && cm.left === 0 && tk.done === false && tk.left === 10,
  'A: a channel is done only when every step of every video of the day is done there ' + JSON.stringify({ cm: cm.left, tk: tk.left }));
const yt = d0.nets.filter(n => n.net === 'youtube')[0];
ok(yt.done === false && yt.left === 6 && d0.earned.indexOf('youtube') === -1,
  'A: watching alone is NOT a star: the liking, commenting and sharing are still open ' + JSON.stringify({ left: yt.left }));

/* The owner's own example: the pot is divided by the stars of the day and given out by how many each has. */
const sh = fixture();
sh.steps = sh.steps.concat(fill(OTHER, 0, 'community', ['va', 'vb']));
const shMe = E.dayFor(sh, sh.people[0], D(0), NOW), shYou = E.dayFor(sh, sh.people[1], D(0), NOW);
ok(shMe.shared === 3 && shMe.euros === 0.67 && shYou.euros === 0.33 && shMe.euros + shYou.euros <= 1.01,
  'A: two members on the same day share the one pot by their stars ' + JSON.stringify({ mine: shMe.euros, theirs: shYou.euros }));
const sh10 = E.clean(Object.assign(JSON.parse(JSON.stringify(sh)), { pot: 10 }));
ok(E.dayFor(sh10, sh10.people[0], D(0), NOW).euros === 6.67,
  'A: and FTM changing what it puts up changes every member\u2019s day at once ' + E.dayFor(sh10, sh10.people[0], D(0), NOW).euros);

const days = E.history(doc, me, D(0), 400, NOW);
ok(days.length === 5 && days[0].date === D(0) && days[4].date === D(4),
  'A: the history runs from the first day to today, newest first ' + JSON.stringify(days.map(d => d.date)));
ok(E.history(doc, me, D(0), 2, NOW).length === 2, 'A: the history respects its limit');
const T = E.totals(days);
ok(T.euros === 3 && T.days === 3 && T.fullDays === 1 && T.stars === 10 && T.possible === 28,
  'A: the totals add up the real days ' + JSON.stringify(T));
const dash = E.dashboard(doc, ME, NOW);
ok(dash.joined === true && dash.paid === 1 && dash.owed === 2 && dash.all.euros === 3,
  'A: the dashboard shows earned, paid out and waiting to be paid ' + JSON.stringify({ paid: dash.paid, owed: dash.owed, all: dash.all.euros }));
ok(dash.history.length === 5 && JSON.stringify(dash).indexOf(OTHER) === -1, 'A: a member only ever sees their own rows');
/* The owner's rule: "they shouldn't get to know a full day of stars, how much it pays." */
ok(dash.pot === undefined && dash.rate === undefined && !/"(pot|rate|perStar|shared)"/.test(JSON.stringify(dash)),
  'A: nothing the member is sent says what FTM puts up, or what one star is worth');
ok(dash.networks.length === 8 && dash.live.length === 7 && dash.minWatch > 0 && dash.playlist.length === 2 && dash.today.date === D(0),
  'A: the page is told the channels, the playlist and how long a watch must be, so it hard-codes nothing ' + JSON.stringify({ n: dash.networks.length, l: dash.live.length, p: dash.playlist.length }));
ok(dash.playlist[0].links.instagram === 'https://www.instagram.com/p/a/',
  'A: each video carries the address of FTM\u2019s own post on each channel ' + JSON.stringify(dash.playlist[0].links));
const linked = E.clean(Object.assign(JSON.parse(JSON.stringify(doc)), { links: { 'va|instagram': 'https://www.instagram.com/reel/staff/', 'va|nowhere': 'https://x.example', 'va|tiktok': 'http://not-https' } }));
ok(E.playlistFor(linked, D(0), NOW)[0].links.instagram === 'https://www.instagram.com/reel/staff/' &&
   Object.keys(linked.links).length === 1,
  'A: an address set in the console wins over the plan, and a bad one is dropped ' + JSON.stringify(linked.links));
ok(dash.covers.length && /^\/social\/posts\//.test(dash.covers[0]) && dash.covers.length === new Set(dash.covers).size,
  'A: the cards are given real post covers to wear ' + JSON.stringify(dash.covers.slice(0, 3)));
const fresh = E.dashboard(doc, 'nobody@ftm.com', NOW);
ok(fresh.joined === false && fresh.networks.length === 8 && fresh.pot === undefined, 'A: someone who has not applied is not joined, and still sees what the work is');
const d8 = fixture(); d8.live = LIVE.concat(['x']);
ok(E.dayFor(d8, me, D(0), NOW).available.length === 8,
  'A: the day is worth eight stars the moment X is switched on ' + E.dayFor(d8, me, D(0), NOW).available.length);
ok(E.clean({ people: [{ email: ME, rate: 5 }] }).people[0].rate === undefined,
  'A: nobody has a price of their own any more: there is one pot for the day');
ok(E.clean({ rate: 7 }).pot === 7 && E.clean({}).pot === E.DEFAULT_POT,
  'A: a file written before 15 December is read straight into the pot ' + E.clean({ rate: 7 }).pot);
ok(E.handle('https://instagram.com/ftm.media/') === 'ftm.media' && E.handle('@ftm.media') === 'ftm.media' && E.handle('  ftm.media  ') === 'ftm.media',
  'A: a username is kept as the username, whether they paste a link, an @ or the name');
const dirty = E.clean({ steps: [
  { email: ME, date: D(0), net: 'instagram', vid: 'va', step: 'dance' },
  { email: 'not an email', date: D(0), net: 'instagram', vid: 'va', step: 'watch' },
  { email: ME, date: D(0), net: 'nowhere', vid: 'va', step: 'watch' },
  { email: ME, date: D(0), net: 'instagram', vid: 'va', step: 'watch', state: 'paid' }] });
ok(dirty.steps.length === 1 && dirty.steps[0].state === 'declared' && dirty.pot === 1 && dirty.live.length === 7,
  'A: anything unknown is dropped and an unknown state falls back to declared ' + JSON.stringify(dirty.steps));

// ---------- A2: the pay week (owner 18 December 2026) ----------
/* The week edge is read back off the clock itself, so summer time cannot move it: every deadline must land on
   a Saturday at 18:00 in FTM time, which is exactly the edge the week's result post and the week's member email
   use (api/_lib/results.js). */
const berlin = ms => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms));
ok(['2026-12-18', '2026-12-19', '2026-06-15', '2027-03-30'].every(d => berlin(E.paidAt(d)) === 'Sat 18:00'),
  'A2: a week is always paid at 18:00 on a Saturday in FTM time, winter and summer ' +
  JSON.stringify(['2026-12-18', '2026-06-15'].map(d => d + ' -> ' + new Date(E.paidAt(d)).toISOString())));
ok(E.weekOf('2026-12-19') === '2026-12-19' && E.weekOf('2026-12-20') === '2026-12-19' && E.weekOf('2026-12-18') === '2026-12-12',
  'A2: a Saturday opens its own pay week and Sunday to Friday belong to the Saturday before them ' +
  JSON.stringify(['2026-12-18', '2026-12-19', '2026-12-20'].map(E.weekOf)));
ok(E.weekDays('2026-12-16').join(' ') === '2026-12-12 2026-12-13 2026-12-14 2026-12-15 2026-12-16 2026-12-17 2026-12-18',
  'A2: the week is seven days, Saturday to Friday ' + E.weekDays('2026-12-16').join(' '));
ok(E.weekDays('2026-12-16').every(d => E.paidAt(d) === E.paidAt('2026-12-12')) && E.paidAt('2026-12-19') > E.paidAt('2026-12-18'),
  'A2: every day of one week is paid at the same moment, and the next week is paid a week later');
/* The owner's own example: Saturday 6 p.m. to Saturday 6 p.m., and until then every day of it is open. */
const sat = Date.parse('2026-12-19T17:00:00Z');
ok(E.openOn('2026-12-18', new Date(sat - 1000)) === true && E.openOn('2026-12-18', new Date(sat + 1000)) === false,
  'A2: Friday can still be finished until Saturday 18:00, and not one second after it');
ok(E.openOn('2026-12-19', new Date(sat + 1000)) === true && E.openOn('2026-12-13', new Date(sat - 1000)) === true,
  'A2: the new week opens at the same moment, and last Sunday was open right up to it');
ok(E.openOn(E.today(new Date(sat)), new Date(sat)) === true && E.openOn('2026-12-20', new Date(sat)) === false &&
   E.openOn('nonsense', new Date(sat)) === false,
  'A2: today is open, a day that has not happened is not, and a date we cannot read is not');
const openNow = E.openDays(NOW), withVideo = [0, 1, 2, 4].map(D);
ok(openNow.every(d => E.videosOn(d, NOW).length && d <= D(0)) &&
   withVideo.filter(d => E.openOn(d, NOW)).join(',') === openNow.join(','),
  'A2: the open days are every day of the unpaid week FTM published on, newest first ' + JSON.stringify(openNow));
ok(E.dayFor(doc, me, D(1), NOW).closes === new Date(E.paidAt(D(1))).toISOString() &&
   E.dayFor(doc, me, D(1), NOW).week === E.weekOf(D(1)),
  'A2: every day carries the week it belongs to and the moment that week is paid');

/* "As long as payment has not been made, the money allocated can still be distributed to how many stars we
   have." So a star finished late re-divides that day: nothing was paid, so nothing has to be taken back. */
const late = fixture();
const beforeLate = E.dayFor(late, late.people[0], D(1), NOW);
late.steps = late.steps.concat(fill(OTHER, 1, 'community', ['vc', 'vd']));
const afterMe = E.dayFor(late, late.people[0], D(1), NOW), afterYou = E.dayFor(late, late.people[1], D(1), NOW);
ok(beforeLate.euros === 1 && afterMe.shared === 8 && afterMe.euros === 0.88 && afterYou.euros === 0.13,
  'A2: a star finished later in the week re-divides that day between everybody who holds one ' +
  JSON.stringify({ before: beforeLate.euros, mine: afterMe.euros, theirs: afterYou.euros }));

/* A member who takes their place in the middle of the week can still finish the days before it. */
const mid = fixture(); mid.people[0].joined = D(0) + 'T07:00:00.000Z';
const midDays = E.history(mid, mid.people[0], D(0), 400, NOW).map(d => d.date);
ok(openNow.every(d => midDays.indexOf(d) !== -1),
  'A2: somebody who joined today still has every open day of the week in front of them ' + JSON.stringify({ open: openNow, has: midDays }));

const wk = E.weekFor(days, D(0), NOW);
ok(wk.from === E.weekOf(D(0)) && wk.to === E.weekDays(D(0))[6] && wk.closes === new Date(E.paidAt(D(0))).toISOString() && wk.paid === false,
  'A2: the week a member reads runs Saturday to Friday and says when it is paid ' + JSON.stringify({ f: wk.from, t: wk.to, c: wk.closes }));
const dashW = E.dashboard(doc, ME, NOW);
ok(dashW.week && dashW.week.stars >= 0 && dashW.days.length === openNow.length &&
   dashW.days.every(d => d.open === true) && openNow.every(d => dashW.playlists[d] && dashW.playlists[d].length),
  'A2: the page is sent every day it may still work on, with that day\u2019s own playlist ' +
  JSON.stringify({ days: dashW.days.map(d => d.date), lists: Object.keys(dashW.playlists) }));
ok(!/"(pot|rate|perStar)"/.test(JSON.stringify(dashW)) && dashW.week.euros === E.money(dashW.week.euros),
  'A2: and still nothing that says what FTM puts up');

// ---------- B: the member door ----------
(async () => {
  let CURRENT = ME, STORE = {}, MAILS = [];
  const admin = { storage: { from: () => ({
    download: async p => (STORE[p] != null ? { data: { text: async () => STORE[p] } } : { error: { message: 'not found' } }),
    upload: async (p, buf) => { STORE[p] = buf.toString(); return {}; }
  }) } };
  const stub = (mod, exp) => { const f = require.resolve(mod); require.cache[f] = { id: f, filename: f, loaded: true, exports: exp, children: [], paths: [] }; };
  stub('@supabase/supabase-js', { createClient: () => admin });
  stub(path.join(__dirname, '..', '..', 'api', '_lib', 'engineClient.js'), { verifyCustomer: async () => ({ email: CURRENT, name: 'Member', id: CURRENT === ME ? 'u-me' : 'u-other' }) });
  stub(path.join(__dirname, '..', '..', 'api', '_lib', 'notices.js'), {
    custom: async (a, u, o) => { MAILS.push({ to: (u && u.email) || '', subject: o.subject }); return { ok: true }; },
    copyingResumed: async () => ({ ok: true }), topup: async () => ({ ok: true })
  });
  process.env.SUPABASE_URL = 'http://fake'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'fake';
  const handler = require(path.join(__dirname, '..', '..', 'api', 'v1', 'customer', 'earn-daily.js'));
  const call = async (method, body) => {
    let out = { code: 200, body: null };
    await handler({ method, body, headers: {} }, { setHeader() {}, status(c) { out.code = c; return this; }, json(o) { out.body = o; return out; } });
    return out;
  };
  const TODAY = E.today(), load = () => E.clean(JSON.parse(STORE[E.FILE] || '{}'));
  const has = (net, vid) => load().steps.filter(s => s.email === ME && s.date === TODAY && s.net === net && s.vid === vid);
  const watch = (net, vid, secs, dur) => call('POST', { action: 'watched', net, vid, secs: secs == null ? 30 : secs, dur: dur || 0 });

  STORE[E.FILE] = JSON.stringify({ pot: 1, live: LIVE.slice(), people: [], steps: [], payouts: [] });
  ok((await call('GET')).body.joined === false, 'B: someone who has not applied gets an empty page, not an error');
  let r = await call('POST', { action: 'join', name: 'FTM media', handles: { instagram: 'https://instagram.com/ftm.media/', nowhere: 'x' } });
  ok(r.body.joined === true && r.body.status === 'active' && r.body.handles.instagram === 'ftm.media' && !r.body.handles.nowhere,
    'B: the place is open the moment it is asked for, nobody waits for an approval ' + JSON.stringify({ s: r.body.status, h: r.body.handles }));
  ok(E.clean({ people: [{ email: ME, status: 'pending' }] }).people[0].status === 'active',
    'B: and the people who were left waiting before today are open too');
  /* Owner 15 December 2026: "I didn't get any email that says congratulations ... Such emails should exist." */
  ok(MAILS.length === 1 && MAILS[0].to === ME && /Sub-Earn/.test(MAILS[0].subject),
    'B: applying is answered by email at once ' + JSON.stringify(MAILS));
  await call('POST', { action: 'join', name: 'again' });
  ok(load().people.length === 1 && MAILS.length === 1, 'B: asking twice does not make a second place, and does not mail twice');
  let d = load(); d.people[0].status = 'paused'; STORE[E.FILE] = JSON.stringify(d);
  ok((await watch('instagram', 'va')).code === 403, 'B: a place FTM has paused earns nothing');
  d = load(); d.people[0].status = 'active'; STORE[E.FILE] = JSON.stringify(d);
  ok((await watch('nowhere', 'va')).body.error === 'CHANNEL_UNKNOWN', 'B: a channel we are not on is refused');
  ok((await watch('x', 'va')).body.error === 'CHANNEL_UNKNOWN', 'B: and a channel that is switched off earns nothing');
  ok((await watch('instagram', 'nothing')).body.error === 'NOT_TODAYS_VIDEO', 'B: only a video FTM really published that day counts');
  ok((await watch('instagram', 'vc')).body.error === 'NOT_TODAYS_VIDEO', 'B: yesterday\u2019s video cannot be counted as today\u2019s');
  ok((await watch('instagram', 'va', 2)).body.error === 'NOT_WATCHED', 'B: a visit of two seconds is not watching it');
  ok((await watch('instagram', 'vb')).body.error === 'EARLIER_VIDEO_FIRST', 'B: you cannot skip to the second video');
  r = await watch('instagram', 'va', 31);
  ok(r.body.ok !== false && has('instagram', 'va').length === 1 && has('instagram', 'va')[0].secs === 31,
    'B: coming back from FTM\u2019s post records the star by itself, with the seconds the member was away ' + JSON.stringify(has('instagram', 'va')[0]));
  ok(has('instagram', 'va')[0].state === 'declared', 'B: on somebody else\u2019s network that is what the member says, never proof');
  await watch('community', 'va', 8, 9);
  ok(has('community', 'va')[0].state === 'auto', 'B: on our own FTM Community feed our player saw it, so it is checked');
  ok((await watch('community', 'vb', 3, 9)).body.error === 'NOT_WATCHED', 'B: a short video still has to be watched to its own end');
  await watch('instagram', 'va', 31);
  ok(has('instagram', 'va').length === 1, 'B: the same video cannot be counted twice');

  /* Owner 18 December 2026: a day missed is finished later in the same week, never lost. */
  const onDay = (date, net, vid) => load().steps.filter(s => s.email === ME && s.date === date && s.net === net && s.vid === vid);
  const yOpen = E.openOn(D(1));
  const yr = await call('POST', { action: 'watched', net: 'instagram', vid: 'vc', secs: 31, dur: 0, date: D(1) });
  ok(yOpen ? (yr.body.ok !== false && onDay(D(1), 'instagram', 'vc').length === 1)
           : yr.body.error === 'WEEK_PAID',
    'B: a day of this week that was missed can still be finished, and a day whose week is paid cannot ' +
    JSON.stringify({ day: D(1), stillOpen: yOpen, answer: yr.body.error || 'recorded' }));
  if (yOpen) {
    await call('POST', { action: 'step', net: 'instagram', vid: 'vc', step: 'like', date: D(1) });
    ok(onDay(D(1), 'instagram', 'vc').filter(x => x.step === 'like').length === 1 && onDay(TODAY, 'instagram', 'vc').length === 0,
      'B: and what is done for that day is written on that day, never on today');
  } else ok(true, 'B: (the week turned over while the test ran, so the missed day is already paid)');
  ok((await call('POST', { action: 'watched', net: 'instagram', vid: 'va', secs: 31, date: D(9) })).body.error === 'WEEK_PAID',
    'B: a day from a week FTM has already paid is closed for good');
  ok((await call('POST', { action: 'watched', net: 'instagram', vid: 'va', secs: 31, date: E.today(new Date(Date.now() + 86400000)) })).body.error === 'WEEK_PAID',
    'B: and a day that has not happened cannot be worked on either');

  /* Everything else happens on FTM's post itself. */
  const step = (net, vid, st) => call('POST', { action: 'step', net, vid, step: st });
  ok((await step('instagram', 'vb', 'like')).body.error === 'WATCH_IT_FIRST', 'B: nothing can be ticked on a video that was never watched');
  ok((await step('instagram', 'va', 'dance')).body.error === 'STEP_UNKNOWN', 'B: and nothing that is not part of the work');
  ok((await step('community', 'va', 'repost')).body.error === 'STEP_UNKNOWN', 'B: a channel is never asked for something it does not have');
  await step('instagram', 'va', 'like');
  ok(has('instagram', 'va').filter(x => x.step === 'like' && x.state === 'declared').length === 1,
    'B: on somebody else\u2019s network the liking is what the member says, never proof');
  await step('instagram', 'va', 'like');
  ok(has('instagram', 'va').filter(x => x.step === 'like').length === 1, 'B: and it is never counted twice');
  await call('POST', { action: 'undo', net: 'instagram', vid: 'va', step: 'like' });
  ok(has('instagram', 'va').filter(x => x.step === 'like').length === 0, 'B: a member can take back what they said');
  await call('POST', { action: 'undo', net: 'community', vid: 'va', step: 'watch' });
  ok(has('community', 'va').filter(x => x.step === 'watch').length === 1, 'B: but not undo what a machine checked');

  /* On our own feed a machine reads the feed itself: nothing is taken on trust. */
  STORE['posts.json'] = JSON.stringify({ posts: [{ id: 'p1', sched: 'va', lk: [], c: [], ftm: true }] });
  ok((await step('community', 'va', 'like')).body.error === 'LIKE_IT_FIRST', 'B: on FTM Community, saying you liked it is not enough');
  ok((await step('community', 'va', 'comment')).body.error === 'COMMENT_FIRST', 'B: nor saying you commented');
  const crypto = require('crypto');
  const ck = crypto.createHmac('sha256', String(process.env.SUPABASE_SERVICE_ROLE_KEY)).update('ftm-community-v1').digest();
  const mid = crypto.createHmac('sha256', ck).update('u-me').digest('hex').slice(0, 16);
  STORE['posts.json'] = JSON.stringify({ posts: [{ id: 'p1', sched: 'va', lk: [mid], c: [{ a: mid, x: 'Well done FTM' }], ftm: true }] });
  await step('community', 'va', 'like'); await step('community', 'va', 'comment');
  ok(has('community', 'va').filter(x => (x.step === 'like' || x.step === 'comment') && x.state === 'auto').length === 2,
    'B: once it is really on the feed, a machine records it as checked');

  await watch('instagram', 'vb', 31);
  for (const v of ['va', 'vb']) for (const st of ['like', 'comment', 'share', 'repost']) await step('instagram', v, st);
  r = await call('GET');
  ok(r.body.today.earned.indexOf('instagram') !== -1 && r.body.today.euros > 0,
    'B: the whole task done on every video of the day is the star, and the star is money ' + JSON.stringify({ e: r.body.today.earned, eur: r.body.today.euros }));
  ok(!/"(pot|rate)"/.test(JSON.stringify(r.body)), 'B: and the answer still never says what FTM puts up');
  d = load(); d.people.push(E.clean({ people: [{ email: OTHER, status: 'active', joined: D(4) + 'T00:00:00.000Z' }] }).people[0]); STORE[E.FILE] = JSON.stringify(d);
  CURRENT = OTHER;
  r = await call('POST', { action: 'watched', net: 'tiktok', vid: 'vf', secs: 30, email: ME, date: D(4) });
  const mineOnly = load().steps.filter(s => s.email === ME && s.net === 'tiktok').length === 0;
  if (E.openOn(D(4))) ok(mineOnly && load().steps.filter(s => s.email === OTHER && s.date === D(4)).length === 1,
    'B: a member only ever writes their own rows, whatever email they send, and a day of the open week takes the work');
  else ok(mineOnly && r.body.error === 'WEEK_PAID' && load().steps.filter(s => s.email === OTHER).length === 0,
    'B: a member only ever writes their own rows, and a day whose week is paid takes nothing');
  ok(JSON.stringify(r.body).indexOf(ME) === -1, 'B: and never sees another person in their own answer');
  CURRENT = ME;
  ok((await call('DELETE')).code === 405, 'B: nothing else is allowed through the door');

  // ---------- D: the console: opening a place, the pot, the post addresses, paying ----------
  StaffLib._reset();
  let WHO = { email: 'ftmwebnation@gmail.com', email_confirmed_at: '2026-01-01T00:00:00.000Z', id: 'u-owner' };
  admin.auth = { getUser: async () => ({ data: { user: WHO } }),
    admin: { listUsers: async () => ({ data: { users: [{ id: 'u-me', email: ME }, { id: 'u-other', email: OTHER }] } }) } };
  const staff = require(path.join(__dirname, '..', '..', 'api', 'v1', 'staff.js'));
  const sCall = async body => {
    let out = { code: 200, body: null };
    await staff({ method: 'POST', body, headers: { authorization: 'Bearer tok' } }, { setHeader() {}, status(c) { out.code = c; return this; }, json(o) { out.body = o; return out; } });
    return out;
  };
  STORE = {}; STORE[E.FILE] = JSON.stringify(fixture());
  let L = (await sCall({ op: 'earn_list' })).body;
  ok(L.ok && L.people.length === 2 && L.pot === 1 && L.stars === 2 && L.networks.length === 8 && L.live.length === 7 && L.today.length === 2,
    'D: the console lists everyone, what FTM puts up, today\u2019s stars and what we published ' + JSON.stringify({ n: L.people && L.people.length, pot: L.pot, stars: L.stars }));
  const mine = L.people.filter(p => p.email === ME)[0];
  ok(mine.earned === 3 && mine.paid === 1 && mine.owed === 2 && mine.days === 3 && mine.fullDays === 1 && mine.today.nets.length === 7,
    'D: each person shows earned, paid out, still owed and the day they are having ' + JSON.stringify({ e: mine.earned, p: mine.paid, o: mine.owed }));
  ok(mine.rate === undefined, 'D: and no price of their own, because the pot is the day');
  ok(L.declared.length && L.declared.every(s => s.state === 'declared') && L.declared.every(s => s.net && s.vid),
    'D: every watch on somebody else\u2019s channel is listed for a spot check ' + L.declared.length);
  let r2 = await sCall({ op: 'earn_reject', email: ME, date: D(1), net: 'tiktok', vid: 'vc', step: 'watch' });
  ok(r2.body.ok && r2.body.person.earned === 3 && r2.body.person.today.nets.length === 7,
    'D: rejecting a watch costs that channel\u2019s star for the day ' + JSON.stringify(E.dayFor(E.clean(JSON.parse(STORE[E.FILE])), me, D(1), NOW).earned.length));
  ok(E.dayFor(E.clean(JSON.parse(STORE[E.FILE])), me, D(1), NOW).earned.length === 6, 'D: six stars left on that day, not seven');
  r2 = await sCall({ op: 'earn_reject', email: ME, date: D(1), net: 'tiktok', vid: 'vc', step: 'watch', restore: 1 });
  ok(E.dayFor(E.clean(JSON.parse(STORE[E.FILE])), me, D(1), NOW).earned.length === 7, 'D: and a reviewer can put it back');
  ok((await sCall({ op: 'earn_status', email: 'ghost@ftm.com', status: 'active' })).body.error === 'PERSON_UNKNOWN', 'D: an unknown person is refused');
  r2 = await sCall({ op: 'earn_status', email: ME, status: 'paused', note: 'on hold' });
  ok(r2.body.person.status === 'paused' && r2.body.person.decidedBy === WHO.email,
    'D: FTM opens and holds a place by hand, and records who decided it ' + JSON.stringify({ s: r2.body.person.status }));
  r2 = await sCall({ op: 'earn_status', email: ME, status: 'active' });
  ok(r2.body.mailed === true, 'D: and the member is told by email the moment their place is open');
  r2 = await sCall({ op: 'earn_status', email: ME, status: 'paused' });
  r2 = await sCall({ op: 'earn_status', email: ME, status: 'active' });
  ok(r2.body.mailed !== true, 'D: that welcome is sent once, never again');

  /* Owner 15 December 2026: "it should be the video posted on Facebook, so that from there the customer can
     like, share, comment, repost". The address of our post on each channel is set here. */
  r2 = await sCall({ op: 'earn_link', vid: 'va', net: 'facebook', url: 'https://www.facebook.com/ftm/videos/1/' });
  ok(r2.body.ok && r2.body.links['va|facebook'] === 'https://www.facebook.com/ftm/videos/1/',
    'D: FTM writes down where its own post lives on each channel ' + JSON.stringify(r2.body.links));
  ok((await sCall({ op: 'earn_list' })).body.today[0].links.facebook === 'https://www.facebook.com/ftm/videos/1/',
    'D: and the day\u2019s playlist carries it to the member');
  ok((await sCall({ op: 'earn_link', vid: 'va', net: 'nowhere', url: 'https://x.example' })).body.error === 'CHANNEL_UNKNOWN', 'D: a channel we do not have is refused');
  ok((await sCall({ op: 'earn_link', vid: 'va', net: 'facebook', url: 'http://unsafe.example' })).body.error === 'LINK_UNKNOWN', 'D: and an address that is not https');
  r2 = await sCall({ op: 'earn_link', vid: 'va', net: 'facebook', url: '' });
  ok(!r2.body.links['va|facebook'], 'D: an empty address removes it again');

  r2 = await sCall({ op: 'earn_live', net: 'x' });
  ok(r2.body.live.indexOf('x') !== -1 && r2.body.live.length === 8, 'D: X is switched on with one tap, and the day is worth eight stars');
  ok((await sCall({ op: 'earn_person', email: ME })).body.person.today.available.length === 8, 'D: every member\u2019s day grows with it');
  r2 = await sCall({ op: 'earn_live', net: 'x' });
  ok(r2.body.live.indexOf('x') === -1, 'D: and switched off again');
  ok((await sCall({ op: 'earn_live', net: 'nowhere' })).body.error === 'CHANNEL_UNKNOWN', 'D: a channel we do not have is refused');
  r2 = await sCall({ op: 'earn_person', email: ME });
  ok(r2.body.history.length === 5 && r2.body.person.earned === 3, 'D: one person opens on their whole history ' + r2.body.history.length);
  r2 = await sCall({ op: 'earn_pay', email: ME });
  ok(r2.body.person.paid === 3 && r2.body.person.owed === 0, 'D: paying what is owed clears it ' + JSON.stringify({ p: r2.body.person.paid, o: r2.body.person.owed }));
  ok((await sCall({ op: 'earn_pay', email: ME })).body.error === 'NOTHING_OWED', 'D: nothing is paid twice');
  r2 = await sCall({ op: 'earn_pot', pot: 30 });
  ok(r2.body.pot === 30 && (await sCall({ op: 'earn_list' })).body.pot === 30, 'D: the owner sets what FTM puts up a day ' + r2.body.pot);
  ok((await sCall({ op: 'earn_pot', pot: 0 })).body.error === 'POT_UNKNOWN', 'D: an amount of nothing is refused');
  await sCall({ op: 'earn_pot', pot: 1 });
  const recs = Object.keys(STORE).filter(k => /^records\//.test(k)).map(k => JSON.parse(STORE[k])).reduce((a, x) => a.concat(x.items || []), []);
  ok(recs.some(x => x.what === 'Earn daily status') && recs.some(x => x.what === 'Earn daily paid') &&
     recs.some(x => x.what === 'Earn daily: what FTM puts up a day') && recs.some(x => x.what === 'Earn daily post address') &&
     recs.some(x => x.what === 'Earn daily channels'),
    'D: every decision about a place, a channel, the pot, an address and a payment is in the permanent record ' + JSON.stringify(recs.map(x => x.what).filter(Boolean)));
  StaffLib._reset();
  STORE['staff/team.json'] = JSON.stringify({ members: [{ email: 'helper@ftmwealthnation.com', role: 'support', perms: [] }] });
  WHO = { email: 'helper@ftmwealthnation.com', email_confirmed_at: '2026-01-01T00:00:00.000Z', id: 'u-helper' };
  ok((await sCall({ op: 'earn_list' })).body.ok === true, 'D: anyone on the team can look at the work and check it');
  ok((await sCall({ op: 'earn_reject', email: ME, date: D(1), net: 'tiktok', vid: 'vc', step: 'watch' })).body.ok === true, 'D: and reject a watch they checked');
  ok((await sCall({ op: 'earn_pay', email: ME, euros: 50 })).code === 403 &&
     (await sCall({ op: 'earn_status', email: ME, status: 'active' })).code === 403 &&
     (await sCall({ op: 'earn_pot', pot: 99 })).code === 403 &&
     (await sCall({ op: 'earn_link', vid: 'va', net: 'facebook', url: 'https://e.example/x' })).code === 403 &&
     (await sCall({ op: 'earn_live', net: 'x' })).code === 403,
    'D: but only the owners open a place, switch a channel, set the pot, write an address or pay money out');
  StaffLib._reset();

  // ---------- C: the page ----------
  const { chromium } = (() => { try { return require('playwright'); } catch (e) { return require('/opt/node-tools/node_modules/playwright'); } })();
  const dp = fixture(); dp.people[0].status = 'paused';
  const shown = fixture(); shown.steps = shown.steps.concat(fill(OTHER, 0, 'community', ['va', 'vb']));
  /* A channel where the video has been watched and nothing else done yet: this is what the player must turn
     into the list of things to do on the post (owner 17 December 2026). */
  const half = fixture(); half.steps = half.steps.concat(fill(OTHER, 0, 'community', ['va', 'vb']));
  /* FTM Community watched and nothing else done: the state in which the player must send the member to that very
     video on our own feed (owner 17 December 2026: "they should open it in the FTM community page so they can be
     able to like, comment and share"), never to the Community overview. */
  const comm = fixture();
  comm.steps = comm.steps.filter(x => !(x.email === ME && x.net === 'community' && x.date === D(0)))
    .concat(fill(ME, 0, 'community', ['va', 'vb'], null, ['watch']));
  const FIX = { active: E.dashboard(shown, ME, NOW), held: E.dashboard(dp, ME, NOW), mid: E.dashboard(half, ME, NOW), comm: E.dashboard(comm, ME, NOW), fresh: E.dashboard(doc, 'nobody@ftm.com', NOW) };
  let state = 'fresh';
  const b = await chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  for (const [label, vp] of [['laptop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }], ['small phone', { width: 360, height: 740 }]]) {
    const p = await b.newPage({ viewport: vp });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/(binance|coinbase|gold-api)/, r => r.abort());
    await p.route('**/i18n/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    /* The player gets a real (short) FTM video, so watching is tested on a real one. */
    await p.route('**/social/posts/**', r => /\.mp4/.test(r.request().url())
      ? r.fulfill({ status: 200, contentType: 'video/mp4', path: path.join(__dirname, '..', '..', 'machine-2.mp4') })
      : r.fulfill({ status: 200, contentType: 'image/gif', body: '' }));
    await p.route('**/api/v1/**', r => {
      const u = r.request().url();
      if (u.includes('/customer/earn-daily')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FIX[state]) });
      if (/\/customer\/accounts(\?|$)/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, account_limit: { max: 3, used: 0 }, accounts: [] }) });
      return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    });
    const sign = () => p.evaluate(() => { const F = window.FTM; F.auth = Object.assign(F.auth || {}, { ready: () => true, getAccessToken: () => Promise.resolve('tok'), signOut: () => Promise.resolve() }); F.session = { email: 'sister@ftm.com', products: ['auto'], name: 'FTM media' }; });
    await p.goto(BASE + '/'); await p.waitForTimeout(800); await sign();
    await p.goto(BASE + '/'); await p.waitForTimeout(800); await sign();
    await p.evaluate(() => FTM.loadLive().then(() => FTM.openArea('auto'))); await p.waitForTimeout(1500);
    await p.evaluate(() => FTM.showView('earn')); await p.waitForTimeout(600);

    const two = await p.evaluate(() => {
      const v = document.getElementById('earnView');
      return { packs: v.querySelectorAll('.ea-pack').length, gold: v.querySelectorAll('.ea-pack.is-gold').length, txt: v.textContent };
    });
    ok(two.packs >= 2 && two.gold === 1 && /Earn daily/.test(two.txt) && /Two ways to earn/.test(two.txt),
      '[' + label + '] Subscribe and earn shows the two ways to earn, with Earn daily as its own package ' + JSON.stringify({ packs: two.packs, gold: two.gold }));
    const f0 = await p.evaluate(() => {
      const v = document.getElementById('earnView');
      return { apply: !!v.querySelector('[data-ed="join"]'), name: !!v.querySelector('#edName'), handles: v.querySelectorAll('[data-handle]').length,
        boxes: [...v.querySelectorAll('input[type="text"]')].filter(i => i.checkVisibility()).length,
        how: v.querySelectorAll('.ed-how li').length, chans: v.querySelectorAll('.ed-chan').length, txt: v.textContent };
    });
    ok(f0.apply && !f0.name && f0.handles === 0 && f0.boxes === 0 && f0.how === 5 && f0.chans === 0,
      '[' + label + '] joining is one tap: how it works and the button, nothing at all to type ' + JSON.stringify({ h: f0.handles, boxes: f0.boxes, how: f0.how }));
    ok(!/€|\$|a full day pays|per star|a star is worth/i.test(f0.txt),
      '[' + label + '] and nothing on it says what a day or a star pays');

    ok(/Today already counts/.test(f0.txt) && !/application|waiting|approve/i.test(f0.txt),
      '[' + label + '] and nobody is told to wait for an approval');
    ok(/like it, comment on it, share it and repost it/i.test(f0.txt),
      '[' + label + '] the work is named in full: watch, like, comment, share, repost');

    state = 'held'; await p.evaluate(() => FTM.renderEarn()); await p.waitForTimeout(500);
    const pend = await p.evaluate(() => { const v = document.getElementById('earnView'); return { apply: !!v.querySelector('[data-ed="join"]'), chans: v.querySelectorAll('.ed-chan').length, txt: v.textContent }; });
    ok(!pend.apply && pend.chans === 0 && /on hold/.test(pend.txt),
      '[' + label + '] a place FTM has put on hold says so, and nothing is lost ' + JSON.stringify({ chans: pend.chans }));

    state = 'active'; await p.evaluate(() => FTM.renderEarn()); await p.waitForTimeout(600);
    const A = await p.evaluate(() => {
      const v = document.getElementById('earnView');
      const tiles = [...v.querySelectorAll('.ed-tot > div')].map(d => [d.querySelector('span').textContent, d.querySelector('b').textContent]);
      const chans = [...v.querySelectorAll('.ed-chan')].map(c => ({ k: c.dataset.watch, done: c.classList.contains('is-done'), s: c.querySelector('.ed-cs').textContent, w: (c.querySelector('.ed-cb i') || {}).style.width }));
      const cards = [...v.querySelectorAll('.ea-card')].map(c => ({ cv: !!c.querySelector('.ea-post.has-cv'), tag: (c.querySelector('.ea-tag') || {}).textContent || '', watch: !!c.querySelector('[data-watch]') }));
      const rows = [...v.querySelectorAll('.ed-days tbody tr')].map(r => [...r.cells].map(c => c.textContent));
      const pick = [...v.querySelectorAll('.ed-dp')].map(d => ({ day: d.dataset.day, on: d.classList.contains('is-on'), t: d.textContent }));
      return { tiles, chans, cards, rows, pick, txt: v.textContent, wide: document.documentElement.scrollWidth, win: innerWidth,
        out: [...v.querySelectorAll('.ed-tot > div, .ed-chan, .ed-days, .ed-f input, .ea-card, .ed-dp')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length };
    });
    const tile = n => (A.tiles.filter(t => t[0] === n)[0] || ['', ''])[1];
    ok(A.tiles.length === 8 && A.tiles.some(t => t[0] === 'This week'),
      '[' + label + '] the dashboard shows the whole business, the week included: ' + JSON.stringify(A.tiles.map(t => t[0])));
    ok(+tile('Stars in total') === 10, '[' + label + '] the member can see how many stars they have won in all ' + tile('Stars in total'));
    ok(tile('Stars today') === '2 / 7' && num(tile('Earned today')) === 0.67 && num(tile('Earned in total')) === 2.67 &&
       num(tile('Paid out')) === 1 && num(tile('Waiting to be paid')) === 1.67,
      '[' + label + '] every figure on it is the engine figure ' + JSON.stringify(A.tiles));
    ok(A.tiles.every(t => /Star/i.test(t[0]) || /€/.test(t[1])), '[' + label + '] the money figures carry their currency ' + JSON.stringify(A.tiles.map(t => t[1])));
    ok(A.chans.length === 7, '[' + label + '] today shows one star for each channel we are on ' + A.chans.length);
    const ch = k => A.chans.filter(c => c.k === k)[0];
    ok(ch('community').done && /Star earned/.test(ch('community').s) && ch('community').w === '100%',
      '[' + label + '] a finished channel says the star is earned ' + JSON.stringify(ch('community')));
    ok(!ch('tiktok').done && /0 of 10/.test(ch('tiktok').s) && ch('tiktok').w === '0%',
      '[' + label + '] and an open one shows how much of the day is left ' + JSON.stringify(ch('tiktok')));
    ok(A.cards.length === 8 && A.cards.every(c => c.cv) && A.cards.filter(c => c.watch).length === 7,
      '[' + label + '] every channel card wears a real FTM post and opens the day\u2019s videos ' + JSON.stringify({ n: A.cards.length, cv: A.cards.filter(c => c.cv).length, w: A.cards.filter(c => c.watch).length }));
    ok(A.cards.some(c => /Star earned/.test(c.tag)) && A.cards.some(c => /left/.test(c.tag)),
      '[' + label + '] and says on the card itself what is left today ' + JSON.stringify(A.cards.map(c => c.tag)));
    ok(!/\bproof\b|\bproved\b|\bverified\b/i.test(A.txt), '[' + label + '] nothing on the page is called proof');
    ok(!/I did it|Mark .*done|a full day pays|per star/i.test(A.txt), '[' + label + '] and nothing on the page is worded as ticking your own box');
    ok(A.rows.length === 4 && A.rows[0][1] === '2 / 7' && num(A.rows[0][2]) === 0.67 && num(A.rows[1][2]) === 1,
      '[' + label + '] every day is listed with its stars and what it paid ' + JSON.stringify(A.rows));
    ok(A.wide <= A.win + 1 && A.out === 0, '[' + label + '] nothing runs out of the screen ' + JSON.stringify({ wide: A.wide, win: A.win, out: A.out }));

    /* Owner 18 December 2026: every day of the week that is still open is there to be taken, not only today. */
    const want = FIX.active.days.map(d => d.date);
    ok(A.pick.length === (want.length > 1 ? want.length : 0) && A.pick.every((d, i) => d.day === want[i]) &&
       A.pick.filter(d => d.on).length === (want.length > 1 ? 1 : 0),
      '[' + label + '] every day of the week that is still open can be taken, today first ' + JSON.stringify({ want, got: A.pick.map(d => d.day) }));
    if (want.length > 1) {
      ok(/Today/.test((A.pick[0] || {}).t || ''), '[' + label + '] and the day being worked on is named ' + JSON.stringify(A.pick.map(d => d.t)));
      await p.click('.ed-dp[data-day="' + want[1] + '"]'); await p.waitForTimeout(400);
      const other = await p.evaluate(() => {
        const v = document.getElementById('earnView');
        return { on: [...v.querySelectorAll('.ed-dp')].filter(d => d.classList.contains('is-on')).map(d => d.dataset.day),
          chans: [...v.querySelectorAll('.ed-chan')].map(c => (c.querySelector('.ed-cs') || {}).textContent) };
      });
      ok(other.on.join(',') === want[1] && other.chans.length === 7,
        '[' + label + '] taking another day of the week shows that day\u2019s channels ' + JSON.stringify(other));
      await p.click('.ed-dp[data-day="' + want[0] + '"]'); await p.waitForTimeout(400);
    } else ok(true, '[' + label + '] (only today is open in this pay week)');

    /* TikTok has the address of FTM's post, so Watch sends the member there, not to a player of ours. */
    await p.click('.ed-chan[data-watch="tiktok"]'); await p.waitForTimeout(500);
    const P = await p.evaluate(() => {
      const s = document.getElementById('edPlay'); if (!s) return { open: false };
      const vid = s.querySelector('#edVid'), go = s.querySelector('#edGo');
      return { open: true, src: vid && vid.getAttribute('src'), poster: !!(vid && vid.getAttribute('poster')), head: s.querySelector('.ed-ph').textContent,
        goto: go && go.getAttribute('href'), gotxt: go && go.textContent, play: !!s.querySelector('[data-pl="play"]'),
        acts: s.querySelectorAll('.ed-pact').length, note: s.textContent,
        pw: Math.round(s.querySelector('.ed-pw').getBoundingClientRect().width), pv: Math.round(s.querySelector('.ed-pv').getBoundingClientRect().width),
        wide: document.documentElement.scrollWidth, win: innerWidth };
    });
    ok(P.open && /vid-a-nc\.mp4/.test(P.src || '') && P.poster && /Video 1 of 2/.test(P.head),
      '[' + label + '] Watch opens on the first video of the day ' + JSON.stringify({ src: P.src, head: P.head }));
    ok(P.goto === 'https://www.tiktok.com/@ftm/video/a' && /TikTok/.test(P.gotxt || '') && !P.play,
      '[' + label + '] and sends the member to FTM\u2019s own post on that channel ' + JSON.stringify({ goto: P.goto, go: P.gotxt }));
    ok(P.acts === 0 && /like it, comment on it, share it and repost it/i.test(P.note) && !/I did it/i.test(P.note),
      '[' + label + '] where the liking, commenting, sharing and reposting happen');
    ok(P.wide <= P.win + 1 && P.pv >= P.pw - 4, '[' + label + '] the player fits the screen and the video fills it, centred ' + JSON.stringify({ wide: P.wide, win: P.win, pw: P.pw, pv: P.pv }));
    /* Away long enough and the star counts itself the moment the member comes back. */
    const sent = [];
    p.on('request', q => { if (/earn-daily/.test(q.url()) && q.method() === 'POST') sent.push(q.postData() || ''); });
    await p.evaluate(async () => {
      const v = document.getElementById('edVid');
      if (!v.duration) await new Promise(r => { v.addEventListener('loadedmetadata', r, { once: true }); setTimeout(r, 4000); });
      const go = document.getElementById('edGo');
      window.open = () => null;
      go.click();
      /* Longer than MIN_WATCH (12 s): on a machine whose browser cannot decode the video there is no
         duration to go by, so the page falls back to that minimum. Waiting past it keeps this check the
         same on every machine instead of depending on the video loading. */
      await new Promise(r => setTimeout(r, 13500));
      window.dispatchEvent(new Event('focus'));
      await new Promise(r => setTimeout(r, 900));
    });
    const watched = sent.filter(x => /"action":"watched"/.test(x))[0] || '';
    ok(/"net":"tiktok"/.test(watched) && /"vid":"va"/.test(watched) && (JSON.parse(watched || '{}').secs || 0) >= 5,
      '[' + label + '] the star records itself when they come back, with the seconds they were away ' + watched);
    if (process.env.SHOT_DIR) await p.screenshot({ path: process.env.SHOT_DIR + '/earnday-play-' + label.replace(/ /g, '_') + '.png' }).catch(() => {});
    await p.click('[data-pl="close"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.getElementById('edPlay') && !document.documentElement.classList.contains('ed-playing')),
      '[' + label + '] and closes cleanly');

    /* YouTube: watched, nothing else done. The player must now ask for the rest, on the post itself. */
    state = 'mid'; await p.evaluate(() => FTM.renderEarn()); await p.waitForTimeout(500);
    await p.click('.ed-chan[data-watch="youtube"]'); await p.waitForTimeout(500);
    const ST = await p.evaluate(() => {
      const s = document.getElementById('edPlay');
      const bs = [...s.querySelectorAll('.ed-pst')];
      return { n: bs.length, names: bs.map(b => b.textContent.trim()), on: bs.filter(b => b.classList.contains('is-on')).length,
        txt: s.textContent, wide: document.documentElement.scrollWidth, win: innerWidth,
        out: bs.filter(b => { const r = b.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }).length,
        rows: new Set(bs.map(b => Math.round(b.getBoundingClientRect().top))).size };
    });
    ok(ST.n === 3 && /Like it/.test(ST.names.join(' ')) && /Comment on it/.test(ST.names.join(' ')) && /Share it/.test(ST.names.join(' ')) && ST.on === 0,
      '[' + label + '] once it is watched, the player asks for the rest of the task ' + JSON.stringify(ST.names));
    ok(/Now do these on the post/.test(ST.txt) && /Open the post on YouTube/.test(ST.txt),
      '[' + label + '] and sends them back to FTM\u2019s own post to do it');
    ok(ST.out === 0 && ST.wide <= ST.win + 1 && ST.rows === 2,
      '[' + label + '] the three buttons stand two and one, in the screen ' + JSON.stringify({ out: ST.out, rows: ST.rows }));
    await p.click('[data-pl="close"]'); await p.waitForTimeout(200);

    /* FTM Community: the whole task is done, so the star pops out with the celebration FTM uses on its posts. */
    state = 'active'; await p.evaluate(() => FTM.renderEarn()); await p.waitForTimeout(500);
    await p.click('.ed-chan[data-watch="community"]'); await p.waitForTimeout(700);
    const WON = await p.evaluate(() => {
      const s = document.getElementById('edPlay');
      return { star: !!s.querySelector('.ed-pstar'), boom: (s.querySelectorAll('.ed-boom i') || []).length, txt: s.textContent };
    });
    ok(WON.star && WON.boom >= 12 && /Star earned/.test(WON.txt),
      '[' + label + '] a finished channel pops the star out with a burst ' + JSON.stringify({ star: WON.star, bits: WON.boom }));
    await p.click('[data-pl="close"]'); await p.waitForTimeout(200);

    /* Our own feed: the button carries the video, and the page opens THAT post, not the Community overview. */
    state = 'comm'; await p.evaluate(() => FTM.renderEarn()); await p.waitForTimeout(500);
    await p.click('.ed-chan[data-watch="community"]'); await p.waitForTimeout(700);
    const FEEDB = await p.evaluate(() => {
      const b = document.querySelector('#edPlay [data-pl="feed"]');
      return { has: !!b, vid: b && b.getAttribute('data-vid'), fn: typeof (window.FTM || {}).openFeedPost,
        steps: document.querySelectorAll('#edPlay .ed-pst').length };
    });
    ok(FEEDB.has && FEEDB.steps === 3 && FEEDB.vid === 'va' && FEEDB.fn === 'function',
      '[' + label + '] a watched FTM Community video asks for the like, the comment and the share, and names the video ' + JSON.stringify({ vid: FEEDB.vid, steps: FEEDB.steps }));
    await p.evaluate(() => { window.__fp = null; window.FTM.openFeedPost = function (k) { window.__fp = k; }; });
    await p.click('#edPlay [data-pl="feed"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => window.__fp) === 'va',
      '[' + label + '] and opens that very video on the feed, not the Community overview');

    ok(!errs.length, '[' + label + '] no script errors ' + errs.join(' | '));
    if (process.env.SHOT_DIR) await p.locator('#earnView').screenshot({ path: process.env.SHOT_DIR + '/earnday-' + label.replace(/ /g, '_') + '.png' }).catch(() => {});
    state = 'fresh';
    await p.close();
  }
  await b.close();
  console.log(fails ? fails + ' BROKEN' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
