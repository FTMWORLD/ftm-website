// Earn daily, the paid package inside Subscribe and earn (owner 15 December 2026):
// "When they click on watch, it opens a page where every video we did for that day is available ... you can't skip. It
//  skips to the next by itself after it watches. And before the next video, you must have to like, comment, share and
//  repost ... When the person completes the task, they get a star ... You can get 8 stars. X is not available, so
//  currently 7 stars." And: "the value shows in the person's portfolio ... how much they earn."
// So a star is a CHANNEL, not a verb: one star a day for each channel we are on, earned by doing the whole day's work
// there. A: the arithmetic (api/_lib/earnday.js). B: the member door, and above all the rules that cannot be skipped.
// D: the console. C: the page, the channel cards and the player on laptop, phone and a small phone.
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
  links: { instagram: 'https://www.instagram.com/p/' + tag + '/' } });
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
function fill(email, back, net, ids, state) {
  const out = [];
  ids.forEach(id => E.stepsFor(net).forEach(st => out.push({
    email, date: D(back), net, vid: id, step: st,
    state: state || ((st === 'watch' || (E.netOf(net) || {}).ours) ? 'auto' : 'declared'),
    at: D(back) + 'T08:00:00.000Z', by: 'ftm'
  })));
  return out;
}
function fixture() {
  let steps = [];
  LIVE.forEach(k => { steps = steps.concat(fill(ME, 1, k, ['vc', 'vd'])); });   // yesterday: every channel, both videos
  steps = steps.concat(fill(ME, 0, 'community', ['va', 'vb']), fill(ME, 0, 'instagram', ['va', 'vb']));
  steps = steps.concat(fill(ME, 2, 'community', ['ve']));
  steps = steps.concat(fill(ME, 2, 'facebook', ['ve']));
  steps.filter(s => s.date === D(2) && s.net === 'facebook' && s.step === 'repost').forEach(s => { s.state = 'rejected'; });
  steps = steps.concat(fill(OTHER, 1, 'instagram', ['vc']));
  return E.clean({
    rate: 1, live: LIVE.slice(),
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
ok(E.stepsFor('community').join(',') === 'watch,like,comment,share' && E.stepsFor('instagram').join(',') === 'watch,like,comment,share,repost',
  'A: a channel asks for watching and then only the things it really has ' + E.stepsFor('community').join(','));
const pl = E.videosOn(D(0), NOW);
ok(pl.length === 2 && pl[0].id === 'va' && pl[1].id === 'vb' && pl[0].video === '/social/posts/v2/vid-a-nc.mp4',
  'A: the day’s playlist is what FTM really published that day, in order ' + JSON.stringify(pl.map(v => v.id)));
ok(E.videosOn(D(3), NOW).length === 0 && E.videosOn('whenever', NOW).length === 0, 'A: a day with no post has no playlist, and a date we cannot read has none either');
const d0 = E.dayFor(doc, me, D(0), NOW);
ok(d0.available.length === 7 && d0.earned.length === 2 && d0.euros === 0.29,
  'A: a part day pays that part of the rate (2 of 7 stars = EUR 0.29) ' + JSON.stringify({ a: d0.available.length, e: d0.earned, eur: d0.euros }));
const d1 = E.dayFor(doc, me, D(1), NOW);
ok(d1.earned.length === 7 && d1.euros === 1, 'A: every channel done pays the whole rate ' + JSON.stringify({ e: d1.earned.length, eur: d1.euros }));
const d2 = E.dayFor(doc, me, D(2), NOW);
ok(d2.earned.join(',') === 'community' && d2.euros === 0.14,
  'A: a rejected step costs the star: Facebook was done except one repost ' + JSON.stringify({ e: d2.earned, eur: d2.euros }));
const d3 = E.dayFor(doc, me, D(3), NOW);
ok(d3.available.length === 0 && d3.nets.length === 0 && d3.euros === 0,
  'A: a day FTM published nothing has no star at all, and does not count against anybody ' + JSON.stringify({ a: d3.available, eur: d3.euros }));
const cm = d0.nets.filter(n => n.net === 'community')[0], tk = d0.nets.filter(n => n.net === 'tiktok')[0];
ok(cm.done === true && cm.left === 0 && tk.done === false && tk.left === 10,
  'A: a channel is done only when every video has every step ' + JSON.stringify({ cm: cm.left, tk: tk.left }));
const days = E.history(doc, me, D(0), 400, NOW);
ok(days.length === 5 && days[0].date === D(0) && days[4].date === D(4),
  'A: the history runs from the first day to today, newest first ' + JSON.stringify(days.map(d => d.date)));
ok(E.history(doc, me, D(0), 2, NOW).length === 2, 'A: the history respects its limit');
const T = E.totals(days);
ok(T.euros === 1.43 && T.days === 3 && T.fullDays === 1 && T.stars === 10 && T.possible === 28,
  'A: the totals add up the real days ' + JSON.stringify(T));
const dash = E.dashboard(doc, ME, NOW);
ok(dash.joined === true && dash.paid === 1 && dash.owed === 0.43 && dash.all.euros === 1.43,
  'A: the dashboard shows earned, paid out and waiting to be paid ' + JSON.stringify({ paid: dash.paid, owed: dash.owed, all: dash.all.euros }));
ok(dash.history.length === 5 && JSON.stringify(dash).indexOf(OTHER) === -1, 'A: a member only ever sees their own rows');
ok(dash.rate === 1 && dash.networks.length === 8 && dash.live.length === 7 && dash.steps.length === 5 && dash.playlist.length === 2 && dash.today.date === D(0),
  'A: the page is told the channels, the steps and today’s playlist, so it hard-codes nothing ' + JSON.stringify({ n: dash.networks.length, l: dash.live.length, p: dash.playlist.length }));
ok(dash.covers.length && /^\/social\/posts\//.test(dash.covers[0]) && dash.covers.length === new Set(dash.covers).size,
  'A: the cards are given real post covers to wear ' + JSON.stringify(dash.covers.slice(0, 3)));
const fresh = E.dashboard(doc, 'nobody@ftm.com', NOW);
ok(fresh.joined === false && fresh.networks.length === 8 && fresh.rate === 1, 'A: someone who has not applied is not joined, and still sees what the work is');
const d8 = fixture(); d8.live = LIVE.concat(['x']);
ok(E.dayFor(d8, me, D(0), NOW).available.length === 8 && E.dayFor(d8, me, D(0), NOW).euros === 0.25,
  'A: the day is worth eight stars the moment X is switched on ' + E.dayFor(d8, me, D(0), NOW).euros);
const d9 = fixture(); d9.people[0].rate = 2;
ok(E.dayFor(d9, d9.people[0], D(0), NOW).euros === 0.57, 'A: a member on their own rate is paid on that rate ' + E.dayFor(d9, d9.people[0], D(0), NOW).euros);
ok(E.handle('https://instagram.com/ftm.media/') === 'ftm.media' && E.handle('@ftm.media') === 'ftm.media' && E.handle('  ftm.media  ') === 'ftm.media',
  'A: a username is kept as the username, whether they paste a link, an @ or the name');
const dirty = E.clean({ steps: [
  { email: ME, date: D(0), net: 'instagram', vid: 'va', step: 'dance' },
  { email: 'not an email', date: D(0), net: 'instagram', vid: 'va', step: 'like' },
  { email: ME, date: D(0), net: 'nowhere', vid: 'va', step: 'like' },
  { email: ME, date: D(0), net: 'instagram', vid: 'va', step: 'like', state: 'paid' }] });
ok(dirty.steps.length === 1 && dirty.steps[0].state === 'declared' && dirty.rate === 1 && dirty.live.length === 7,
  'A: anything unknown is dropped and an unknown state falls back to declared ' + JSON.stringify(dirty.steps));

// ---------- B: the member door ----------
(async () => {
  let CURRENT = ME, STORE = {};
  const admin = { storage: { from: () => ({
    download: async p => (STORE[p] != null ? { data: { text: async () => STORE[p] } } : { error: { message: 'not found' } }),
    upload: async (p, buf) => { STORE[p] = buf.toString(); return {}; }
  }) } };
  const stub = (mod, exp) => { const f = require.resolve(mod); require.cache[f] = { id: f, filename: f, loaded: true, exports: exp, children: [], paths: [] }; };
  stub('@supabase/supabase-js', { createClient: () => admin });
  stub(path.join(__dirname, '..', '..', 'api', '_lib', 'engineClient.js'), { verifyCustomer: async () => ({ email: CURRENT, name: 'Member' }) });
  process.env.SUPABASE_URL = 'http://fake'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'fake';
  const handler = require(path.join(__dirname, '..', '..', 'api', 'v1', 'customer', 'earn-daily.js'));
  const call = async (method, body) => {
    let out = { code: 200, body: null };
    await handler({ method, body, headers: {} }, { setHeader() {}, status(c) { out.code = c; return this; }, json(o) { out.body = o; return out; } });
    return out;
  };
  const TODAY = E.today(), load = () => E.clean(JSON.parse(STORE[E.FILE] || '{}'));
  const has = (net, vid, step) => load().steps.filter(s => s.email === ME && s.date === TODAY && s.net === net && s.vid === vid && s.step === step);
  const step = (net, vid, st, secs) => call('POST', { action: 'step', net, vid, step: st, secs: secs == null ? 30 : secs });

  STORE[E.FILE] = JSON.stringify({ rate: 1, live: LIVE.slice(), people: [], steps: [], payouts: [] });
  ok((await call('GET')).body.joined === false, 'B: someone who has not applied gets an empty page, not an error');
  let r = await call('POST', { action: 'join', name: 'FTM media', handles: { instagram: 'https://instagram.com/ftm.media/', nowhere: 'x' } });
  ok(r.body.joined === true && r.body.status === 'pending' && r.body.handles.instagram === 'ftm.media' && !r.body.handles.nowhere,
    'B: applying starts as pending, with the username cleaned and unknown channels dropped ' + JSON.stringify(r.body.handles));
  ok((await step('instagram', 'va', 'watch')).code === 403, 'B: nothing can be earned before FTM opens the place');
  await call('POST', { action: 'join', name: 'again' });
  ok(load().people.length === 1, 'B: applying twice does not make a second place');

  let d = load(); d.people[0].status = 'active'; STORE[E.FILE] = JSON.stringify(d);
  ok((await step('nowhere', 'va', 'watch')).body.error === 'CHANNEL_UNKNOWN', 'B: a channel we are not on is refused');
  ok((await step('x', 'va', 'watch')).body.error === 'CHANNEL_UNKNOWN', 'B: and a channel that is switched off earns nothing');
  ok((await step('instagram', 'va', 'dance')).body.error === 'STEP_UNKNOWN', 'B: a step we do not pay for is refused');
  ok((await step('youtube', 'va', 'repost')).body.error === 'STEP_UNKNOWN', 'B: and a step that channel does not even have');
  ok((await step('instagram', 'nothing', 'watch')).body.error === 'NOT_TODAYS_VIDEO', 'B: only a video FTM really published today counts');
  ok((await step('instagram', 'vc', 'watch')).body.error === 'NOT_TODAYS_VIDEO', 'B: yesterday’s video cannot be watched for today');
  ok((await step('instagram', 'va', 'like')).body.error === 'WATCH_IT_FIRST', 'B: nothing counts on a video before it has been watched');
  ok((await step('instagram', 'va', 'watch', 2)).body.error === 'NOT_WATCHED', 'B: a video skipped in two seconds is not watched');
  ok((await step('instagram', 'vb', 'watch')).body.error === 'EARLIER_VIDEO_FIRST', 'B: you cannot skip to the second video');
  r = await step('instagram', 'va', 'watch', 31);
  ok(r.body.ok !== false && has('instagram', 'va', 'watch')[0].state === 'auto' && has('instagram', 'va', 'watch')[0].secs === 31,
    'B: watching is checked by our own player, with the seconds it really ran ' + JSON.stringify(has('instagram', 'va', 'watch')[0]));
  await step('instagram', 'va', 'like');
  ok(has('instagram', 'va', 'like')[0].state === 'declared', 'B: a like on somebody else’s network is only what the member said, never proof');
  await step('community', 'va', 'watch'); await step('community', 'va', 'like');
  ok(has('community', 'va', 'like')[0].state === 'auto', 'B: on our own FTM Community feed the like is ours to check');
  await step('instagram', 'va', 'like');
  ok(has('instagram', 'va', 'like').length === 1, 'B: the same step cannot be taken twice');
  await call('POST', { action: 'undo', net: 'instagram', vid: 'va', step: 'like' });
  ok(has('instagram', 'va', 'like').length === 0, 'B: a member can take back what they said');
  await call('POST', { action: 'undo', net: 'community', vid: 'va', step: 'like' });
  ok(has('community', 'va', 'like').length === 1, 'B: but not undo what a machine checked');
  ok((await step('instagram', 'vb', 'watch')).body.error === 'EARLIER_VIDEO_FIRST', 'B: still no skipping while the first video is unfinished');
  for (const st of ['like', 'comment', 'share', 'repost']) await step('instagram', 'va', st);
  r = await step('instagram', 'vb', 'watch', 40);
  ok(r.body.ok !== false && has('instagram', 'vb', 'watch').length === 1, 'B: the second video opens once the first one is finished');
  for (const st of ['like', 'comment', 'share', 'repost']) await step('instagram', 'vb', st);
  r = await call('GET');
  ok(r.body.today.earned.indexOf('instagram') !== -1 && r.body.today.euros === 0.14,
    'B: the whole day done on a channel is the star, and the star is money ' + JSON.stringify({ e: r.body.today.earned, eur: r.body.today.euros }));
  d = load(); d.people.push(E.clean({ people: [{ email: OTHER, status: 'active', joined: D(4) + 'T00:00:00.000Z' }] }).people[0]); STORE[E.FILE] = JSON.stringify(d);
  CURRENT = OTHER;
  r = await call('POST', { action: 'step', net: 'tiktok', vid: 'va', step: 'watch', secs: 30, email: ME, date: D(4) });
  ok(load().steps.filter(s => s.email === ME && s.net === 'tiktok').length === 0 && load().steps.filter(s => s.email === OTHER && s.date === TODAY).length === 1,
    'B: a member only ever writes their own rows, and only today, whatever they send');
  ok(JSON.stringify(r.body).indexOf(ME) === -1, 'B: and never sees another person in their own answer');
  CURRENT = ME;
  ok((await call('DELETE')).code === 405, 'B: nothing else is allowed through the door');

  // ---------- D: the console: opening a place, checking the work, paying ----------
  StaffLib._reset();
  let WHO = { email: 'ftmwebnation@gmail.com', email_confirmed_at: '2026-01-01T00:00:00.000Z', id: 'u-owner' };
  admin.auth = { getUser: async () => ({ data: { user: WHO } }) };
  const staff = require(path.join(__dirname, '..', '..', 'api', 'v1', 'staff.js'));
  const sCall = async body => {
    let out = { code: 200, body: null };
    await staff({ method: 'POST', body, headers: { authorization: 'Bearer tok' } }, { setHeader() {}, status(c) { out.code = c; return this; }, json(o) { out.body = o; return out; } });
    return out;
  };
  STORE = {}; STORE[E.FILE] = JSON.stringify(fixture());
  let L = (await sCall({ op: 'earn_list' })).body;
  ok(L.ok && L.people.length === 2 && L.rate === 1 && L.networks.length === 8 && L.live.length === 7 && L.today.length === 2,
    'D: the console lists everyone, the rate, every channel and what we published today ' + JSON.stringify({ n: L.people && L.people.length, live: L.live && L.live.length }));
  const mine = L.people.filter(p => p.email === ME)[0];
  ok(mine.earned === 1.43 && mine.paid === 1 && mine.owed === 0.43 && mine.days === 3 && mine.fullDays === 1 && mine.today.nets.length === 7,
    'D: each person shows earned, paid out, still owed and the day they are having ' + JSON.stringify({ e: mine.earned, p: mine.paid, o: mine.owed }));
  ok(L.declared.length && L.declared.every(s => s.state === 'declared') && L.declared.every(s => s.net && s.vid && s.step) &&
     L.declared[0].at >= L.declared[L.declared.length - 1].at,
    'D: everything a member only said is listed for a spot check, newest first ' + L.declared.length);
  let r2 = await sCall({ op: 'earn_reject', email: ME, date: D(1), net: 'tiktok', vid: 'vc', step: 'share' });
  ok(r2.body.ok && r2.body.person.earned === 1.29, 'D: rejecting one step costs that channel’s star for the day ' + (r2.body.person || {}).earned);
  r2 = await sCall({ op: 'earn_reject', email: ME, date: D(1), net: 'tiktok', vid: 'vc', step: 'share', restore: 1 });
  ok(r2.body.person.earned === 1.43, 'D: and a reviewer can put it back ' + r2.body.person.earned);
  ok((await sCall({ op: 'earn_reject', email: ME, date: D(1), net: 'tiktok', vid: 'vc', step: 'dance' })).body.error === 'STEP_UNKNOWN',
    'D: a step that is not there cannot be rejected');
  ok((await sCall({ op: 'earn_status', email: 'ghost@ftm.com', status: 'active' })).body.error === 'PERSON_UNKNOWN', 'D: an unknown person is refused');
  r2 = await sCall({ op: 'earn_status', email: ME, status: 'paused', rate: 2, note: 'on hold' });
  ok(r2.body.person.status === 'paused' && r2.body.person.rate === 2 && r2.body.person.decidedBy === WHO.email,
    'D: FTM opens, holds and prices a place by hand, and records who decided it ' + JSON.stringify({ s: r2.body.person.status, r: r2.body.person.rate }));
  ok(r2.body.person.earned === 2.86, 'D: a new rate is paid on every day that person worked ' + r2.body.person.earned);
  await sCall({ op: 'earn_status', email: ME, status: 'active', rate: '' });
  r2 = await sCall({ op: 'earn_live', net: 'x' });
  ok(r2.body.live.indexOf('x') !== -1 && r2.body.live.length === 8, 'D: X is switched on with one tap, and the day is worth eight stars');
  ok((await sCall({ op: 'earn_person', email: ME })).body.person.today.available.length === 8, 'D: every member’s day grows with it');
  r2 = await sCall({ op: 'earn_live', net: 'x' });
  ok(r2.body.live.indexOf('x') === -1, 'D: and switched off again');
  ok((await sCall({ op: 'earn_live', net: 'nowhere' })).body.error === 'CHANNEL_UNKNOWN', 'D: a channel we do not have is refused');
  r2 = await sCall({ op: 'earn_person', email: ME });
  ok(r2.body.history.length === 5 && r2.body.person.earned === 1.43, 'D: one person opens on their whole history ' + r2.body.history.length);
  r2 = await sCall({ op: 'earn_pay', email: ME });
  ok(r2.body.person.paid === 1.43 && r2.body.person.owed === 0, 'D: paying what is owed clears it ' + JSON.stringify({ p: r2.body.person.paid, o: r2.body.person.owed }));
  ok((await sCall({ op: 'earn_pay', email: ME })).body.error === 'NOTHING_OWED', 'D: nothing is paid twice');
  r2 = await sCall({ op: 'earn_rate', rate: 30 });
  ok(r2.body.rate === 30 && (await sCall({ op: 'earn_list' })).body.rate === 30, 'D: the owner sets what a full day pays ' + r2.body.rate);
  ok((await sCall({ op: 'earn_rate', rate: 0 })).body.error === 'RATE_UNKNOWN', 'D: a rate of nothing is refused');
  await sCall({ op: 'earn_rate', rate: 1 });
  const recs = Object.keys(STORE).filter(k => /^records\//.test(k)).map(k => JSON.parse(STORE[k])).reduce((a, x) => a.concat(x.items || []), []);
  ok(recs.some(x => x.what === 'Earn daily status') && recs.some(x => x.what === 'Earn daily paid') &&
     recs.some(x => x.what === 'Earn daily rate for everyone') && recs.some(x => x.what === 'Earn daily channels'),
    'D: every decision about a place, a channel, a rate and a payment is in the permanent record ' + JSON.stringify(recs.map(x => x.what).filter(Boolean)));
  StaffLib._reset();
  STORE['staff/team.json'] = JSON.stringify({ members: [{ email: 'helper@ftmwealthnation.com', role: 'support', perms: [] }] });
  WHO = { email: 'helper@ftmwealthnation.com', email_confirmed_at: '2026-01-01T00:00:00.000Z', id: 'u-helper' };
  ok((await sCall({ op: 'earn_list' })).body.ok === true, 'D: anyone on the team can look at the work and check it');
  ok((await sCall({ op: 'earn_reject', email: ME, date: D(1), net: 'tiktok', vid: 'vc', step: 'like' })).body.ok === true, 'D: and reject a step they checked');
  ok((await sCall({ op: 'earn_pay', email: ME, euros: 50 })).code === 403 &&
     (await sCall({ op: 'earn_status', email: ME, status: 'active' })).code === 403 &&
     (await sCall({ op: 'earn_rate', rate: 99 })).code === 403 &&
     (await sCall({ op: 'earn_live', net: 'x' })).code === 403,
    'D: but only the owners open a place, switch a channel, set a rate or pay money out');
  StaffLib._reset();

  // ---------- C: the page ----------
  const { chromium } = (() => { try { return require('playwright'); } catch (e) { return require('/opt/node-tools/node_modules/playwright'); } })();
  const dp = fixture(); dp.people[0].status = 'pending';
  const FIX = { active: E.dashboard(doc, ME, NOW), pending: E.dashboard(dp, ME, NOW), fresh: E.dashboard(doc, 'nobody@ftm.com', NOW) };
  let state = 'fresh';
  const b = await chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  for (const [label, vp] of [['laptop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }], ['small phone', { width: 360, height: 740 }]]) {
    const p = await b.newPage({ viewport: vp });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/(binance|coinbase|gold-api)/, r => r.abort());
    await p.route('**/i18n/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    /* The player gets a real (short) FTM video, so watching and the no-skipping rule are tested on a real one. */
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
    ok(/€1\.00/.test(f0.txt) && !/\$/.test(f0.txt.replace(/\$\{[^}]*\}/g, '')), '[' + label + '] the rate on the page is the rate the engine sends, in euros');

    state = 'pending'; await p.evaluate(() => FTM.renderEarn()); await p.waitForTimeout(500);
    const pend = await p.evaluate(() => { const v = document.getElementById('earnView'); return { apply: !!v.querySelector('[data-ed="join"]'), save: !!v.querySelector('[data-ed="handles"]'),
      folded: !!v.querySelector('.ed-more') && v.querySelectorAll('[data-handle]').length === 7 && [...v.querySelectorAll('[data-handle]')].every(i => !i.checkVisibility()), chans: v.querySelectorAll('.ed-chan').length, txt: v.textContent }; });
    ok(!pend.apply && pend.save && pend.folded && pend.chans === 0 && /application is with FTM/.test(pend.txt),
      '[' + label + '] waiting for FTM: the application is with us, the usernames are folded away and optional, nothing to earn yet ' + JSON.stringify({ folded: pend.folded }));

    state = 'active'; await p.evaluate(() => FTM.renderEarn()); await p.waitForTimeout(600);
    const A = await p.evaluate(() => {
      const v = document.getElementById('earnView');
      const tiles = [...v.querySelectorAll('.ed-tot > div')].map(d => [d.querySelector('span').textContent, d.querySelector('b').textContent]);
      const chans = [...v.querySelectorAll('.ed-chan')].map(c => ({ k: c.dataset.watch, done: c.classList.contains('is-done'), s: c.querySelector('.ed-cs').textContent, w: (c.querySelector('.ed-cb i') || {}).style.width }));
      const cards = [...v.querySelectorAll('.ea-card')].map(c => ({ cv: !!c.querySelector('.ea-post.has-cv'), tag: (c.querySelector('.ea-tag') || {}).textContent || '', watch: !!c.querySelector('[data-watch]') }));
      const rows = [...v.querySelectorAll('.ed-days tbody tr')].map(r => [...r.cells].map(c => c.textContent));
      return { tiles, chans, cards, rows, txt: v.textContent, wide: document.documentElement.scrollWidth, win: innerWidth,
        out: [...v.querySelectorAll('.ed-tot > div, .ed-chan, .ed-days, .ed-f input, .ea-card')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length };
    });
    const tile = n => (A.tiles.filter(t => t[0] === n)[0] || ['', ''])[1];
    ok(A.tiles.length === 6, '[' + label + '] the dashboard shows the whole business: ' + JSON.stringify(A.tiles.map(t => t[0])));
    ok(tile('Stars today') === '2 / 7' && num(tile('Earned today')) === 0.29 && num(tile('Earned in total')) === 1.43 &&
       num(tile('Paid out')) === 1 && num(tile('Waiting to be paid')) === 0.43,
      '[' + label + '] every figure on it is the engine figure ' + JSON.stringify(A.tiles));
    ok(A.tiles.every(t => /€/.test(t[1]) || /\//.test(t[1])), '[' + label + '] the money figures carry their currency ' + JSON.stringify(A.tiles.map(t => t[1])));
    ok(A.chans.length === 7, '[' + label + '] today shows one star for each channel we are on ' + A.chans.length);
    const ch = k => A.chans.filter(c => c.k === k)[0];
    ok(ch('community').done && /Star earned/.test(ch('community').s) && ch('community').w === '100%',
      '[' + label + '] a finished channel says the star is earned ' + JSON.stringify(ch('community')));
    ok(!ch('tiktok').done && /0 of 10/.test(ch('tiktok').s) && ch('tiktok').w === '0%',
      '[' + label + '] and an open one shows how much of the day is left ' + JSON.stringify(ch('tiktok')));
    ok(A.cards.length === 8 && A.cards.every(c => c.cv) && A.cards.filter(c => c.watch).length === 7,
      '[' + label + '] every channel card wears a real FTM post and opens the day’s videos ' + JSON.stringify({ n: A.cards.length, cv: A.cards.filter(c => c.cv).length, w: A.cards.filter(c => c.watch).length }));
    ok(A.cards.some(c => /Star earned/.test(c.tag)) && A.cards.some(c => /left/.test(c.tag)),
      '[' + label + '] and says on the card itself what is left today ' + JSON.stringify(A.cards.map(c => c.tag)));
    ok(!/\bproof\b|\bproved\b|\bverified\b/i.test(A.txt), '[' + label + '] nothing on the page is called proof');
    ok(A.rows.length === 4 && A.rows[0][1] === '2 / 7' && num(A.rows[0][2]) === 0.29 && num(A.rows[1][2]) === 1,
      '[' + label + '] every day is listed with its stars and what it paid ' + JSON.stringify(A.rows));
    ok(A.wide <= A.win + 1 && A.out === 0, '[' + label + '] nothing runs out of the screen ' + JSON.stringify({ wide: A.wide, win: A.win, out: A.out }));

    await p.click('.ed-chan[data-watch="tiktok"]'); await p.waitForTimeout(500);
    const P = await p.evaluate(() => {
      const s = document.getElementById('edPlay'); if (!s) return { open: false };
      const vid = s.querySelector('#edVid');
      return { open: true, src: vid && vid.getAttribute('src'), poster: !!(vid && vid.getAttribute('poster')), head: s.querySelector('.ed-ph').textContent,
        play: !!s.querySelector('[data-pl="play"]'), acts: s.querySelectorAll('.ed-pact').length, note: (s.querySelector('.ed-pnote') || {}).textContent,
        pw: Math.round(s.querySelector('.ed-pw').getBoundingClientRect().width), pv: Math.round(s.querySelector('.ed-pv').getBoundingClientRect().width),
        wide: document.documentElement.scrollWidth, win: innerWidth };
    });
    ok(P.open && /vid-a-nc\.mp4/.test(P.src || '') && P.poster && /Video 1 of 2/.test(P.head) && P.play,
      '[' + label + '] Watch opens our own player on the first video of the day ' + JSON.stringify({ src: P.src, head: P.head }));
    ok(P.acts === 0 && /Watch it to the end/.test(P.note || ''),
      '[' + label + '] and asks for nothing until it has been watched: no liking, no skipping ' + JSON.stringify({ acts: P.acts, note: P.note }));
    ok(P.wide <= P.win + 1 && P.pv >= P.pw - 4, '[' + label + '] the player fits the screen and the video fills it, centred ' + JSON.stringify({ wide: P.wide, win: P.win, pw: P.pw, pv: P.pv }));
    const seek = await p.evaluate(async () => {
      const v = document.getElementById('edVid');
      if (!v.duration) await new Promise(r => { v.addEventListener('loadedmetadata', r, { once: true }); setTimeout(r, 4000); });
      v.currentTime = v.duration ? v.duration - 0.2 : 50;
      await new Promise(r => setTimeout(r, 300));
      return { t: v.currentTime, d: v.duration || 0 };
    });
    ok(seek.d > 0 && seek.t <= 1, '[' + label + '] jumping to the end of the video is pulled back to what was really watched ' + JSON.stringify(seek));
    const sent = [];
    p.on('request', q => { if (/earn-daily/.test(q.url()) && q.method() === 'POST') sent.push(q.postData() || ''); });
    await p.evaluate(async () => {
      const v = document.getElementById('edVid');
      const go = document.querySelector('[data-pl="play"]'); if (go) go.click();
      v.playbackRate = 3; v.muted = true; await v.play().catch(() => {});
      await new Promise(r => { v.addEventListener('ended', r, { once: true }); setTimeout(r, 9000); });
      await new Promise(r => setTimeout(r, 400));
    });
    const watched = sent.filter(x => /"step":"watch"/.test(x))[0] || '';
    ok(/"net":"tiktok"/.test(watched) && /"vid":"va"/.test(watched) && (JSON.parse(watched || '{}').secs || 0) >= 4,
      '[' + label + '] watching it to the end is what records the step, with the seconds it really ran ' + watched);
    if (process.env.SHOT_DIR) await p.screenshot({ path: process.env.SHOT_DIR + '/earnday-play-' + label.replace(/ /g, '_') + '.png' }).catch(() => {});
    await p.click('[data-pl="close"]'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.getElementById('edPlay') && !document.documentElement.classList.contains('ed-playing')),
      '[' + label + '] and closes cleanly');
    ok(!errs.length, '[' + label + '] no script errors ' + errs.join(' | '));
    if (process.env.SHOT_DIR) await p.locator('#earnView').screenshot({ path: process.env.SHOT_DIR + '/earnday-' + label.replace(/ /g, '_') + '.png' }).catch(() => {});
    state = 'fresh';
    await p.close();
  }
  await b.close();
  console.log(fails ? fails + ' BROKEN' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
