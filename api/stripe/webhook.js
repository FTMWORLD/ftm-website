/* POST /api/stripe/webhook — Stripe calls this the moment a payment
   completes. On a successful checkout it creates (or reuses) the
   customer's Supabase account and emails them an invite link that lets
   them set their own password and log straight in — replacing the
   previous manual step of an operator creating each Supabase user by
   hand after seeing a payment come through.

   Requires two things only Gospel can set up, both in Vercel's env vars
   (never in this repo, never in chat):
     STRIPE_WEBHOOK_SECRET   — from the Stripe Dashboard, once this
                               endpoint is added as a webhook there
                               (see the setup note at the bottom).
     SUPABASE_SERVICE_ROLE_KEY / SUPABASE_URL — already configured for
                               the rest of the site's server-side calls.

   Body parsing is deliberately OFF (see module.exports.config below) —
   Stripe's signature check needs the exact raw bytes it signed, not a
   JSON-parsed-and-reserialized copy, which would not match. */

const { createClient } = require('@supabase/supabase-js');
const { callEngine } = require('../_lib/engineClient');
const { sendPasswordEmail } = require('../_lib/passwordEmail');
const Stripe = require('stripe');

module.exports.config = { api: { bodyParser: false } };

/* Maps a Stripe Payment Link id to the FTM product it grants — the
   real ids, sent by Gospel from the Stripe Dashboard, replacing the
   placeholders. Update here if a plan's link ever changes, since
   nothing else derives this mapping.
     confirmed, all four: Annual (999€), 5 Years (3,999€),
     Lifetime (9,999€) -> auto; Investment -> invest
     Note: Gospel first sent the Lifetime link labelled "Annual" by
     mistake, caught and corrected the same night — worth a sanity
     check against the Stripe Dashboard if a real payment ever grants
     the wrong plan. */
const PAYMENT_LINK_PRODUCT = {
  'plink_1UgOXiAZWClTb7yxCIcdqj3P': 'auto', // Monthly, 99€ + 1 month free (2 months) — added 2026-11-27
  'plink_1USfs7AZWClTb7yxxDVMAKmY': 'auto', // Lifetime sale, 4,999€ — added 2026-10-20
  'plink_1USfiuAZWClTb7yxfgCmBpC4': 'auto', // 5 Years sale, 1,999€ — added 2026-10-20
  'plink_1USfSYAZWClTb7yxYnZ9wlM1': 'auto', // Annual sale, 499€ — added 2026-10-20
  'plink_1UG5XeAZWClTb7yx1a8w5228': 'auto', // Annual, 999€ — confirmed 2026-09-30
  'plink_1UG6CUAZWClTb7yxRTis1wzS': 'auto', // 5 Years, 3,999€ — confirmed 2026-09-30
  'plink_1UHLQXAZWClTb7yxBn9gU95g': 'auto', // Lifetime, 9,999€ — confirmed 2026-09-30
  'plink_1NItdgAZWClTb7yxGcXgPDLP': 'invest' // Investment — confirmed 2026-09-30
};

/* FTM prop (owner 14 December 2026). A prop account is NOT a plan and NOT an investment: it buys a
   funded account that FTM owns at the trading firm and runs for the member. It therefore grants
   nothing in profiles.products - no Auto Trading, no Investment - and the member's own live account,
   subscription and figures are untouched. Without this map the 1,000 / 2,000 EUR payment would fall
   into the "400 or more means Auto Trading" rule below and hand out a plan nobody paid for. */
