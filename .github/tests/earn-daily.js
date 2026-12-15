// Earn daily, the second way to earn inside Subscribe and earn (owner 15 December 2026):
// "There should be a package in the subscribe and earn called earn daily ... We pay her EUR 1, and in order to complete
//  that EUR 1, it's determined by how many stars she gets. Following has 1 star, which is permanent ... If she gets all
//  the stars, she gets EUR 1 for that day." And: "she can see her dashboard ... how much stars she got that day, how much
//  money she got, total amount she got, like a whole statistics about this business."
// A: the arithmetic (api/_lib/earnday.js).  B: the member door (api/v1/customer/earn-daily.js) against a fake bucket:
// a member can only ever write their own rows, only for today, only for an action available today, and never the follow
// star.  C: the page itself on laptop, phone and a small phone.
// Run: node .github/tests/earn-daily.js (site on :8765)
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const path = require('path');
const E = require(path.join(__dirname, '..', '..', 'api', '_lib', 'earnday.js'));
const StaffLib = require(path.join(__dirname, '..', '..', 'api', '_lib', 'staff.js'));
const num = s => +String(s == null ? '' : s).replace(/[^\d.,-]/g, '').replace(/,/g, '');

// ---------- the fixture: one member, six days, one quiet day, one rejected star ----------
const ME = 'sister@ftm.com', OTHER = 'someone@ftm.com', NOW = new Date('2026-12-15T10:00:00Z');
const star = (date, action, state) => ({ email: ME, date, action, network: 'instagram', state, at: date + 'T08:00:00.000Z', by: state === 'auto' ? 'ftm' : ME });
function fixture() {
  return E.clean({
    rate: 1, actions: E.ACTION_KEYS.slice(), quiet: ['2026-12-13'],
    people: [
      { email: ME, name: 'FTM media', handles: { instagram: 'ftm.media', tiktok: 'ftmmedia' }, status: 'active', following: ['instagram'], joined: '2026-12-10T00:00:00.000Z' },
      { email: OTHER, name: 'Someone', status: 'active', following: ['facebook'], joined: '2026-12-10T00:00:00.000Z' }
    ],
    stars: [
      star('2026-12-15', 'follow', 'auto'), star('2026-12-15', 'like', 'declared'), star('2026-12-15', 'comment', 'auto'),
      star('2026-12-14', 'follow', 'auto'), star('2026-12-14', 'like', 'declared'), star('2026-12-14', 'comment', 'auto'),
      star('2026-12-14', 'share', 'declared'), star('2026-12-14', 'repost', 'declared'),
      star('2026-12-13', 'follow', 'auto'),
      star('2026-12-12', 'follow', 'auto'), star('2026-12-12', 'like', 'rejected'),
      star('2026-12-11', 'follow', 'auto'),
      star('2026-12-10', 'follow', 'auto'), star('2026-12-10', 'like', 'declared'), star('2026-12-10', 'comment', 'auto'),
      star('2026-12-10', 'share', 'declared'), star('2026-12-10', 'repost', 'declared'),
      { email: OTHER, date: '2026-12-14', action: 'like', state: 'declared', at: '2026-12-14T08:00:00.000Z' }
    ],
    payouts: [{ email: ME, from: '2026-12-10', to: '2026-12-12', days: 3, euros: 1.5, paidAt: '2026-12-13T09:00:00.000Z', by: 'owner' }]
  });
}
const doc = fixture(), me = doc.people.filter(p => p.email === ME)[0];

// ---------- A: the arithmetic ----------
const d15 = E.dayFor(doc, me, '2026-12-15');
ok(d15.available.length === 5 && d15.earned.length === 3 && d15.euros === 0.6,
  'A: a part day pays that part of the rate (3 of 5 stars = EUR 0.60) ' + JSON.stringify({ a: d15.available.length, e: d15.earned.length, eur: d15.euros }));
const d14 = E.dayFor(doc, me, '2026-12-14');
ok(d14.earned.length === 5 && d14.euros === 1, 'A: a full card pays the whole rate (5 of 5 = EUR 1.00) ' + d14.euros);
const d13 = E.dayFor(doc, me, '2026-12-13');
ok(d13.available.length === 1 && d13.available[0] === 'follow' && d13.euros === 1,
  'A: on a day FTM published nothing only the follow star is available, and it still pays the whole day ' + JSON.stringify({ a: d13.available, eur: d13.euros }));
