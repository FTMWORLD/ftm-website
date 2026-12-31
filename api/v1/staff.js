/* /api/v1/staff: the FTM staff console (staff logins only, see api/_lib/staff.js). POST {op, ...}:
   aff_list / aff_approve {code} / aff_reject {code} / aff_promo {code} / aff_paid {code} / aff_master {code} / aff_unmaster {code} / aff_revoke {code} / aff_restore {code}   FTM affiliate programme
   dashboard {force?}       board figures: customers, sign-ups per day, plans, payments (Stripe), connected accounts (engine,
                            read for every paying customer as that customer), money under copy, problems with suggested fixes
   lookup {q}               one customer: email, account number, client ID (FTM-...), Community or leaderboard nickname
                            plus `company`: their shares in FTM, seat, job and pay, Subscribe and earn, affiliate,
                            FTM prop and the money they took out - every figure read where the member reads it
   person_shares {email, group, share|lost, lostCur, since, serial, role, unit, note, id?, remove?}
                            owners only: what one person holds of FTM, from their own account page. One row per
                            group, so a founding member who is also a public shareholder keeps both.
   account_stats {uid, account_id}   the engine statistics of one account
   export_trades {uid, account_id}   every closed position with balance at open (owners and staff; read-only)
   act {uid, do, ...}       reset_email | login_email | password_email | confirm_email | signout_all | repair_plan |
                            push_test | push_clear | community_hide | community_show | email (own message)
   broadcast {segment, channel:'email'|'push', subject,title,text,button,link | title,body, dry?, id?, template?:'topup2000'}
                            segments: paying | free | no_account | attention | small (an account below 2,000) | everyone; sends in batches, resumable by id
   letter_list | letter_get {id} | letter_save {id?, month, title, intro, did, changed, next, sign, figs} | letter_delete {id}
   letter_langs {id, segment}   the languages of the members who will get it, and which translations are ready
   letter_translate {id, lang}  translate once into one language (kept until the letter changes)
   letter_preview {id, lang}    the email as a member in that language receives it
   letter_send {id, segment, dry?}   in batches, once per member, each in their own language
   letter_auto                  write last month's letter now (normally the daily job does it on the 1st)
   letter_hold {id, hold}       stop or release an automatic letter before it goes out
   prop_list                FTM prop: every order and every member request (owner 14 December 2026); reads the chain first, lists the crypto orders still waiting
   crypto_paid / crypto_refuse  a crypto order the chain has not matched: confirm (tx or by hand) or refuse (31 December 2026)
   prop_paid {id, paid, ref?}        mark a prop order's payment claimed | confirmed | refused (check Stripe first)
   prop_stage {id, stage}   move the setting-up forward: paid -> buying -> live
   prop_link {id? | email, server, login, password, kind:'prop'|'normal', style?, size?}
                            owner or finance: connect a bought account to the member IN THE ENGINE, as that member
                            (owner 31 December 2026: "the master account or any staff it permits can link and activate
                            as many accounts as possible ... specify that it is a prop or normal account ... linked to
                            the customer who owns the account"). A prop link moves its order to live and emails the
                            member; the engine is told the prop style when its prop service answers.
   prop_request {id, state, note?}   a member's stop or withdraw request: done | refused, after FTM did it on the account
   prop_bank {bank}         where FTM takes a local transfer for a prop account: the euro account and the naira
                            account, filled in by an owner (owner 20 December 2026). Never in the public repository.
   tech_get                 FTM Technicals: the wording the owner changed, the song the site plays
   word_set {key, text} | word_clear {key}   change a line of the live site, or put the original back
   music_set {data, name} | music_clear | music_vol {vol} | music_mode {mode, pick}   the song the website plays:
                            the day's own piece, one he picked, one he put up himself, or the FTM song; and how loud
   fin_get | fin_save       FTM Services: what FTM pays for
   fin_rev {force?}         FTM Finance: every payment that entered FTM, and the fixed split of every euro
   log                      the last staff actions
   team | team_add {email, role, name} | team_role {email, role} | team_remove {email}   owners only
   Every action is written to the staff log. */
const { createClient } = require('@supabase/supabase-js');
const crypto = require('crypto');
const StaffLib = require('../_lib/staff');
const Engine = require('../_lib/engineClient');
const P = require('../_lib/push');
const Notices = require('../_lib/notices');
const Tpl = require('../_lib/passwordEmail');
const Person = require('../_lib/person');
const Letter = require('../_lib/letter');
const Rec = require('../_lib/record');

const CRAWL = 'staff/crawl.json', LOG = 'staff/log.json';
function within(ms, p) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT')), ms))]); }
function clean(s, n) { return Array.from(String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, n).join(''); }
function cleanLong(s, n) { return Array.from(String(s == null ? '' : s).replace(/[\u0000-\u0009\u000b-\u001f<>]/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()).slice(0, n).join(''); }
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const day = 864e5;

/* A person's own row in staff/team.json (owner 18 December 2026: "I tried to set my salary again, and my job
   title and everything. But when I click set ... nothing works"). FTM's owners, and every @ftmwealthnation.com
   login, are shown in Team without ever having a row in that file, so a salary, a payment or an employment
   record saved on their own row answered NOT_FOUND and nothing was ever stored. The row the list already shows
   becomes a real row the moment something is saved for it. Anybody else still has to be added to the team
   first, so this can never invent a seat for a stranger. */
function seatIn(T, e) {
  const i = T.findIndex(m => m.email === e);
  if (i !== -1) return i;
  const own = StaffLib.owners().indexOf(e) !== -1;
  if (!own && !/@ftmwealthnation\.com$/.test(e)) return -1;
  T.push({ email: e, role: own ? 'owner' : 'staff', name: '', perms: [], at: new Date().toISOString() });
  return T.length - 1;
}

async function userFromToken(admin, req) {
  const h = String(req.headers.authorization || ''); const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!tok) return null; const r = await admin.auth.getUser(tok); return (r && r.data && r.data.user) || null;
}
async function allUsers(admin) {
  const out = []; for (let page = 1; page <= 50; page++) { const r = await admin.auth.admin.listUsers({ page, perPage: 1000 }); if (r.error) throw new Error(r.error.message); out.push(...(r.data.users || [])); if ((r.data.users || []).length < 1000) break; } return out;
}
/* Every seat with its face: the photo put up in the console (as bytes, so it never leaves the staff login),
   else the FTM Community photo of the person whose email the seat carries, which that person keeps up to
   date themselves. A seat with neither simply has none and the card shows their initials. */
async function seatsWithFaces(admin) {
  const B = require('../_lib/board'), seats = await B.seats(admin);
  const mine = seats.filter(x => x.photo), wanted = seats.filter(x => !x.photo && x.email);
  await Promise.all(mine.map(async x => {
    const buf = await B.getPhoto(admin, x.id).catch(() => null);
    if (buf && buf.length) { x.pic = 'data:image/jpeg;base64,' + buf.toString('base64'); x.picFrom = 'own'; }
  }));
  if (wanted.length) {
    try {
      const C = require('./community'), users = await allUsers(admin), byMail = {};
      users.forEach(u => { if (u.email) byMail[String(u.email).toLowerCase()] = u.id; });
      const pics = await C._photosFor(admin, wanted.map(x => byMail[x.email]));
      wanted.forEach(x => { const u = byMail[x.email]; if (u && pics[u]) { x.pic = pics[u]; x.picFrom = 'community'; } });
    } catch (e) { console.error('seat faces:', e.message); }
  }
  return seats;
}
async function allProfiles(admin) {
  const out = {}; for (let from = 0; from < 50000; from += 1000) { const r = await admin.from('profiles').select('id,products').range(from, from + 999); if (r.error) throw new Error(r.error.message); (r.data || []).forEach(p => { out[p.id] = Array.isArray(p.products) ? p.products : []; }); if ((r.data || []).length < 1000) break; } return out;
}
async function eng(u, path, ms) {
  try { const r = await within(ms || 9000, Engine.callEngine(path, { authSubject: u.id, authEmail: u.email, timeoutMs: (ms || 9000) - 500 })); return r.ok ? r.body : { _error: (r.body && r.body.error) || ('HTTP ' + r.status) }; }
  catch (e) { return { _error: e.message }; }
}
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } })); return out; }
// A country as two letters. The Know Your Customer country and the Community country are already codes;
// an affiliate types their country by hand ("Cote d'Ivoire", "ivory coast", "CI"), so those are matched by name.
const CC_NAME = {};
function ccName(cc) {
  if (CC_NAME[cc] !== undefined) return CC_NAME[cc];
  let n = cc; try { n = new Intl.DisplayNames(['en'], { type: 'region' }).of(cc) || cc; } catch (e) {}
  CC_NAME[cc] = n; return n;
}
// Old codes are still answered to: DD is named "Germany", UK "United Kingdom", SU "Russia", ZR "Congo".
// The browser itself knows which country they became, so it decides, not a list kept by hand here.
const ALIAS = { EL: 'GR' }, NOT_A_COUNTRY = { ZZ: 1, QO: 1, XA: 1, XB: 1, EU: 1, UN: 1, QQ: 1 };
const CANON = {};
function canon(cc) {
  if (CANON[cc] !== undefined) return CANON[cc];
  let out = ALIAS[cc] || cc;
  try { const m = /-([A-Z]{2})$/.exec(Intl.getCanonicalLocales('und-' + out)[0] || ''); if (m) out = m[1]; } catch (e) {}
  if (NOT_A_COUNTRY[out]) out = '';
  CANON[cc] = out; return out;
}
let NAME_CC = null;
function nameIndex() {
  if (NAME_CC) return NAME_CC;
  NAME_CC = {};
  const key = s => String(s).toLowerCase().replace(/[^a-z]/g, '');
  for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
    const raw = String.fromCharCode(a, b), cc = canon(raw); if (!cc) continue;
    const n = ccName(cc);
    // what the browser answers for codes that are not a country: "Unknown Region", "Pseudo-Accents"…
    if (!n || n === cc || /unknown|pseudo|outlying/i.test(n)) continue;
    // the country's own code wins over an old one that leads to it (DD -> DE, so "Germany" is DE)
    if (NAME_CC[key(n)] === undefined || raw === cc) NAME_CC[key(n)] = cc;
  }
  // the spellings people actually type that Intl does not return
  const also = { ivorycoast: 'CI', cotedivoire: 'CI', uk: 'GB', unitedkingdomofgreatbritainandnorthernireland: 'GB', england: 'GB', scotland: 'GB', wales: 'GB',
    usa: 'US', unitedstatesofamerica: 'US', america: 'US', uae: 'AE', drc: 'CD', congokinshasa: 'CD', congobrazzaville: 'CG', southkorea: 'KR', northkorea: 'KP',
    russia: 'RU', vietnam: 'VN', iran: 'IR', syria: 'SY', tanzania: 'TZ', bolivia: 'BO', venezuela: 'VE', moldova: 'MD', czechia: 'CZ', czechrepublic: 'CZ',
    holland: 'NL', thenetherlands: 'NL', capeverde: 'CV', swaziland: 'SZ', eswatini: 'SZ', burma: 'MM', macedonia: 'MK', northmacedonia: 'MK', turkiye: 'TR' };
  Object.keys(also).forEach(k => { NAME_CC[k] = also[k]; });
  return NAME_CC;
}
function cc2(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  if (/^[A-Za-z]{2}$/.test(s)) { const cc = canon(s.toUpperCase()); if (!cc) return ''; const n = ccName(cc); return (!n || n === cc || /unknown/i.test(n)) ? '' : cc; }
  const hit = nameIndex()[s.toLowerCase().replace(/[^a-z]/g, '')];
  return hit || '';
}
function slimAccount(a) {
  return { id: a.account_id, number: a.account_number || null, broker: a.name || null, server: a.server || null, currency: a.currency || null, balance: num(a.balance), equity: num(a.equity),
    floating: num(a.floating_profit), open: parseInt(a.open_positions, 10) || 0, status: a.display_status || null, reason: a.status_reason || null, text: a.status_text || null, trading: !!a.is_trading,
    tier: a.risk_tier || null, mode: a.trade_mode || null, validated: a.last_validated_at || null, vstart: a.validation_started_at || null, vdelay: a.validation_delay_text || a.validation_delay_reason || null,
    view_only: !!(a.view_only || a.preview) };
}
const Rev = require('../_lib/revenue');
const stripeKey = Rev.stripeKey, stripePayments = Rev.stripePayments;
async function stripeFor(email) {
  const key = stripeKey(); if (!key) return null;
  try { const r = await within(8000, fetch('https://api.stripe.com/v1/checkout/sessions?limit=20&customer_details[email]=' + encodeURIComponent(email), { headers: { Authorization: 'Bearer ' + key } })); if (!r.ok) return null; const j = await r.json();
    return (j.data || []).map(s => ({ at: new Date(s.created * 1000).toISOString(), amount: (s.amount_total || 0) / 100, currency: String(s.currency || '').toUpperCase(), status: s.status, paid: s.payment_status })); } catch (e) { return null; }
}
const planOf = Rev.planOf;