const PROP_LINK_SIZE = {
  'plink_1UmcRwAZWClTb7yxDiTbWbaO': '100', // FTM PROP 100K, 1,000 EUR — added 2026-12-14
  'plink_1UmcWKAZWClTb7yxNAngOybQ': '200'  // FTM PROP 200K, 2,000 EUR — added 2026-12-14
};

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks);
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
    return;
  }
  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    console.error('Stripe webhook: STRIPE_WEBHOOK_SECRET not configured.');
    res.status(503).json({ ok: false, error: 'NOT_CONFIGURED' });
    return;
  }

  const rawBody = await readRawBody(req);
  const sig = req.headers['stripe-signature'];

  let event;
  try {
    // No Stripe secret API key needed here — constructEvent only checks
    // the signature against the webhook signing secret.
    const stripe = new Stripe('placeholder', { apiVersion: '2024-06-20' });
    event = stripe.webhooks.constructEvent(rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (e) {
    console.error('Stripe webhook: signature verification failed:', e.message);
    res.status(400).json({ ok: false, error: 'BAD_SIGNATURE' });
    return;
  }

  // Tell the FTM engine the customer's payment status after every billing
  // event (spec "connect Stripe payments to the FTM engine"). Never blocks
  // or fails the Stripe reply.
  // Runs alongside the account grant, never before it: a slow or unreachable engine must not stop a paying
  // customer getting their plan (callEngine gives up after 8 seconds).
  // A checkout is passed to the engine only after the customer's account exists (below), so the engine can
  // match the payment to them; every other billing event is passed on straight away.
  // FTM affiliate programme (owner 21 Nov 2026): 10% of every subscription payment to the affiliate who brought the
  // customer. Runs on every paid plan payment; never blocks or fails the Stripe reply.
  try { await affiliatePayment(event); } catch (e) { console.error('Stripe webhook: affiliate commission failed:', e.message); }
  const syncSafe = () => syncEngine(event).catch(e => { console.error('Stripe webhook: engine sync failed:', e.message); return 'failed: ' + e.message; });
  const enginePromise = event.type === 'checkout.session.completed' ? null : syncSafe();

  // Always 200 once the signature is valid, even on an event we don't
  // act on — a non-200 makes Stripe retry the same event repeatedly.
  if (event.type !== 'checkout.session.completed') {
    const engineSync = await enginePromise;
    res.status(200).json({ ok: true, ignored: event.type, engine: engineSync });
    return;
  }

  const session = event.data.object;
  // 'no_payment_required' = a plan with a free first period (trial); the customer has subscribed and
  // must get access exactly like a paid checkout.
  if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
    res.status(200).json({ ok: true, ignored: 'not paid (' + session.payment_status + ')' });
    return;
  }

  const email = (session.customer_details && session.customer_details.email) || session.customer_email;
  if (!email) {
    console.error('Stripe webhook: no email on session', session.id);
    res.status(200).json({ ok: true, ignored: 'no email' });
    return;
  }

  const linkId = session.payment_link;
  // Every checkout that is not the investment link is an Auto Trading plan: a paying customer must never
  // be left without access because a payment link id changed in Stripe. FTM is alerted to update the map.
  // An unmapped link still grants Auto Trading when it is a real plan payment (400 or more); a small payment
  // such as a 1 EUR test grants nothing. FTM is alerted either way to update the map.
  const shares = isSharesPayment(session);
  const propSize = PROP_LINK_SIZE[linkId] || null;
  const unknownLink = !PAYMENT_LINK_PRODUCT[linkId] && !shares && !propSize;
  const product = PAYMENT_LINK_PRODUCT[linkId] || (propSize ? 'prop' : (shares ? 'shares' : ((session.amount_total || 0) >= 40000 || isMonthlyAmount(session) ? 'auto' : null)));
  if (unknownLink) console.error('Stripe webhook: unrecognised payment_link', linkId, 'for', email, '— granted Auto Trading, map needs updating.');

  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Stripe webhook: Supabase not configured, cannot create the account.');
    res.status(200).json({ ok: true, error: 'SUPABASE_NOT_CONFIGURED' });
    return;
  }
  const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

  // Finds an existing Supabase user's id by email. supabase-js v2 has no
  // lookup-by-email, so page through the user list (fine at this scale).
  async function findUserByEmail(addr) {
    const want = String(addr).toLowerCase();
    for (let page = 1; page <= 20; page++) {
      const r = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (r.error) throw new Error('listUsers: ' + r.error.message);
      const hit = (r.data.users || []).find(u => String(u.email || '').toLowerCase() === want);
      if (hit) return hit;
      if ((r.data.users || []).length < 1000) break;
    }
    return null;
  }

  // The reply body is only ever read by Stripe (the Dashboard's event
  // delivery log) because the signature was verified above. It reports
  // what actually happened, since a plain {ok:true} hid real failures.
  // error/detail are listed first (null when fine) so they are the first
  // lines Stripe's delivery log shows.
  // Name typed on the card at checkout; shown in the client area as "Signed in as".
  const payerName = String((session.customer_details && session.customer_details.name) || '').trim().slice(0, 80);
  const report = { ok: true, error: null, detail: null, granted: false, product: product, invited: false, existingUser: false };

  try {
    // One branded FTM email whose button opens "create your password" on the site (no Supabase default
    // invite). A customer who already has an account and has logged in before gets no email.
    let userId = null;
    const known = await findUserByEmail(email);
    if (known) {
      report.existingUser = true;
      userId = known.id;
    }
    if (!known || !known.last_sign_in_at) {
      try {
        const sent = await sendPasswordEmail(admin, email, { name: payerName, product, free: !product });
        userId = userId || sent.userId;
        report.invited = true;
      } catch (e) {
        console.error('Stripe webhook: password email failed:', e.message);
        report.detail = 'password email: ' + e.message;
        if (!userId) { const again = await findUserByEmail(email).catch(() => null); userId = again && again.id; }
        if (!userId) {
          // The account itself could not be created: create it without any Supabase email (the customer
          // can then use "Forgot password?" or a 6-digit code), and FTM is alerted below.
          const cu = await admin.auth.admin.createUser({ email, email_confirm: true });
          userId = cu.data && cu.data.user && cu.data.user.id;
          if (!userId) {
            await alertFtm('Payment received but account not created', [['Customer', email], ['Error', e.message + ' / ' + ((cu.error && cu.error.message) || '-')], ['Checkout', String(session.id)]]).catch(() => {});
            res.status(200).json({ ok: true, error: 'ACCOUNT_CREATE_FAILED', detail: e.message });
            return;
          }
        }
        await alertFtm('Payment received but the password email failed', [['Customer', email], ['Error', e.message], ['Checkout', String(session.id)]]).catch(() => {});
      }
    }

    if (userId && payerName) {
      const upd = await admin.auth.admin.updateUserById(userId, { user_metadata: { full_name: payerName } });
      if (upd.error) console.error('Stripe webhook: name save failed:', upd.error.message);
    }

    if (!userId) {
      console.error('Stripe webhook: no user id for', email, '— cannot grant a plan.');
      report.error = 'NO_USER_ID';
    } else if (!product) {
      report.error = 'UNRECOGNISED_PAYMENT_LINK';
      report.paymentLink = linkId || null;
    } else if (product === 'prop') {
      // The order goes in the prop waiting room as a CONFIRMED payment (Stripe's own signature is the
      // proof the website's return address can never be), FTM staff are told to buy the account, and the
      // member is emailed that it is on the way. Nothing here touches their plan or their own account.
      report.prop = await recordProp(admin, email, payerName, session, propSize).catch(e => { console.error('Stripe webhook: prop order failed:', e.message); return 'failed: ' + e.message; });
      report.granted = !/^failed/.test(String(report.prop));
      if (!report.granted) report.error = 'PROP_ORDER_FAILED';
      await alertFtm('FTM prop: account paid for, buy it now', [
        ['Member', email], ['Account size', propSize + ',000 EUR'], ['Risk profile', String(session.client_reference_id || '-')],
        ['Paid', ((session.amount_total || 0) / 100) + ' ' + String(session.currency || 'eur').toUpperCase()],
        ['Recorded', String(report.prop)], ['Checkout', String(session.id)],
        ['Next', 'Staff console > FTM prop: buy the account at the firm, then move the order on. The member sees every step on their prop page.']
      ]).catch(() => {});
      await propEmail(email, payerName, propSize).catch(e => console.error('Stripe webhook: prop email failed:', e.message));
    } else if (product === 'shares') {
      // FTM shares (owner 3 Dec 2026): the buyer becomes (or grows as) a public shareholder in the private shares
      // list, with the payment as an investment; their client area then shows the shareholder page. Not a plan.
      report.shares = await recordShares(admin, email, payerName, session).catch(e => { console.error('Stripe webhook: shares record failed:', e.message); return 'failed: ' + e.message; });
      report.granted = !/^failed/.test(String(report.shares));
      if (!report.granted) report.error = 'SHARES_RECORD_FAILED';
    } else {
      const existing = await admin.from('profiles').select('products').eq('id', userId).maybeSingle();
      if (existing.error) console.error('Stripe webhook: profiles read failed:', existing.error.message);
      const current = (existing.data && existing.data.products) || [];
      const next = current.indexOf(product) > -1 ? current : current.concat([product]);
      const write = await admin.from('profiles').upsert({ id: userId, products: next });
      if (write.error) {
        console.error('Stripe webhook: profiles write failed:', write.error.message);
        report.error = 'PROFILE_WRITE_FAILED';
        report.detail = write.error.message;
      } else {
        report.granted = true;
        report.products = next;
      }
    }

    // Upgrade (for example Annual -> 5 Years or Lifetime): the old Annual subscription would keep renewing,
    // so FTM is emailed the subscription to cancel in Stripe.
    if (product === 'auto' && session.mode !== 'subscription') {
      report.upgrade = await oldSubscriptions(email, session.id).then(async subs => {
        if (!subs.length) return 'none';
        await alertFtm('Upgrade: cancel the old Annual subscription', [['Customer', email], ['New plan checkout', String(session.id)], ['Cancel in Stripe', subs.join(', ')], ['Why', 'The customer bought a longer plan; the Annual subscription would otherwise renew and charge again']]).catch(() => {});
        return 'alerted ' + subs.join(',');
      }).catch(e => 'check failed: ' + e.message);
    }

    // Investment paid by Stripe (Gospel, 2026-11-06): record it with the engine as the first deposit of a
    // contract, or a further deposit into the open one. Idempotent: the request id is derived from the session.
    if (product === 'invest' && userId) {
      report.investment = await recordInvestment(userId, email, session).catch(e => { console.error('Stripe webhook: investment record failed:', e.message); return 'failed: ' + e.message; });
    }

    // Paying customers go on the Brevo "Customers" list, so marketing
    // automations can skip people who already bought. Never blocks the reply.
    // The Brevo "Customers" list starts the "Welcome aboard" email, so customers join it only after they
    // have created their password and logged in (api/v1/customer/welcome.js), not here at payment.
    report.brevo = 'after first login';
    if (report.error || unknownLink || !report.granted) {
      await alertFtm('Payment needs attention', [
        ['Customer', email], ['Payment link', String(linkId || 'none')], ['Product', String(product)],
        ['Granted', String(report.granted)], ['Error', String(report.error || (unknownLink ? 'unknown payment link (granted Auto Trading)' : '-'))],
        ['Detail', String(report.detail || '-')], ['Checkout', String(session.id)]
      ]).catch(() => {});
    }
    // The engine only matches a payment to a customer it already knows; asking for the customer's
    // profile creates their engine record if this is their first visit.
    if (userId && process.env.FTM_ENGINE_URL) {
      // Whatever /me answers, the payment is passed on next: the engine matches it by email, or applies it
      // automatically once the customer's record appears.
      const me = await callEngine('/api/v1/customer/me', { method: 'GET', authSubject: userId, authEmail: email, timeoutMs: 6000 })
        .catch(e => { console.error('Stripe webhook: engine customer create failed:', e.message); return null; });
      if (me && me.status === 409) {
        await alertFtm('Payment email already belongs to another engine login', [['Customer', email], ['Engine', String((me.body && me.body.error) || '409')], ['Checkout', String(session.id)]]).catch(() => {});
      }
    }
    report.engine = await syncSafe();
    if (/^(failed|engine error|engine unmatched)/.test(String(report.engine))) await alertFtm('Payment not passed to the FTM engine', [['Customer', email], ['Engine', String(report.engine)], ['Checkout', String(session.id)], ['Website plan', report.granted ? 'granted' : 'NOT granted']]).catch(() => {});

    res.status(200).json(report);
  } catch (e) {
    console.error('Stripe webhook: unexpected error:', e.message);
    // Still 200 — Stripe retrying won't fix a bug in this handler, and
    // the failure is already logged for a manual follow-up.
    res.status(200).json({ ok: true, error: 'INTERNAL_ERROR', detail: e.message });
  }
};

