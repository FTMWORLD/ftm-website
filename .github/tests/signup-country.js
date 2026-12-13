// Where every member is, for every member (owner 13 December 2026: "we only have a record of about 11 of 27
// people who joined ... find the rest 16"). Sign-up only started keeping the country on 11 December 2026, so
// everyone who joined before that is a blank in the staff console. verifyCustomer() is the single door every
// signed-in request goes through, whatever the account (customer, free, master preview, demo) and whatever
// the view, so the country is kept there: the next time an older member opens FTM, their blank fills itself.
// It is never allowed to overwrite anything: Know Your Customer and the member's own Community choice win
// (api/v1/staff.js ccWhere: kyc > community > signup).
// Run: node .github/tests/signup-country.js
const path = require('path');
const E = require(path.join(__dirname, '../../api/_lib/engineClient.js'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const saved = [];
const admin = { auth: { admin: { updateUserById: async (id, o) => { saved.push({ id, md: o.user_metadata }); return {}; } } } };
const req = (cc) => ({ headers: cc === null ? {} : { 'x-vercel-ip-country': cc } });
const user = (id, md) => ({ id, email: id + '@x.com', user_metadata: md || {} });

(async () => {
  // 1. a member we have no country for gets one from the request they are making right now
  E._forgetStamped(); saved.length = 0;
  const u1 = user('old1');
  ok(E.stampCountry(req('NG'), u1, admin) === true, 'a member with no country on file is given one');
  await new Promise(r => setTimeout(r, 10));
  ok(saved.length === 1 && saved[0].id === 'old1' && saved[0].md.ftm_cc === 'NG', 'it is written to the account (' + JSON.stringify(saved[0] && saved[0].md) + ')');
  ok(u1.user_metadata.ftm_cc === 'NG', 'the answer of this very request already carries it, so the console is right at once');

  // 2. it never overwrites a country we already have
  E._forgetStamped(); saved.length = 0;
  ok(E.stampCountry(req('DE'), user('has', { ftm_cc: 'GH' }), admin) === false, 'a member who already has a country is left alone');
  ok(saved.length === 0, 'nothing is written for them');

  // 3. nothing else on the account is lost
  E._forgetStamped(); saved.length = 0;
  E.stampCountry(req('GB'), user('src', { ftm_src: 'ig', greet_name: 'Ada' }), admin);
  await new Promise(r => setTimeout(r, 10));
  ok(saved.length === 1 && saved[0].md.ftm_src === 'ig' && saved[0].md.greet_name === 'Ada' && saved[0].md.ftm_cc === 'GB',
    'the rest of the account is kept (' + JSON.stringify(saved[0] && saved[0].md) + ')');

  // 4. one write per member per instance, however many requests they make
  E._forgetStamped(); saved.length = 0;
  const u4 = user('busy');
  E.stampCountry(req('KE'), u4, admin);
  for (let i = 0; i < 25; i++) E.stampCountry(req('KE'), user('busy'), admin);
  await new Promise(r => setTimeout(r, 10));
  ok(saved.length === 1, 'a member who clicks 26 times is written once (' + saved.length + ')');

  // 5. a request that tells us nothing is not allowed to invent a country
  for (const bad of [null, '', 'X', 'XX', 'ZZZ1', '12']) {
    E._forgetStamped(); saved.length = 0;
    const r = E.stampCountry(req(bad), user('u' + bad), admin);
    await new Promise(x => setTimeout(x, 5));
    ok(r === false && saved.length === 0, 'no country is invented from ' + JSON.stringify(bad));
  }
  // ZZ is a real-looking code we do accept; only XX (unknown, Vercel's own) is refused
  E._forgetStamped(); saved.length = 0;
  ok(E.stampCountry(req('ng'), user('low'), admin) === true, 'a lower-case code is accepted and tidied');
  await new Promise(r => setTimeout(r, 10));
  ok(saved[0] && saved[0].md.ftm_cc === 'NG', 'and stored upper case (' + (saved[0] && saved[0].md.ftm_cc) + ')');

  // 6. a failed write is never allowed to break the member's request, and is tried again next time
  E._forgetStamped(); saved.length = 0;
  const broken = { auth: { admin: { updateUserById: async () => { throw new Error('supabase down'); } } } };
  ok(E.stampCountry(req('NG'), user('down'), broken) === true, 'a write that fails does not throw at the member');
  await new Promise(r => setTimeout(r, 20));
  ok(E.stampCountry(req('NG'), user('down'), admin) === true, 'and is tried again on their next request');
  await new Promise(r => setTimeout(r, 10));
  ok(saved.length === 1 && saved[0].md.ftm_cc === 'NG', 'so the country does arrive in the end');

  // 7. a broken request object is survivable: a statistic never costs anyone their session
  E._forgetStamped();
  ok(E.stampCountry(null, user('n'), admin) === false, 'no request object: nothing happens, nothing throws');
  ok(E.stampCountry(req('NG'), null, admin) === false, 'no user: nothing happens, nothing throws');

  // 8. the staff console keeps its order: Know Your Customer, then Community, then this
  const staff = require('fs').readFileSync(path.join(__dirname, '../../api/v1/staff.js'), 'utf8');
  ok(/kycCc\[u\.id\] \? 'kyc' :/.test(staff) && /\? 'community' :/.test(staff) && /ftm_cc\) \? 'signup'/.test(staff),
    'the console still prefers Know Your Customer, then Community, over the country we kept here');

  // 9. and the door it is stamped at is the one every signed-in request uses
  const eng = require('fs').readFileSync(path.join(__dirname, '../../api/_lib/engineClient.js'), 'utf8');
  ok(/stampCountry\(req, data\.user\);/.test(eng), 'every verified request passes through the stamp, so every account type is covered');

  console.log(fails ? 'FAILED: ' + fails : 'SIGNUP COUNTRY OK');
  process.exit(fails ? 1 : 0);
})();
