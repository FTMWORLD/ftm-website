/* The name we greet a person with in every FTM email.
   Order: the name on the account, then the name saved in Know Your Customer, then the name in the email address.
   A name found on the engine or in the address is written back to the account (greet_name), so the next email costs nothing. */
const Engine = require('./engineClient');

const GENERIC = /^(info|admin|administrator|contact|hello|hi|hey|mail|email|me|my|team|ftm|ftmwealth|support|sales|office|billing|account|accounts|service|services|help|noreply|no-reply|donotreply|marketing|business|work|invest|investing|investment|investments|trading|trader|traders|forex|crypto|bitcoin|gold|money|cash|profit|rich|wealth|boss|king|queen|ceo|user|users|client|customer|test|demo|abc|xyz)$/i;

function tidy(name) {
  const raw = String(name || '').replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!raw) return '';
  const first = raw.split(' ')[0];
  if (first.length < 2 || first.length > 20) return '';
  if (/^[A-Za-z\u00C0-\u024F'\u2019-]+$/.test(first)) return first.toLowerCase().replace(/(^|[-'\u2019])([a-z\u00C0-\u024F])/g, (m, a, b) => a + b.toUpperCase());
  if (/^[\p{L}'\u2019-]+$/u.test(first)) return first;
  return '';
}

function fromMeta(u) {
  const m = (u && u.user_metadata) || {};
  return String(m.full_name || m.name || [m.first_name, m.last_name].filter(Boolean).join(' ') || m.given_name || m.greet_name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
}

function fromEmail(email) {
  const local = String(email || '').split('@')[0] || '';
  const part = local.split(/[._-]/)[0], split = part !== local;
  if (!/^[A-Za-z]+$/.test(part) || part.length < 3 || part.length > (split ? 14 : 12)) return '';
  if (GENERIC.test(part)) return '';
  return tidy(part);
}

async function fromEngine(u) {
  try {
    const r = await Engine.callEngine('/api/v1/customer/kyc-profile', { authSubject: u.id, authEmail: u.email, timeoutMs: 7000 });
    if (!r || !r.ok) return '';
    const p = (r.body && (r.body.profile || r.body.kyc || r.body)) || {};
    return String(p.full_name || p.name || p.legal_name || [p.first_name, p.last_name].filter(Boolean).join(' ') || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  } catch (e) { return ''; }
}

async function remember(admin, u, fields) {
  if (!admin || !u || !u.id) return;
  try { await admin.auth.admin.updateUserById(u.id, { user_metadata: Object.assign({}, u.user_metadata || {}, fields) }); }
  catch (e) { console.error('greet name', e.message); }
}

/* The full name for this person, '' when we have none. The engine is asked only when the account has no name,
   and at most once a month per person, so a weekly mail-out does not call it for everyone.
   { guess: false } uses only names the person gave us (account, Know Your Customer), never the email address:
   for a label such as the account line in a result email, where "Your account" is better than a guess. */
async function nameFor(admin, u, o) {
  if (!u) return '';
  const guess = !o || o.guess !== false;
  const meta = fromMeta(u);
  if (meta) return meta;
  const seen = Date.parse(((u.user_metadata || {}).greet_checked) || '');
  if (!isNaN(seen) && Date.now() - seen < 30 * 864e5) return '';
  const now = new Date().toISOString();
  const kyc = await fromEngine(u);
  if (kyc) { await remember(admin, u, { greet_name: kyc, greet_checked: now }); return kyc; }
  const mail = guess ? fromEmail(u.email) : '';
  await remember(admin, u, mail ? { greet_name: mail, greet_checked: now } : { greet_checked: now });
  return mail;
}

/* The first name only: what "Hello {}," uses. */
async function firstFor(admin, u) { return tidy(await nameFor(admin, u)); }

module.exports = { nameFor, firstFor, first: tidy, fromMeta, fromEmail };