/* ---------------------------------------------------------------------
   SETUP — completed 2026-09-30, all live:

   1. Stripe Dashboard → Developers → Webhooks → endpoint added,
        URL: https://www.ftmwealthnation.com/api/stripe/webhook
        Event: checkout.session.completed

   2. Vercel → Environment Variables → STRIPE_WEBHOOK_SECRET set,
      redeployed, confirmed live (probe returns 400 BAD_SIGNATURE for
      a request without a real Stripe signature, as expected, rather
      than 503 NOT_CONFIGURED).

   3. PAYMENT_LINK_PRODUCT above has all four real plink_... ids,
      confirmed against the Stripe Dashboard by Gospel.

   4. PROVEN end to end 2026-10-05 with a 1€ live test link: payment ->
      webhook -> invite email -> create password -> login -> plan
      unlocked. That test found the profiles table had no grant for
      the service role; fixed in Supabase with
        grant all on table public.profiles to service_role;
      This endpoint's reply body reports what happened (error / detail
      / granted), readable in the Stripe Dashboard's event delivery log.
   --------------------------------------------------------------------- */

async function alertFtm(title, rows) {
  const esc = v => String(v).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const html = '<table width="100%" cellpadding="0" cellspacing="0" style="font-family:Arial,Helvetica,sans-serif;"><tr><td style="padding:28px 20px;">'
    + '<p style="font-size:20px;font-weight:bold;color:#0b1640;margin:0 0 12px;">' + esc(title) + '</p><table cellpadding="4">'
    + rows.map(r => '<tr><td style="color:#555;">' + esc(r[0]) + '</td><td style="color:#0b1640;font-weight:bold;">' + esc(r[1]) + '</td></tr>').join('')
    + '</table></td></tr><tr><td align="center" bgcolor="#0b1640" style="background-color:#0b1640;padding:24px 20px;"><p style="margin:0 0 12px;color:#D4AF37;font-size:18px;font-weight:bold;">Invest today, secure tomorrow.</p>'
    + '<table cellpadding="0" cellspacing="0"><tr><td style="padding-right:10px;"><img src="https://www.ftmwealthnation.com/email-logo.png" width="36" height="36" alt="" style="display:block;border-radius:9px;"></td><td style="color:#fff;font-size:24px;font-weight:bold;">FTM</td></tr></table>'
    + '<p style="margin:12px 0 0;color:#9aa3c7;font-size:11px;">Follow The Market Ltd. · Internal monitoring email.</p></td></tr></table>';
  await require('../_lib/mail').sendMail({ to: 'ftmwebnation@gmail.com', fromName: 'FTM payments', subject: 'FTM: ' + title, html }).catch(e => console.error('alertFtm failed', e.message));
}

