// Owner 16 December 2026: "known devices, new-device confirmation, 2FA at the dangerous moment." One place decides
// when FTM asks a person to prove again that it is them (api/_lib/step2.js): changing the wallet money is paid to,
// asking for a payout or a withdrawal, taking a trading account off FTM, and every staff action that changes who
// owns FTM, who works for FTM, what FTM pays, or writes to every member at once. A new device is remembered but not
// confirmed until the person types the code from the email or taps "Yes, it was me".
// Run: node .github/tests/step2-danger.js
const path = require('path'), fs = require('fs');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const R = path.join(__dirname, '../..');
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key-for-the-check-only';

const mailPath = require.resolve(path.join(R, 'api/_lib/mail.js'));
const sent = [];
require.cache[mailPath] = { id: mailPath, filename: mailPath, loaded: true, exports: { sendMail: async o => { sent.push(o); return { ok: true }; } } };
const Step2 = require(path.join(R, 'api/_lib/step2.js'));

let meta = { ftm_devices: [{ id: 'dev-one', name: 'Safari on iPhone', cf: true }, { id: 'dev-new', name: 'Chrome on Windows', cf: false }] };
const user = { id: 'u1', email: 'member@example.com' };
const admin = { auth: { admin: {
  getUserById: async () => ({ data: { user: { id: user.id, email: user.email, app_metadata: meta } } }),
  updateUserById: async (id, p) => { meta = p.app_metadata; }
} } };
const codeIn = html => (String(html).match(/>(\d{6})</) || [])[1];

