// Nobody goes a week without hearing from FTM (owner 20 December 2026: "every single email that has signed up or
// logged in FTM, we should always find a way to reach them minimum every week. Okay, something somehow should cause
// an email to happen to them"), and nobody hears twice.
// A member with accounts of their own is reached by the week result (results.js). A member with no account of their
// own gets no result email - there are no figures of theirs to send - so this sweep writes to them instead, once,
// with FTM MACHINE's own week. It reads the week result's own list first, so the two never both write in one week.
// And the moment shares in FTM are registered in someone's name, that person is congratulated by email
// ("they don't get any email, any congratulatory email. This is very bad, very very bad").
// Run: node .github/tests/reach-weekly.js
const path = require('path'), Module = require('module');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

(async () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'k'; process.env.SUPABASE_URL = 'https://x.supabase.co';
  delete process.env.ANTHROPIC_API_KEY;
  const now = new Date().toISOString(), files = {};
  const users = { a1: { id: 'a1', email: 'has.account@example.test', created_at: now },
    b1: { id: 'b1', email: 'no.account@example.test', created_at: now },
    c1: { id: 'c1', email: 'second@example.test', created_at: now, user_metadata: { full_name: 'A Member' } },
    x1: { id: 'x1', created_at: now } };
  const fake = { createClient: () => ({
    auth: { admin: { listUsers: async () => ({ data: { users: Object.values(users) } }), getUserById: async id => ({ data: { user: users[id] || null } }), updateUserById: async () => ({ data: {} }) } },
    storage: { getBucket: async () => ({ error: null }), createBucket: async () => ({}),
      from: () => ({ download: async p => files[p] ? { data: { text: async () => files[p] } } : { error: { message: 'nf' } },
        upload: async (p, b) => { files[p] = b.toString(); return { error: null }; }, remove: async () => ({}), list: async () => ({ data: [] }) }) } }) };
  const engine = { callEngine: async () => ({ ok: false, status: 404, body: {} }) };
  const orig = Module._load;
  Module._load = function (r, ...a) {
    if (r === '@supabase/supabase-js') return fake;
    if (r === 'web-push') return { setVapidDetails() {}, sendNotification: async () => ({}) };
    if (/engineClient$/.test(r)) return engine;
    return orig.call(this, r, ...a);
  };
  const mails = [];
  const Mail = require(path.join(__dirname, '../../api/_lib/mail.js'));
  Mail.sendMail = async m => { mails.push(m); return 'test'; };
  const Reach = require(path.join(__dirname, '../../api/_lib/reach.js'));
  const Share = require(path.join(__dirname, '../../api/_lib/shareMail.js'));
  const admin = fake.createClient();

  // The week the sweep works on is the Saturday that closed it, and on a Saturday the week being emailed today is left alone.
  const kSun = Reach.weekKey(Date.UTC(2026, 11, 20, 10, 0));   // Sunday 20 December
  const kSat = Reach.weekKey(Date.UTC(2026, 11, 19, 10, 0));   // Saturday 19 December
  ok(kSun === 'week-2026-12-19', 'the sweep reports the week that closed on Saturday (' + kSun + ')');
  ok(kSat === 'week-2026-12-12', 'run on a Saturday it leaves today\u2019s own result emails alone (' + kSat + ')');

  const KEY = 'week-2026-12-19';
  files['results/own-' + KEY + '.json'] = JSON.stringify({ done: ['a1'], finished: true, sent: 1 });
  files['posts.json'] = JSON.stringify({ posts: [{ res: KEY, t: now, card: { pct: 7.76, n: 3 } }] });

  const r1 = await Reach.run(admin, { key: KEY });
  const to = mails.map(m => m.to);
  ok(!to.includes('has.account@example.test'), 'a member the week result already reached is not written to again');
  ok(to.includes('no.account@example.test') && to.includes('second@example.test'), 'a member with no account of their own is reached (' + to.join(', ') + ')');
  ok(mails.length === 2, 'and only those two, never a member without an email address (' + mails.length + ')');
  ok(r1.sent === 2 && r1.total === 2 && r1.already === 1, 'the run says what it did (' + r1.sent + ' sent, ' + r1.already + ' already reached)');
  const one = mails[0] || {};
  ok(/\+7\.76%/.test(one.html || ''), 'the email carries FTM MACHINE\u2019s real week figure');
  ok(/ftmwealthnation\.com/.test(one.html || '') && /client area/i.test(one.html || ''), 'and a way into the client area');
  ok(/Invest today, secure tomorrow/i.test(one.html || ''), 'with the FTM footer every FTM email carries');
  ok(!/\bfree\b/i.test(one.html || ''), 'and it never says "free"');

  mails.length = 0;
  const r2 = await Reach.run(admin, { key: KEY });
  ok(mails.length === 0 && r2.sent === 0, 'running again the same week writes to nobody twice (' + mails.length + ')');

  // A new week: everybody the result did not reach hears again.
  files['results/own-week-2026-12-26.json'] = JSON.stringify({ done: ['a1'], finished: true });
  mails.length = 0;
  await Reach.run(admin, { key: 'week-2026-12-26' });
  ok(mails.length === 2, 'the next week they hear from FTM again (' + mails.length + ')');

  // Shares registered in someone's name: an email goes out at that moment.
  mails.length = 0;
  await Share.registered({ email: 'founder@example.test', name: 'A Member', group: 'early', lost: 1500, lostCur: 'EUR', since: 'March 2024', serial: 'F-0007' });
  const f = mails[0] || {};
  ok(mails.length === 1 && f.to === 'founder@example.test', 'a founding member is congratulated the moment their place is registered');
  ok(/founding member/i.test(f.subject || '') && /Congratulations/i.test(f.html || ''), 'the email says what it is (' + (f.subject || '') + ')');
  ok(/1,500 EUR/.test(f.html || '') && /March 2024/.test(f.html || '') && /F-0007/.test(f.html || ''), 'and what is registered in their name');
  ok(/open=shares/.test(f.html || ''), 'with a button that opens their FTM shares');
  ok(/Invest today, secure tomorrow/i.test(f.html || ''), 'and the FTM footer');

  mails.length = 0;
  await Share.registered({ email: 'holder@example.test', name: 'A Member', group: 'public', share: 5, since: 'September 2026' });
  const h = mails[0] || {};
  ok(mails.length === 1 && /shares in FTM are registered/i.test(h.subject || ''), 'a shareholder is told too (' + (h.subject || '') + ')');
  ok(/5% of FTM/.test(h.html || ''), 'with the share that is registered');

  Module._load = orig;
  console.log(fails ? 'FAILED: ' + fails : 'REACH WEEKLY OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