// Earlier subscription checkouts (Annual) for this email that are still running, from Stripe (read-only key).
async function oldSubscriptions(email, exceptSession) {
  const key = process.env.STRIPE_SECRET_KEY || process.env.STRIPE_API_KEY || process.env.STRIPE_RESTRICTED_KEY;
  if (!key) return [];
  const r = await fetch('https://api.stripe.com/v1/checkout/sessions?limit=20&customer_details[email]=' + encodeURIComponent(email), { headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) return [];
  const j = await r.json();
  return (j.data || []).filter(x => x.id !== exceptSession && x.mode === 'subscription' && x.status === 'complete' && x.subscription).map(x => String(x.subscription));
}

async function addToCustomerList(email) {
  const key = process.env.BREVO_API_KEY;
  const list = parseInt(String(process.env.BREVO_CUSTOMERS_LIST_ID || '').replace(/\D/g, ''), 10);
  if (!key || !list) return 'not configured';
  try {
    const r = await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ email: String(email).toLowerCase(), listIds: [list], updateEnabled: true }),
      signal: AbortSignal.timeout(5000)
    });
    if (r.ok || r.status === 204) return 'added';
    console.error('Stripe webhook: Brevo customer list failed', r.status, await r.text());
    return 'failed ' + r.status;
  } catch (e) {
    console.error('Stripe webhook: Brevo unreachable', e.message);
    return 'failed';
  }
}