const d12 = E.dayFor(doc, me, '2026-12-12');
ok(d12.earned.length === 1 && d12.euros === 0.2 && d12.stars.filter(s => s.action === 'like')[0].state === 'rejected',
  'A: a rejected star does not count and is never paid ' + JSON.stringify({ e: d12.earned, eur: d12.euros }));
const days = E.history(doc, me, '2026-12-15', 400);
ok(days.length === 6 && days[0].date === '2026-12-15' && days[5].date === '2026-12-10',
  'A: the history runs from the first day to today, newest first ' + JSON.stringify(days.map(d => d.date)));
ok(E.history(doc, me, '2026-12-15', 2).length === 2, 'A: the history respects its limit');
const T = E.totals(days);
ok(T.euros === 4 && T.fullDays === 3 && T.days === 6 && T.stars === 16 && T.possible === 26,
  'A: the totals add up the real days ' + JSON.stringify(T));
const dash = E.dashboard(doc, ME, NOW);
ok(dash.joined === true && dash.paid === 1.5 && dash.owed === 2.5 && dash.all.euros === 4 && dash.month.euros === 4,
  'A: the dashboard shows earned, paid out and waiting to be paid ' + JSON.stringify({ paid: dash.paid, owed: dash.owed, all: dash.all.euros }));
ok(dash.history.length === 6 && JSON.stringify(dash).indexOf(OTHER) === -1,
  'A: a member only ever sees their own rows');
ok(dash.rate === 1 && dash.networks.length === 6 && dash.actions.length === 5 && dash.today.date === '2026-12-15',
  'A: the dashboard carries the rate, the networks and the actions, so the page never hard-codes them ' + JSON.stringify({ r: dash.rate, n: dash.networks.length, a: dash.actions.length }));
ok(E.dashboard(doc, 'nobody@ftm.com', NOW).joined === false, 'A: someone who has not applied is not joined');
const noFollow = Object.assign({}, me, { following: [] });
ok(E.availableOn(doc, noFollow, '2026-12-14').indexOf('follow') === -1 && E.availableOn(doc, noFollow, '2026-12-13').length === 0,
  'A: no follow star until someone has confirmed the member really follows FTM');
const d2 = fixture(), p2 = d2.people[0];
ok(E.ensureFollowStar(d2, Object.assign({}, p2, { following: [] }), '2026-12-16') === false, 'A: no follow star is written for someone who does not follow');
ok(E.ensureFollowStar(d2, p2, '2026-12-16') === true && E.ensureFollowStar(d2, p2, '2026-12-16') === false,
  'A: the permanent follow star is written once a day and never twice');
ok(E.dayFor(d2, p2, '2026-12-16').stars.filter(s => s.action === 'follow')[0].state === 'auto',
  'A: the follow star is given by FTM (auto), not declared by the member');
const d3 = fixture(); d3.people[0].rate = 2;
ok(E.dayFor(d3, d3.people[0], '2026-12-15').euros === 1.2, 'A: a member on their own rate is paid on that rate ' + E.dayFor(d3, d3.people[0], '2026-12-15').euros);
ok(E.handle('https://instagram.com/ftm.media/') === 'ftm.media' && E.handle('@ftm.media') === 'ftm.media' && E.handle('  ftm.media  ') === 'ftm.media',
  'A: a username is kept as the username, whether they paste a link, an @ or the name');
