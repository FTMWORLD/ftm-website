/* /api/v1/customer/prop-order - the member's own side of FTM prop (owner 14 December 2026).

   FTM buys and holds the prop account; the prop firm only lets FTM's own address touch it. So a member
   can see everything and ask for anything, but cannot act on the account themselves. This route is how
   they ask.

   GET                          their own orders and requests (never anyone else's)
   POST {action:'claim', size, style}
                                they came back from the Stripe payment. Records the order and tells FTM
                                staff. A return from Stripe is not proof of payment - anyone can open that
                                address - so the order is recorded as paid 'claimed' and the member's screen
                                says FTM is checking the payment. Staff (or the Stripe webhook, once it is
                                connected) turns it into 'confirmed', and only then does FTM buy an account.
   POST {action:'transfer', size, style, name, region:'eur'|'ngn'}
                                they chose to pay by local transfer (owner 20 December 2026: "we can receive money
                                from them in euros through like local transfers ... payment processes of Stripe,
                                local transfers, and crypto"). The order is recorded as paid 'await' - FTM has not
                                seen the money - and the answer carries the account to pay into and the reference
                                to write on it, which is the order's own id. Staff confirm it when it arrives.
                                Crypto goes through /api/v1/usdt (action 'prop'), which confirms itself on-chain.
   POST {action:'request', kind:'stop'|'withdraw', account?, amount?}
                                a wish FTM carries out on the account: stop the trading, or withdraw.
                                Tapping twice does not ask twice: an open request of that kind is returned
                                as it stands.
   POST {action:'cancel', id}   take back a request FTM has not carried out yet.

   Everything here is the member's own. Figures, phases and trades come from the engine, never from this
   file (api/v1/customer/proxy.js -> GET /customer/prop). */
const { createClient } = require('@supabase/supabase-js');
const { verifyCustomer } = require('../../_lib/engineClient');
const Prop = require('../../_lib/prop');
const Tpl = require('../../_lib/passwordEmail');
const { sendMail } = require('../../_lib/mail');

const SUPPORT = () => process.env.SUPPORT_EMAIL || 'ftmwebnation@gmail.com';
const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const p = t => '<p style="font-size:15px;line-height:1.6;color:#1a2246;margin:0 0 14px;">' + t + '</p>';
const SIZE_NAME = { '100': '100,000', '200': '200,000' };
const STYLE_NAME = { cons: 'Conservative', bal: 'Balanced', grow: 'Growth' };

function admin() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/* Staff must learn about a paid order without watching a screen: it is money, and an account has to be
   bought before the member's first day is wasted. A failed email never fails the order. */
async function tellStaff(o, email) {
  const body = p('<b>' + esc(email) + '</b> paid for an FTM prop account.<br>'
      + 'Size: ' + esc(SIZE_NAME[o.size] || o.size) + ' &middot; Style: ' + esc(STYLE_NAME[o.style] || o.style)
      + '<br>Price recorded: EUR ' + esc(String(o.fee)) + '<br>Order: ' + esc(o.id))
    + p('<b>Check the payment in Stripe first</b>, mark it confirmed in the staff console (tab FTM prop), then buy the account and enter its login.');
  await sendMail({ to: SUPPORT(), subject: 'FTM prop: ' + (SIZE_NAME[o.size] || o.size) + ' account paid by ' + email, html: Tpl.shell('New FTM prop order', body) });
}

/* A transfer is the one route FTM cannot see by itself, so staff must know the name the money will come from. */
async function tellStaffTransfer(o, email) {
  const body = p('<b>' + esc(email) + '</b> is paying for an FTM prop account by local transfer.<br>'
      + 'Size: ' + esc(SIZE_NAME[o.size] || o.size) + ' &middot; Style: ' + esc(STYLE_NAME[o.style] || o.style)
      + '<br>Amount: EUR ' + esc(String(o.fee)) + '<br>Account: ' + esc(o.country === 'NG' ? 'naira' : 'euro')
      + '<br>Sending as: ' + esc(o.payer || 'not given') + '<br>Reference: ' + esc(o.id))
    + p('<b>When the money is in the account</b>, mark the order confirmed in the staff console (tab FTM prop), then buy the account and enter its login. Nothing is bought before it arrives.');
  await sendMail({ to: SUPPORT(), subject: 'FTM prop: ' + (SIZE_NAME[o.size] || o.size) + ' account by transfer from ' + email, html: Tpl.shell('FTM prop transfer coming', body) });
}