/* ---------------------------------------------------------------------
   Engine billing sync: PUT /api/v1/billing/subscription on the FTM engine.
   Payment Links are one-time payments, so a paid checkout is ACTIVE until
   the plan's end: Annual 13 months, 5 Years 64 months, Lifetime no end.
   Investment payments do not unlock trade copies and are not sent.
   --------------------------------------------------------------------- */
const PLAN_MONTHS = {
  'plink_1UgOXiAZWClTb7yxCIcdqj3P': 2,
  'plink_1USfSYAZWClTb7yxYnZ9wlM1': 13, 'plink_1UG5XeAZWClTb7yx1a8w5228': 13,
  'plink_1USfiuAZWClTb7yxfgCmBpC4': 64, 'plink_1UG6CUAZWClTb7yxRTis1wzS': 64,
  'plink_1USfs7AZWClTb7yxxDVMAKmY': null, 'plink_1UHLQXAZWClTb7yxBn9gU95g': null
};

/* FTM shares (owner 3 Dec 2026): 1 share = 1% of the public shares = 5,000 EUR, paid through its own Payment Link.
   Recognised by its id once Gospel adds it to PAYMENT_LINK_PRODUCT as 'shares'; until then by the amount: a whole
   number of shares at 5,000 EUR (or 4,750 with the 5% affiliate code). 4,999 EUR (Lifetime) is not a share. */
