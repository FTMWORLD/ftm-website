// Birthday emails (owner 2 Dec 2026): members (birthday from the KYC page) and shareholders (FTM board) get one birthday
// email on the day (Berlin), in their language, with the FTM footer; never twice in a year; 29 Feb on 28 Feb in other years.
// The KYC page saves the birthday; the FTM board stores shareholders. Run: node .github/tests/birthdays.js [baseUrl]
const path = require('path'); let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const BASE = process.argv[2] || 'http://localhost:8765';
(async () => {
  const files = {};
  const admin = { storage: { from: () => ({ download: async p => files[p] ? { data: { text: async () => files[p] } } : { error: { message: 'nf' } }, upload: async (p, b) => { files[p] = b.toString(); return { error: null }; } }) } };
  const B = require(path.join(__dirname, '../../api/_lib/birthdays.js')), Board = require(path.join(__dirname, '../../api/_lib/board.js'));
  const conf = '2026-01-01T00:00:00Z';
  const users = [
    { id: 'a', email: 'ada@x.com', email_confirmed_at: conf, user_metadata: { birthday: '1990-12-24', full_name: 'Ada Obi' } },
    { id: 'b', email: 'ben@x.com', email_confirmed_at: conf, user_metadata: { birthday: '1985-07-01' } },
    { id: 'c', email: 'cy@x.com', user_metadata: { birthday: '1990-12-24' } },
    { id: 'd', email: 'leap@x.com', email_confirmed_at: conf, user_metadata: { birthday: '2000-02-29', name: 'Lea' } }
  ];
  const board = { people: [Board.clean({ name: 'Grace Board', email: 'grace@x.com', birthday: '1970-12-24', share: 30 }), Board.clean({ name: 'Ada Obi', email: 'ada@x.com', birthday: '1990-12-24' })] };
  const mails = []; const send = async m => { mails.push(m); };
  const at = d => Date.parse(d + 'T09:00:00Z');
  let r = await B.run(admin, { now: at('2026-12-24'), users, board, send });
  ok(r.sent === 2 && mails.some(m => m.to === 'ada@x.com') && mails.some(m => m.to === 'grace@x.com') && !mails.some(m => m.to === 'cy@x.com' || m.to === 'ben@x.com'), 'on 24 Dec the member and the shareholder born that day get one email each (unconfirmed emails and other days are skipped) ' + JSON.stringify(mails.map(m => m.to)));
  const m = mails.find(x => x.to === 'ada@x.com');
  ok(/Happy birthday, Ada!/.test(m.html) && /Happy birthday from FTM/.test(m.subject) && /Invest today, secure tomorrow\./.test(m.html) && /#0b1640/i.test(m.html) && /email-logo\.png/.test(m.html), 'the email greets by first name and ends with the FTM footer');
  r = await B.run(admin, { now: at('2026-12-24') + 3600e3, users, board, send });
  ok(r.sent === 0 && mails.length === 2, 'a second run on the same day sends nothing again');
  mails.length = 0; r = await B.run(admin, { now: at('2027-02-28'), users, board: { people: [] }, send });
  ok(r.sent === 1 && mails[0].to === 'leap@x.com', 'a 29 February birthday is greeted on 28 February in other years');
  mails.length = 0; r = await B.run(admin, { now: at('2027-12-24'), users, board, send });
  ok(r.sent === 2, 'next year they are greeted again');
  ok(B.isToday('--12-24', '2030-12-24') && !B.isToday('', '2030-12-24'), 'a birthday without a year works too');

  // KYC page: the birthday field is there and saved on the login
  const b = await pw.chromium.launch();
  for (const [n, vp] of [['laptop', { width: 1366, height: 850 }], ['phone', { width: 390, height: 844 }], ['small phone', { width: 360, height: 740 }]]) {
    const p = await b.newPage({ viewport: vp }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r2 => r2.abort()).catch(() => {});
    await p.goto(BASE + '/', { waitUntil: 'load' }); await p.waitForTimeout(600);
    const saved = await p.evaluate(async () => { const F = window.FTM; let got = null; F.auth = Object.assign(F.auth || {}, { getMeta: () => Promise.resolve({ birthday: '1991-03-05' }), saveMeta: d => { got = d; return Promise.resolve(true); } });
      const av = document.getElementById('appView'); if (av) av.hidden = false; document.querySelectorAll('#appView .app-view').forEach(x => { x.hidden = x.dataset.view !== 'kyc'; }); const bi = document.getElementById('kycBirthday'); await F.auth.getMeta().then(m => { bi.value = m.birthday; });
      const r = bi.getBoundingClientRect(); bi.value = '1992-04-06'; const bd = bi.value; F.auth.saveMeta({ birthday: bd });
      return { type: bi.type, label: document.querySelector('label[for="kycBirthday"]').textContent, got, inside: r.right <= innerWidth && r.width > 100 }; });
    ok(saved.type === 'date' && /Your birthday/.test(saved.label) && saved.got && saved.got.birthday === '1992-04-06' && saved.inside, n + ': the KYC page asks for the birthday (optional) and saves it on the login ' + JSON.stringify(saved));
    ok(!errs.length, n + ': no script errors ' + (errs[0] || '')); await p.close();
  }
  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'BIRTHDAYS OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