async function tellStaffRequest(r, email) {
  const what = r.kind === 'withdraw'
    ? 'wants to withdraw' + (r.amount ? ' EUR ' + r.amount : ' (amount not given)')
    : 'wants the trading stopped';
  await sendMail({ to: SUPPORT(), subject: 'FTM prop: ' + email + ' ' + what, html: Tpl.shell('FTM prop request',
    p('<b>' + esc(email) + '</b> ' + esc(what) + ' on their prop account.<br>Account: ' + esc(r.account || 'not given') + '<br>Request: ' + esc(r.id))
    + p('The member cannot act on the account themselves. Carry it out on the account, then mark it done in the staff console, tab FTM prop.')) });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  const user = await verifyCustomer(req).catch(() => null);
  if (!user || !user.email) return res.status(401).json({ ok: false, error: 'UNAUTHENTICATED' });
  const db = admin();
  if (!db) return res.status(200).json({ ok: true, orders: [], requests: [], store: false });
  const email = String(user.email).toLowerCase();
  res.setHeader('Cache-Control', 'private, no-store');

  try {
    if (req.method === 'GET') {
      const doc = await Prop.get(db);
      /* FTM's own account details, so a member who comes back to an unpaid transfer still knows where to send it. */
      const bank = {};
      Object.keys(doc.bank || {}).forEach(r => { if (Prop.bankReady(doc.bank[r])) bank[r] = doc.bank[r]; });
      return res.status(200).json(Object.assign({ ok: true, bank }, Prop.mine(doc, email)));
    }

    const b = (req.body && typeof req.body === 'object') ? req.body : {};
    const action = String(b.action || '');

    if (action === 'claim') {
      const size = Prop.SIZES.indexOf(String(b.size)) !== -1 ? String(b.size) : null;
      const style = Prop.STYLES.indexOf(String(b.style)) !== -1 ? String(b.style) : 'bal';
      if (!size) return res.status(400).json({ ok: false, error: 'SIZE_UNKNOWN' });
      const doc = await Prop.get(db);
      /* Coming back from Stripe twice, or reloading that address, must not make two orders. */
      const already = (doc.orders || []).find(o => o.email === email && o.paid !== 'refused'
        && Date.now() - Date.parse(o.at) < 36e5 && o.size === size);
      if (already) return res.status(200).json(Object.assign({ ok: true, order: already.id }, Prop.mine(doc, email)));
      const row = { id: Prop.id(), email, size, style, fee: Prop.FEE[size], at: new Date().toISOString(), paid: 'claimed', stage: 'paid', stageAt: new Date().toISOString(), via: 'stripe' };
      doc.orders = (doc.orders || []).concat([row]);
      const out = await Prop.save(db, doc, email);
      await tellStaff(row, email).catch(e => console.error('FTM prop: staff mail', String(e && e.message).slice(0, 120)));
      await require('../../_lib/record').add(db, { kind: 'member', who: email, role: 'member', what: 'prop_order', target: size, detail: 'style ' + style + ' · fee ' + Prop.FEE[size] }).catch(() => {});
      return res.status(200).json(Object.assign({ ok: true, order: row.id }, Prop.mine(out, email)));
    }

    if (action === 'transfer') {
      const size = Prop.SIZES.indexOf(String(b.size)) !== -1 ? String(b.size) : null;
      const style = Prop.STYLES.indexOf(String(b.style)) !== -1 ? String(b.style) : 'bal';
      if (!size) return res.status(400).json({ ok: false, error: 'SIZE_UNKNOWN' });
      const region = String(b.region || '') === 'ngn' ? 'ngn' : 'eur';
      const payer = String(b.name || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 80);
      if (payer.length < 2) return res.status(400).json({ ok: false, error: 'NAME_NEEDED' });
      const doc = await Prop.get(db);
      /* Coming back to this panel is not a second order: the one already waiting is returned with its own reference. */
      const already = (doc.orders || []).find(o => o.email === email && o.via === 'transfer' && o.paid === 'await' && o.size === size);
      const bank = Prop.bankReady((doc.bank || {})[region]) ? doc.bank[region] : null;
      if (already) return res.status(200).json(Object.assign({ ok: true, order: already.id, bank, region, already: true }, Prop.mine(doc, email)));
      const row = { id: Prop.id(), email, size, style, fee: Prop.FEE[size], at: new Date().toISOString(),
        paid: 'await', stage: 'paid', stageAt: new Date().toISOString(), via: 'transfer', payer,
        country: region === 'ngn' ? 'NG' : '' };
      doc.orders = (doc.orders || []).concat([row]);
      const out = await Prop.save(db, doc, email);
      await tellStaffTransfer(row, email).catch(e => console.error('FTM prop: staff mail', String(e && e.message).slice(0, 120)));
      await require('../../_lib/record').add(db, { kind: 'member', who: email, role: 'member', what: 'prop_transfer', target: size, detail: region + ' transfer · style ' + style + ' · ' + Prop.FEE[size] + ' EUR' }).catch(() => {});
      return res.status(200).json(Object.assign({ ok: true, order: row.id, bank, region }, Prop.mine(out, email)));
    }

    if (action === 'request') {
      const kind = Prop.KINDS.indexOf(String(b.kind)) !== -1 ? String(b.kind) : null;
      if (!kind) return res.status(400).json({ ok: false, error: 'KIND_UNKNOWN' });
      const doc = await Prop.get(db);
      const account = String(b.account || '').slice(0, 60);
      const open = Prop.openRequest(doc, email, account, kind);
      if (open) return res.status(200).json(Object.assign({ ok: true, request: open.id, already: true }, Prop.mine(doc, email)));
      const amount = (b.amount === '' || b.amount == null) ? null : +b.amount;
      const row = { id: Prop.id(), email, account, kind, amount: (isFinite(amount) && amount > 0) ? amount : null, at: new Date().toISOString(), state: 'open' };
      doc.requests = (doc.requests || []).concat([row]);
      const out = await Prop.save(db, doc, email);
      await tellStaffRequest(row, email).catch(e => console.error('FTM prop: staff mail', String(e && e.message).slice(0, 120)));
      await require('../../_lib/record').add(db, { kind: 'member', who: email, role: 'member', what: 'prop_request', target: account || kind, detail: kind + (row.amount ? ' · ' + row.amount : '') }).catch(() => {});
      return res.status(200).json(Object.assign({ ok: true, request: row.id }, Prop.mine(out, email)));
    }

    if (action === 'cancel') {
      const id = String(b.id || '').slice(0, 20);
      const doc = await Prop.get(db);
      const row = (doc.requests || []).find(r => r.id === id && r.email === email);
      if (!row) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
      if (row.state !== 'open') return res.status(409).json({ ok: false, error: 'ALREADY_DONE' });
      doc.requests = (doc.requests || []).filter(r => r.id !== id);
      const out = await Prop.save(db, doc, email);
      return res.status(200).json(Object.assign({ ok: true }, Prop.mine(out, email)));
    }

    return res.status(400).json({ ok: false, error: 'ACTION_UNKNOWN' });
  } catch (e) {
    console.error('FTM prop-order:', String(e && e.message || e).slice(0, 200));
    return res.status(500).json({ ok: false, error: 'INTERNAL_SERVER_ERROR' });
  }
};