const SHARE_EUR = 5000;
function isSharesPayment(o) {
  if (!o) return false; if (PAYMENT_LINK_PRODUCT[o.payment_link]) return PAYMENT_LINK_PRODUCT[o.payment_link] === 'shares';
  const a = o.amount_total || 0, cur = String(o.currency || 'eur').toLowerCase();
  return cur === 'eur' && o.mode !== 'subscription' && a >= 475000 && (a % (SHARE_EUR * 100) === 0 || a % 475000 === 0);
}
async function recordShares(admin, email, name, session) {
  const Board = require('../_lib/board'), d = await Board.get(admin), doc = {}; Board.KEYS.forEach(k => { doc[k] = (d[k] || []).slice(); });
  const tag = 'Stripe ' + session.id, paid = Math.round((session.amount_total || 0)) / 100, cur = String(session.currency || 'eur').toUpperCase();
  if (doc.investments.some(x => String(x.note || '').indexOf(tag) !== -1)) return 'already recorded';
  const want = String(email).toLowerCase(), day = new Date((session.created || Math.floor(Date.now() / 1000)) * 1000).toISOString().slice(0, 10);
  const year = day.slice(0, 4), pr = doc.prices.filter(p => p.year <= year && p.price > 0).sort((a, b) => a.year < b.year ? 1 : -1)[0];
  const perPct = pr && pr.cur === cur ? +pr.price : SHARE_EUR, units = Math.round(paid / perPct * 100) / 100;
  let h = doc.holders.filter(x => x.email && String(x.email).toLowerCase() === want)[0];
  if (!h) { h = Board.clean({ holders: [{ name: name || email.split('@')[0], group: 'public', share: 0, since: day.slice(0, 7), email, note: 'Bought through the website' }] }).holders[0]; doc.holders.push(h); }
  h.share = Math.round(((+h.share || 0) + units) * 100) / 100;
  doc.investments.push({ holder: h.id, date: day, amount: paid, cur, note: units + '% · ' + tag });
  const r = await Board.save(admin, doc, 'stripe'); if (!r.ok) throw new Error(r.error || 'SAVE_FAILED');
  return units + '% to ' + h.name;
}
module.exports.isSharesPayment = isSharesPayment; module.exports.recordShares = recordShares;

/* Writes the paid prop order into the private store. A member who tapped "Take this account" on the
   website already has a row there marked paid 'claimed'; this confirms that same row rather than making
   a second one, so one payment is always one account. */
async function recordProp(admin, email, name, session, size) {
  const Prop = require('../_lib/prop');
  const doc = await Prop.get(admin), ref = 'Stripe ' + session.id, now = new Date().toISOString();
  if (doc.orders.some(o => o.ref === ref)) return 'already recorded';
  const want = String(email).toLowerCase();
  const ask = String(session.client_reference_id || '').split('-');
  const style = ['cons', 'bal', 'grow'].indexOf(ask[1]) !== -1 ? ask[1] : null;
  const mine = doc.orders.filter(o => o.email === want && o.paid === 'claimed' && o.size === size).sort((a, b) => a.at < b.at ? 1 : -1)[0];
  if (mine) {
    mine.paid = 'confirmed'; mine.paidAt = now; mine.ref = ref; if (style) mine.style = style;
  } else {
    doc.orders.push({ email: want, size: size, style: style || 'bal', at: now, paid: 'confirmed', paidAt: now, stage: 'paid', ref: ref, note: 'Paid through Stripe' + (name ? ' by ' + name : '') });
  }
  await Prop.save(admin, doc, 'stripe');
  return (mine ? 'confirmed the order of ' : 'new order for ') + want + ' (' + size + 'k, ' + (style || 'bal') + ')';
}
module.exports.recordProp = recordProp;

/* What the member gets the moment the payment lands: no redirect back to the website is needed
   (owner 14 December 2026 - he keeps Stripe's own page after payment), so this email is how they come
   back. One button, straight to their prop page. */
async function propEmail(email, name, size) {
  const Tpl = require('../_lib/passwordEmail');
  const { sendMail } = require('../_lib/mail');
  const esc = v => String(v).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const p = t => '<p style="margin:0 0 14px;font-size:16px;line-height:1.65;color:#0b1640;">' + t + '</p>';
  const body = p('Hello' + (name ? ' ' + esc(name.split(' ')[0]) : '') + ',')
    + p('Your payment for the <b>' + esc(size) + ',000 account</b> has arrived. FTM is buying the account now.')
    + p('You do not have to do anything. We buy it, connect FTM MACHINE and start trading it for you; your prop page shows every step and, from the first trade, every figure.')
    + '<table cellpadding="0" cellspacing="0" style="margin:20px 0;"><tr><td style="background:#D4AF37;border-radius:10px;"><a href="https://www.ftmwealthnation.com/?open=prop" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:bold;color:#0b1640;text-decoration:none;">Open my prop page</a></td></tr></table>'
    + p('While the account is funded you cannot trade on it yourself - the firm allows only FTM\'s connection - so the page has buttons to ask us to withdraw or to stop. We carry it out on the account for you.');
  await sendMail({ to: email, subject: 'FTM prop: your ' + size + ',000 account is on the way', html: Tpl.shell('Your FTM prop account', body), fromName: 'FTM' });
  return 'sent';
}

/* Monthly plan (owner 27 Nov 2026): 99 EUR for 1 month + 1 month free = 2 months active. Recognised by its amount
   (99 EUR, or less with an affiliate discount) until its payment link id is added to the two maps above. */
