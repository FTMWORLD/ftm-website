// Bitcoin payments (owner 13 December 2026: "We are accepting only USDT and Bitcoin", and "investment deposits can
// also be paid in crypto"). A subscription or an FTM Investment can be paid in Bitcoin straight to FTM's own address:
// the amount is unique per order, the site reads the Bitcoin chain itself, and a paid order unlocks the plan or
// records the deposit with the engine without anyone pressing a button. A mistyped address is caught before any money
// moves, and a payment that is not confirmed yet is never counted.
// Run: node .github/tests/crypto-bitcoin.js
const path = require('path'), Module = require('module'); let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const ADDR = '1PzMxgaWVKqwkTKP5PKKcEGbcfj1xmMBD2', SAT = 1e8;
(async () => {
  process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
  delete process.env.STRIPE_SECRET_KEY; delete process.env.FTM_ENGINE_URL; delete process.env.FTM_WEBSITE_API_TOKEN;
  const files = {}, mails = [], users = [], profiles = {};
  const fake = { createClient: () => ({
    auth: { getUser: async () => ({ data: { user: null } }),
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
    if (/passwordEmail/.test(r)) return Object.assign({}, m, { sendPasswordEmail: async (admin, email) => { mails.push({ email }); let u = users.find(x => x.email === email); if (!u) { u = { id: 'u' + users.length, email, user_metadata: {} }; users.push(u); } return { userId: u.id }; } });
    if (/stripe\/webhook/.test(r)) return Object.assign({}, m, { alertFtm: async (t, rows) => { mails.push({ alert: t, rows }); } });
    return m;
  };
  const B = require(path.join(__dirname, '../../api/_lib/btc.js'));
  const U = require(path.join(__dirname, '../../api/_lib/usdt.js'));
  const W = require(path.join(__dirname, '../../api/_lib/wallet.js'));
  const H = require(path.join(__dirname, '../../api/v1/usdt.js'));
  const admin = fake.createClient();
  const call = (body, tok, method, query) => new Promise(res => { const r = { s: 0, setHeader() {}, status(c) { this.s = c; return this; }, json(j) { res([this.s, j]); } };
    H({ method: method || 'POST', headers: tok ? { authorization: 'Bearer ' + tok } : {}, body, query: query || {} }, r); });

  // a mistyped address must never take a customer's money
  ok(B.validAddress(ADDR), 'FTM’s own Bitcoin address passes the checksum');
  ok(!B.validAddress(ADDR.slice(0, -1) + (ADDR.slice(-1) === '3' ? '4' : '3')), 'one wrong character in the address is refused');
  ok(B.validAddress('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq') && B.validAddress('bc1pmfr3p9j00pfxjh0zmgp99y8zftmd3s5pmedqhyptwy6lm87hf5sspknck9'),
    'bc1 addresses are accepted, Taproot ones too');
  ok(!B.validAddress('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdr') && !B.validAddress('0x742d35Cc6634C0532925a3b844Bc454e4438f44e') && !B.validAddress('TReXnVsGG2pThRz6f7QcwG1iJ3axcVe2qn'),
    'a bad checksum, an Ethereum address and a TRON address are all refused');
  ok(await U.address(admin, 'btc') === ADDR, 'Bitcoin payments go to FTM’s own address');

  // both coins are offered
  let r = await call(null, null, 'GET', { coins: 1 });
  const keys = (r[1].coins || []).map(c => c.coin).sort().join(',');
  ok(r[0] === 200 && keys === 'btc,usdt', 'the site offers USDT and Bitcoin, and nothing else (' + keys + ')');

  // the live Bitcoin rate decides the amount
  const gf = global.fetch;
  const RATE = 90000;
  global.fetch = async u => {
    if (/coingecko/.test(u)) return { ok: true, json: async () => ({ bitcoin: { eur: RATE } }) };
    if (/rates|frankfurter|exchangerate/i.test(u)) return { ok: true, json: async () => ({ rates: { USD: 1.08 } }) };
    return { ok: true, json: async () => ([]) };
  };
  const q = await U.quote(admin, 'annual', 'btc@x.com', null, 'btc');
  ok(q.ok && q.coin === 'btc' && Math.abs(q.amount - 499 / RATE) < 1e-6, 'the price follows the live Bitcoin rate (' + q.amount + ' BTC for 499€)');

  // the order: 8 decimals, its own amount, and a bitcoin: link the wallet app understands
  r = await call({ action: 'order', plan: 'annual', coin: 'btc', email: 'btc@x.com', name: 'Btc X' });
  const o1 = r[1].order;
  ok(r[0] === 200 && r[1].ok && r[1].address === ADDR && r[1].label === 'Bitcoin' && /^bitcoin:1PzMxga.*\?amount=/.test(r[1].trust) && /<svg/.test(r[1].qr),
    'paying opens the wallet app with the address and the amount already filled in');
  ok(o1.amount.split('.')[1].length === 8 && +o1.amount > q.amount && +o1.amount < q.amount + 1e-5,
    'the amount is unique to this order (' + o1.amount + ' BTC), so the payment can be matched');
  r = await call({ action: 'order', plan: 'monthly', coin: 'btc', email: 'btc@x.com' });
  ok(r[1].order.amount !== o1.amount, 'a second open Bitcoin order never gets the same amount');

  // an unconfirmed payment is never counted
  const TX = 'b'.repeat(64);
  const txFor = (amount, confirmed) => ({ txid: TX, status: { confirmed: confirmed, block_time: Math.floor(Date.now() / 1000) },
    vout: [{ scriptpubkey_address: ADDR, value: Math.round(amount * SAT) }] });
  global.fetch = async u => {
    if (/coingecko/.test(u)) return { ok: true, json: async () => ({ bitcoin: { eur: RATE } }) };
    if (/\/address\//.test(u)) return { ok: true, json: async () => ([txFor(+o1.amount, false)]) };
    return { ok: true, json: async () => ([]) };
  };
  await call(null, null, 'GET', { sweep: 1 });
  r = await call(null, null, 'GET', { id: o1.id });
  ok(r[1].order.status === 'open', 'a payment that is not confirmed yet does not unlock anything');

  // the confirmed payment unlocks FTM MACHINE by itself
  global.fetch = async u => {
    if (/coingecko/.test(u)) return { ok: true, json: async () => ({ bitcoin: { eur: RATE } }) };
    if (/\/address\//.test(u)) return { ok: true, json: async () => ([txFor(+o1.amount, true)]) };
    return { ok: true, json: async () => ([]) };
  };
  r = await call(null, null, 'GET', { sweep: 1 });
  ok(r[1].matched.indexOf(o1.id) > -1, 'the site sees the Bitcoin payment on the chain by itself');
  r = await call(null, null, 'GET', { id: o1.id });
  ok(r[1].order.status === 'paid' && r[1].granted, 'the order is paid and the account is unlocked without anyone pressing a button');
  ok(Object.values(profiles).some(p => (p || []).indexOf('auto') > -1), 'FTM MACHINE (auto) is added to the customer’s products');
  ok(mails.some(m => m.email === 'btc@x.com'), 'the customer gets their login email');
  ok(mails.some(m => /Bitcoin payment received/i.test(m.alert || '')), 'FTM is told the payment came in Bitcoin, not USDT');
  ok((await U.paymentsList(admin)).some(p => p.via === 'Bitcoin' && p.amount === 499), 'the payment appears in the staff finance list as Bitcoin');

  // an FTM Investment paid in Bitcoin
  r = await call({ action: 'invest', eur: 500, coin: 'btc', email: 'inv@x.com' });
  ok(r[0] === 400 && r[1].error === 'AMOUNT', 'less than the 1,000€ minimum is refused');
  r = await call({ action: 'invest', eur: 5000, coin: 'btc', email: 'inv@x.com', name: 'Inv X' });
  const oi = r[1].order;
  ok(r[0] === 200 && oi.kind === 'invest' && oi.eur === 5000 && Math.abs(+oi.amount - 5000 / RATE) < 1e-5,
    'an investment of 5,000€ is quoted in Bitcoin at the live rate (' + oi.amount + ' BTC)');
  const TX2 = 'c'.repeat(64);
  global.fetch = async u => {
    if (/coingecko/.test(u)) return { ok: true, json: async () => ({ bitcoin: { eur: RATE } }) };
    if (/\/address\//.test(u)) return { ok: true, json: async () => ([{ txid: TX2, status: { confirmed: true, block_time: Math.floor(Date.now() / 1000) }, vout: [{ scriptpubkey_address: ADDR, value: Math.round(+oi.amount * SAT) }] }]) };
    return { ok: true, json: async () => ([]) };
  };
  await call(null, null, 'GET', { sweep: 1 });
  r = await call(null, null, 'GET', { id: oi.id });
  ok(r[1].order.status === 'paid', 'the investment is paid once the Bitcoin lands');
  ok(mails.some(m => /Bitcoin investment received: 5000 EUR/i.test(m.alert || '')), 'FTM is told about the investment and its amount');
  ok(mails.some(m => m.email === 'inv@x.com'), 'an investor with no account yet is sent their login');
  const invUser = users.find(u => u.email === 'inv@x.com');
  ok(invUser && !profiles[invUser.id], 'an investment never unlocks a subscription plan by mistake');
  ok((await U.paymentsList(admin)).some(p => p.plan === 'Investment' && p.amount === 5000), 'the investment shows in the staff finance list');
  global.fetch = gf;

  // being paid out in Bitcoin
  ok(W.check('BTC', ADDR).ok && !W.check('BTC', '0x742d35Cc6634C0532925a3b844Bc454e4438f44e').ok, 'a member can be paid out to a Bitcoin address, and a wrong one is refused');
  ok(W.label({ network: 'BTC', address: ADDR }) === 'Bitcoin ' + ADDR, 'the payout wallet is named for the coin it pays');

  // the page itself
  const fs = require('fs'), html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
  ok(/id="ppBtc"/.test(html) && /Pay with Bitcoin/.test(html), 'the plan pop-up offers "Pay with Bitcoin" next to USDT and the card');
  ok(/id="investPay"/.test(html) && /id="ipBtc"/.test(html) && /id="ipCard"/.test(html), 'every "Invest now" button can pay by card, USDT or Bitcoin');
  ok(html.indexOf(ADDR) < 0, 'FTM’s Bitcoin address is never written into the website’s code');
  ok(/<option value="BTC">Bitcoin<\/option>/.test(html), 'Bitcoin is one of the payout networks a member can choose');

  console.log(fails ? 'FAILED: ' + fails : 'BITCOIN OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('BROKEN', e); process.exit(1); });
