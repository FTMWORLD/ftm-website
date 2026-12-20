// Owner 20 December 2026: "for the founding members ... make it that in the button nobody can fill more than 5,000
// because none of them have invested more than that. So that somebody doesn't go there and write 100,000 and it gets
// approved and almost all the shares are with the person."
// The founding members' tenth of the public shares is split by the amounts in these notes, so an invented figure would
// take the whole pot. The form holds the ceiling and says it (.github/tests/shares-popup.js); this checks the server,
// which is the one that cannot be talked round: 5,000 euros of VALUE, whichever currency the person chose.
// Run: node .github/tests/claim-cap.js
const path = require('path'), Module = require('module');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

(async () => {
  let doc = { holders: [], claims: [] };
  const board = { get: async () => JSON.parse(JSON.stringify(doc)), save: async (a, d) => { doc = d; return { ok: true }; } };
  const engine = { verifyCustomer: async () => ({ email: 'm@example.test', user_metadata: { full_name: 'A Member' } }) };
  const fx = { toEur: async (a, by) => { const R = { EUR: 1, USD: 1.1, GBP: 0.85, NGN: 1700 }; let t = 0;
    Object.keys(by).forEach(c => { t += (+by[c] || 0) / (R[c] || 1); }); return { amount: Math.round(t * 100) / 100, exact: true }; } };
  const fake = { createClient: () => ({}) };
  const orig = Module._load;
  Module._load = function (r, ...a) {
    if (r === '@supabase/supabase-js') return fake;
    if (/engineClient$/.test(r)) return engine;
    if (/_lib\/board$/.test(r)) return board;
    if (/_lib\/fx$/.test(r)) return fx;
    return orig.call(this, r, ...a);
  };
  process.env.SUPABASE_URL = 'https://x.test'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
  const handler = require(path.join(__dirname, '../../api/v1/customer/claim.js'));
  Module._load = orig;

  const send = async body => { let code = 0, out = null;
    const res = { setHeader() {}, status(c) { code = c; return this; }, json(j) { out = j; return this; } };
    await handler({ method: 'POST', body: body }, res);
    return { code, out }; };

  let r = await send({ lost: 100000, cur: 'EUR', when: '2023-04' });
  ok(r.code === 400 && r.out.error === 'TOO_MUCH', 'a note for 100,000 euros is refused, with its own reason (' + r.code + ' ' + r.out.error + ')');
  ok(!doc.claims.length, 'and nothing is written, so there is nothing for anybody to approve');

  r = await send({ lost: 5000, cur: 'EUR', when: '2023-04' });
  ok(r.code === 200 && r.out.ok && doc.claims.length === 1 && doc.claims[0].lost === 5000, 'exactly 5,000 euros is taken');

  doc = { holders: [], claims: [] };
  r = await send({ lost: 5000.01, cur: 'EUR', when: '2023-04' });
  ok(r.code === 400 && r.out.error === 'TOO_MUCH' && !doc.claims.length, 'a cent over the ceiling is refused too');

  // The ceiling is value, not digits: naira is neither blocked at 5,000 naira nor a way round the 5,000 euros.
  doc = { holders: [], claims: [] };
  r = await send({ lost: 8000000, cur: 'NGN', when: '2022-07' });
  ok(r.code === 200 && r.out.ok && doc.claims[0].cur === 'NGN', '8,000,000 naira, which is under 5,000 euros, is taken');
  doc = { holders: [], claims: [] };
  r = await send({ lost: 20000000, cur: 'NGN', when: '2022-07' });
  ok(r.code === 400 && r.out.error === 'TOO_MUCH' && !doc.claims.length, '20,000,000 naira, which is far over it, is refused');
  doc = { holders: [], claims: [] };
  r = await send({ lost: 9000, cur: 'USD', when: '2022-07' });
  ok(r.code === 400 && r.out.error === 'TOO_MUCH', '9,000 dollars is refused, although the digits are under 100,000');

  // A ceiling must never swallow the refusals that were already there.
  doc = { holders: [], claims: [] };
  r = await send({ lost: 0, cur: 'EUR', when: '2023-04' });
  ok(r.code === 400 && r.out.error === 'AMOUNT_NEEDED', 'an empty amount still says what is missing');
  r = await send({ lost: 100, cur: 'EUR', when: '' });
  ok(r.code === 400 && r.out.error === 'DATE_NEEDED', 'a missing month still says what is missing');
  doc = { holders: [{ email: 'm@example.test' }], claims: [] };
  r = await send({ lost: 100, cur: 'EUR', when: '2023-04' });
  ok(r.code === 400 && r.out.error === 'ALREADY_A_SHAREHOLDER', 'somebody who already holds shares is still told so');

  // Every reason the server can give has a sentence on the page (owner 17 December 2026).
  const fs = require('fs'), page = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
  ['TOO_MUCH', 'AMOUNT_NEEDED', 'DATE_NEEDED', 'ALREADY_A_SHAREHOLDER', 'ALREADY_DECIDED', 'UNAUTHENTICATED']
    .forEach(k => ok(new RegExp(k + ":'").test(page), 'the page has its own sentence for ' + k));

  console.log(fails ? fails + ' BROKEN' : 'CLAIM CAP OK');
  process.exit(fails ? 1 : 0);
})();