(async () => {
  ok(Step2.deviceOk({}, 'anything'), 'the very first device of an account counts as confirmed');
  ok(Step2.deviceOk(meta, 'dev-one') === true, 'a device the person said yes to is confirmed');
  ok(Step2.deviceOk(meta, 'dev-new') === false, 'a device nobody confirmed is not');
  ok(Step2.deviceOk(meta, 'never-seen') === false, 'a device that is not on the account is not confirmed either');
  ok(Object.keys(Step2.DANGER).length >= 10 && Step2.DANGER.wallet_set && Step2.DANGER.board_save, 'every dangerous moment is named in one list');
  ok(Step2.hash('123456', 'wallet_set', 'u1') !== Step2.hash('123456', 'board_save', 'u1'), 'a code for one action can never let another one through');
  ok(Step2.hash('123456', 'wallet_set', 'u1') !== Step2.hash('123456', 'wallet_set', 'u2'), 'and never another person');
  ok(Step2.hash('123456', 'wallet_set', 'u1').length === 64 && !/123456/.test(Step2.hash('123456', 'wallet_set', 'u1')), 'the code itself is never stored, only a hash of it');

  const a = await Step2.guard(admin, user, { act: 'wallet_set', dev: 'dev-new' });
  ok(a.ok === false && a.error === 'CODE_SENT', 'asking to change the wallet without a code asks for one');
  ok(a.status === 403, 'it answers 403, so the website does not fetch a new token and ask for a second code');
  ok(sent.length === 1 && /confirmation code/i.test(sent[0].subject || ''), 'FTM emails the code');
  ok(/change the wallet your money is paid to/.test(sent[0].html || ''), 'the email says in plain words what it would let happen');
  ok(/Invest today, secure tomorrow/.test(sent[0].html || ''), 'and carries the FTM footer');
  const code = codeIn(sent[0].html);
  ok(/^\d{6}$/.test(code || ''), 'the code is six digits');
  ok(!(meta.ftm_step2 || {}).code && (meta.ftm_step2 || {}).h && String(meta.ftm_step2.h).indexOf(code) === -1, 'what is kept is the hash, not the code');

  const b = await Step2.guard(admin, user, { act: 'wallet_set', dev: 'dev-new', code: '000000' === code ? '111111' : '000000' });
  ok(b.ok === false && b.error === 'CODE_WRONG' && b.left === 4, 'a wrong code is refused and counts against the tries');
  const c = await Step2.guard(admin, user, { act: 'wallet_set', dev: 'dev-new', code: code });
  ok(c.ok === true, 'the right code lets the change through');
  ok(Step2.deviceOk(meta, 'dev-new') === true, 'and the device the person proved themselves on is confirmed from then on');
  const d = await Step2.guard(admin, user, { act: 'wallet_set', dev: 'dev-new' });
  ok(d.ok === true && d.proved === true, 'for the next few minutes the same change does not ask again');
  const e = await Step2.guard(admin, user, { act: 'board_save', dev: 'dev-new', code: code });
  ok(e.ok === false && e.error === 'CODE_SENT', 'the same code does not open a different dangerous action');

  sent.length = 0;
  await Step2.guard(admin, user, { act: 'payout', dev: 'dev-new' });
  const code2 = codeIn(sent[0].html);
  await Step2.guard(admin, user, { act: 'payout', dev: 'dev-new' });
  ok(sent.length === 1, 'asking twice within a minute does not send a second code');
  let last = null;
  for (let i = 0; i < 5; i++) last = await Step2.guard(admin, user, { act: 'payout', dev: 'dev-new', code: code2 === '999999' ? '888888' : '999999' });
  ok(last && last.error === 'CODE_DEAD', 'after five wrong tries the code dies and a new one has to be asked for');

  sent.length = 0;
  meta = { ftm_devices: [{ id: 'dev-one', cf: true }, { id: 'dev-new', name: 'Chrome on Windows', cf: false, h: Step2.hash('424242', 'device', 'u1'), exp: Date.now() + 864e5, tries: 0 }] };
  const f = await Step2.confirmDevice(admin, user, 'dev-new', '424241');
  ok(f.ok === false && f.error === 'CODE_WRONG', 'a wrong device code is refused');
  const g = await Step2.confirmDevice(admin, user, 'dev-new', '424242');
  ok(g.ok === true && Step2.deviceOk(meta, 'dev-new') === true, 'the code from the new-device email confirms the device');
  ok(!meta.ftm_devices.filter(x => x.id === 'dev-new')[0].h, 'and the code is thrown away once it is used');

  const aff = fs.readFileSync(path.join(R, 'api/v1/affiliate.js'), 'utf8');
  ok(/guard\('wallet_set'\)/.test(aff) && /guard\('payout'\)/.test(aff) && /guard\('withdraw_note'\)/.test(aff), 'the wallet, the payout wallet and a withdrawal all go through the check');
  const del = fs.readFileSync(path.join(R, 'api/v1/customer/accounts/[accountId].js'), 'utf8');
  ok(/act: 'account_disconnect'/.test(del), 'taking a trading account off FTM goes through it too');
  ok(/catch \(e\) \{ console\.error\('step2 disconnect/.test(del), 'an outage of our own never locks a customer out of their own account');
  const staff = fs.readFileSync(path.join(R, 'api/v1/staff.js'), 'utf8');
  ok(/const STEP2_OPS = \{/.test(staff), 'the console has one list of its dangerous actions');
  ['board_save', 'seats_save', 'team_add', 'team_remove', 'team_pay', 'fin_save', 'earn_rate', 'broadcast', 'letter_send'].forEach(o => ok(new RegExp(o + ':').test(staff.slice(staff.indexOf('const STEP2_OPS'), staff.indexOf('const STEP2_OPS') + 900)), 'the console asks for a code before ' + o));
  const la = fs.readFileSync(path.join(R, 'api/v1/login-alert.js'), 'utf8');
  ok(/cf: false, h: Step2\.hash\(dCode, 'device', user\.id\)/.test(la), 'a new device is remembered as not yet confirmed, with its own code');
  ok(/Yes, it was me/.test(la) && /\?yes=/.test(la), 'the email has a one-tap "Yes, it was me" as well as the code');
  ok(/This wasn\\'t me/.test(la), 'and still has "This wasn\'t me"');
  ok(/body\.op === 'confirm'/.test(la), 'the client area can confirm a device with the code');
  ok(/confirmed: d\.cf !== false/.test(la), 'the device list says which devices are confirmed');
  const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
  ok(/window\.FTM\.codeAsk=codeAsk; window\.FTM\.withCode=withCode/.test(html), 'the client area has one shared code box, so every place looks the same');
  ok(/data-dv-cf/.test(html), 'the device list can confirm this device');
  ok(/\.cd-in\{[^}]*letter-spacing/.test(html) && /\.cd-b\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(html), 'the box is laid out for a phone, with its two buttons on one line');
  const app = fs.readFileSync(path.join(R, 'ftm-app.js'), 'utf8');
  ok(/F2\.withCode\?F2\.withCode\(one\):one\(null\)/.test(app), 'removing an account asks for the code');
  ok(/note\(null\)\.then\(/.test(app) && /F\.needsCode&&F\.needsCode\(eN\)/.test(app) && /F\.withCode\(note\)/.test(app) && /step==='stop'/.test(app),
    'a withdrawal asks for the code before anything is sent, and only a code question stops it');
  const stf = fs.readFileSync(path.join(R, 'ftm-staff.js'), 'utf8');
  ok(/function codeBox\(msg\)/.test(stf) && /code!=='CODE_SENT'&&e\.code!=='CODE_WRONG'/.test(stf), 'the console asks for the code and sends the same request again');
  const js = JSON.parse(fs.readFileSync(path.join(R, 'i18n/_tools/source_strings_js.json'), 'utf8')).map(x => x[0]);
  ['Confirm it is you', 'FTM has emailed you a six-digit code. Type it to go on.', 'That code is wrong. Type it again.', 'Six-digit code', 'Confirm'].forEach(s => ok(js.indexOf(s) !== -1, 'the words "' + s + '" are translated for every language'));
  console.log(fails ? fails + ' BROKEN' : 'ALL OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('BROKEN ' + e.message); process.exit(1); });