async function crawl(admin, force) {
  const cached = await P.read(admin, CRAWL, null);
  if (!force && cached && Date.now() - Date.parse(cached.at) < 5 * 60e3) return cached;
  const t0 = Date.now(), users = await allUsers(admin), prof = await allProfiles(admin);
  const paid = users.filter(u => (prof[u.id] || []).indexOf('auto') !== -1);
  const rows = await pool(paid, 8, async u => {
    const [acc, bill, me, kyc] = await Promise.all([eng(u, '/api/v1/customer/accounts'), eng(u, '/api/v1/billing/status'), eng(u, '/api/v1/customer/me'), eng(u, '/api/v1/customer/kyc-profile')]);
    const kp = (kyc && !kyc._error && (kyc.profile || kyc)) || {};
    return { uid: u.id, email: u.email, accounts: acc._error ? null : (acc.accounts || []).map(slimAccount).filter(a => !a.view_only), err: acc._error || null,
      billing: bill._error ? null : { status: bill.status || null, period_end: bill.period_end || null, lifetime: !!bill.lifetime }, client_id: (me && me.client_id) || null,
      cc: cc2(kp.country) };
  });
  const out = { at: new Date().toISOString(), ms: Date.now() - t0, customers: rows };
  /* A member waiting for their money is the first thing needing attention, so the open payout requests ride
     on the crawl with everything else (owner 17 December 2026). */
  try {
    const Pay = require('../_lib/payout');
    const pd = await Pay.get(admin);
    out.payouts_open = (pd.requests || []).filter(r => r.state === 'open')
      .map(r => ({ id: r.id, email: r.email, amount: r.amount, at: r.at, network: r.network }));
  } catch (e) { out.payouts_open = []; }
  // The number of things needing attention rides on the crawl, so the red dot on the FTM staff menu costs
  // one read instead of a whole crawl (owner 17 December 2026: red points instead of the band).
  try { out.attention = problems(users, prof, out).length; } catch (e) { out.attention = 0; }
  try { await P.write(admin, CRAWL, out); } catch (e) { console.error('staff crawl write', e.message); }
  return out;
}
function problems(users, prof, cr) {
  const now = Date.now(), list = [], byUid = {}; users.forEach(u => { byUid[u.id] = u; });
  (cr.customers || []).forEach(c => {
    const u = byUid[c.uid] || {};
    if (c.err) list.push({ sev: 2, kind: 'engine', uid: c.uid, email: c.email, title: 'Engine did not answer for this customer', detail: c.err, fix: 'lookup' });
    else if (c.accounts && !c.accounts.length && now - Date.parse(u.created_at || 0) > day) list.push({ sev: 2, kind: 'no_account', uid: c.uid, email: c.email, title: 'Paid, but no trading account connected', detail: 'Customer since ' + String(u.created_at || '').slice(0, 10), fix: 'email_connect' });
    (c.accounts || []).forEach(a => {
      if (a.status === 'ACTIVE' || a.status === 'PAUSED' && a.reason === 'PAUSED') return;
      const since = a.vstart ? Math.round((now - Date.parse(a.vstart)) / 60000) : null;
      list.push({ sev: /FAILED|ACTION|ERROR/.test(String(a.status) + String(a.reason)) ? 3 : 2, kind: 'account', uid: c.uid, email: c.email, account: a.number, title: 'Account ' + (a.number || '') + ': ' + (a.text || a.status || 'not trading'), detail: [a.reason, a.vdelay, since != null ? 'waiting ' + since + ' min' : null].filter(Boolean).join(' · '), fix: 'lookup' });
    });
    smallOf(c.accounts).forEach(a => list.push({ sev: 1, kind: 'small', uid: c.uid, email: c.email, account: a.number, title: 'Account ' + a.number + ' is below 2,000 (' + a.balance.toFixed(2) + ' ' + (a.currency || '') + ')', detail: 'It skips many FTM trades. Send the upgrade email once; it is not sent twice within 30 days', fix: 'email_topup' }));
    if (c.billing) {
      if (c.billing.status && ['ACTIVE', 'EXEMPT', 'TRIALING', 'LIFETIME'].indexOf(String(c.billing.status).toUpperCase()) === -1) list.push({ sev: 3, kind: 'billing', uid: c.uid, email: c.email, title: 'Has a plan on the website, but the engine says billing is ' + c.billing.status, detail: 'Repair plan checks Stripe for a payment from this email. If it finds none, ask FTM ENGINE to correct the billing', fix: 'repair_plan' });
      else if (!c.billing.lifetime && c.billing.period_end) { const d = Math.ceil((Date.parse(c.billing.period_end) - now) / day); if (d >= 0 && d <= 14) list.push({ sev: 1, kind: 'renewal', uid: c.uid, email: c.email, title: 'Plan ends in ' + d + ' day' + (d === 1 ? '' : 's'), detail: c.billing.period_end.slice(0, 10), fix: 'email_renew' }); }
    }
  });
  users.forEach(u => {
    const paidU = (prof[u.id] || []).length > 0;
    if (paidU && !u.last_sign_in_at && now - Date.parse(u.created_at) > day) list.push({ sev: 2, kind: 'never_logged_in', uid: u.id, email: u.email, title: 'Paid, never logged in', detail: 'Since ' + String(u.created_at).slice(0, 10), fix: 'password_email' });
  });
  /* Someone asked FTM for their money and has not been paid (owner 17 December 2026). Nothing waits longer
     than this, so a day old is already serious. */
  (cr.payouts_open || []).forEach(r => {
    const hrs = Math.max(0, Math.round((now - Date.parse(r.at)) / 3600000));
    list.push({ sev: hrs >= 24 ? 3 : 2, kind: 'payout', email: r.email, title: 'Waiting to be paid EUR ' + (+r.amount || 0).toFixed(2),
      detail: (hrs < 1 ? 'asked just now' : 'waiting ' + hrs + ' hour' + (hrs === 1 ? '' : 's')) + ' \u00b7 ' + r.network, fix: 'payouts' });
  });
  return list.sort((a, b) => b.sev - a.sev);
}
const SMALL = 2000;
function smallOf(accounts) { return (accounts || []).filter(a => !a.view_only && a.balance > 0 && a.balance < SMALL).map(a => ({ number: a.number, balance: a.balance, currency: a.currency })); }
async function logIt(admin, by, op, target, detail) {
  try { const L = await P.read(admin, LOG, { items: [] }); L.items.push({ at: new Date().toISOString(), by, op, target: target || '', detail: String(detail || '').slice(0, 200) }); if (L.items.length > 500) L.items = L.items.slice(-500); await P.write(admin, LOG, L); } catch (e) { console.error('staff log', e.message); }
  // The permanent record keeps it for good; staff/log.json above only ever holds the last 500 (owner 14 December 2026)
  await Rec.add(admin, { kind: 'staff', who: by, role: StaffLib.owners().indexOf(String(by || '').toLowerCase()) !== -1 ? 'owner' : 'staff', what: op, target, detail }).catch(() => {});
}
/* A change that must always remain: who changed what, what it was and what it is now. */
async function changed(admin, by, what, target, was, now, detail) {
  if (String(was) === String(now)) return;
  await Rec.add(admin, { kind: 'change', who: by, role: StaffLib.owners().indexOf(String(by || '').toLowerCase()) !== -1 ? 'owner' : 'staff', what, target, was, now, detail }).catch(() => {});
}
/* One readable line per thing in a list, so a change can be read years later without the old code. */
function lines(list, f) { return (Array.isArray(list) ? list : []).map(f).filter(Boolean); }
function diffLines(was, now) {
  const a = was.slice().sort(), b = now.slice().sort();
  const gone = a.filter(x => b.indexOf(x) === -1), came = b.filter(x => a.indexOf(x) === -1);
  return { gone, came, count: gone.length + came.length };
}
async function findUser(admin, q) {
  q = String(q || '').trim(); if (!q) return null;
  const users = await allUsers(admin);
  if (/@/.test(q)) return users.find(u => String(u.email || '').toLowerCase() === q.toLowerCase()) || null;
  const cr = await P.read(admin, CRAWL, { customers: [] });
  if (/^FTM-/i.test(q)) { const c = cr.customers.find(x => String(x.client_id || '').toUpperCase() === q.toUpperCase()); return c ? users.find(u => u.id === c.uid) || null : null; }
  if (/^\d{4,}$/.test(q)) { const c = cr.customers.find(x => (x.accounts || []).some(a => String(a.number) === q)); return c ? users.find(u => u.id === c.uid) || null : null; }
  const idx = await P.read(admin, 'index.json', { members: {} }), n = q.toLowerCase();
  const mid = Object.keys(idx.members).find(k => String(idx.members[k].nickname || '').toLowerCase() === n || String(idx.members[k].lb || '').toLowerCase() === n);
  return mid ? users.find(u => P.midOf(u.id) === mid) || null : null;
}
async function segmentList(admin, seg) {
  const [users, prof] = await Promise.all([allUsers(admin), allProfiles(admin)]);
  let list, smallMap = null;
  if (seg === 'paying') list = users.filter(u => (prof[u.id] || []).indexOf('auto') !== -1);
  else if (seg === 'free') list = users.filter(u => !(prof[u.id] || []).length);
  else if (seg === 'everyone') list = users;
  else if (seg === 'small') { const cr = await crawl(admin, false); smallMap = {}; (cr.customers || []).forEach(c => { const sm = smallOf(c.accounts); if (sm.length) smallMap[c.uid] = sm; }); list = users.filter(u => smallMap[u.id]); }
  else if (seg === 'no_account' || seg === 'attention') { const cr = await crawl(admin, false); const ids = new Set((cr.customers || []).filter(c => seg === 'no_account' ? (c.accounts && !c.accounts.length) : (c.accounts || []).some(a => !(a.status === 'ACTIVE' || a.status === 'PAUSED' && a.reason === 'PAUSED'))).map(c => c.uid)); list = users.filter(u => ids.has(u.id)); }
  else return null;
  return { list: list.filter(u => u.email), smallMap };
}
async function customer360(admin, u) {
  const prof = await admin.from('profiles').select('products').eq('id', u.id).maybeSingle();
  const products = (prof && prof.data && prof.data.products) || [];
  const [acc, bill, me, lb, kyc, pay] = await Promise.all([eng(u, '/api/v1/customer/accounts'), eng(u, '/api/v1/billing/status'), eng(u, '/api/v1/customer/me'), eng(u, '/api/v1/customer/leaderboard/profile'), eng(u, '/api/v1/customer/kyc-profile'), stripeFor(u.email)]);
  const mid = P.midOf(u.id), idx = await P.read(admin, 'index.json', { members: {} }), cm = idx.members[mid] || null, box = await P.getBox(admin, mid);
  const meta = u.app_metadata || {}, um = u.user_metadata || {};
  return { uid: u.id, email: u.email, name: Person.fromMeta(u), created: u.created_at, last_login: u.last_sign_in_at || null, confirmed: !!u.email_confirmed_at, products,
    client_id: me.client_id || null, kyc: kyc._error ? null : (kyc.profile || kyc), billing: bill._error ? { error: bill._error } : { status: bill.status || null, period_end: bill.period_end || null, lifetime: !!bill.lifetime },
    accounts: acc._error ? { error: acc._error } : (acc.accounts || []).map(slimAccount), leaderboard: lb._error ? null : (lb.profile || null),
    community: cm ? { mid, nickname: cm.nickname, visible: !!cm.visible, sub: !!cm.sub, since: cm.since, lb: cm.lb || null } : null,
    push: { devices: box.subs.length, prefs: box.prefs }, devices: (meta.ftm_devices || []).map(d => ({ name: d.name || 'device', place: d.where || null, first: d.first || null, last: d.last || null })).slice(-10), signed_out_at: meta.ftm_revoked_at || null,
    payments: pay };
}


/* Everything this person is inside FTM, in one answer (owner 17 December 2026: "if the person has shares, the
   person has a post in the company, every single detail about that account should be able to be seen"). Nothing
   here is typed: the shares come from the board's own rule (api/_lib/board.js with api/_lib/finance.js), the
   seat and the job from the private staff document, Subscribe and earn, the affiliate programme and the money
   taken out from their own files. Every figure is the one the member reads on their own page, so the console
   and the client area can never disagree. */