const MONTHLY_MONTHS = 2;
function isMonthlyAmount(o) {
  const a = (o && o.amount_total) || 0, cur = String((o && o.currency) || 'eur').toLowerCase();
  return !PAYMENT_LINK_PRODUCT[o && o.payment_link] && cur === 'eur' && a >= 8900 && a <= 9900;
}

function requestIdFor(sessionId) {
  const h = require('crypto').createHash('sha256').update('ftm-invest:' + sessionId).digest('hex');
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-a' + h.slice(17, 20) + '-' + h.slice(20, 32);
}

async function recordInvestment(userId, email, session) {
  if (!process.env.FTM_ENGINE_URL || !process.env.FTM_WEBSITE_API_TOKEN) return 'engine not configured';
  if (session.payment_status && session.payment_status !== 'paid') return 'skipped (not paid)';
  const cents = Number(session.amount_total);
  if (!(cents > 0)) return 'skipped (no amount)';
  if (String(session.currency || 'eur').toLowerCase() !== 'eur') console.error('Stripe webhook: investment paid in', session.currency, 'for', email);
  const amount = (cents / 100).toFixed(2);
  const client_request_id = requestIdFor(session.id);
  const who = { authSubject: userId, authEmail: email };
  const cur = await callEngine('/api/v1/customer/investment', Object.assign({ method: 'GET' }, who));
  const c = cur.ok && cur.body && cur.body.contract;
  const open = c && (c.status === 'PENDING_FUNDING' || c.status === 'ACTIVE');
  const r = open
    ? await callEngine('/api/v1/customer/investment/deposits', Object.assign({ method: 'POST', body: { amount, client_request_id } }, who))
    : await callEngine('/api/v1/customer/investment/contracts', Object.assign({ method: 'POST', body: { amount, terms_version: (cur.body && cur.body.terms && cur.body.terms.terms_version) || '2026-11-06', client_request_id } }, who));
  if (!r.ok) {
    console.error('Stripe webhook: engine refused the investment of', amount, 'for', email, r.status, JSON.stringify(r.body).slice(0, 300));
    return 'engine refused ' + r.status + ' ' + ((r.body && r.body.error) || '');
  }
  return (open ? 'deposit ' : 'contract ') + (r.body.repeated ? 'repeated ' : 'recorded ') + amount;
}

function subStatus(st) {
  if (st === 'active' || st === 'trialing') return 'ACTIVE';
  if (st === 'past_due' || st === 'unpaid') return 'PAST_DUE';
  if (st === 'canceled' || st === 'incomplete_expired') return 'CANCELED';
  return null;
}

function isoFromUnix(t) { return t ? new Date(t * 1000).toISOString() : null; }

