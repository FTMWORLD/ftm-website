// Owner 20 December 2026: "For ftm prop ... we need to have more than the subscription Stripe payments link ...
// so we need to have payment processes of Stripe, local transfers, and crypto. Very important, USDT and Bitcoin.
// So set up all those panels and let the customer choose when they are signing off a prop account."
// A payment route that leaves a member on a screen saying nothing is a lost account, so each way to pay ends on a
// panel that tells them exactly what to do: the card leaves for Stripe, the transfer shows the account and the
// reference to write on it, and the crypto order shows the address, the exact amount and the one network.
// FTM never says it has money it has not seen: a transfer is recorded as 'await' until staff confirm it, while a
// crypto payment confirms itself on the chain.
// Run: node .github/tests/prop-pay.js [baseUrl]
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const fs = require('fs'), path = require('path'), Module = require('module');
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const idx = fs.readFileSync(__dirname + '/../../index.html', 'utf8');
const staffJs = fs.readFileSync(__dirname + '/../../ftm-staff.js', 'utf8');
const staffApi = fs.readFileSync(__dirname + '/../../api/v1/staff.js', 'utf8');

/* The bank details FTM takes a transfer into are personal banking data: they live in the private document only,
   filled in by an owner, and never in the repository. */
const propLib = fs.readFileSync(__dirname + '/../../api/_lib/prop.js', 'utf8');
ok(/BANK = \(\) => \(\{ eur: \{ holder: '', iban: '', bic: '', bank: '', note: '' \}/.test(propLib),
  'the code ships the transfer accounts empty, so no bank details are in the repository');
ok(/function bankReady\(r\) \{ return !!\(r && r\.holder && \(r\.iban \|\| r\.account\)\); \}/.test(propLib),
  'an account only counts as ready when it has a holder and a number');
ok(/op === 'prop_bank' && !can\('finance'\)/.test(staffApi), 'only finance may change where FTM takes a transfer');
ok(/prop_bank: 'fin_save'/.test(staffApi), 'changing it asks for the six-digit code');
ok(/changed\(admin, by, 'prop_bank'/.test(staffApi), 'the change is in the permanent record, with what was there before');
ok(/tail = v => v \? '\\u2026' \+ String\(v\)\.replace\(\/\\s\/g, ''\)\.slice\(-4\)/.test(staffApi),
  'the record keeps only the last four digits, never the whole account number');
ok(/'bkEurIban'/.test(staffJs) && /'bkNgnAcct'/.test(staffJs) && /op:'prop_bank'/.test(staffJs), 'the console carries the euro and naira forms');
ok(/data-propset="confirmed"/.test(staffJs) && /data-propset="refused"/.test(staffJs), 'staff can confirm or refuse a transfer that arrived');

(async () => {
  /* ---------- the server: what a transfer actually records ---------- */
  {
    const store = {};
    const push = { read: async (a, p, f) => (store[p] === undefined ? f : JSON.parse(JSON.stringify(store[p]))), write: async (a, p, v) => { store[p] = JSON.parse(JSON.stringify(v)); return { ok: true }; } };
    const engine = { verifyCustomer: async () => ({ email: 'm@example.test', user_metadata: { full_name: 'A Member' } }) };
    const mails = [];
    const mail = { sendMail: async m => { mails.push(m); return 'test'; } };
    const orig = Module._load;
    Module._load = function (r, ...a) {
      if (r === '@supabase/supabase-js') return { createClient: () => ({}) };
      if (/engineClient$/.test(r)) return engine;
      if (/(^|\/)push$/.test(r)) return push;
      if (/(^|\/)mail$/.test(r)) return mail;
      if (/(^|\/)record$/.test(r)) return { add: async () => ({}) };
      return orig.call(this, r, ...a);
    };
    process.env.SUPABASE_URL = 'https://x.test'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    const handler = require(path.join(__dirname, '../../api/v1/customer/prop-order.js'));
    const Prop = require(path.join(__dirname, '../../api/_lib/prop.js'));

    const send = async body => { let code = 0, out = null;
      const res = { setHeader() {}, status(c) { code = c; return this; }, json(j) { out = j; return this; } };
      await handler({ method: 'POST', headers: { authorization: 'Bearer t' }, body }, res);
      return { code, out }; };
    const rows = async () => (await Prop.get({})).orders || [];

    let r = await send({ action: 'transfer', size: '100', style: 'bal', name: 'A', region: 'eur' });
    ok(r.code === 400 && r.out.error === 'NAME_NEEDED', 'a transfer with no name is refused: FTM cannot match the money to a member (' + r.code + ' ' + r.out.error + ')');
    ok(!(await rows()).length, 'and nothing is recorded');

    r = await send({ action: 'transfer', size: '999', style: 'bal', name: 'A Member', region: 'eur' });
    ok(r.code === 400 && r.out.error === 'SIZE_UNKNOWN', 'an account size FTM does not sell is refused');

    r = await send({ action: 'transfer', size: '100', style: 'grow', name: 'A Member', region: 'ngn' });
    let L = await rows();
    ok(r.code === 200 && r.out.ok && L.length === 1, 'a transfer records exactly one order');
    ok(L[0].paid === 'await' && L[0].via === 'transfer', 'it is recorded as money FTM is waiting for, not money it has (' + L[0].paid + '/' + L[0].via + ')');
    ok(L[0].payer === 'A Member' && L[0].country === 'NG' && L[0].fee === 1000, 'the sender, the country and the fee are on the row');
    ok(r.out.order === L[0].id, 'the reference the member writes on the transfer is the order itself');
    ok(r.out.bank === null, 'while no account is filled in, the panel is told so instead of showing a blank account');
    ok(mails.length === 1 && /transfer/i.test(JSON.stringify(mails[0])), 'FTM staff are told a transfer is coming');

    r = await send({ action: 'transfer', size: '100', style: 'grow', name: 'A Member', region: 'ngn' });
    L = await rows();
    ok(r.code === 200 && L.length === 1 && r.out.already, 'coming back to the panel returns the same order, never a second one');

    const doc = await Prop.get({});
    doc.bank = { eur: { holder: 'FTM', iban: 'MT00TEST0000000000000000', bic: 'TESTMTMT', bank: 'Test Bank', note: '' }, ngn: { holder: '', account: '', bank: '', note: '' } };
    await Prop.save({}, doc, 'test');
    r = await send({ action: 'transfer', size: '200', style: 'bal', name: 'A Member', region: 'eur' });
    ok(r.code === 200 && r.out.bank && r.out.bank.iban === 'MT00TEST0000000000000000', 'once an owner fills the euro account in, the panel is given it');
    ok((await rows()).filter(x => x.paid === 'await').length === 2, 'the naira order and the euro order stand side by side');
    Module._load = orig;
  }

  /* ---------- the server: a crypto prop order and what confirming it writes ---------- */
  {
    const store = {};
    const push = { read: async (a, p, f) => (store[p] === undefined ? f : JSON.parse(JSON.stringify(store[p]))), write: async (a, p, v) => { store[p] = JSON.parse(JSON.stringify(v)); return { ok: true }; } };
    const orig = Module._load;
    Module._load = function (r, ...a) {
      if (/(^|\/)push$/.test(r)) return push;
      if (/stripe\/webhook/.test(r)) return { alertFtm: async () => ({}) };
      return orig.call(this, r, ...a);
    };
    const cmails = [];
    /* Each block keeps its own store, so the libraries are loaded afresh against this one. */
    Object.keys(require.cache).filter(k => /api\/(_lib|v1)\//.test(k)).forEach(k => { delete require.cache[k]; });
    const realFetch = global.fetch;
    /* The rate sources are real services; the test answers them itself so it never leaves the machine. */
    global.fetch = async u => ({ json: async () => (/coingecko/.test(String(u)) ? { bitcoin: { eur: 90000 } } : { rates: { EUR: 0.92 } }) });
    const U = require(path.join(__dirname, '../../api/_lib/usdt.js'));
    const Prop = require(path.join(__dirname, '../../api/_lib/prop.js'));
    Module._load = orig;
    /* The mailer and the record are reached when the grant runs, so they are swapped on the loaded modules. */
    require(path.join(__dirname, '../../api/_lib/mail.js')).sendMail = async m => { cmails.push(m); return 'test'; };
    require(path.join(__dirname, '../../api/_lib/record.js')).add = async () => 1;

    let o = await U.createPropOrder({}, { email: 'm@example.test', size: '999', style: 'bal', coin: 'usdt', name: 'A Member' });
    ok(!o.ok && o.error === 'SIZE', 'crypto refuses an account size FTM does not sell');

    o = await U.createPropOrder({}, { email: 'm@example.test', size: '100', style: 'grow', coin: 'usdt', name: 'A Member' });
    ok(o.ok && o.address && +o.order.amount > 0, 'a crypto order comes back with an address and an exact amount');
    ok(o.order.kind === 'prop' && o.order.prop.size === '100' && o.order.prop.style === 'grow', 'it is a prop order, carrying the size and the style');
    ok(o.order.eur === 1000 && o.order.name === 'FTM prop account', 'it is priced and named as a prop account, not as a plan');
    const again = await U.createPropOrder({}, { email: 'm@example.test', size: '100', style: 'grow', coin: 'usdt', name: 'A Member' });
    ok(again.ok && again.reused && again.order.id === o.order.id, 'asking twice in the same hour reuses the order, so one payment is expected, not two');

    const btc = await U.createPropOrder({}, { email: 'm@example.test', size: '200', style: 'bal', coin: 'btc', name: 'A Member' });
    ok(btc.ok && btc.coin.key === 'btc' && btc.order.eur === 2000, 'Bitcoin is a way to pay for a prop account too');

    const paid = Object.assign({}, o.order, { email: 'm@example.test', coin: 'usdt', received: o.order.amount, paidAt: new Date().toISOString(), name: 'A Member' });
    const g1 = await U.grant({}, paid);
    let L = (await Prop.get({})).orders || [];
    ok(g1.granted && L.length === 1 && L[0].paid === 'confirmed', 'a confirmed crypto payment writes a paid prop order by itself, with nobody to press anything');
    ok(L[0].via === 'usdt' && L[0].ref === 'crypto_' + o.order.id, 'the row says how it was paid and which payment it came from');
    /* 31 December 2026: a member paid in USDT and heard nothing. The crypto route now emails like the card route. */
    const toM = cmails.filter(m => m.to === 'm@example.test');
    ok(toM.length === 1 && /100,000 account is on the way/.test(toM[0].subject) && /Open my prop page/.test(toM[0].html),
      'the member is emailed the moment the chain confirms: the account is on the way, with a button to their prop page');
    ok(g1.email === 'sent', 'and the grant records that the email went');
    await U.grant({}, paid);
    L = (await Prop.get({})).orders || [];
    ok(L.length === 1, 'a second sweep of the same payment never buys a second account');

    global.fetch = realFetch;
  }

  /* ---------- the member's three panels ---------- */
  const b = await pw.chromium.launch();
  const page = async (w, h, o) => {
    const c = await b.newContext({ viewport: { width: w, height: h } });
    const p = await c.newPage();
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()).catch(() => {});
    await p.route('**/api/v1/shares*', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, holder: null }) }));
    await p.route('**/api/v1/affiliate*', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, stats: { payable: 0, currency: 'EUR' } }) }));
    await p.route('**/api/v1/customer/prop-order*', r => {
      const req = r.request();
      if (req.method() !== 'POST') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, bank: {}, orders: [], requests: [] }) });
      const body = JSON.parse(req.postData() || '{}');
      if (body.action !== 'transfer') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, orders: [], requests: [] }) });
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, order: 'ref12345', region: body.region,
        bank: body.region === 'ngn' ? { holder: 'FTM Prop', account: '0123456789', bank: 'Test Bank', note: '' } : { holder: 'FTM Prop', iban: 'MT00TEST', bic: 'TESTMTMT', bank: 'Test Bank', note: '' },
        orders: [{ id: 'ref12345', size: body.size, style: body.style, paid: 'await', via: 'transfer', payer: body.name, country: body.region === 'ngn' ? 'NG' : '', at: new Date().toISOString() }], requests: [] }) });
    });
    await p.route('**/api/v1/usdt*', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, label: 'USDT', network: 'TRON (TRC-20)', address: 'TTESTADDRESS0000000000000000000000', coin: 'usdt',
      order: { id: 'c1', amount: '1086.31', kind: 'prop', prop: { size: '100', style: 'bal' } } }) }));
    await p.goto(BASE + '/?app=1', { waitUntil: 'load' });
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      const F = window.FTM;
      F.auth = Object.assign(F.auth || {}, { ready: () => true, getAccessToken: () => Promise.resolve('tok'), signOut: () => Promise.resolve() });
      F.session = { email: 'm@example.test', name: '', products: ['auto'] };
      F.fetchInvestments = () => Promise.resolve([]);
      document.getElementById('appView').classList.remove('free');
    });
    await p.evaluate(() => FTM.loadLive().then(() => FTM.openArea('auto'))).catch(() => {});
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const a = document.getElementById('appView'); a.hidden = false; a.style.display = ''; });
    await p.evaluate(() => { const n = document.querySelector('.app-nav-item[data-view="prop"]'); if (n) { n.scrollIntoView(); n.click(); } });
    await p.waitForTimeout(900);
    void o;
    return { c, p };
  };
  const look = p => p.evaluate(() => {
    const V = document.getElementById('propView'), W = document.documentElement.clientWidth;
    return { txt: V.textContent || '',
      vias: [...V.querySelectorAll('[data-via]')].map(x => (x.querySelector('b') || {}).textContent),
      on: ([...V.querySelectorAll('[data-via].is-on')][0] || {}).dataset,
      region: !!V.querySelector('#prRegion'), coins: [...V.querySelectorAll('[data-coin]')].map(x => x.textContent),
      name: !!V.querySelector('#prName'), rows: [...V.querySelectorAll('.pr-brow')].map(x => x.textContent),
      copy: [...V.querySelectorAll('[data-copy]')].map(x => x.getAttribute('data-copy')),
      msg: ((document.getElementById('prMsg') || {}).textContent) || '',
      over: [...V.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1); }).map(e => e.className).slice(0, 4) };
  });

  { const { c, p } = await page(390, 844);
    let v = await look(p);
    ok(v.vias.length === 3, 'the member is offered three ways to pay (' + v.vias.join(' | ') + ')');
    ok(/Card/.test(v.vias[0]) && /transfer/i.test(v.vias[1]) && /Crypto/i.test(v.vias[2]), 'card, bank transfer and crypto');
    ok(v.on && v.on.via === 'card', 'the card is chosen to begin with, so the quickest way is one tap');
    ok(v.name, 'the form takes the name the account is opened in');

    await p.click('[data-via="transfer"]'); await p.waitForTimeout(300);
    v = await look(p);
    ok(v.region, 'choosing a transfer asks which account the money goes to');
    ok(/Nigeria/.test(v.txt) && /Euro account/.test(v.txt), 'the euro account and the naira account are both there');

    await p.click('[data-via="crypto"]'); await p.waitForTimeout(300);
    v = await look(p);
    ok(v.coins.length === 2 && /USDT/.test(v.coins[0]) && /Bitcoin/.test(v.coins[1]), 'crypto offers USDT and Bitcoin (' + v.coins.join(',') + ')');

    await p.fill('#prName', ' ');
    await p.click('#prTake'); await p.waitForTimeout(400);
    v = await look(p);
    ok(/name/i.test(v.msg), 'taking the account with no name says what is missing, instead of failing quietly (' + v.msg + ')');
    await c.close(); }

  { const { c, p } = await page(390, 844);
    await p.click('[data-size="100"]'); await p.waitForTimeout(200);
    await p.click('[data-via="transfer"]'); await p.waitForTimeout(200);
    await p.fill('#prName', 'A Member');
    await p.selectOption('#prRegion', 'ngn'); await p.waitForTimeout(200);
    await p.click('#prTake'); await p.waitForTimeout(900);
    const v = await look(p);
    ok(/Send your transfer/.test(v.txt), 'the transfer panel opens with what to do');
    ok(v.rows.join(' ').indexOf('0123456789') !== -1 && /Test Bank/.test(v.txt), 'the naira account FTM gave is shown');
    ok(v.rows.join(' ').indexOf('ref12345') !== -1 && /reference/i.test(v.txt), 'the reference to write on the transfer is shown and explained');
    ok(v.copy.indexOf('ref12345') !== -1, 'the reference can be copied with one tap');
    ok(/1,000|1 000|1\.000/.test(v.rows.join(' ')), 'the amount to send is the price of the account chosen (' + v.rows.join(' | ') + ')');
    ok(/A Member/.test(v.txt), 'and the name the money will come from, so staff can match it');
    ok(!v.over.length, 'nothing hangs off the side of a phone ' + JSON.stringify(v.over));
    await c.close(); }

  { const { c, p } = await page(360, 740);
    await p.click('[data-via="crypto"]'); await p.waitForTimeout(200);
    await p.fill('#prName', 'A Member');
    await p.click('#prTake'); await p.waitForTimeout(900);
    const v = await look(p);
    ok(/Pay with USDT/.test(v.txt), 'the crypto panel names the coin');
    ok(v.rows.join(' ').indexOf('1086.31') !== -1, 'it shows the exact amount, which is how FTM recognises the payment');
    ok(v.rows.join(' ').indexOf('TTESTADDRESS0000000000000000000000') !== -1 && v.copy.indexOf('TTESTADDRESS0000000000000000000000') !== -1, 'the address is shown and can be copied');
    ok(/TRON \(TRC-20\)/.test(v.txt) && /Anything else is lost/.test(v.txt), 'the one network is named, with the warning');
    ok(/transaction id/i.test(v.txt), 'a member who already sent it can tell FTM');
    ok(!v.over.length, 'nothing hangs off the side of a small phone ' + JSON.stringify(v.over));
    await c.close(); }

  await b.close();
  console.log(fails ? 'FAILED: ' + fails : 'PROP PAY OK');
  process.exit(fails ? 1 : 0);
})();