const dirty = E.clean({ stars: [{ email: ME, date: '2026-12-14', action: 'dance' }, { email: 'not an email', date: '2026-12-14', action: 'like' }, { email: ME, date: '2026-12-14', action: 'like', state: 'paid' }] });
ok(dirty.stars.length === 1 && dirty.stars[0].state === 'declared' && dirty.rate === 1,
  'A: anything unknown is dropped and an unknown state falls back to declared ' + JSON.stringify(dirty.stars));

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
  const TODAY = E.today();
  const load = () => E.clean(JSON.parse(STORE[E.FILE] || '{}'));

  STORE[E.FILE] = JSON.stringify({ rate: 1, actions: E.ACTION_KEYS.slice(), quiet: [], people: [], stars: [], payouts: [] });
  ok((await call('GET')).body.joined === false, 'B: someone who has not applied gets an empty page, not an error');
  let r = await call('POST', { action: 'join', name: 'FTM media', handles: { instagram: 'https://instagram.com/ftm.media/', nowhere: 'x' } });
  ok(r.body.joined === true && r.body.status === 'pending' && r.body.handles.instagram === 'ftm.media' && !r.body.handles.nowhere,
    'B: applying starts as pending, with the username cleaned and unknown networks dropped ' + JSON.stringify(r.body.handles));
  ok((await call('POST', { action: 'star', what: 'like' })).code === 403, 'B: nothing can be earned before FTM opens the place');
  r = await call('POST', { action: 'join', name: 'again' });
  ok(load().people.length === 1, 'B: applying twice does not make a second place');

  let d = load(); d.people[0].status = 'active'; d.people[0].following = ['instagram']; STORE[E.FILE] = JSON.stringify(d);
  r = await call('GET');
  ok(r.body.today.stars.filter(s => s.action === 'follow')[0].state === 'auto' && r.body.today.euros === 0.2,
    'B: the permanent follow star is there on the first read of the day, without tapping anything ' + JSON.stringify(r.body.today.euros));
  ok((await call('POST', { action: 'star', what: 'follow' })).body.error === 'FOLLOW_IS_CHECKED_BY_FTM', 'B: a member cannot claim the follow star');
  ok((await call('POST', { action: 'undo', what: 'follow' })).body.error === 'FOLLOW_IS_CHECKED_BY_FTM', 'B: a member cannot take the follow star off either');
  ok((await call('POST', { action: 'star', what: 'dance' })).body.error === 'ACTION_UNKNOWN', 'B: an action we do not pay for is refused');
  r = await call('POST', { action: 'star', what: 'like', network: 'instagram' });
  ok(r.body.today.euros === 0.4 && load().stars.filter(s => s.action === 'like')[0].state === 'declared',
    'B: a star the member says they earned counts for the day and is marked declared, never proved ' + r.body.today.euros);
  await call('POST', { action: 'star', what: 'like' });
  ok(load().stars.filter(s => s.action === 'like').length === 1, 'B: the same star cannot be taken twice in one day');
  r = await call('POST', { action: 'undo', what: 'like' });
  ok(r.body.today.euros === 0.2 && load().stars.filter(s => s.action === 'like').length === 0, 'B: a member can take back what they said today');
  d = load(); d.stars.push(E.cleanStar({ email: ME, date: '2026-12-01', action: 'like', state: 'declared' })); STORE[E.FILE] = JSON.stringify(d);
  await call('POST', { action: 'star', what: 'share' });
  ok(load().stars.filter(s => s.date === '2026-12-01' && s.action === 'like').length === 1 &&
     load().stars.filter(s => s.date === TODAY && s.action === 'share').length === 1,
    'B: a member only ever writes today, never an earlier day');
  d = load(); d.quiet = [TODAY]; STORE[E.FILE] = JSON.stringify(d);
  r = await call('POST', { action: 'star', what: 'comment' });
  ok(r.body.error === 'NOT_AVAILABLE_TODAY', 'B: on a day FTM published nothing there is nothing to like or comment on');
  r = await call('GET');
  ok(r.body.today.available.length === 1 && r.body.today.euros === 1, 'B: and that quiet day still pays the whole rate ' + r.body.today.euros);
  d = load(); d.quiet = []; d.people.push(E.clean({ people: [{ email: OTHER, status: 'active', following: ['facebook'], joined: '2026-12-01T00:00:00.000Z' }] }).people[0]); STORE[E.FILE] = JSON.stringify(d);
  CURRENT = OTHER;
  r = await call('POST', { action: 'star', what: 'like', email: ME, date: '2026-12-01' });
  ok(r.body.ok === true && load().stars.filter(s => s.email === ME && s.date === TODAY && s.action === 'like').length === 0,
    'B: a member cannot write a star onto another person, whatever they send');
  ok(JSON.stringify(r.body).indexOf(ME) === -1, 'B: and never sees another person in their own answer');
  CURRENT = ME;
  ok((await call('DELETE')).code === 405, 'B: nothing else is allowed through the door');

  // ---------- D: the staff side: approving, checking, paying ----------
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
  ok(L.ok && L.people.length === 2 && L.rate === 1 && L.networks.length === 6,
    'D: the console lists everyone on Earn daily with the rate and the networks ' + JSON.stringify({ n: L.people && L.people.length, rate: L.rate }));
  const mine = L.people.filter(p => p.email === ME)[0];
  ok(mine.earned === 4 && mine.paid === 1.5 && mine.owed === 2.5 && mine.days === 6 && mine.fullDays === 3,
    'D: each person shows earned, paid out, still owed and how many days ' + JSON.stringify({ e: mine.earned, p: mine.paid, o: mine.owed }));
  ok(L.declared.length && L.declared.every(s => s.state === 'declared') && L.declared[0].at >= L.declared[L.declared.length - 1].at,
    'D: everything a member only said they did is listed for a spot check, newest first ' + L.declared.length);
  let r2 = await sCall({ op: 'earn_reject', email: ME, date: '2026-12-14', what: 'share' });
  ok(r2.body.ok && r2.body.person.earned === 3.8, 'D: rejecting a star takes it off the day and off the money ' + (r2.body.person || {}).earned);
  r2 = await sCall({ op: 'earn_reject', email: ME, date: '2026-12-14', what: 'share', restore: 1 });
  ok(r2.body.person.earned === 4, 'D: and a reviewer can put it back ' + r2.body.person.earned);
  ok((await sCall({ op: 'earn_reject', email: ME, date: '2026-12-14', what: 'follow' })).body.ok === true,
    'D: FTM can take the follow star off when someone stops following');
  await sCall({ op: 'earn_reject', email: ME, date: '2026-12-14', what: 'follow', restore: 1 });
  ok((await sCall({ op: 'earn_reject', email: ME, date: '2026-12-14', what: 'dance' })).body.error === 'STAR_UNKNOWN', 'D: a star that is not there cannot be rejected');
  ok((await sCall({ op: 'earn_status', email: 'ghost@ftm.com', status: 'active' })).body.error === 'PERSON_UNKNOWN', 'D: an unknown person is refused');
  r2 = await sCall({ op: 'earn_status', email: ME, status: 'paused', rate: 2, following: ['instagram', 'youtube', 'nowhere'], note: 'on hold' });
  ok(r2.body.person.status === 'paused' && r2.body.person.rate === 2 && r2.body.person.following.join(',') === 'instagram,youtube' && r2.body.person.decidedBy === WHO.email,
    'D: FTM opens, holds and prices a place by hand, and records who decided it ' + JSON.stringify({ s: r2.body.person.status, r: r2.body.person.rate, f: r2.body.person.following }));
  ok(r2.body.person.earned === 8, 'D: a new rate is paid on every day that person worked ' + r2.body.person.earned);
  await sCall({ op: 'earn_status', email: ME, status: 'active', rate: 1 });
  r2 = await sCall({ op: 'earn_quiet', date: '2026-12-14' });
  ok(r2.body.quiet.indexOf('2026-12-14') !== -1, 'D: a day FTM published nothing can be marked');
  ok(((await sCall({ op: 'earn_person', email: ME })).body.person.earned) === 4, 'D: and that day still pays the whole rate ' + (await sCall({ op: 'earn_person', email: ME })).body.person.earned);
  r2 = await sCall({ op: 'earn_quiet', date: '2026-12-14' });
  ok(r2.body.quiet.indexOf('2026-12-14') === -1, 'D: and marked back as a posting day');
  ok((await sCall({ op: 'earn_quiet', date: 'whenever' })).body.error === 'DATE_UNKNOWN', 'D: a date we cannot read is refused');
  r2 = await sCall({ op: 'earn_person', email: ME });
  ok(r2.body.history.length === 6 && r2.body.history[0].date === E.today() || r2.body.history.length === 6,
    'D: one person opens on their whole history ' + r2.body.history.length);
  r2 = await sCall({ op: 'earn_pay', email: ME });
  ok(r2.body.person.paid === 4 && r2.body.person.owed === 0, 'D: paying what is owed clears it ' + JSON.stringify({ p: r2.body.person.paid, o: r2.body.person.owed }));
  ok((await sCall({ op: 'earn_pay', email: ME })).body.error === 'NOTHING_OWED', 'D: nothing is paid twice');
  r2 = await sCall({ op: 'earn_rate', rate: 1.5 });
  ok(r2.body.rate === 1.5 && (await sCall({ op: 'earn_list' })).body.rate === 1.5, 'D: the owner can change the rate for everyone ' + r2.body.rate);
  ok((await sCall({ op: 'earn_rate', rate: 0 })).body.error === 'RATE_UNKNOWN', 'D: a rate of nothing is refused');
  await sCall({ op: 'earn_rate', rate: 1 });
  const recs = Object.keys(STORE).filter(k => /^records\//.test(k)).map(k => JSON.parse(STORE[k])).reduce((a, x) => a.concat(x.items || []), []);
  ok(recs.some(x => x.what === 'Earn daily status') && recs.some(x => x.what === 'Earn daily paid') && recs.some(x => x.what === 'Earn daily rate for everyone'),
    'D: every decision about a place, a rate and a payment is in the permanent record ' + JSON.stringify(recs.map(x => x.what).filter(Boolean)));
  StaffLib._reset();
  const team = { members: [{ email: 'helper@ftmwealthnation.com', role: 'support', perms: [] }] };
  STORE['staff/team.json'] = JSON.stringify(team);
  WHO = { email: 'helper@ftmwealthnation.com', email_confirmed_at: '2026-01-01T00:00:00.000Z', id: 'u-helper' };
  ok((await sCall({ op: 'earn_list' })).body.ok === true, 'D: anyone on the team can look at the work and check it');
  ok((await sCall({ op: 'earn_reject', email: ME, date: '2026-12-14', what: 'like' })).body.ok === true, 'D: and reject a star they checked');
  ok((await sCall({ op: 'earn_pay', email: ME, euros: 50 })).code === 403 &&
     (await sCall({ op: 'earn_status', email: ME, status: 'active' })).code === 403 &&
     (await sCall({ op: 'earn_rate', rate: 99 })).code === 403,
    'D: but only the owners open a place, set a rate or pay money out');
  StaffLib._reset();

  // ---------- C: the page ----------
  const { chromium } = (() => { try { return require('playwright'); } catch (e) { return require('/opt/node-tools/node_modules/playwright'); } })();
  const FIX = { active: E.dashboard(doc, ME, NOW), pending: null, fresh: E.dashboard(doc, 'nobody@ftm.com', NOW) };
  const dp = fixture(); dp.people[0].status = 'pending'; FIX.pending = E.dashboard(dp, ME, NOW);
  let state = 'fresh';
  const b = await chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  for (const [label, vp] of [['laptop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }], ['small phone', { width: 360, height: 740 }]]) {
    const p = await b.newPage({ viewport: vp });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/(binance|coinbase|gold-api)/, r => r.abort());
    await p.route('**/i18n/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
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
    const fresh = await p.evaluate(() => {
      const v = document.getElementById('earnView');
      return { apply: !!v.querySelector('[data-ed="join"]'), name: !!v.querySelector('#edName'), handles: v.querySelectorAll('[data-handle]').length, how: v.querySelectorAll('.ed-how li').length, stars: v.querySelectorAll('.ed-star').length, txt: v.textContent };
    });
    ok(fresh.apply && fresh.name && fresh.handles === 6 && fresh.how === 4 && fresh.stars === 0,
      '[' + label + '] not applied yet: how it works, the name, a username box for each account, and one button to apply ' + JSON.stringify(fresh.handles));
    ok(/€1\.00/.test(fresh.txt) && !/\$/.test(fresh.txt.replace(/\$\{[^}]*\}/g, '')),
      '[' + label + '] the rate on the page is the rate the engine sends, in euros');

    state = 'pending'; await p.evaluate(() => FTM.renderEarn()); await p.waitForTimeout(500);
    const pend = await p.evaluate(() => { const v = document.getElementById('earnView'); return { apply: !!v.querySelector('[data-ed="join"]'), save: !!v.querySelector('[data-ed="handles"]'), stars: v.querySelectorAll('.ed-star').length, txt: v.textContent }; });
    ok(!pend.apply && pend.save && pend.stars === 0 && /application is with FTM/.test(pend.txt),
      '[' + label + '] waiting for FTM: the application is with us, the usernames can still be changed, nothing to earn yet');

    state = 'active'; await p.evaluate(() => FTM.renderEarn()); await p.waitForTimeout(500);
    const A = await p.evaluate(() => {
      const v = document.getElementById('earnView');
      const tiles = [...v.querySelectorAll('.ed-tot > div')].map(d => [d.querySelector('span').textContent, d.querySelector('b').textContent]);
      const stars = [...v.querySelectorAll('.ed-star')].map(s => ({ k: s.dataset.star, on: s.classList.contains('is-on'), off: s.classList.contains('is-off'), locked: s.disabled, sub: (s.querySelector('i') || {}).textContent || '' }));
      const rows = [...v.querySelectorAll('.ed-days tbody tr')].map(r => [...r.cells].map(c => c.textContent));
      return { tiles, stars, rows, txt: v.textContent, wide: document.documentElement.scrollWidth, win: innerWidth,
        out: [...v.querySelectorAll('.ed-tot > div, .ed-star, .ed-days, .ed-f input')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length };
    });
    const tile = n => (A.tiles.filter(t => t[0] === n)[0] || ['', ''])[1];
    ok(A.tiles.length === 6, '[' + label + '] the dashboard shows the whole business: ' + JSON.stringify(A.tiles.map(t => t[0])));
    ok(tile('Stars today') === '3 / 5' && num(tile('Earned today')) === 0.6 && num(tile('This month')) === 4 &&
       num(tile('Earned in total')) === 4 && num(tile('Paid out')) === 1.5 && num(tile('Waiting to be paid')) === 2.5,
      '[' + label + '] every figure on it is the engine figure ' + JSON.stringify(A.tiles));
    ok(A.tiles.every(t => /€/.test(t[1]) || /\//.test(t[1])), '[' + label + '] the money figures carry their currency ' + JSON.stringify(A.tiles.map(t => t[1])));
    ok(A.stars.length === 5 && A.stars.map(s => s.k).join(',') === 'follow,like,comment,share,repost',
      '[' + label + '] today shows one star for each action ' + JSON.stringify(A.stars.map(s => s.k)));
    const by = k => A.stars.filter(s => s.k === k)[0];
    ok(by('follow').on && by('follow').locked && /Given by FTM/.test(by('follow').sub),
      '[' + label + '] the follow star is permanent and given by FTM, never tapped ' + JSON.stringify(by('follow')));
    ok(by('comment').on && by('comment').locked && /Checked by FTM/.test(by('comment').sub),
      '[' + label + '] a star a machine really checked says so and cannot be changed by hand ' + JSON.stringify(by('comment')));
    ok(by('like').on && !by('like').locked && /take it back/.test(by('like').sub),
      '[' + label + '] a star the member said they earned counts, and can be taken back ' + JSON.stringify(by('like')));
    ok(!by('share').on && !by('share').locked && !by('repost').on, '[' + label + '] the stars still open are waiting to be tapped');
    ok(!/\bproof\b|\bproved\b|\bverified\b/i.test(A.txt), '[' + label + '] nothing on the page is called proof');
    ok(A.rows.length === 6 && A.rows[0][0] && A.rows[0][1] === '3 / 5' && num(A.rows[0][2]) === 0.6 && num(A.rows[2][2]) === 1,
      '[' + label + '] every day is listed with its stars and what it paid ' + JSON.stringify(A.rows));
    ok(A.wide <= A.win + 1 && A.out === 0, '[' + label + '] nothing runs out of the screen ' + JSON.stringify({ wide: A.wide, win: A.win, out: A.out }));
    ok(!errs.length, '[' + label + '] no script errors ' + errs.join(' | '));
    if (process.env.SHOT_DIR) await p.locator('#earnView').screenshot({ path: process.env.SHOT_DIR + '/earnday-' + label.replace(/ /g, '_') + '.png' }).catch(() => {});
    state = 'fresh';
    await p.close();
  }
  await b.close();
  console.log(fails ? fails + ' BROKEN' : 'ALL OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