async function syncEngine(event) {
  if (!process.env.FTM_ENGINE_URL || !process.env.FTM_WEBSITE_API_TOKEN) return 'not configured';
  const o = event.data.object || {};
  let status = null, email = null, ref = null, cus = null, periodEnd = null, lifetime = false;

  switch (event.type) {
    case 'checkout.session.completed': {
      if (o.payment_status !== 'paid' && o.payment_status !== 'no_payment_required') return 'skipped (not paid)';
      if (PAYMENT_LINK_PRODUCT[o.payment_link] === 'invest') return 'skipped (investment)';
      if (isSharesPayment(o)) return 'skipped (shares)';
      if (!PAYMENT_LINK_PRODUCT[o.payment_link] && (o.amount_total || 0) < 40000 && !isMonthlyAmount(o)) return 'skipped (not a plan payment)';
      status = 'ACTIVE';
      email = (o.customer_details && o.customer_details.email) || o.customer_email || null;
      ref = o.client_reference_id || (o.metadata && o.metadata.ftm_customer) || null;
      cus = typeof o.customer === 'string' ? o.customer : null;
      if (PLAN_MONTHS[o.payment_link] === null) lifetime = true;
      if (o.payment_link in PLAN_MONTHS || isMonthlyAmount(o)) {
        const m = o.payment_link in PLAN_MONTHS ? PLAN_MONTHS[o.payment_link] : MONTHLY_MONTHS;
        if (m) { const d = new Date((o.created || event.created || Math.floor(Date.now() / 1000)) * 1000); d.setUTCMonth(d.getUTCMonth() + m); periodEnd = d.toISOString(); }
      }
      break;
    }
    case 'invoice.paid':
    case 'invoice.payment_failed': {
      status = event.type === 'invoice.paid' ? 'ACTIVE' : 'PAST_DUE';
      email = o.customer_email || null;
      ref = (o.metadata && o.metadata.ftm_customer) || (o.subscription_details && o.subscription_details.metadata && o.subscription_details.metadata.ftm_customer) || null;
      cus = typeof o.customer === 'string' ? o.customer : null;
      const line = o.lines && o.lines.data && o.lines.data[0];
      periodEnd = line && line.period ? isoFromUnix(line.period.end) : null;
      break;
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      status = event.type === 'customer.subscription.deleted' ? 'CANCELED' : subStatus(o.status);
      if (!status) return 'skipped (status ' + o.status + ')';
      ref = (o.metadata && o.metadata.ftm_customer) || null;
      cus = typeof o.customer === 'string' ? o.customer : null;
      periodEnd = isoFromUnix(o.current_period_end || (o.items && o.items.data && o.items.data[0] && o.items.data[0].current_period_end));
      break;
    }
    default:
      return 'not a billing event';
  }

  if (!ref && !email) {
    console.error('Stripe webhook: engine sync skipped, no customer id or email on', event.type, event.id);
    return 'skipped (no customer)';
  }

  const body = { stripe_event_id: event.id, event_type: event.type, status };
  if (ref) body.customer_public_id = ref; else body.email = String(email).toLowerCase();
  if (cus) body.stripe_customer_id = cus;
  if (periodEnd) body.period_end = periodEnd;
  if (lifetime) body.lifetime = true;

  const r = await callEngine('/api/v1/billing/subscription', { method: 'PUT', body, timeoutMs: 8000 });
  if (!r.ok) console.error('Stripe webhook: engine billing answered', r.status, JSON.stringify(r.body).slice(0, 300));
  if (r.ok && r.body.unmatched) return 'engine unmatched ' + status;
  return r.ok ? ('engine ' + (r.body.duplicate ? 'duplicate' : 'applied') + ' ' + status) : ('engine error ' + r.status);
}
module.exports._syncEngine = syncEngine;
/* Affiliate commission for a plan payment. A subscription's first payment arrives as both a checkout session and an
   invoice: the invoice counts (so renewals count the same way), the session only for one-time plan payments. Never on
   investments. The commission store keys each row by the payment id, so a resent event is never counted twice. */
async function affiliatePayment(event) {
  const o = (event.data && event.data.object) || {}, Aff = require('../_lib/affiliate');
  let admin = null; const ad = () => admin || (admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY));
  const promoOf = x => { const d = (x.discounts || []).find(v => v && (v.promotion_code || (v.discount && v.discount.promotion_code))); return d ? (d.promotion_code || d.discount.promotion_code) : ((x.discount && x.discount.promotion_code) || null); };
  if (event.type === 'checkout.session.completed') {
    if (o.mode === 'subscription') return 'invoice counts';
    if (o.payment_status !== 'paid') return 'not paid';
    if (PAYMENT_LINK_PRODUCT[o.payment_link] === 'invest') return 'investment';
    if (!PAYMENT_LINK_PRODUCT[o.payment_link] && (o.amount_total || 0) < 40000) return 'not a plan';
    const email = (o.customer_details && o.customer_details.email) || o.customer_email;
    return Aff.onPayment(ad(), { id: o.id, email, name: o.customer_details && o.customer_details.name, amountCents: o.amount_total, currency: o.currency, promoId: typeof promoOf(o) === 'string' ? promoOf(o) : null, at: (o.created || event.created) * 1000, kind: 'plan' });
  }
  if (event.type === 'invoice.paid') {
    if (!(o.amount_paid > 0)) return 'nothing paid';
    const meta = o.metadata || (o.subscription_details && o.subscription_details.metadata) || {};
    if (meta.ftm_product === 'invest') return 'investment';
    return Aff.onPayment(ad(), { id: o.id, email: o.customer_email, name: o.customer_name, amountCents: o.amount_paid, currency: o.currency, promoId: typeof promoOf(o) === 'string' ? promoOf(o) : null, at: (o.status_transitions && o.status_transitions.paid_at || o.created || event.created) * 1000, kind: o.billing_reason === 'subscription_cycle' ? 'renewal' : 'subscription' });
  }
  return 'not a payment';
}
module.exports._affiliatePayment = affiliatePayment;
module.exports.PAYMENT_LINK_PRODUCT = PAYMENT_LINK_PRODUCT;
module.exports.PLAN_MONTHS = PLAN_MONTHS;
module.exports.isMonthlyAmount = isMonthlyAmount;
module.exports.MONTHLY_MONTHS = MONTHLY_MONTHS;
module.exports.addToCustomerList = addToCustomerList;
module.exports.alertFtm = alertFtm;