async function company360(admin, email, opts) {
  const e = String(email || '').toLowerCase(), o = opts || {};
  const B = require('../_lib/board'), Fin = require('../_lib/finance'), Rev = require('../_lib/revenue');
  const out = { shares: null, seats: [], team: null, earn: null, aff: null, payouts: null, prop: null };
  const jobs = [];
  jobs.push((async () => {
    const d = await B.get(admin);
    out.seats = (d.seats || []).filter(x => String(x.email || '').toLowerCase() === e).map(x => ({ title: x.title, unit: x.unit || '', note: x.note || '' }));
    const mine = (d.holders || []).filter(h => h.email && String(h.email).toLowerCase() === e);
    if (!mine.length) return;
    const ids = mine.map(h => h.id);
    const parts = B.partsFor(d.holders, mine, Fin.SPLIT).map(q => Object.assign({}, q, { own: Math.round(q.own * 100) / 100 }));
    const share = Math.round(mine.reduce((a, h) => a + B.pctOfFtm(d.holders, h, Fin.SPLIT), 0) * 100) / 100;
    const sum = L => Math.round((L || []).filter(x => ids.indexOf(x.holder) !== -1).reduce((a, x) => a + (+x.amount || 0), 0) * 100) / 100;
    const h0 = mine.slice().sort((a, b) => (+b.share || 0) - (+a.share || 0))[0];
    const price = (d.prices || []).slice().sort((a, b) => String(b.year).localeCompare(String(a.year)))[0] || null;
    let revenue = null, gate = null;
    try { const t = await Rev.totals(admin); revenue = t && t.revenue != null ? t.revenue : null; gate = Fin.gateOf('dividends', t); } catch (x) { console.error('FTM person revenue:', x.message); }
    const revPct = B.revPctOf(parts);
    out.shares = { rows: mine.map(h => ({ id: h.id, name: h.name, group: h.group, groupName: B.groupName(h.group, Fin.SPLIT), share: h.share, lost: h.lost, lostCur: h.lostCur, since: h.since, serial: h.serial, role: h.role, unit: h.unit, note: h.note })),
      parts, share, revPct, since: mine.map(h => h.since).filter(Boolean).sort()[0] || null,
      serial: mine.map(h => h.serial).filter(Boolean).join(', '), role: h0.role || '', unit: h0.unit || '',
      invested: sum(d.investments), paid_out: sum(d.payouts), lost: mine.reduce((a, h) => a + (+h.lost || 0), 0) || null,
      price: price ? { year: price.year, price: price.price, cur: price.cur } : null,
      value: price && price.price != null ? Math.round(share * price.price * 100) / 100 : null,
      dividend: revenue != null ? Math.round(revenue * revPct) / 100 : null, revenue, gate };
  })().catch(x => { out.shares = { error: x.message }; }));
  jobs.push((async () => {
    const T = await StaffLib.team(admin, true), row = T.filter(m => String(m.email || '').toLowerCase() === e)[0] || null;
    const owner = StaffLib.owners().indexOf(e) !== -1;
    if (!row && !owner) return;
    const r = row || {};
    out.team = { role: owner ? 'owner' : (r.role || 'staff'), fixed: owner, on_list: !!row, name: r.name || '', added_by: r.by || '', added_at: r.at || null,
      perms: r.perms || [], job: r.job || null };
    if (o.finance) { const w = StaffLib.owedFor(r); out.team.pay = { salary: w.salary, since: w.since, due: w.due, paid: w.paid, owed: w.owed, cur: w.cur, payments: (Array.isArray(r.paid) ? r.paid : []).slice(-20).reverse() }; }
  })().catch(x => { out.team = { error: x.message }; }));
  jobs.push((async () => {
    const E = require('../_lib/earnday'), doc = await E.read(admin), p = doc.people.filter(x => x.email === e)[0] || null;
    if (!p) return;
    const dash = E.dashboard(doc, e);
    out.earn = { status: p.status, name: p.name || '', since: p.joined || null, handles: p.handles || {},
      stars: dash.all ? dash.all.stars : 0, possible: dash.all ? dash.all.possible : 0, days: dash.all ? dash.all.days : 0,
      earned: dash.all ? dash.all.euros : 0, paid: dash.paid || 0, owed: dash.owed || 0 };
  })().catch(x => { out.earn = { error: x.message }; }));
  jobs.push((async () => {
    const A = require('../_lib/affiliate'), sm = await A.summary(admin, e);
    if (!sm || !sm.aff) return;
    const a = sm.aff, st = sm.stats || null;
    out.aff = { code: a.code, status: a.status || 'active', master: !!a.master, since: a.approved || a.applied || null,
      link: a.link || null, members: st ? st.paying : null, signups: st ? st.signups : null,
      earned: st ? st.total : null, paid: st ? st.paid : null, ready: st ? st.payable : null, cur: st ? st.currency : 'EUR' };
  })().catch(x => { out.aff = { error: x.message }; }));
  jobs.push((async () => {
    const Pay = require('../_lib/payout'), doc = await Pay.get(admin), mine = Pay.mineOf(doc, e);
    if (!mine.length) return;
    const by = st => Math.round(mine.filter(r => r.state === st).reduce((a, r) => a + r.amount, 0) * 100) / 100;
    out.payouts = { open: by('open'), paid: by('paid'), refused: by('refused'), count: mine.length,
      list: mine.slice(-20).reverse().map(r => ({ at: r.at, amount: r.amount, network: r.network, state: r.state, note: r.note || '' })) };
  })().catch(x => { out.payouts = { error: x.message }; }));
  jobs.push((async () => {
    const Prop = require('../_lib/prop'), m = Prop.mine(await Prop.get(admin), e);
    if (!m.orders.length && !m.requests.length) return;
    out.prop = { orders: m.orders.slice(-10).reverse(), requests: m.requests.slice(-10).reverse() };
  })().catch(x => { out.prop = { error: x.message }; }));
  await Promise.all(jobs);
  return out;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  let body = req.body || {}; if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  res.setHeader('Cache-Control', 'no-store');
  try {
    const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const me = await userFromToken(admin, req);
    const role = me ? await StaffLib.role(admin, me) : null;
    if (!role) return res.status(403).json({ ok: false, error: 'STAFF_ONLY' });
    const op = String(body.op || ''), by = me.email;
    const my = await StaffLib.perms(admin, me, role), can = p => my.indexOf(p) !== -1;
    /* The dangerous moment (owner 16 December 2026: "2FA at the dangerous moment"). Being signed in to the
       console is not enough for the things that cannot be undone: who owns FTM, who sits on the board, who
       works for FTM, what FTM pays and what it pays them, and writing to every member at once. FTM emails a
       six-digit code and the console sends the same request again with it. One place decides: api/_lib/step2.js,
       the same check the client area uses for a wallet or a payout. */
    const STEP2_OPS = { board_save: 'board_save', person_shares: 'board_save', seats_save: 'seats_save', team_add: 'team', team_role: 'team', team_remove: 'team', team_perms: 'team', team_job: 'team_job', team_pay: 'team_pay', team_paid: 'team_pay', fin_save: 'fin_save', prop_bank: 'fin_save', word_set: 'site_words', word_clear: 'site_words', music_set: 'site_music', music_clear: 'site_music', music_vol: 'site_music', music_mode: 'site_music', earn_rate: 'earnday_rate', earn_pot: 'earnday_rate', earn_pay: 'team_pay', payout_state: 'team_pay', broadcast: 'mail_all', letter_send: 'mail_all' };
    /* Counting who a letter would reach changes nothing, so it is not a dangerous moment. */
    if (STEP2_OPS[op] && !body.dry) {
      let g = { ok: true };
      try { g = await require('../_lib/step2').guard(admin, me, { act: STEP2_OPS[op], dev: body.device, code: body.code }); }
      catch (e) { console.error('step2 staff:', e.message); }
      if (!g.ok) return res.status(g.status).json(g);
    }
    if ((op === 'team_add' || op === 'team_role' || op === 'team_remove') && !can('team')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
    if ((op === 'team_pay' || op === 'team_paid') && !can('finance')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
    if (op === 'team_perms') {
      if (role !== 'owner') return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
      const e = String(body.email || '').trim().toLowerCase(), T = (await StaffLib.team(admin, true)).slice(), i = T.findIndex(m => m.email === e);
      if (i === -1) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
      const pp = (Array.isArray(body.perms) ? body.perms : []).filter(x => StaffLib.PERMS.indexOf(x) !== -1);
      T[i] = Object.assign({}, T[i], { perms: pp }); await StaffLib.saveTeam(admin, T); await logIt(admin, by, 'team_perms', e, pp.join(', ') || 'none');
      return res.status(200).json({ ok: true, message: e + (pp.length ? ' can now: ' + pp.join(', ') : ' has no extra rights now') + '.' });
    }
    // FTM finance (owner 25 Nov 2026): what FTM pays for; owners only
    if (op === 'fin_save' && !can('finance')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
    /* Where money arrives is a finance decision, and a wrong account number loses a customer's money. */
    if (op === 'prop_bank' && !can('finance')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
    /* Changing the live site's words or its song is the owner's own hand, not a team member's. */
    if (/^(word_|music_)/.test(op) && role !== 'owner') return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
    if (op === 'fin_get') return res.status(200).json(Object.assign({ ok: true }, await require('../_lib/finance').get(admin), { services: require('../_lib/services').LIST }));
    /* FTM Finance, the board view (owner 14 December 2026): every payment that ever entered FTM, so the
       console can show the revenue of any period and divide it by the fixed split. Money only: no names.
       Cached for ten minutes; {force:true} reads Stripe again. */
    if (op === 'fin_rev') {
      if (!can('finance')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
      const FinLib = require('../_lib/finance');
      const out = await require('../_lib/revenue').payments(admin, !!body.force);
      return res.status(200).json(Object.assign({ ok: true, split: FinLib.SPLIT }, out));
    }
    /* Money going out to a member (owner 17 December 2026). The Portfolio lets a member ask FTM for what it
       holds for them; nothing is paid until someone here marks it paid, and both the asking and the paying are
       in the permanent record. Only Bitcoin and USDT, so a row carries the network and the wallet. */
    if (op === 'payout_list' || op === 'payout_state') {
      if (!can('finance')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
      const Pay = require('../_lib/payout');
      const doc = await Pay.get(admin);
      if (op === 'payout_list') {
        const rows = (doc.requests || []).slice().reverse().slice(0, 400);
        const open = rows.filter(r => r.state === 'open');
        /* The money FTM owes its own people, on the same page as the money members asked for (owner 18 Dec
           2026: "we can then see, okay, this is the amount we have to pay this week"; same day, after seeing
           the card: "you don't need to do the withdrawal page anymore. You just need to advance this one ...
           they have the record of past, present, and future"). Marking it paid is the team_paid op, which
           clears it everywhere at once. Each row carries every payment FTM has made to that person, so the
           page can show the whole record and filter it by period. */
        const T = await StaffLib.team(admin, true);
        const staff = (T || []).map(m => {
          const w = StaffLib.owedFor(m);
          if (!w.salary) return null;
          return { email: m.email, name: m.name || '', role: m.role || 'support', salary: w.salary, since: w.since,
            due: w.due, paidTotal: w.paid, owed: w.owed, cur: w.cur,
            paid: (Array.isArray(m.paid) ? m.paid : []).map(x => ({ date: x.date || '', amount: +x.amount || 0, cur: x.cur || 'EUR', note: String(x.note || '') })),
            last: (Array.isArray(m.paid) && m.paid.length) ? m.paid[m.paid.length - 1] : null,
            job: m.job ? { title: String(m.job.title || ''), status: m.job.status || '' } : null };
        }).filter(Boolean).sort((a, b) => b.owed - a.owed);
        const byCur = {};
        staff.forEach(x => { if (x.owed > 0) byCur[x.cur] = Math.round(((byCur[x.cur] || 0) + x.owed) * 100) / 100; });
        /* When the money starts moving (owner 18 December 2026): FTM staff pay begins once FTM revenue reaches
           50,000, dividends once FTM income reaches 50,000. One rule, read from finance.js. */
        let gates = null;
        try { gates = require('../_lib/finance').gates(await require('../_lib/revenue').totals(admin)); } catch (err) { console.error('FTM gates:', err.message); }
        /* Every OTHER form of money FTM has to pay, on the same page (owner 20 December 2026: "I do not see in
           the finance things related to other form of money FTM has to pay. I only see this salary for staff.
           How about the end daily? How about people who have to pay for prop? I told you we should have a
           record of everything in the staff"). One ledger, read from the documents that own each kind. */
        let owes = null;
        try { owes = await require('../_lib/owed').ledger(admin); } catch (err) { console.error('FTM owes:', err.message); }
        return res.status(200).json({ ok: true, rows, networks: Pay.NETWORKS, gates, owes,
          waiting: open.length, waitingEur: Math.round(open.reduce((a, r) => a + r.amount, 0) * 100) / 100,
          staff, staffOwed: byCur, staffWaiting: staff.filter(x => x.owed > 0).length });
      }
      const rid = String(body.id || ''), state = String(body.state || '');
      if (Pay.STATES.indexOf(state) === -1) return res.status(400).json({ ok: false, error: 'BAD_STATE' });
      const i = (doc.requests || []).findIndex(r => r.id === rid);
      if (i === -1) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
      const was = doc.requests[i].state;
      doc.requests[i] = Object.assign({}, doc.requests[i], { state, doneAt: state === 'open' ? null : new Date().toISOString(), ref: String(body.ref || doc.requests[i].ref || '').slice(0, 60) });
      await Pay.save(admin, doc, by);
      await logIt(admin, by, 'payout_state', doc.requests[i].email, state + ' EUR ' + doc.requests[i].amount.toFixed(2));
      await changed(admin, by, 'payout', doc.requests[i].email, was, state, 'EUR ' + doc.requests[i].amount.toFixed(2) + ' \u00b7 ' + doc.requests[i].network);
      return res.status(200).json({ ok: true, message: 'EUR ' + doc.requests[i].amount.toFixed(2) + ' marked ' + state + '.', row: doc.requests[i] });
    }
    // FTM board (owner 2 Dec 2026): shareholders; owners only
    if (op === 'board_get' && !(can('shares') || can('shares_view'))) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
    if (op.indexOf('board_') === 0 && op !== 'board_get' && !can('shares')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
    /* The shareholder list as every page needs it: who they are, whether that email already has an FTM
       login, what they do for FTM and what the board's rule gives them. A SAVE answers with exactly this
       too (owner 18 December 2026: after adding a shareholder's email the console still said there was no
       FTM login with it, because a save used to answer with the bare document). */
    const boardFull = async (doc) => {

      // owner 3 Dec 2026: each holder says whether their email already has an FTM login (then their client area shows the shareholder page)
      const mails = {}; try { (await allUsers(admin)).forEach(u => { if (u.email) mails[String(u.email).toLowerCase()] = true; }); } catch (e) { /* the list still shows without it */ }
      (doc.holders || []).forEach(h => { if (h.email) h.has_login = !!mails[String(h.email).toLowerCase()]; });
      /* Owner 16 December 2026: the shares list must also say what each shareholder DOES for FTM and what the
         money means for them. The roles are read from the board seats and the staff team (never typed twice),
         and the money is the board's own rule: their group's share of every euro FTM takes in, then their slice
         inside that group, against what FTM has already paid them. Nothing here is a figure anyone wrote. */
      const B2 = require('../_lib/board'), Fin2 = require('../_lib/finance');
      const seatBy = {}, seatNm = {};
      (doc.seats || []).forEach(s => {
        const e = String(s.email || '').toLowerCase(), n = String(s.name || '').trim().toLowerCase(), t = s.title || 'Seat';
        if (e) (seatBy[e] = seatBy[e] || []).push(t);
        if (n) (seatNm[n] = seatNm[n] || []).push(t);
      });
      const teamBy = {};
      try { (await StaffLib.team(admin, true)).forEach(m => { const e = String(m.email || '').toLowerCase(); if (e) teamBy[e] = m.role || 'staff'; }); } catch (e) { /* roles still show from the seats */ }
      const ownerMails = StaffLib.owners();
      const RNAME = { owner: 'Owner', admin: 'Administrator', staff: 'Member of staff', affiliate: 'Affiliate', support: 'Support' };
      (doc.holders || []).forEach(h => {
        const e = String(h.email || '').toLowerCase(), n = String(h.name || '').trim().toLowerCase(), r = [];
        const put = t => { if (t && r.indexOf(t) === -1) r.push(t); };
        (seatBy[e] || []).forEach(put);
        if (!(seatBy[e] || []).length) (seatNm[n] || []).forEach(put);
        if (e && ownerMails.indexOf(e) !== -1) put('Owner');
        else if (e && teamBy[e]) put(RNAME[teamBy[e]] || teamBy[e]);
        put(h.role);
        put(h.group === 'public' ? 'Public shareholder' : h.group === 'early' ? 'Founding member' : 'Principal shareholder');
        h.roles = r;
        h.pot = { groupPct: B2.groupPctOf(h.group, Fin2.SPLIT), slicePct: B2.sliceOf(doc.holders, h), groupName: B2.groupName(h.group, Fin2.SPLIT) };
      });
      let money = null;
      try {
        const rev = await require('../_lib/revenue').payments(admin);
        if (rev && rev.list) money = { at: rev.at, payments: rev.list.length, byCur: require('../_lib/revenue').byCurrency(rev.list), split: Fin2.SPLIT.map(x => ({ key: x.key, pct: x.pct, name: x.name })) };
      } catch (e) { console.error('FTM shares money:', e.message); }
      /* The three share departments, counted on every read (owner 20 December 2026: "the founding members did
         not add them in making up the figures for shareholders in FTM ... So calculate that and always update").
         The console draws these; it never counts them itself, so no second formula can drift from this one. */
      const departments = B2.departments(doc.holders, Fin2.SPLIT);
      return Object.assign({ ok: true, money: money, departments: departments, shareholders: B2.shareholders(doc.holders) }, doc);
    };
    if (op === 'board_get') {
      return res.status(200).json(await boardFull(await require('../_lib/board').get(admin)));
    }
    if (op === 'board_save') {
      const B = require('../_lib/board'), before = await B.get(admin).catch(() => ({}));
      const r = await B.save(admin, body.doc, by);
      if (r.ok) {
        const h = d => lines(d && d.holders, x => (x.name || x.email || '?') + ' · ' + (x.pct != null ? x.pct + '%' : '') + (x.role ? ' · ' + x.role : ''));
        const d = diffLines(h(before), h(body.doc));
        if (d.count) await changed(admin, by, 'shareholders', 'FTM shareholders', d.gone.join(' | '), d.came.join(' | '), d.gone.length + ' removed or changed, ' + d.came.length + ' added or changed');
      }
      if (!r.ok) return res.status(400).json(r);
      return res.status(200).json(Object.assign(await boardFull(await B.get(admin)), { message: 'Saved.' }));
    }
    // The executive board (owner 13 Dec 2026): who runs FTM. Every member of staff sees the seats at the top of
    // the Board tab; only the owner (the "shares" right, the same document) writes them.
    if (op === 'seats_get') return res.status(200).json({ ok: true, seats: await seatsWithFaces(admin) });
    /* The face beside the name (owner 23 December 2026). A photo put up here, else the person's own FTM
       Community photo, found by the email the seat carries. Never an image file in the repository. */
    /* A letter from FTM to someone who is not a member: an influencer, a partner, a company (owner 23 December
       2026). It leaves in FTM's name to a stranger, so it is an owner's act and it asks for the six-digit code,
       and every letter sent is in the permanent record with its address and its words. */
    if (op === 'letters_get') {
      if (!can('shares')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
      return res.json({ ok: true, letters: await require('../_lib/partnerMail').sent(admin) });
    }
    if (op === 'partner_mail') {
      if (!can('shares')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
      const PM = require('../_lib/partnerMail');
      let r;
      try { r = await PM.send(admin, body, by); }
      catch (e) {
        const known = ['BAD_ADDRESS', 'LETTER_INCOMPLETE', 'MAILER_REFUSED'];
        const code = known.indexOf(e.code) >= 0 ? e.code : 'LETTER_NOT_SENT';
        console.error('partner letter:', e && e.message);
        return res.status(code === 'MAILER_REFUSED' ? 502 : 400).json({ ok: false, error: code });
      }
      await logIt(admin, by, 'partner_mail', r.to, r.subject + ' (' + r.via + ')');
      await changed(admin, by, 'partner_letter', r.to, '', r.subject, String(body.text || '').slice(0, 4000));
      return res.json({ ok: true, via: r.via, letters: await PM.sent(admin) });
    }
    if (op === 'seat_photo') {
      if (!can('shares')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
      const B = require('../_lib/board'), doc = await B.get(admin);
      const seat = (doc.seats || []).filter(x => x.id === String(body.seat || ''))[0];
      if (!seat) return res.status(404).json({ ok: false, error: 'NO_SUCH_SEAT' });
      const m = String(body.data || '').match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!m) return res.status(400).json({ ok: false, error: 'NOT_A_PHOTO' });
      const buf = Buffer.from(m[2], 'base64');
      if (!buf.length) return res.status(400).json({ ok: false, error: 'NOT_A_PHOTO' });
      if (buf.length > 400 * 1024) return res.status(400).json({ ok: false, error: 'PHOTO_TOO_BIG' });
      await B.putPhoto(admin, seat.id, buf);
      seat.photo = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10);
      await B.save(admin, doc, by);
      await logIt(admin, by, 'seat_photo', seat.title + ': ' + (seat.name || 'open'), Math.round(buf.length / 1024) + ' KB');
      await changed(admin, by, 'board_seats', 'The face on ' + seat.title, 'no photo of their own', seat.name || seat.title, 'A photo put up in the console');
      return res.status(200).json({ ok: true, seats: await seatsWithFaces(admin) });
    }
    if (op === 'seat_photo_clear') {
      if (!can('shares')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
      const B = require('../_lib/board'), doc = await B.get(admin);
      const seat = (doc.seats || []).filter(x => x.id === String(body.seat || ''))[0];
      if (!seat) return res.status(404).json({ ok: false, error: 'NO_SUCH_SEAT' });
      await B.dropPhoto(admin, seat.id);
      seat.photo = '';
      await B.save(admin, doc, by);
      await logIt(admin, by, 'seat_photo_clear', seat.title + ': ' + (seat.name || 'open'), '');
      await changed(admin, by, 'board_seats', 'The face on ' + seat.title, seat.name || seat.title, 'their FTM Community photo, or the initials', 'The photo put up in the console was taken off');
      return res.status(200).json({ ok: true, seats: await seatsWithFaces(admin) });
    }
    if (op === 'seats_save') {
      if (!can('shares')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
      const B = require('../_lib/board'), doc = await B.get(admin);
      const seat = x => (x.title || x.seat || '?') + ': ' + (x.name || 'open') + (x.until ? ' (until ' + x.until + ')' : '');
      const was = lines(doc.seats, seat);
      doc.seats = (Array.isArray(body.seats) ? body.seats : []).slice(0, 40);
      const r = await B.save(admin, doc, by);
      if (r.ok) {
        const d = diffLines(was, lines(doc.seats, seat));
        if (d.count) await changed(admin, by, 'board_seats', 'The executive board', d.gone.join(' | '), d.came.join(' | '), d.gone.length + ' seat(s) left or changed, ' + d.came.length + ' taken or changed');
      }
      return res.status(r.ok ? 200 : 400).json(r.ok ? { ok: true, seats: await B.seats(admin) } : r);
    }
    if (op === 'fin_save') {
      const F = require('../_lib/finance'), item = x => (x.name || '?') + ' · ' + (x.amount != null ? x.amount + ' ' + (x.currency || '') : '') + (x.cycle ? ' · ' + x.cycle : '') + (x.status ? ' · ' + x.status : '');
      const was = lines((await F.get(admin).catch(() => ({}))).items, item);
      const r = await F.save(admin, body.items, by);
      if (r.ok) {
        const d = diffLines(was, lines(body.items, item));
        if (d.count) await changed(admin, by, 'services', 'What FTM pays for', d.gone.join(' | '), d.came.join(' | '), d.gone.length + ' stopped or changed, ' + d.came.length + ' added or changed');
      }
      return res.status(r.ok ? 200 : 400).json(r);
    }

    /* FTM Technicals (owner 17 December 2026): the owner changes the live site himself — its wording, its song —
       and sees what can be done when something goes wrong. Everything here is one document, staff/site.json. */
    if (op === 'tech_get') {
      const S = require('../_lib/site'), doc = await S.read(admin, true);
      /* What can stop FTM: every service the company cannot run a day without, read from the one list FTM keeps
         of what it pays for, so this page can never fall behind the real list (owner 17 December 2026 asked what,
         besides the server, has the power to stop the business). */
      const crit = require('../_lib/services').LIST.filter(x => x.level === 'critical' && !x.planned).map(x => ({ name: x.name, use: x.use }));
      const D = require('../_lib/daymusic'), t = D.today();
      const pages = ['home', 'app', 'other'].map(pg => { const x = D.forPage(pg, Date.now()); return { page: pg, song: x.song, why: x.why }; });
      return res.status(200).json({ ok: true, words: doc.words, music: doc.music, original: { name: 'The FTM song', size: 640567 }, critical: crit,
        day: { on: t.day, events: t.events, pages, library: D.all(), made: D.made, from: D.from } });
    }
    if (op === 'word_set' || op === 'word_clear') {
      const S = require('../_lib/site'), doc = await S.read(admin, true);
      const key = cleanLong(body.key, 600); if (!key) return res.status(400).json({ ok: false, error: 'NO_TEXT' });
      const was = doc.words[key] || '';
      const now = op === 'word_clear' ? '' : cleanLong(body.text, 600);
      if (op === 'word_set' && !now) return res.status(400).json({ ok: false, error: 'NO_NEW_TEXT' });
      /* The tags and the {} slots are what makes a line work in 50 languages: a changed set of them would
         break the sentence everywhere, so the new wording must carry exactly the same ones. */
      if (now) {
        const tags = x => (String(x).match(/<[^>]+>/g) || []).map(t => t.replace(/\s[^>]*/, '').toLowerCase()).sort().join(',');
        const slots = x => (String(x).match(/\{\}/g) || []).length;
        if (tags(now) !== tags(key)) return res.status(400).json({ ok: false, error: 'TAGS_DIFFER' });
        if (slots(now) !== slots(key)) return res.status(400).json({ ok: false, error: 'SLOTS_DIFFER' });
      }
      if (now) doc.words[key] = now; else delete doc.words[key];
      if (Object.keys(doc.words).length > 400) return res.status(400).json({ ok: false, error: 'TOO_MANY' });
      await S.write(admin, doc);
      await logIt(admin, by, op, key.slice(0, 80), now.slice(0, 80));
      await changed(admin, by, 'site_words', key.slice(0, 160), was || key, now || key, now ? 'Live in English at once; the other languages keep their wording until it is translated' : 'Back to the wording the site was built with');
      return res.status(200).json({ ok: true, words: doc.words });
    }
    if (op === 'music_set') {
      const S = require('../_lib/site');
      const m = String(body.data || '').match(/^data:audio\/(mpeg|mp3|mp4|x-m4a|aac|ogg|wav);base64,([A-Za-z0-9+/=]+)$/);
      if (!m) return res.status(400).json({ ok: false, error: 'NOT_A_SONG' });
      const buf = Buffer.from(m[2], 'base64');
      if (!buf.length) return res.status(400).json({ ok: false, error: 'NOT_A_SONG' });
      if (buf.length > 3 * 1024 * 1024) return res.status(400).json({ ok: false, error: 'TOO_BIG' });
      await S.putMusic(admin, buf, 'audio/' + (m[1] === 'mp3' ? 'mpeg' : m[1]));
      const doc = await S.read(admin, true), was = doc.music.on ? doc.music.name : 'The FTM song';
      doc.music = { on: true, v: crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10), vol: doc.music.vol, name: clean(body.name, 60) || 'A song from the owner', size: buf.length, at: new Date().toISOString(), by };
      await S.write(admin, doc);
      await logIt(admin, by, 'music_set', doc.music.name, Math.round(buf.length / 1024) + ' KB');
      await changed(admin, by, 'site_music', 'The song the website plays', was, doc.music.name, Math.round(buf.length / 1024) + ' KB');
      return res.status(200).json({ ok: true, music: doc.music });
    }
    if (op === 'music_clear') {
      const S = require('../_lib/site'), doc = await S.read(admin, true), was = doc.music.on ? doc.music.name : 'The FTM song';
      doc.music = { on: false, v: '', vol: doc.music.vol };
      await S.write(admin, doc);
      await logIt(admin, by, 'music_clear', 'The FTM song', '');
      await changed(admin, by, 'site_music', 'The song the website plays', was, 'The FTM song', 'Back to the song FTM made');
      return res.status(200).json({ ok: true, music: doc.music });
    }
    if (op === 'music_mode') {
      const S = require('../_lib/site'), D = require('../_lib/daymusic'), doc = await S.read(admin, true);
      const mode = ({ day: 1, pick: 1, own: 1, ftm: 1 })[String(body.mode)] ? String(body.mode) : '';
      if (!mode) return res.status(400).json({ ok: false, error: 'NO_MODE' });
      if (mode === 'own' && !doc.music.on) return res.status(400).json({ ok: false, error: 'NO_SONG_YET' });
      const pick = mode === 'pick' ? clean(body.pick, 20) : '';
      if (mode === 'pick' && !D.SONGS[pick] && D.piece(pick).id !== pick) return res.status(400).json({ ok: false, error: 'NO_SUCH_SONG' });
      const name = m => m.mode === 'pick' ? (D.SONGS[m.pick] || D.piece(m.pick).title || m.pick) : m.mode === 'own' ? (m.name || 'a song from the owner') : m.mode === 'ftm' ? 'The FTM song' : 'The song of the day';
      const was = name(doc.music);
      doc.music.mode = mode; doc.music.pick = pick;
      await S.write(admin, doc);
      await logIt(admin, by, 'music_mode', mode, pick);
      await changed(admin, by, 'site_music', 'What the website plays', was, name(doc.music), '');
      return res.status(200).json({ ok: true, music: doc.music });
    }
    if (op === 'music_vol') {
      const S = require('../_lib/site'), doc = await S.read(admin, true), was = Math.round(doc.music.vol * 100) + '%';
      doc.music.vol = Math.min(1, Math.max(0.05, num(body.vol)));
      await S.write(admin, doc);
      await logIt(admin, by, 'music_vol', 'How loud the song plays', Math.round(doc.music.vol * 100) + '%');
      await changed(admin, by, 'site_music_volume', 'How loud the song plays', was, Math.round(doc.music.vol * 100) + '%', '');
      return res.status(200).json({ ok: true, music: doc.music });
    }

    // FTM affiliate programme (owner 21 Nov 2026): applications, approval (link + code + Stripe 5% code), money owed, monthly payout
    if (op === 'pulse') {
      const users = await allUsers(admin), A = await require('../_lib/affiliate').idx(admin), affs = Object.values(A.affs || {});
      const newest = users.reduce((m, u) => (u.created_at && u.created_at > m ? u.created_at : m), '');
      const affNew = affs.reduce((m, x) => { const t = x.revoked || x.approved || x.applied || ''; return t > m ? t : m; }, '');
      const seen = await P.read(admin, CRAWL, null);
      return res.status(200).json({ ok: true, sig: [users.length, newest, affs.length, affNew].join('|'), users: users.length, affiliates: affs.length, attention: (seen && +seen.attention) || 0 });
    }
    /* FTM prop (owner 14 December 2026). FTM buys and holds the prop account, so everything a member asks
       for lands here: staff confirm the payment in Stripe, buy the account, and carry out the member's stop
       and withdraw requests on it. The figures themselves are the engine's and are never written here. */
    if (op === 'prop_list') {
      const Prop = require('../_lib/prop'), U = require('../_lib/usdt');
      /* Opening the tab reads the chain first, so a coin that arrived a minute ago is already matched when the
         list is drawn; a slow or refused explorer never holds the list, it is said in `sweep`. */
      let sweep = null; try { sweep = await within(8000, U.sweep(admin, { force: true })); } catch (e) { sweep = { ok: false, error: String(e.message || e).slice(0, 120) }; }
      const doc = await Prop.get(admin);
      const crypto = await U.pendingList(admin, 'prop').catch(e => ({ orders: [], unmatched: [], last: null, error: String(e.message || e).slice(0, 120) }));
      const waiting = crypto.orders.filter(o => o.status === 'open' || o.status === 'partial').length;
      return res.status(200).json({ ok: true, orders: (doc.orders || []).slice().reverse(), requests: (doc.requests || []).slice().reverse(), bank: doc.bank || null, updated: doc.updated || null,
        needs: Prop.needs(doc, waiting), canLink: can('finance'), sizes: Prop.SIZE_LIST, crypto, sweep: sweep && { ok: !!sweep.ok, open: sweep.open || 0, matched: (sweep.matched || []).length, error: sweep.error || null, log: sweep.log || [] } });
    }
    /* A crypto order the chain has not matched: a person at FTM confirms it (with the transaction id, which the chain
       then proves, or by hand when the coin is in the wallet and the chain and the order simply do not meet), or
       refuses it. Confirming writes the paid prop order and emails the member exactly as the chain would have. */
    if (op === 'crypto_paid' || op === 'crypto_refuse') {
      if (!can('finance')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
      const U = require('../_lib/usdt'), id = clean(body.id, 20);
      if (!/^[0-9a-f]{12}$/.test(id)) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
      if (op === 'crypto_refuse') {
        const r = await U.refuseOrder(admin, id, by);
        if (!r.ok) return res.status(r.error === 'NOT_FOUND' ? 404 : 400).json(r);
        await logIt(admin, by, 'crypto_refuse', r.order.email, r.order.amount + ' ' + r.order.label + ' · ' + r.order.name);
        return res.status(200).json(r);
      }
      const tx = clean(body.tx, 100).replace(/\s/g, '');
      const r = tx ? await U.claim(admin, id, tx) : await U.confirmByHand(admin, id, by, body.note);
      if (!r.ok) return res.status(r.error === 'NOT_FOUND' ? 404 : 400).json(r);
      if (tx && r.order.status !== 'paid') return res.status(200).json(Object.assign({ partial: true }, r));
      await logIt(admin, by, 'crypto_paid', r.order.email, (tx ? 'tx ' + tx : 'by hand') + ' · ' + r.order.amount + ' ' + r.order.label + ' · ' + r.order.name);
      return res.status(200).json(r);
    }
    /* Linking an account to a member: the one thing the prop flow had nowhere to do (owner 31 December 2026: "I
       can't find ... where to link the prop account to ftm machine and connect it to his prop account so he can
       begin seeing the statistics"). The website connects the account in the engine exactly as the member's own
       wizard would, but as FTM acting for that member, so from that second the engine owns every figure and the
       member's Dashboard and prop page read it live. The kind (prop or normal) is recorded here and sent to the
       engine's prop service; while that service is not built the website says so, it never pretends. */
    if (op === 'prop_link') {
      if (!can('finance')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
      const Prop = require('../_lib/prop'), doc = await Prop.get(admin);
      const id = clean(body.id, 20), kind = Prop.ACCOUNT_KINDS.indexOf(String(body.kind)) !== -1 ? String(body.kind) : 'prop';
      const login = clean(body.login, 40).replace(/\s/g, ''), server = clean(body.server, 80), password = String(body.password || '');
      if (!/^\d{3,20}$/.test(login)) return res.status(400).json({ ok: false, error: 'LOGIN_NEEDED' });
      if (server.length < 3) return res.status(400).json({ ok: false, error: 'SERVER_NEEDED' });
      if (password.length < 4 || password.length > 120) return res.status(400).json({ ok: false, error: 'PASSWORD_NEEDED' });
      let row = id ? (doc.orders || []).find(o => o.id === id) : null;
      if (id && !row) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
      const email = String(row ? row.email : clean(body.email, 160)).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ ok: false, error: 'EMAIL_NEEDED' });
      const u = await findUser(admin, email);
      if (!u) return res.status(404).json({ ok: false, error: 'MEMBER_NOT_FOUND' });
      const style = Prop.STYLES.indexOf(String(body.style)) !== -1 ? String(body.style) : (row ? row.style : 'grow');
      const TIER = { cons: 'CONSERVATIVE', bal: 'BALANCED', grow: 'GROWTH' };
      const r = await within(20000, Engine.callEngine('/api/v1/customer/accounts', { method: 'POST', authSubject: u.id, authEmail: u.email, timeoutMs: 19000,
        body: { broker_server: server, account_number: login, password, risk_tier: TIER[style], growth_acknowledged: true } })).catch(e => ({ ok: false, status: 0, body: { error: 'ENGINE_UNREACHABLE', message: e.message } }));
      if (!r.ok) {
        const eb = r.body || {};
        await logIt(admin, by, 'prop_link_refused', email, 'account ' + login + ' · ' + (eb.error || ('HTTP ' + r.status)));
        return res.status(502).json({ ok: false, error: 'ENGINE_REFUSED', code: eb.error || ('HTTP ' + r.status), message: eb.message || (Array.isArray(eb.issues) ? eb.issues.map(i => i.message).join(' ') : '') });
      }
      const acc = (r.body && (r.body.account || r.body)) || {};
      const accountId = clean(acc.id || acc.account_id || '', 60);
      const now = new Date().toISOString();
      let engineProp = '';
      if (kind === 'prop') {
        /* The engine's prop service (REQ-021): style per prop account. Not built yet on 31 December 2026; its answer
           is recorded as it is, so the console shows whether the engine knows this is a prop account. */
        const pr = accountId ? await within(12000, Engine.callEngine('/api/v1/customer/prop/' + encodeURIComponent(accountId) + '/style', { method: 'PUT', authSubject: u.id, authEmail: u.email, timeoutMs: 11000, body: { style, kind: 'prop' } })).catch(e => ({ ok: false, status: 0, body: { error: e.message } })) : { ok: false, status: 0, body: { error: 'NO_ACCOUNT_ID' } };
        engineProp = pr.ok ? 'ok' : ('not yet: ' + ((pr.body && pr.body.error) || ('HTTP ' + pr.status)));
        if (!row) {
          const size = Prop.SIZES.indexOf(String(body.size)) !== -1 ? String(body.size) : '100';
          row = { id: Prop.id(), email, size, style, fee: Prop.FEE[size], at: now, paid: 'confirmed', paidAt: now, stage: 'paid', via: 'staff', ref: 'staff_link', note: 'Linked by ' + by + ' without an order' };
          doc.orders = (doc.orders || []).concat([row]);
        }
        Object.assign(row, { account: login, accountId, server, kind: 'prop', style, stage: 'live', stageAt: now, linkedAt: now, linkedBy: by, engineProp });
        await Prop.save(admin, doc, by);
      }
      const name = (u.user_metadata && (u.user_metadata.full_name || u.user_metadata.name)) || '';
      const mail = kind === 'prop' ? await Prop.liveEmail(email, name, row.size, login).catch(e => 'failed: ' + e.message)
        : await Prop.linkedEmail(email, name, login).catch(e => 'failed: ' + e.message);
      await logIt(admin, by, 'prop_link', email, kind + ' account ' + login + (engineProp ? ' · engine prop ' + engineProp : '') + ' · email ' + mail);
      await Rec.add(admin, { kind: 'member', who: email, role: 'member', what: 'account_linked', target: login, detail: kind + ' · by ' + by + ' · email ' + mail }).catch(() => {});
      return res.status(200).json({ ok: true, order: row || null, account: { id: accountId, number: login, kind }, engineProp, email: mail });
    }
    if (op === 'prop_bank') {
      const Prop = require('../_lib/prop'), doc = await Prop.get(admin);
      const was = Prop.bankOf(doc.bank), now = Prop.bankOf(body.bank);
      doc.bank = now;
      await Prop.save(admin, doc, by);
      /* The record says which account changed and its last four figures, never the whole number. */
      const tail = v => v ? '\u2026' + String(v).replace(/\s/g, '').slice(-4) : 'empty';
      const say = b => 'euro ' + tail(b.eur.iban) + ' \u00b7 naira ' + tail(b.ngn.account);
      await changed(admin, by, 'prop_bank', 'FTM prop transfers', say(was), say(now), 'Where FTM takes a local transfer for a prop account');
      await logIt(admin, by, 'prop_bank', 'FTM prop transfers', say(now));
      return res.status(200).json({ ok: true, bank: now });
    }
    if (op === 'prop_paid' || op === 'prop_stage' || op === 'prop_request') {
      const Prop = require('../_lib/prop'), doc = await Prop.get(admin), id = String(body.id || '').slice(0, 20);
      const now = new Date().toISOString();
      if (op === 'prop_request') {
        const row = (doc.requests || []).find(r => r.id === id);
        if (!row) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
        const st = Prop.STATES.indexOf(String(body.state)) !== -1 ? String(body.state) : null;
        if (!st || st === 'open') return res.status(400).json({ ok: false, error: 'STATE_UNKNOWN' });
        row.state = st; row.doneAt = now; if (body.note) row.note = String(body.note).slice(0, 500);
        await Prop.save(admin, doc, by);
        await logIt(admin, by, 'prop_request', row.email, row.kind + ' ' + st);
        return res.status(200).json({ ok: true, request: row });
      }
      const row = (doc.orders || []).find(o => o.id === id);
      if (!row) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
      if (op === 'prop_paid') {
        const pd = Prop.PAID.indexOf(String(body.paid)) !== -1 ? String(body.paid) : null;
        if (!pd) return res.status(400).json({ ok: false, error: 'PAID_UNKNOWN' });
        const wasPaid = row.paid;
        row.paid = pd; row.paidAt = now; if (body.ref) row.ref = String(body.ref).slice(0, 60);
        /* A transfer or card payment confirmed by hand tells the member the same as the webhook does. */
        if (pd === 'confirmed' && wasPaid !== 'confirmed') row.note = ((row.note ? row.note + ' · ' : '') + 'email ' + await Prop.paidEmail(row.email, row.payer, row.size).catch(e => 'failed: ' + e.message)).slice(0, 500);
      } else {
        const stg = Prop.STAGES.indexOf(String(body.stage)) !== -1 ? String(body.stage) : null;
        if (!stg) return res.status(400).json({ ok: false, error: 'STAGE_UNKNOWN' });
        /* The stage only ever moves forward: the engine owns credentials and live, and a member must never
           see the setting-up go backwards. */
        if (Prop.STAGES.indexOf(stg) < Prop.STAGES.indexOf(row.stage)) return res.status(409).json({ ok: false, error: 'STAGE_BACKWARDS' });
        /* 'live' is reached by linking the account (prop_link), never by a word: a member must never read
           "trading" over an account FTM has not connected. */
        if (stg === 'live' && !row.account) return res.status(400).json({ ok: false, error: 'LINK_FIRST' });
        row.stage = stg; row.stageAt = now;
      }
      if (body.note) row.note = String(body.note).slice(0, 500);
      await Prop.save(admin, doc, by);
      await logIt(admin, by, op, row.email, (op === 'prop_paid' ? row.paid : row.stage) + ' ' + row.size);
      return res.status(200).json({ ok: true, order: row });
    }

    if (op === 'aff_list') return res.status(200).json(await require('../_lib/affiliate').staffList(admin));
    if (op === 'aff_approve' || op === 'aff_reject') {
      const Aff = require('../_lib/affiliate'), r = op === 'aff_approve' ? await Aff.approve(admin, body.code) : await Aff.reject(admin, body.code);
      if (r.ok && op === 'aff_approve') { try { await require('../_lib/affMail').approved(r.aff, r.link, { rate: Aff.RATE * 100, discount: Aff.DISCOUNT_PCT, holdDays: Aff.HOLD_DAYS, minPayout: Aff.MIN_PAYOUT }); } catch (e) { r.mailError = e.message; } }
      if (r.aff) r.aff = { code: r.aff.code, status: r.aff.status, promoError: r.aff.promoError || null };
      return res.status(r.ok ? 200 : 400).json(r);
    }
    if ((op === 'aff_master' || op === 'aff_unmaster') && !can('aff_master')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
    if (op === 'aff_master' || op === 'aff_unmaster') { const r = await require('../_lib/affiliate').setMaster(admin, body.code, op === 'aff_master', by); return res.status(r.ok ? 200 : 400).json(r); }
    if (op === 'aff_promo') { const r = await require('../_lib/affiliate').retryPromo(admin, body.code); return res.status(200).json(r); }
    if (op === 'aff_paid') { const r = await require('../_lib/affiliate').markPaid(admin, body.code, by, body.tx); return res.status(r.ok ? 200 : 400).json(r); }
    if (op === 'aff_revoke' || op === 'aff_restore') { const Aff = require('../_lib/affiliate'), r = op === 'aff_revoke' ? await Aff.revoke(admin, body.code, by) : await Aff.restore(admin, body.code); if (r.aff) r.aff = { code: r.aff.code, status: r.aff.status }; return res.status(r.ok ? 200 : 400).json(r); }
    /* Earn daily, the paid package inside Subscribe and earn (owner 15 December 2026).
       Approving a person onto it, setting what FTM puts up for a day and paying them is money, so those need
       the finance right. Any staff may read the list and reject a star, which is the spot check. The amount
       FTM puts up a day lives HERE and nowhere a member can see it. */
    if (op === 'earn_list' || op === 'earn_person' || op === 'earn_reject' || op === 'earn_live' ||
        op === 'earn_status' || op === 'earn_pay' || op === 'earn_rate' || op === 'earn_pot' || op === 'earn_link') {
      const E = require('../_lib/earnday');
      if ((op === 'earn_status' || op === 'earn_pay' || op === 'earn_rate' || op === 'earn_pot' || op === 'earn_live' || op === 'earn_link') && !can('finance')) return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
      const doc = await E.read(admin);
      const sum = p => {
        const days = E.history(doc, p, E.today(), 400), t = E.totals(days), paid = E.paidTo(doc, p.email);
        /* Owner 18 December 2026: paid at the end of the week, so the console reads the week, not the day. */
        return Object.assign({}, p, { earned: t.euros, days: t.days, fullDays: t.fullDays, stars: t.stars, possible: t.possible, paid, owed: E.money(t.euros - paid), today: E.dayFor(doc, p, E.today()), week: E.weekFor(days, E.today()) });
      };
      if (op === 'earn_list') {
        /* Everything a member only said they did, newest first, so a reviewer can look at it. */
        const said = doc.steps.filter(s => s.state === 'declared').sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 400);
        const stars = E.starsOn(doc, E.today());
        /* The open pay week: every day of it that members can still finish, and what each of those days holds
           so far, so the console can see what the week will cost before it is paid (owner 18 December 2026). */
        const openDays = E.openDays();
        const week = { from: E.weekOf(E.today()), to: E.weekDays(E.today())[6], closes: new Date(E.paidAt(E.today())).toISOString(),
          open: openDays, days: openDays.map(d => ({ date: d, stars: E.starsOn(doc, d).total, week: E.weekOf(d), closes: new Date(E.paidAt(d)).toISOString() })) };
        return res.status(200).json({ ok: true, pot: doc.pot, stars: stars.total, week, links: doc.links, live: doc.live, networks: E.NETWORKS, today: E.playlistFor(doc, E.today()), people: doc.people.map(sum), declared: said, payouts: doc.payouts.slice(-200).reverse() });
      }
      if (op === 'earn_pot' || op === 'earn_rate') {
        /* One fixed amount a day for everybody, shared between every star earned that day (owner 15 Dec 2026).
           No member ever sees it: it is FTM's own figure and it stays in this console. */
        const was = doc.pot, now = E.money(body.pot != null ? body.pot : body.rate);
        if (!(now > 0)) return res.status(400).json({ ok: false, error: 'POT_UNKNOWN' });
        doc.pot = now;
        await E.write(admin, doc);
        await logIt(admin, by, 'earn_pot', 'earn-daily', now + ' EUR a day, shared between every star');
        await changed(admin, by, 'Earn daily: what FTM puts up a day', 'earn-daily', was, now);
        return res.status(200).json({ ok: true, pot: doc.pot });
      }
      if (op === 'earn_link') {
        /* Where FTM's post of that video lives on that channel. Watch opens this, so the member likes,
           comments, shares and reposts on the post itself (owner 15 December 2026). */
        const net = String(body.net || ''), id = E.vid(body.vid), url = String(body.url || '').trim().slice(0, 300);
        if (E.NETWORK_KEYS.indexOf(net) === -1) return res.status(400).json({ ok: false, error: 'CHANNEL_UNKNOWN' });
        if (!id) return res.status(400).json({ ok: false, error: 'VIDEO_UNKNOWN' });
        if (url && !/^https:\/\//.test(url)) return res.status(400).json({ ok: false, error: 'LINK_UNKNOWN' });
        const key = id + '|' + net, was = doc.links[key] || '';
        if (url) doc.links[key] = url; else delete doc.links[key];
        await E.write(admin, doc);
        await logIt(admin, by, 'earn_link', key, url || 'removed');
        await changed(admin, by, 'Earn daily post address', key, was, url);
        return res.status(200).json({ ok: true, links: doc.links });
      }
      if (op === 'earn_live') {
        const net = String(body.net || '');
        if (E.NETWORK_KEYS.indexOf(net) === -1) return res.status(400).json({ ok: false, error: 'CHANNEL_UNKNOWN' });
        const was = doc.live.slice().sort().join(' '), had = doc.live.indexOf(net) !== -1;
        doc.live = had ? doc.live.filter(x => x !== net) : doc.live.concat([net]);
        await E.write(admin, doc);
        await logIt(admin, by, 'earn_live', net, had ? 'not counted' : 'one star a day');
        await changed(admin, by, 'Earn daily channels', 'earn-daily', was, doc.live.slice().sort().join(' '));
        return res.status(200).json({ ok: true, live: doc.live });
      }

      if (op === 'earn_pot' || op === 'earn_link') return res.status(400).json({ ok: false, error: 'ACTION_UNKNOWN' });
      const target = E.mail(body.email);
      const person = doc.people.filter(p => p.email === target)[0];
      if (!person) return res.status(400).json({ ok: false, error: 'PERSON_UNKNOWN' });

      if (op === 'earn_person') return res.status(200).json({ ok: true, person: sum(person), history: E.history(doc, person, E.today(), 120) });

      if (op === 'earn_status') {
        const wasStatus = person.status;
        if (body.status != null && ['active', 'paused', 'ended'].indexOf(String(body.status)) !== -1) person.status = String(body.status);
        if (body.note != null) person.note = String(body.note).slice(0, 200);
        person.decidedBy = by;
        /* Owner 15 December 2026: "Such emails should exist." The moment a place is opened, the member is
           told, once. `welcomed` makes sure a second Active never sends it again. */
        let mailed = false;
        if (person.status === 'active' && wasStatus !== 'active' && !person.welcomed) {
          /* A mail that cannot be sent never stops a place being opened. */
          try {
            const u = (await allUsers(admin)).find(x => String(x.email || '').toLowerCase() === target);
            if (u) {
              await Notices.custom(admin, u, {
                subject: 'Your Sub-Earn place is open',
                title: 'Congratulations. You can earn from Sub-Earn today',
                text: 'Your place in Subscribe and earn is open from today.\n\nOpen Sub-Earn in your client area. Every channel FTM is on is worth one star a day: tap Watch, FTM\'s post opens on that channel, and while you are there you like it, comment, share it and repost it. Stay to the end of the video and the star is counted by itself.\n\nWhat you earn is on your Sub-Earn page and in your Portfolio, and it grows with every star.',
                button: 'Open Sub-Earn', link: 'https://www.ftmwealthnation.com/?open=earn'
              });
              person.welcomed = new Date().toISOString(); mailed = true;
            }
          } catch (e) { console.error('earn welcome mail', String(e && e.message || e).slice(0, 120)); }
        }
        await E.write(admin, doc);
        await logIt(admin, by, 'earn_status', target, person.status + (mailed ? ' (congratulations email sent)' : ''));
        await changed(admin, by, 'Earn daily status', target, wasStatus, person.status);
        return res.status(200).json({ ok: true, person: sum(person), mailed: mailed });
      }

      if (op === 'earn_reject') {
        const date = E.day(body.date), net = String(body.net || ''), id = E.vid(body.vid), what = String(body.step || '');
        const row = doc.steps.filter(s => s.email === target && s.date === date && s.net === net && s.vid === id && s.step === what)[0];
        if (!row) return res.status(400).json({ ok: false, error: 'STEP_UNKNOWN' });
        const was = row.state;
        row.state = body.restore ? 'declared' : 'rejected';
        row.by = by;
        await E.write(admin, doc);
        await logIt(admin, by, 'earn_reject', target, date + ' ' + net + ' ' + what + ' ' + row.state);
        await changed(admin, by, 'Earn daily step', target + ' ' + date + ' ' + net + ' ' + what, was, row.state);
        return res.status(200).json({ ok: true, person: sum(person) });
      }

      if (op === 'earn_pay') {
        const days = E.history(doc, person, E.today(), 400), t = E.totals(days);
        const owed = E.money(t.euros - E.paidTo(doc, target));
        const euros = body.euros != null ? E.money(body.euros) : owed;
        if (!(euros > 0)) return res.status(400).json({ ok: false, error: 'NOTHING_OWED' });
        const worked = days.filter(d => d.earned.length);
        doc.payouts.push({
          email: target, from: (worked.length ? worked[worked.length - 1].date : E.today()), to: E.today(),
          days: worked.length, euros, paidAt: new Date().toISOString(), by, note: String(body.note || '').slice(0, 200)
        });
        await E.write(admin, doc);
        await logIt(admin, by, 'earn_pay', target, euros + ' EUR');
        await changed(admin, by, 'Earn daily paid', target, '', euros + ' EUR', String(body.note || ''));
        return res.status(200).json({ ok: true, person: sum(person) });
      }
    }
    if (op === 'team') {
      const T = await StaffLib.team(admin, true), users = await allUsers(admin), byMail = {}; users.forEach(u => { if (u.email) byMail[u.email.toLowerCase()] = u; });
      const row = (e, r, fixed, extra) => { const u = byMail[e]; return Object.assign({ email: e, role: r, fixed: !!fixed, has_login: !!u, confirmed: !!(u && u.email_confirmed_at), last_login: u ? u.last_sign_in_at || null : null }, extra || {}); };
      const hr = can('finance') || can('team');
      const pay = m => Object.assign(can('finance') ? { salary: m.salary || null, paid: Array.isArray(m.paid) ? m.paid : [] } : {}, hr ? { job: m.job || null } : {});
      const list = StaffLib.owners().map(e => row(e, 'owner', true, pay(T.find(m => m.email === e) || {}))).concat(T.filter(m => StaffLib.owners().indexOf(m.email) === -1).map(m => row(m.email, m.role, false, Object.assign({ name: m.name || '', added_by: m.by || '', added_at: m.at || null, perms: m.perms || [] }, pay(m)))));
      users.forEach(u => { const e = String(u.email || '').toLowerCase(); if (/@ftmwealthnation\.com$/.test(e) && !list.some(x => x.email === e)) list.push(row(e, 'staff', true)); });
      return res.status(200).json({ ok: true, me: by, members: list, perms: StaffLib.PERMS, pay: can('finance'), hr: hr });
    }
    if (op === 'team_add' || op === 'team_role' || op === 'team_remove') {
      const e = String(body.email || '').trim().toLowerCase(), r = ['owner', 'staff', 'support'].indexOf(body.role) !== -1 ? body.role : 'support';
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(e)) return res.status(400).json({ ok: false, error: 'EMAIL_INVALID' });
      if (StaffLib.owners().indexOf(e) !== -1) return res.status(400).json({ ok: false, error: 'FIXED_OWNER' });
      if (r === 'owner' && role !== 'owner') return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
      if (e === String(by).toLowerCase()) return res.status(400).json({ ok: false, error: 'NOT_YOURSELF' });
      const T = (await StaffLib.team(admin, true)).slice(), i = T.findIndex(m => m.email === e);
      if (op === 'team_remove') {
        if (i === -1) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
        T.splice(i, 1); await StaffLib.saveTeam(admin, T);
        const u = (await allUsers(admin)).find(x => String(x.email || '').toLowerCase() === e);
        if (u) await admin.auth.admin.updateUserById(u.id, { app_metadata: Object.assign({}, u.app_metadata || {}, { ftm_revoked_at: new Date().toISOString(), ftm_devices: [] }) });
        await logIt(admin, by, 'team_remove', e, 'Removed from staff and signed out');
        return res.status(200).json({ ok: true, message: e + ' is no longer staff and was signed out.' });
      }
      if (op === 'team_role') {
        if (i === -1) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
        T[i] = Object.assign({}, T[i], { role: r }); await StaffLib.saveTeam(admin, T); await logIt(admin, by, 'team_role', e, r);
        return res.status(200).json({ ok: true, message: e + ' is now ' + r + '.' });
      }
      const name = clean(body.name, 60);
      if (i === -1) T.push({ email: e, role: r, name, by, at: new Date().toISOString() }); else T[i] = Object.assign({}, T[i], { role: r, name: name || T[i].name });
      await StaffLib.saveTeam(admin, T);
      const u = (await allUsers(admin)).find(x => String(x.email || '').toLowerCase() === e);
      let msg;
      if (!u || !u.last_sign_in_at) { await Tpl.sendPasswordEmail(admin, e, { free: true, fresh: !!u, name }); msg = e + ' was added as ' + r + '. They got an email to create their password; the FTM staff menu appears after they log in.'; }
      else { await Notices.custom(admin, u, { subject: 'You now have access to the FTM staff console', title: 'Welcome to the FTM team', text: 'You were added to the FTM staff console as ' + r + '.\n\nLog in as usual: the menu now shows FTM staff.', button: 'Open FTM', link: 'https://www.ftmwealthnation.com/' }); msg = e + ' was added as ' + r + '. They see FTM staff at their next login.'; }
      await logIt(admin, by, 'team_add', e, r);
      return res.status(200).json({ ok: true, message: msg });
    }

    /* What FTM pays a member of staff (owner 15 December 2026: the Portfolio shows "from FTM staff. That is if you
       are a paid staff. If not, it shows 0"). The salary and every payment live on the person's own row in the
       private staff document; the member reads only their own row, through /api/v1/customer/pay. */
    if (op === 'team_pay' || op === 'team_paid') {
      const e = String(body.email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(e)) return res.status(400).json({ ok: false, error: 'EMAIL_INVALID' });
      const T = (await StaffLib.team(admin, true)).slice(), i = seatIn(T, e);
      if (i === -1) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
      const cur = ['EUR', 'USD', 'GBP', 'NGN'].indexOf(String(body.cur || '').toUpperCase()) !== -1 ? String(body.cur).toUpperCase() : 'EUR';
      const amt = body.amount === '' || body.amount == null ? null : Math.round(Math.max(0, +body.amount || 0) * 100) / 100;
      if (op === 'team_pay') {
        const cyc = ['month', 'year', 'week', 'once'].indexOf(body.cycle) !== -1 ? body.cycle : 'month';
        const was = T[i].salary ? T[i].salary.amount + ' ' + T[i].salary.cur + ' a ' + T[i].salary.cycle : 'nothing';
        T[i] = Object.assign({}, T[i], { salary: amt == null ? null : { amount: amt, cur: cur, cycle: cyc } });
        await StaffLib.saveTeam(admin, T);
        const now = amt == null ? 'nothing' : amt + ' ' + cur + ' a ' + cyc;
        await logIt(admin, by, 'team_pay', e, now);
        await changed(admin, by, 'staff_pay', e, was, now, 'What FTM pays this person for their work');
        return res.status(200).json({ ok: true, message: amt == null ? e + ' is not paid a salary now.' : 'FTM pays ' + e + ' ' + now + '.' });
      }
      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '')) ? String(body.date) : new Date().toISOString().slice(0, 10);
      if (amt == null || amt <= 0) return res.status(400).json({ ok: false, error: 'AMOUNT_NEEDED' });
      const paid = (Array.isArray(T[i].paid) ? T[i].paid : []).slice(0, 400);
      paid.push({ date: date, amount: amt, cur: cur, note: clean(body.note, 200), by: by, at: new Date().toISOString() });
      paid.sort((a, b) => String(a.date).localeCompare(String(b.date)));
      T[i] = Object.assign({}, T[i], { paid: paid });
      await StaffLib.saveTeam(admin, T);
      await logIt(admin, by, 'team_paid', e, amt + ' ' + cur + ' on ' + date);
      await changed(admin, by, 'staff_paid', e, '', amt + ' ' + cur + ' on ' + date, clean(body.note, 200));
      return res.status(200).json({ ok: true, message: 'Paid ' + amt + ' ' + cur + ' to ' + e + ' on ' + date + '.' });
    }

    /* The employment record (owner 14 December 2026: "records of basically everything ... we were trying to track the
       people who are employed and how long their contracts were, and we can't even find"). Job, kind of contract, the
       day it started, how many months it runs, the day it ends and where it stands. It lives on the person's own row
       in the private staff document, never in the public code, and every change is written to the permanent record. */
    if (op === 'team_job') {
      if (!(can('finance') || can('team'))) return res.status(403).json({ ok: false, error: 'HR_ONLY' });
      const e = String(body.email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(e)) return res.status(400).json({ ok: false, error: 'EMAIL_INVALID' });
      const T = (await StaffLib.team(admin, true)).slice(), i = seatIn(T, e);
      if (i === -1) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
      const KIND = ['employee', 'contractor', 'intern', 'advisor', 'volunteer'], ST = ['active', 'notice', 'paused', 'ended'];
      const kind = KIND.indexOf(body.kind) !== -1 ? body.kind : 'contractor';
      const status = ST.indexOf(body.status) !== -1 ? body.status : 'active';
      const started = /^\d{4}-\d{2}-\d{2}$/.test(String(body.started || '')) ? String(body.started) : '';
      const months = body.months === '' || body.months == null ? null : Math.min(600, Math.max(1, Math.round(+body.months || 0))) || null;
      const title = clean(body.title, 80), notes = clean(body.notes, 300);
      const job = (title || started || months || notes || kind !== 'contractor' || status !== 'active')
        ? { title: title, kind: kind, started: started, months: months, ends: StaffLib.jobEnds(started, months), status: status, notes: notes, by: by, at: new Date().toISOString() }
        : null;
      const say = j => !j ? 'no contract on record' : [j.title || j.kind, j.kind, j.started ? 'from ' + j.started : '', j.months ? j.months + ' months' : 'open-ended', j.ends ? 'to ' + j.ends : '', j.status].filter(Boolean).join(' · ');
      const was = say(T[i].job || null);
      T[i] = Object.assign({}, T[i], { job: job });
      await StaffLib.saveTeam(admin, T);
      await logIt(admin, by, 'team_job', e, say(job));
      await changed(admin, by, 'staff_job', e, was, say(job), 'The employment record: job, contract and its dates');
      return res.status(200).json({ ok: true, message: job ? e + ': ' + say(job) + '.' : e + ' has no contract on record now.', job: job });
    }

    if (op === 'dashboard') {
      const [users, prof, cr] = await Promise.all([allUsers(admin), allProfiles(admin), crawl(admin, !!body.force)]);
      const now = Date.now(), paidIds = new Set(Object.keys(prof).filter(k => prof[k].indexOf('auto') !== -1)), invIds = new Set(Object.keys(prof).filter(k => prof[k].indexOf('invest') !== -1));
      const days = []; for (let i = 29; i >= 0; i--) { const d = new Date(now - i * day).toISOString().slice(0, 10); days.push({ d, signups: 0, logins: 0 }); }
      const dmap = {}; days.forEach(x => { dmap[x.d] = x; });
      users.forEach(u => { const c = String(u.created_at || '').slice(0, 10); if (dmap[c]) dmap[c].signups++; const l = String(u.last_sign_in_at || '').slice(0, 10); if (dmap[l]) dmap[l].logins++; });
      const accounts = [], money = {}; let open = 0, trading = 0;
      (cr.customers || []).forEach(c => (c.accounts || []).forEach(a => { accounts.push(Object.assign({ email: c.email, uid: c.uid }, a)); if (a.trading) trading++; open += a.open; const k = a.currency || '?'; money[k] = money[k] || { balance: 0, equity: 0, floating: 0, accounts: 0 }; money[k].balance += a.balance; money[k].equity += a.equity; money[k].floating += a.floating; money[k].accounts++; }));
      const count = (f) => accounts.reduce((o, a) => { const k = f(a) || 'unknown'; o[k] = (o[k] || 0) + 1; return o; }, {});
      let pay = null; try { const ly = new Date(now); const since = Date.UTC(ly.getUTCFullYear() - 1, 0, 1); const stripeAll = await stripePayments(since); const usdtAll = await require('../_lib/usdt').paymentsList(admin).catch(() => []); const all = (stripeAll || usdtAll.length) ? (stripeAll || []).concat(usdtAll) : null; const list = all && all.filter(p => Date.parse(p.at) >= now - 90 * day); if (list) { const mStart = new Date(); mStart.setUTCDate(1); mStart.setUTCHours(0, 0, 0, 0); const sum = (L) => L.reduce((o, p) => { o[p.currency] = (o[p.currency] || 0) + p.amount; return o; }, {});
        pay = { mtd: sum(list.filter(p => Date.parse(p.at) >= mStart.getTime())), d30: sum(list.filter(p => Date.parse(p.at) >= now - 30 * day)), d90: sum(list), count30: list.filter(p => Date.parse(p.at) >= now - 30 * day).length,
          plans: list.reduce((o, p) => { const k = p.plan || planOf(p.link); o[k] = (o[k] || 0) + 1; return o; }, {}), recent: list.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12).map(p => Object.assign({ plan: p.plan || planOf(p.link) }, p)),
          // owner 2 Dec 2026: every staff figure has a period; the page filters these dated rows (since 1 January last year)
          list: all.sort((a, b) => b.at.localeCompare(a.at)).map(p => ({ at: p.at, amount: p.amount, currency: p.currency, plan: p.plan || planOf(p.link), email: p.email, via: p.via || 'Stripe' })) }; } } catch (e) { console.error('staff stripe', e.message); }
      const idx = await P.read(admin, 'index.json', { members: {} }), pres = await P.read(admin, 'presence.json', {}), posts = (await P.read(admin, 'posts.json', { posts: [] })).posts;
      const stats = { customers: users.length, paying: paidIds.size, investors: invIds.size, free: users.filter(u => !(prof[u.id] || []).length).length,
        new_1d: users.filter(u => now - Date.parse(u.created_at) < day).length, new_7d: users.filter(u => now - Date.parse(u.created_at) < 7 * day).length, new_30d: users.filter(u => now - Date.parse(u.created_at) < 30 * day).length,
        active_1d: users.filter(u => now - Date.parse(u.last_sign_in_at || 0) < day).length, active_7d: users.filter(u => now - Date.parse(u.last_sign_in_at || 0) < 7 * day).length,
        paying_with_account: (cr.customers || []).filter(c => (c.accounts || []).length).length, accounts: accounts.length, trading, open_positions: open, real: accounts.filter(a => a.mode === 'REAL').length, demo: accounts.filter(a => a.mode === 'DEMO').length,
        community: Object.keys(idx.members).length, online: Object.keys(pres).filter(k => now - Date.parse(pres[k]) < 300000).length, posts_7d: posts.filter(x => now - Date.parse(x.t) < 7 * day).length };
      stats.no_account = (cr.customers || []).filter(c => c.accounts && !c.accounts.length).length;
      stats.attention = accounts.filter(a => !(a.status === 'ACTIVE' || a.status === 'PAUSED' && a.reason === 'PAUSED')).length;
      stats.conversion = stats.customers ? Math.round(stats.paying / stats.customers * 1000) / 10 : 0;
      // sign-ups by link (?start=ig|fb|tt|yt|wa...), last 30 days and all time
      stats.sources_30d = users.filter(u => now - Date.parse(u.created_at) < 30 * day).reduce((o, u) => { const k = (u.user_metadata && u.user_metadata.ftm_src) || 'direct'; o[k] = (o[k] || 0) + 1; return o; }, {});
      // Where each person is (owner 11 Dec 2026: "where are the people in FTM coming from?"). Three sources,
      // best first: the Know Your Customer country they gave us, the country they chose in the Community, and
      // the country they signed up from. The last one is new, so older members only have one if they gave it.
      let midOf = null; try { midOf = require('./community.js')._midOf; } catch (e) {}
      const kycCc = {}; (cr.customers || []).forEach(c => { if (c.cc) kycCc[c.uid] = c.cc; });
      const ccOf = u => {
        if (kycCc[u.id]) return kycCc[u.id];
        if (midOf) { const m = idx.members[midOf(u.id)]; const c = m && cc2(m.country); if (c) return c; }
        return cc2(u.user_metadata && u.user_metadata.ftm_cc) || '';
      };
      const ccWhere = u => kycCc[u.id] ? 'kyc' : (midOf && idx.members[midOf(u.id)] && cc2(idx.members[midOf(u.id)].country)) ? 'community' : (u.user_metadata && u.user_metadata.ftm_cc) ? 'signup' : '';
      // affiliates: the country they typed when applying, else the one they applied from
      const affAll = Object.values((await require('../_lib/affiliate').idx(admin)).affs || {});
      const countries = {};
      const bump = (cc, k) => { if (!cc) return; (countries[cc] = countries[cc] || { people: 0, paying: 0, investors: 0, affiliates: 0 })[k]++; };
      users.forEach(u => { const cc = ccOf(u); bump(cc, 'people'); if (paidIds.has(u.id)) bump(cc, 'paying'); if (invIds.has(u.id)) bump(cc, 'investors'); });
      affAll.forEach(a => { if (a.status === 'rejected') return; bump(cc2(a.cc) || cc2(a.country), 'affiliates'); });
      const geo = { countries: Object.keys(countries).map(cc => Object.assign({ cc, name: ccName(cc) }, countries[cc])).sort((a, b) => (b.people + b.affiliates) - (a.people + a.affiliates) || a.name.localeCompare(b.name)),
        known: users.filter(u => ccOf(u)).length, total: users.length,
        by_source: users.reduce((o, u) => { const w = ccWhere(u); if (w) o[w] = (o[w] || 0) + 1; return o; }, {}),
        affiliates_known: affAll.filter(a => a.status !== 'rejected' && (cc2(a.cc) || cc2(a.country))).length,
        affiliates_total: affAll.filter(a => a.status !== 'rejected').length };
      // dated rows (no names or emails) so the board can show any period: [joined, last login, source, kind p/i/f, country]
      const ev = { users: users.map(u => [Date.parse(u.created_at) || 0, Date.parse(u.last_sign_in_at || 0) || 0, (u.user_metadata && u.user_metadata.ftm_src) || 'direct', paidIds.has(u.id) ? 'p' : invIds.has(u.id) ? 'i' : (prof[u.id] || []).length ? 'o' : 'f', ccOf(u)]), posts: posts.map(x => Date.parse(x.t) || 0),
        affs: affAll.filter(a => a.status !== 'rejected').map(a => [Date.parse(a.applied || a.approved || 0) || 0, cc2(a.cc) || cc2(a.country)]) };
      if (role === 'support') pay = null;
      return res.status(200).json({ ok: true, role, at: cr.at, crawl_ms: cr.ms, stats, days, ev, geo, money, by_status: count(a => a.status), by_tier: count(a => a.tier), by_broker: count(a => a.broker), payments: pay,
        accounts: accounts.sort((a, b) => b.equity - a.equity), problems: problems(users, prof, cr),
        free: users.filter(u => !(prof[u.id] || []).length).map(u => { const m = u.user_metadata || {}; return { uid: u.id, email: u.email || '', name: String(m.full_name || m.name || [m.first_name, m.last_name].filter(Boolean).join(' ') || '').slice(0, 60), joined: u.created_at || null, last: u.last_sign_in_at || null, confirmed: !!u.email_confirmed_at }; }).sort((a, b) => String(b.joined || '').localeCompare(String(a.joined || ''))) });
    }

    if (op === 'lookup') {
      const u = await findUser(admin, body.q); if (!u) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
      const hr = can('finance') || can('team');
      const [c, company] = await Promise.all([customer360(admin, u), company360(admin, u.email, { finance: can('finance') })]);
      c.company = company;
      c.can = { owner: role === 'owner', shares: can('shares'), finance: can('finance'), team: can('team'), hr: hr };
      return res.status(200).json({ ok: true, customer: c });
    }
    /* What this person IS inside FTM, changed from their own page (owner 17 December 2026: "to make the person
       things, it remains the outright right of the owner"). Only an owner writes it, only with the six-digit
       code, and the change goes into the permanent record with the words that were there before. The share
       figures themselves are never typed: the row carries what the owner gives it (the percentage for a
       principal or public shareholder, the amount lost for a founding member) and the board's rule works out
       the rest, so this page and the member's own page can never disagree. */
    if (op === 'person_shares') {
      if (role !== 'owner') return res.status(403).json({ ok: false, error: 'OWNERS_ONLY' });
      const e = String(body.email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(e)) return res.status(400).json({ ok: false, error: 'EMAIL_INVALID' });
      const B = require('../_lib/board'), Fin2 = require('../_lib/finance'), doc = await B.get(admin);
      const holders = (doc.holders || []).slice();
      const idx = holders.map((h, i) => [h, i]).filter(x => x[0].email && String(x[0].email).toLowerCase() === e).map(x => x[1]);
      const say = h => !h ? 'no shareholder row' : [B.groupName(h.group, Fin2.SPLIT), h.share != null ? h.share + '%' : '', +h.lost > 0 ? 'put in ' + h.lost + ' ' + (h.lostCur || 'EUR') : '', h.since || '', h.role || ''].filter(Boolean).join(' · ');
      const was = idx.length ? idx.map(i => say(holders[i])).join(' | ') : 'no shareholder row';
      if (body.remove) {
        if (!idx.length) return res.status(404).json({ ok: false, error: 'NOT_A_SHAREHOLDER' });
        const want = String(body.id || '');
        const kill = want ? idx.filter(i => holders[i].id === want) : idx;
        if (!kill.length) return res.status(404).json({ ok: false, error: 'NOT_A_SHAREHOLDER' });
        kill.sort((a, b) => b - a).forEach(i => holders.splice(i, 1));
        doc.holders = holders;
        const r = await B.save(admin, doc, by); if (!r.ok) return res.status(400).json(r);
        await logIt(admin, by, 'person_shares', e, 'removed');
        await changed(admin, by, 'shareholders', e, was, 'no shareholder row', 'Taken off the FTM shareholders');
        return res.status(200).json({ ok: true, message: 'This person is no longer a shareholder.', company: await company360(admin, e, { finance: can('finance') }) });
      }
      const group = B.GROUPS.indexOf(body.group) !== -1 ? body.group : 'public';
      const n = v => { if (v === '' || v == null) return null; const x = +v; return isFinite(x) ? Math.round(x * 100) / 100 : null; };
      const share = group === 'early' ? null : n(body.share);
      const lost = group === 'early' ? n(body.lost) : null;
      if (group !== 'early' && (share == null || share <= 0 || share > 100)) return res.status(400).json({ ok: false, error: 'SHARE_NEEDED' });
      if (group === 'early' && (lost == null || lost <= 0)) return res.status(400).json({ ok: false, error: 'AMOUNT_NEEDED' });
      const want = String(body.id || '');
      /* One row per group: a person can hold shares as a principal or public shareholder AND as a founding
         member, so saving one group never overwrites the other (owner 18 December 2026). */
      const i = want ? idx.filter(x => holders[x].id === want)[0] : idx.filter(x => holders[x].group === group)[0];
      const name = clean(body.name, 80) || (i != null ? holders[i].name : '') || e.split('@')[0];
      const row = Object.assign({}, i != null ? holders[i] : {}, { email: e, name: name, group: group, share: share, lost: lost,
        lostCur: String(body.lostCur || (i != null && holders[i].lostCur) || 'EUR'),
        since: String(body.since || (i != null && holders[i].since) || ''), serial: clean(body.serial, 12) || (i != null ? holders[i].serial : ''),
        role: clean(body.role, 60), unit: clean(body.unit, 60), note: clean(body.note, 400) });
      if (i != null) holders[i] = row; else holders.push(row);
      doc.holders = holders;
      const r = await B.save(admin, doc, by); if (!r.ok) return res.status(400).json(r);
      const saved = (r.holders || []).filter(h => String(h.email || '').toLowerCase() === e);
      const now = saved.map(say).join(' | ');
      /* Nobody is approved in silence (owner 20 December 2026: "people who get approved, whatsoever approval you get,
         example, for being a founding member, you should also get an email congratulating them and telling them to go
         to the client area to see their shares value and everything"). A row that is new for this group IS the
         approval, so the person is congratulated at that moment, in their own language, and the send goes in the
         permanent record. Changing a row that already existed writes nothing. */
      if (i == null) {
        try {
          const u2 = await findUser(admin, e).catch(() => null);
          await require('../_lib/shareMail').registered({ email: e, name: row.name, group: group, share: share, lost: lost,
            lostCur: row.lostCur, since: row.since, serial: row.serial,
            lang: u2 ? require('../_lib/letter').langOf(u2, null) : 'en' });
          await require('../_lib/record').add(admin, { kind: 'member', who: e, role: 'member', what: 'shares_email',
            target: B.groupName(group, Fin2.SPLIT), detail: 'Congratulated on the shares registered in their name' });
        } catch (err) { console.error('shareMail', err.message); }
      }
      await logIt(admin, by, 'person_shares', e, now);
      await changed(admin, by, 'shareholders', e, was, now, 'What this person holds of FTM');
      return res.status(200).json({ ok: true, message: 'Saved. ' + now, company: await company360(admin, e, { finance: can('finance') }) });
    }

    if (op === 'export_trades') {
      if (role === 'support') return res.status(403).json({ ok: false, error: 'NOT_FOR_SUPPORT' });
      const r = await admin.auth.admin.getUserById(String(body.uid || '')); const u = r.data && r.data.user; if (!u) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
      const H = require('../_lib/accountHistory'), A = (await H.accounts(u)).mapped, m = A.find(a => String(a.accountId) === String(body.account_id || ''));
      if (!m) return res.status(404).json({ ok: false, error: 'ACCOUNT_NOT_FOUND' });
      const h = await H.load(u, m), pick = (o, ks) => { for (const k of ks) if (o && o[k] != null && o[k] !== '') return o[k]; return null; };
      const outDeal = {}; h.rawHistory.forEach(d => { if (String(d.entry || '').toUpperCase() === 'OUT' && d.position_ref) outDeal[d.position_ref] = d; });
      const rows = h.closed.map((t, i) => { const raw = h.rawTrades[i] || {}, d = outDeal[t.positionRef] || {};
        return { position: t.positionRef, open_time: t.openTime ? new Date(t.openTime).toISOString() : null, close_time: t.closeTime ? new Date(t.closeTime).toISOString() : null, symbol: t.symbol, side: t.dir, volume: t.lots,
          open_price: t.open, close_price: t.close, sl: pick(raw, ['sl', 'stop_loss', 'sl_price']) ?? pick(d, ['sl', 'stop_loss']), tp: pick(raw, ['tp', 'take_profit', 'tp_price']) ?? pick(d, ['tp', 'take_profit']),
          comment: pick(raw, ['comment']) ?? pick(d, ['comment']), magic: pick(raw, ['magic', 'magic_number']) ?? pick(d, ['magic', 'magic_number']),
          commission: t.commission, swap: t.swap, net_profit: t.pl, balance_at_open: t.openTime ? +h.M.balAt(t.openTime).toFixed(2) : null, balance_after_close: t.closeTime ? +h.M.balAt(t.closeTime + 1).toFixed(2) : null,
          close_reason: t.closeReason, closed_by: t.closedBy, copied_by_ftm: t.copiedByFtm };
      }).sort((a, b) => String(a.close_time).localeCompare(String(b.close_time)));
      await logIt(admin, by, 'export_trades', u.email, (m.number || m.accountId) + ' (' + rows.length + ' trades)');
      return res.status(200).json({ ok: true, account: { number: m.number, currency: m.currency, master: !!m.isMaster }, rows });
    }
    if (op === 'account_stats') {
      const r = await admin.auth.admin.getUserById(String(body.uid || '')); const u = r.data && r.data.user; if (!u) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
      const id = String(body.account_id || '').replace(/[^\w-]/g, ''); const s = await eng(u, '/api/v1/customer/accounts/' + id + '/stats', 15000);
      if (s._error) return res.status(502).json({ ok: false, error: s._error });
      const flat = {}; const src = s.stats || s; Object.keys(src).forEach(k => { const v = src[k]; if (v == null || typeof v !== 'object') flat[k] = v; });
      return res.status(200).json({ ok: true, stats: flat });
    }

    if (op === 'act') {
      const r = await admin.auth.admin.getUserById(String(body.uid || '')); const u = r.data && r.data.user; if (!u) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
      const what = String(body.do || ''), name = await Person.nameFor(admin, u);
      const prof = await admin.from('profiles').select('products').eq('id', u.id).maybeSingle(); const products = (prof && prof.data && prof.data.products) || [];
      let msg = '';
      if (what === 'reset_email') { await Tpl.sendResetEmail(admin, u.email, { name }); msg = 'Password reset email sent.'; }
      else if (what === 'login_email') { await Tpl.sendLoginEmail(admin, u.email, { name }); msg = 'Login code email sent.'; }
      else if (what === 'password_email') { await Tpl.sendPasswordEmail(admin, u.email, { name, fresh: true, free: !products.length }); msg = 'Create-password email sent.'; }
      else if (what === 'confirm_email') { const w = await admin.auth.admin.updateUserById(u.id, { email_confirm: true }); if (w.error) throw new Error(w.error.message); msg = 'Email marked as confirmed.'; }
      else if (what === 'signout_all') { const w = await admin.auth.admin.updateUserById(u.id, { app_metadata: Object.assign({}, u.app_metadata || {}, { ftm_revoked_at: new Date().toISOString(), ftm_devices: [] }) }); if (w.error) throw new Error(w.error.message); msg = 'Signed out on every device.'; }
      else if (what === 'repair_plan') {
        const E = require('./customer/entitlements.js'); let found = [];
        try { const s = await E.paidProductsFromStripe(u.email); found = s.products; if (!s.checked && await E.activeOnEngine(u)) found = ['auto']; } catch (e) { console.error('repair', e.message); }
        if (!found.length) msg = 'No payment found for this email. Plan unchanged.';
        else { const keep = [...new Set(products.concat(found))]; const w = await admin.from('profiles').upsert({ id: u.id, products: keep }); if (w.error) throw new Error(w.error.message); msg = 'Payment found. Plan: ' + keep.join(', ') + '.'; }
      }
      else if (what === 'push_test') { const n = await P.send(admin, { uid: u.id, tag: 'test', url: '/', title: 'FTM notifications are on', body: 'You will get messages, new followers, trades closed in profit and leaderboard moves here.' }); msg = 'Test notification sent to ' + n + ' device' + (n === 1 ? '' : 's') + '.'; }
      else if (what === 'push_clear') { const mid = P.midOf(u.id), box = await P.getBox(admin, mid); box.subs = []; await P.write(admin, 'push/' + mid + '.json', box); msg = 'Phone notifications reset. The phone asks again at the next login.'; }
      else if (what === 'community_hide' || what === 'community_show') { const mid = P.midOf(u.id), idx = await P.read(admin, 'index.json', { members: {} }); if (!idx.members[mid]) return res.status(404).json({ ok: false, error: 'NO_COMMUNITY_PROFILE' }); idx.members[mid].visible = what === 'community_show'; idx.members[mid].vis_set = true; await P.write(admin, 'index.json', idx); msg = what === 'community_show' ? 'Community profile visible.' : 'Community profile hidden.'; }
      else if (what === 'email_topup') {
        const acc = await eng(u, '/api/v1/customer/accounts'); if (acc._error) throw new Error('engine: ' + acc._error);
        const sm = smallOf((acc.accounts || []).map(slimAccount)); if (!sm.length) return res.status(400).json({ ok: false, error: 'NO_ACCOUNT_BELOW_2000' });
        const r = await Notices.topup(admin, u, sm); msg = r.duplicate ? 'Already sent in the last 30 days. Not sent again.' : r.via ? 'Upgrade email sent (' + sm.map(a => a.number).join(', ') + ').' : 'Email failed.';
      }
      else if (what === 'email') {
        const subject = clean(body.subject, 120), title = clean(body.title, 80), text = cleanLong(body.text, 4000); if (!subject || !title || !text) return res.status(400).json({ ok: false, error: 'MESSAGE_INCOMPLETE' });
        const s = await Notices.custom(admin, u, { subject, title, text, button: clean(body.button, 40), link: String(body.link || '').slice(0, 300) }); msg = s.via ? 'Email sent.' : 'Email failed.';
      }
      else return res.status(400).json({ ok: false, error: 'UNKNOWN_ACTION' });
      await logIt(admin, by, what, u.email, msg);
      return res.status(200).json({ ok: true, message: msg });
    }

    if (op === 'broadcast') {
      const channel = body.channel === 'push' ? 'push' : 'email', seg = String(body.segment || '');
      const sl = await segmentList(admin, seg); if (!sl) return res.status(400).json({ ok: false, error: 'UNKNOWN_SEGMENT' });
      const list = sl.list, smallMap = sl.smallMap;
      if (body.dry) return res.status(200).json({ ok: true, count: list.length });
      const subject = clean(body.subject, 120), title = clean(body.title, 80), text = cleanLong(body.text, 4000), pbody = clean(body.body, 160);
      const tpl = body.template === 'topup2000' ? 'topup2000' : '';
      if (tpl && (channel !== 'email' || seg !== 'small')) return res.status(400).json({ ok: false, error: 'TOPUP_ONLY_FOR_SMALL' });
      if (channel === 'email' && !tpl && (!subject || !title || !text)) return res.status(400).json({ ok: false, error: 'MESSAGE_INCOMPLETE' });
      if (channel === 'push' && (!title || !pbody)) return res.status(400).json({ ok: false, error: 'MESSAGE_INCOMPLETE' });
      const id = /^[a-z0-9]{6,20}$/.test(String(body.id || '')) ? body.id : Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), key = 'staff/broadcast-' + id + '.json';
      const st = await P.read(admin, key, { done: [], failed: 0, sent: 0 }); const done = new Set(st.done);
      const todo = list.filter(u => !done.has(u.id)).slice(0, channel === 'email' ? 60 : 300); const t0 = Date.now();
      await pool(todo, channel === 'email' ? 6 : 12, async u => {
        if (Date.now() - t0 > 45000) return;
        try { if (tpl) { const r = await Notices.topup(admin, u, smallMap[u.id]); if (r.via) st.sent++; else if (r.duplicate) st.skipped = (st.skipped || 0) + 1; else st.failed++; }
          else if (channel === 'email') { const r = await Notices.custom(admin, u, { subject, title, text, button: clean(body.button, 40), link: String(body.link || '').slice(0, 300) }); if (r.via) st.sent++; else st.failed++; }
          else { const n = await P.send(admin, { uid: u.id, tag: 'ftm-news', url: '/?open=community', title, body: pbody }); if (n) st.sent++; } } catch (e) { st.failed++; }
        st.done.push(u.id);
      });
      await P.write(admin, key, st);
      const left = list.filter(u => st.done.indexOf(u.id) === -1).length;
      if (!left) await logIt(admin, by, 'broadcast_' + (tpl || channel), seg + ' (' + list.length + ')', tpl ? 'Why we recommend 2,000 or more' : channel === 'email' ? subject : title + ': ' + pbody);
      return res.status(200).json({ ok: true, id, total: list.length, sent: st.sent, failed: st.failed, skipped: st.skipped || 0, left });
    }

    if (op.indexOf('letter_') === 0) {
      if (op === 'letter_list') { const ix = await Letter.readIndex(admin); return res.status(200).json({ ok: true, items: ix.items }); }
      if (op === 'letter_auto') {
        const Auto = require('../_lib/letterAuto'), ym = Auto.prevMonth(Date.now()), ix = await Letter.readIndex(admin);
        if (ix.items.some(x => x.month === ym)) return res.status(409).json({ ok: false, error: 'ALREADY_EXISTS' });
        const L = await Auto.generate(admin, ym, await allUsers(admin)); await logIt(admin, by, 'letter_auto', Letter.monthName(ym), L.title);
        return res.status(200).json({ ok: true, letter: L });
      }
      if (op === 'letter_save') {
        const month = /^20\d\d-(0[1-9]|1[0-2])$/.test(String(body.month || '')) ? body.month : '';
        const title = clean(body.title, 90), intro = cleanLong(body.intro, 2500); if (!month || !title || !intro) return res.status(400).json({ ok: false, error: 'LETTER_INCOMPLETE' });
        let L = body.id ? await Letter.get(admin, body.id) : null; if (body.id && !L) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
        if (L && L.sent && L.sent.sent) return res.status(409).json({ ok: false, error: 'ALREADY_SENT' });
        const fg = body.figs || {}, fnum = v => (v === null || v === undefined || v === '' || !isFinite(+v)) ? null : +v;
        const figs = { month_pct: fnum(fg.month_pct), ytd_pct: fnum(fg.ytd_pct), trades: fnum(fg.trades) === null ? null : Math.round(+fg.trades), win_pct: fnum(fg.win_pct), account: clean(fg.account, 24), at: clean(fg.at, 30) };
        const next = { month, title, intro, did: cleanLong(body.did, 2500), changed: cleanLong(body.changed, 2500), next: cleanLong(body.next, 2500), sign: clean(body.sign, 60) || 'FTM', figs };
        const now = new Date().toISOString();
        if (!L) L = { id: Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), created: now, v: 0, status: 'draft' };
        const changed = ['month', 'title', 'intro', 'did', 'changed', 'next', 'sign'].some(k => L[k] !== next[k]) || JSON.stringify(L.figs || {}) !== JSON.stringify(figs);
        Object.assign(L, next, { updated: now, by }); if (changed) L.v = (L.v || 0) + 1;
        await Letter.save(admin, L); await logIt(admin, by, 'letter_save', Letter.monthName(month), title);
        return res.status(200).json({ ok: true, letter: L });
      }
      const L = await Letter.get(admin, body.id); if (!L) return res.status(404).json({ ok: false, error: 'NOT_FOUND' });
      if (op === 'letter_get') return res.status(200).json({ ok: true, letter: L });
      if (op === 'letter_hold') {
        if (L.status === 'sent') return res.status(409).json({ ok: false, error: 'ALREADY_SENT' });
        L.held = !!body.hold; if (!L.held && L.status === 'draft') { L.status = 'scheduled'; L.send_at = L.send_at || new Date().toISOString(); L.segment = L.segment || 'everyone'; }
        L.updated = new Date().toISOString(); await Letter.save(admin, L); await logIt(admin, by, L.held ? 'letter_hold' : 'letter_release', Letter.monthName(L.month), L.title);
        return res.status(200).json({ ok: true, letter: L });
      }
      if (op === 'letter_delete') { if (L.sent && L.sent.sent) return res.status(409).json({ ok: false, error: 'ALREADY_SENT' }); const ix = await Letter.readIndex(admin); ix.items = ix.items.filter(x => x.id !== L.id); await P.write(admin, 'letters/index.json', ix); await logIt(admin, by, 'letter_delete', Letter.monthName(L.month), L.title); return res.status(200).json({ ok: true }); }
      if (op === 'letter_preview') {
        const lang = Letter.LANG_EN[body.lang] ? body.lang : 'en', W = (await Letter.wordsFor(admin, L, lang)) || null;
        const w = W || Letter.words(L), used = W ? lang : 'en';
        return res.status(200).json({ ok: true, lang: used, ready: !!W, subject: w.subject, html: Letter.html(L, w, me.user_metadata && (me.user_metadata.full_name || me.user_metadata.name) || '', used) });
      }
      if (op === 'letter_translate') {
        if (!Letter.LANG_EN[body.lang]) return res.status(400).json({ ok: false, error: 'UNKNOWN_LANGUAGE' });
        if (!process.env.ANTHROPIC_API_KEY && body.lang !== 'en') return res.status(503).json({ ok: false, error: 'TRANSLATION_NOT_CONFIGURED' });
        const r = await Letter.prepare(admin, L, body.lang); return res.status(200).json({ ok: true, lang: r.lang, cached: r.cached });
      }
      const seg = String(body.segment || 'paying'), sl = await segmentList(admin, seg); if (!sl || seg === 'small') return res.status(400).json({ ok: false, error: 'UNKNOWN_SEGMENT' });
      const boxes = {}; await pool(sl.list, 12, async u => { boxes[u.id] = await P.getBox(admin, P.midOf(u.id)).catch(() => null); });
      if (op === 'letter_langs') {
        const count = {}; sl.list.forEach(u => { const l = Letter.langOf(u, boxes[u.id]); count[l] = (count[l] || 0) + 1; });
        const langs = await pool(Object.keys(count), 8, async l => ({ lang: l, name: Letter.LANG_EN[l], members: count[l], ready: l === 'en' || !!(await Letter.wordsFor(admin, L, l)) }));
        return res.status(200).json({ ok: true, total: sl.list.length, langs: langs.sort((a, b) => b.members - a.members) });
      }
      if (op === 'letter_send') {
        const st = L.sent && L.sent.segment === seg ? L.sent : { segment: seg, done: [], sent: 0, failed: 0, langs: {}, started: new Date().toISOString(), v: L.v };
        if (body.dry) return res.status(200).json({ ok: true, total: sl.list.length, left: sl.list.filter(u => st.done.indexOf(u.id) === -1).length });
        const done = new Set(st.done), todo = sl.list.filter(u => !done.has(u.id)).slice(0, 60), t0 = Date.now();
        await pool(todo, 6, async u => {
          if (Date.now() - t0 > 45000) return;
          try { const r = await Letter.sendTo(admin, L, u); if (r.via) { st.sent++; st.langs[r.lang] = (st.langs[r.lang] || 0) + 1; } else st.failed++; } catch (e) { st.failed++; }
          st.done.push(u.id);
        });
        const left = sl.list.filter(u => st.done.indexOf(u.id) === -1).length;
        L.sent = st; L.status = left ? 'sending' : 'sent'; if (!left) st.finished = new Date().toISOString();
        await Letter.save(admin, L);
        if (!left) await logIt(admin, by, 'letter_send', seg + ' (' + sl.list.length + ')', Letter.monthName(L.month) + ': ' + L.title);
        return res.status(200).json({ ok: true, total: sl.list.length, sent: st.sent, failed: st.failed, left, langs: st.langs });
      }
      return res.status(400).json({ ok: false, error: 'UNKNOWN_OP' });
    }

    if (op === 'log') { const L = await P.read(admin, LOG, { items: [] }); return res.status(200).json({ ok: true, items: L.items.slice(-100).reverse() }); }
    /* The permanent record (owner 14 December 2026): everything that happened on FTM in a period - every visit, every
       member action, every staff action and every change - newest first, with the counts per day and per hour. */
    if (op === 'rec') {
      const dayKey = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null);
      const to = dayKey(body.to) || Rec.dayOf();
      const from = String(body.from) === 'all' ? (await Rec.first(admin) || Rec.dayOf()) : (dayKey(body.from) || Rec.dayOf(Date.now() - 6 * day));
      const all = await Rec.range(admin, from, to);
      const kind = Rec.KINDS.indexOf(String(body.kind || '')) !== -1 ? String(body.kind) : '';
      const q = clean(body.q, 60).toLowerCase();
      const hit = e => (!kind || e.kind === kind) && (!q || [e.who, e.what, e.target, e.detail, e.was, e.now].join(' ').toLowerCase().indexOf(q) !== -1);
      const picked = all.filter(hit);
      return res.status(200).json({ ok: true, from, to, total: picked.length, summary: Rec.summary(picked), items: picked.slice(-1200).reverse() });
    }

    return res.status(400).json({ ok: false, error: 'UNKNOWN_OP' });
  } catch (e) { console.error('staff', e.message); return res.status(500).json({ ok: false, error: 'STAFF_FAILED', detail: String(e.message || '').slice(0, 120) }); }
};
