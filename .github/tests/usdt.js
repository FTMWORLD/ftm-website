// USDT (TRC-20) subscription payments straight to FTM's address (owner 8 Dec 2026): the customer never sees the address,
// the amount is unique per order, the blockchain is read by the site, and a paid order unlocks FTM MACHINE exactly like a Stripe checkout.
// Run: node .github/tests/usdt.js
const path = require('path'), Module = require('module'); let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
(async () => {
  process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
  delete process.env.STRIPE_SECRET_KEY; delete process.env.FTM_ENGINE_URL; delete process.env.TRONGRID_API_KEY;
  process.env.FTM_USDT_ADDRESS = 'TReXnVsGG2pThRz6f7QcwG1iJ3axcVe2qn';
  const files = {}, mails = [], users = [], profiles = {};
  const fake = { createClient: () => ({
    auth: { getUser: async t => ({ data: { user: t === 'tokC' ? { id: 'c', email: 'cust@x.com' } : null } }),
      admin: { listUsers: async () => ({ data: { users } }), updateUserById: async (id, o) => { const u = users.find(x => x.id === id); if (u) u.user_metadata = o.user_metadata; return {}; },
        createUser: async o => { const u = { id: 'u' + users.length, email: o.email, user_metadata: {} }; users.push(u); return { data: { user: u } }; },
        generateLink: async o => { let u = users.find(x => x.email === o.email); if (!u) { u = { id: 'u' + users.length, email: o.email, user_metadata: {} }; users.push(u); } return { data: { user: u, properties: { action_link: 'https://x/link' } } }; } } },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }), upsert: async r => { profiles[r.id] = r.products; return {}; } }),
    storage: { from: () => ({ download: async p => files[p] ? { data: { text: async () => files[p] } } : { error: { message: 'nf' } },
      upload: async (p, b) => { files[p] = b.toString(); return {}; } }) } }) };
  const orig = Module._load;
  Module._load = function (r, ...a) {
    if (r === '@supabase/supabase-js') return fake;
    if (r === 'qrcode') return { toString: async () => '<svg id="qr"></svg>' };
    const m = orig.apply(this, [r, ...a]);
    if (/passwordEmail/.test(r)) return Object.assign({}, m, { sendPasswordEmail: async (admin, email, o) => { mails.push({ email, o }); let u = users.find(x => x.email === email); if (!u) { u = { id: 'u' + users.length, email, user_metadata: {} }; users.push(u); } return { userId: u.id }; } });
    if (/stripe\/webhook/.test(r)) return Object.assign({}, m, { alertFtm: async (t, rows) => { mails.push({ alert: t, rows }); } });
    return m;
  };
  const U = require(path.join(__dirname, '../../api/_lib/usdt.js'));
  const H = require(path.join(__dirname, '../../api/v1/usdt.js'));
  const admin = fake.createClient();
  const call = (body, tok, method, query) => new Promise(res => { const r = { s: 0, setHeader() {}, status(c) { this.s = c; return this; }, json(j) { res([this.s, j]); } };
    H({ method: method || 'POST', headers: tok ? { authorization: 'Bearer ' + tok } : {}, body, query: query || {} }, r); });

  // the address
  ok(U.validAddress('TReXnVsGG2pThRz6f7QcwG1iJ3axcVe2qn') && !U.validAddress('TReXnVsGG2pThRz6f7QcwG1iJ3axcVe2qX') && !U.validAddress('0x1234'), 'only a real TRON address is accepted (checksum)');
  ok(U.sameAddr('TReXnVsGG2pThRz6f7QcwG1iJ3axcVe2qn', '41' + U.base58Hex('TReXnVsGG2pThRz6f7QcwG1iJ3axcVe2qn')), 'the same address in both spellings is recognised');
  ok(await U.address(admin) === 'TReXnVsGG2pThRz6f7QcwG1iJ3axcVe2qn', 'payments go to FTM’s own address');

  // the live rate
  const gf = global.fetch; let rateCalls = 0;
  global.fetch = async u => { if (/rates|frankfurter|exchangerate/i.test(u)) { rateCalls++; return { ok: true, json: async () => ({ rates: { USD: 1.08 } }) }; } return { ok: true, json: async () => ({ data: [] }) }; };
  const q = await U.quote(admin, 'annual', 'cust@x.com', null);
  ok(q.ok && q.eur === 499 && Math.abs(q.usdt - 499 * 1.08) < 0.02, 'the price follows the live USD rate (' + q.usdt + ' USDT for 499€)');

  // the order: unique amount, no address in the quote, a wallet link and a QR code
  let r = await call({ action: 'order', plan: 'annual', email: 'cust@x.com', name: 'Cust X' });
  ok(r[0] === 200 && r[1].ok && r[1].address === 'TReXnVsGG2pThRz6f7QcwG1iJ3axcVe2qn' && /^https:\/\/link\.trustwallet\.com\/send\?coin=195/.test(r[1].trust) && /<svg/.test(r[1].qr), 'the order gives a wallet link and a QR code, so nobody has to copy an address');
  const o1 = r[1].order;
  ok(+o1.usdt > q.usdt && +o1.usdt < q.usdt + 1, 'the amount is unique to this order (' + o1.usdt + '), so the payment can be matched');
  r = await call({ action: 'order', plan: 'annual', email: 'cust@x.com' });
  ok(r[1].reused && r[1].order.id === o1.id, 'asking again for the same plan reuses the open order instead of a second amount');
  r = await call({ action: 'order', plan: 'monthly', email: 'cust@x.com' });
  const o2 = r[1].order; ok(o2.usdt !== o1.usdt, 'a second open order never gets the same amount');
  r = await call({ action: 'order', plan: 'annual', email: 'nope@mailinator.com' });
  ok(r[0] === 400 && r[1].error === 'DISPOSABLE_EMAIL', 'a throwaway email cannot buy a subscription');
  r = await call({ action: 'order', plan: 'annual', email: 'not-an-email' });
  ok(r[0] === 400 && r[1].error === 'BAD_EMAIL', 'a wrong email is refused before any order exists');

  // the blockchain: a payment of the exact amount unlocks FTM MACHINE
  const TX = 'a'.repeat(64);
  global.fetch = async u => {
    if (/rates|frankfurter|exchangerate/i.test(u)) return { ok: true, json: async () => ({ rates: { USD: 1.08 } }) };
    if (/trc20/.test(u)) return { ok: true, json: async () => ({ data: [{ transaction_id: TX, type: 'Transfer', block_timestamp: Date.now(), from: 'TPay', to: 'TReXnVsGG2pThRz6f7QcwG1iJ3axcVe2qn', value: String(Math.round(+o1.usdt * 1e6)), token_info: { address: U.USDT_CONTRACT, decimals: 6 } }] }) };
    return { ok: true, json: async () => ({ data: [] }) };
  };
  r = await call(null, null, 'GET', { sweep: 1 });
  ok(r[0] === 200 && r[1].matched.indexOf(o1.id) > -1, 'the site sees the payment on the blockchain by itself');
  r = await call(null, null, 'GET', { id: o1.id });
  ok(r[1].order.status === 'paid' && r[1].granted, 'the order is paid and the account is unlocked without anyone pressing a button');
  ok(Object.values(profiles).some(p => p.indexOf('auto') > -1), 'FTM MACHINE (auto) is added to the customer’s products');
  ok(mails.some(m => m.email === 'cust@x.com'), 'the customer gets their login email');
  ok(mails.some(m => /USDT payment received/.test(m.alert || '')), 'FTM is told about the payment');
  const paid = await U.paidFor(admin, 'cust@x.com');
  ok(paid.products.indexOf('auto') > -1 && new Date(paid.period_end) > new Date(), 'the login and the billing page see the USDT subscription (' + paid.plan + ')');
  ok((await U.paymentsList(admin)).some(p => p.via === 'USDT' && p.amount === 499), 'the payment appears in the staff finance list');
  r = await call(null, null, 'GET', { sweep: 1 });
  ok(Object.values(profiles).length === 1 && !r[1].matched.length, 'the same payment is never counted twice');

  // an odd amount is never guessed: FTM is told, and the customer can paste the transaction themselves
  global.fetch = async u => {
    if (/rates|frankfurter|exchangerate/i.test(u)) return { ok: true, json: async () => ({ rates: { USD: 1.08 } }) };
    if (/trc20/.test(u)) return { ok: true, json: async () => ({ data: [{ transaction_id: 'b'.repeat(64), type: 'Transfer', block_timestamp: Date.now(), from: 'TPay', to: 'TReXnVsGG2pThRz6f7QcwG1iJ3axcVe2qn', value: String(Math.round(+o2.usdt * 1e6 / 2)), token_info: { address: U.USDT_CONTRACT, decimals: 6 } }] }) };
    return { ok: true, json: async () => ({ data: [] }) };
  };
  await call(null, null, 'GET', { sweep: 1 });
  r = await call(null, null, 'GET', { id: o2.id });
  ok(r[1].order.status === 'open' && mails.some(m => /USDT received without an order/i.test(m.alert || '')), 'a payment of a different amount is never given to the wrong order; FTM is told at once');
  r = await call({ action: 'claim', id: o2.id, tx: 'short' });
  ok(r[0] === 400 && r[1].error === 'TX', 'a transaction ID that is not one is refused');
  global.fetch = async u => {
    if (/rates|frankfurter|exchangerate/i.test(u)) return { ok: true, json: async () => ({ rates: { USD: 1.08 } }) };
    if (/\/events/.test(u)) return { ok: true, json: async () => ({ data: [{ event_name: 'Transfer', contract_address: U.USDT_CONTRACT, block_timestamp: Date.now(), result: { to: U.base58Hex('TReXnVsGG2pThRz6f7QcwG1iJ3axcVe2qn'), from: 'x', value: String(Math.round(+o2.usdt * 1e6 / 2)) } }] }) };
    return { ok: true, json: async () => ({ data: [] }) };
  };
  r = await call({ action: 'claim', id: o2.id, tx: 'c'.repeat(64) });
  ok(r[0] === 200 && r[1].order.status === 'partial' && +r[1].order.remaining > 0, 'the customer pastes their transaction ID and the part they sent is credited (' + r[1].order.remaining + ' USDT left)');
  global.fetch = async u => {
    if (/rates|frankfurter|exchangerate/i.test(u)) return { ok: true, json: async () => ({ rates: { USD: 1.08 } }) };
    if (/\/events/.test(u)) return { ok: true, json: async () => ({ data: [{ event_name: 'Transfer', contract_address: U.USDT_CONTRACT, block_timestamp: Date.now(), result: { to: U.base58Hex('TReXnVsGG2pThRz6f7QcwG1iJ3axcVe2qn'), from: 'x', value: String(Math.round(+o2.usdt * 1e6 / 2) + 10000) } }] }) };
    return { ok: true, json: async () => ({ data: [] }) };
  };
  r = await call({ action: 'claim', id: o2.id, tx: 'd'.repeat(64) });
  ok(r[0] === 200 && r[1].order.status === 'paid', 'the rest of the payment completes the order and unlocks the account');
  global.fetch = gf;

  // the homepage offers it without showing the address
  const fs = require('fs'), html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
  ok(/id="ppUsdt"/.test(html) && /Pay with USDT/.test(html), 'the plan pop-up offers "Pay with USDT" next to the card payment');
  ok(/id="usdtPay"/.test(html) && /Open my wallet app/.test(html), 'paying opens the wallet app, so the address is not on screen');
  ok(html.indexOf('TReXnVsGG2pThRz6f7QcwG1iJ3axcVe2qn') < 0, 'FTM’s address is never written into the website’s code');
  ok(/Payments in USDT are final/.test(html), 'the customer is told a USDT payment is final before they send it');

  // One question, one answer. The plan pop-up and the investment pop-up each used to fetch the coin list
  // themselves, so every visit asked the server twice which coins FTM takes, and if one of the two answers
  // failed the two pop-ups disagreed: Bitcoin offered in one and missing in the other. They share FTM.coins()
  // now, which asks once and hands the same answer to both.
  const asks = (html.match(/usdt\?coins=1/g) || []).length;
  ok(asks === 1, 'the page asks which coins FTM takes exactly once (found ' + asks + ')');
  const reads = (html.match(/FTM\.coins\(\)/g) || []).length;
  ok(reads === 2, 'both the plan and the investment pop-up read that one answer (found ' + reads + ')');

  console.log(fails ? 'FAILED: ' + fails : 'USDT OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('BROKEN', e); process.exit(1); });
