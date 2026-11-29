/* FTM investor relations: the public access request, the private data room and its admin control centre.
   Owner brief "FTM Investor Readiness & Data Room Build" (29 Nov 2026). Everything lives in the private Supabase Storage
   bucket "dataroom", reachable only through this function. Nothing here touches customer logins or customer data.

   Who gets in
   - Investors: only an email the admin approved (meta/grants.json), active and not past its expiry. Each grant lists the
     folders (00..08) that investor may open; everything else is denied by default.
   - Admins: the FTM owners (StaffLib.owners(), team members with role owner). Admin tools need an authenticator app (TOTP)
     on top of the email code; investors may add one too.
   Login = a one-time code sent to the email (10 minutes, 5 tries, then locked 15 minutes), then a signed session token
   (12 h investors, 8 h admins). Every request re-checks the grant, so revoking or expiring access takes effect at once.

   Files are never overwritten: each upload is a new version (files/<folder>/<id>/v<n>_<name>), the original is kept.
   PDFs are served with the investor's name, email and date on every page; other files through a 60-second link.
   Every login, view, download, upload, permission change and revocation is written to meta/log/<YYYY-MM>.json.

   Weekly live evidence (cron, Saturday): for each account in the live-account register the figures come from the FTM engine
   through ftm-calc.js (the dashboards' own calculation). The result is a DRAFT that investors cannot see until an admin
   records who reconciled it to the broker statement, and when. The same job copies meta/ to backup/<date>/. */
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const Mail = require('../_lib/mail');
const Tpl = require('../_lib/passwordEmail');
const StaffLib = require('../_lib/staff');

const BUCKET = 'dataroom';
const SITE = () => (process.env.SITE_URL || 'https://www.ftmwealthnation.com').replace(/\/$/, '');
const FOLDERS = [
  ['00', 'Start here', 'One-page teaser, full proposal, data-room index, contact details, confidentiality notice and last-updated date.'],
  ['01', 'Company and ownership', 'CAC documents, constitution, shareholder register, current cap table, share classes, board or shareholder resolutions and corporate structure.'],
  ['02', 'Product and technology', 'Product demonstration, system architecture, MT5 integration, dashboard, risk controls, development roadmap, IP ownership and cybersecurity plan.'],
  ['03', 'Live trading evidence', 'Account register, weekly snapshots, broker statements, exported MT5 reports, trade history, risk metrics, permissions and review records.'],
  ['04', 'Backtests and research', 'Complete MT5 backtest reports, exact dates, modelling quality, assumptions, market conditions and explanation of limitations.'],
  ['05', 'Legal and regulatory', 'Written advice, current legal position, jurisdiction matrix, licensing route, AML/KYC approach, privacy documentation, risk warnings and restrictions.'],
  ['06', 'Commercial and customers', 'Pricing, business model, real customer count, anonymised case studies, partner agreements, affiliate correspondence, pipeline and acquisition plan.'],
  ['07', 'Finance and funding', '24-month model, historical founder/company investment, current monthly budget, use of funds, bank evidence where appropriate and financing history.'],
  ['08', 'Team and operations', 'Founder and team biographies, employment or contractor agreements, adviser roles, organisational chart and hiring plan.']
];
const FOLDER_IDS = FOLDERS.map(f => f[0]);
const SENSITIVE_DEFAULT = ['01', '05', '07'];
// What the brief says each folder must hold; the admin sees these as a checklist (never shown to investors).
const REQUIRED = {
  '00': ['One-page investor teaser', 'Full funding proposal', 'Data-room index', 'Confidentiality notice'],
  '01': ['CAC incorporation documents', 'Constitution', 'Shareholder register', 'Fully diluted cap table (dated)', 'Share classes', 'Board or shareholder resolutions'],
  '02': ['Product demonstration (2-3 minutes)', 'Product-status sheet (working, testing, planned, licence-dependent)', 'Architecture diagram', 'Supported brokers and markets with limitations', '12-month roadmap', 'IP and software ownership evidence', 'Incident-response, backup and recovery process', 'Cybersecurity work plan'],
  '03': ['Live-account register', 'Broker statements / MT5 reports from 4 November 2026', 'Weekly snapshots (reconciled)', 'Risk-control evidence', 'Customer permissions'],
  '04': ['Complete MT5 backtest reports', 'Modelling quality and assumptions', 'Limitations'],
  '05': ['Written legal advice (Nigeria)', 'Jurisdiction advice (Germany and EU)', 'Licensing route', 'AML/KYC approach', 'Customer terms, privacy, complaints'],
  '06': ['Pricing and business model', 'Exact customer count', 'Anonymised customer journey', 'Partner and affiliate agreements', 'Deriv migration explanation and reconciliation', 'Acquisition plan'],
  '07': ['24-month financial model', 'Historical investment evidence (more than EUR 100,000)', 'Monthly operating budget', 'Use of funds'],
  '08': ['Founder biography and photograph', 'Developer agreements and IP assignments', 'Adviser roles', 'Organisational chart', 'Hiring plan']
};
const STAGES = ['request', 'intro_call', 'demo', 'diligence', 'decision', 'closed'];
const OTP_MIN = 10, OTP_TRIES = 5, LOCK_MIN = 15;

let _admin = null;
function sb() { if (!_admin) _admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }); return _admin; }
function within(ms, p) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT')), ms))]); }
let bucketReady = false;
async function ensureBucket(a) {
  if (bucketReady) return;
  const g = await within(6000, a.storage.getBucket(BUCKET));
  if (g.error) { const c = await within(6000, a.storage.createBucket(BUCKET, { public: false })); if (c.error && !/exist/i.test(c.error.message || '')) throw new Error('BUCKET: ' + c.error.message); }
  bucketReady = true;
}
async function read(a, path, def) {
  const r = await within(8000, a.storage.from(BUCKET).download(path));
  if (r.error || !r.data) return def;
  try { return JSON.parse(await r.data.text()); } catch (e) { return def; }
}
async function write(a, path, obj) {
  const r = await within(8000, a.storage.from(BUCKET).upload(path, Buffer.from(JSON.stringify(obj)), { upsert: true, contentType: 'application/json', cacheControl: '0' }));
  if (r.error) throw new Error('WRITE: ' + r.error.message);
}

function secret() { return process.env.DATAROOM_SECRET || crypto.createHmac('sha256', String(process.env.SUPABASE_SERVICE_ROLE_KEY || '')).update('ftm-dataroom-v1').digest('hex'); }
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();
const H = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const emailKey = e => hmac(secret(), 'email:' + e).toString('hex').slice(0, 32);
function sign(p) { const body = b64u(JSON.stringify(p)); return body + '.' + b64u(hmac(secret(), body)); }
function unsign(t) {
  const [body, sig] = String(t || '').split('.'); if (!body || !sig) return null;
  const want = hmac(secret(), body), got = unb64u(sig);
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return null;
  try { const p = JSON.parse(unb64u(body).toString()); return p.exp > Date.now() ? p : null; } catch (e) { return null; }
}
// Authenticator secrets are stored encrypted (AES-256-GCM, key derived from the server secret).
function enc(txt) { const iv = crypto.randomBytes(12), k = hmac(secret(), 'totp-key'), c = crypto.createCipheriv('aes-256-gcm', k, iv); const x = Buffer.concat([c.update(txt, 'utf8'), c.final()]); return b64u(Buffer.concat([iv, c.getAuthTag(), x])); }
function dec(s) { const b = unb64u(s), k = hmac(secret(), 'totp-key'), d = crypto.createDecipheriv('aes-256-gcm', k, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); }
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32(buf) { let bits = 0, val = 0, out = ''; for (const x of buf) { val = (val << 8) | x; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } } if (bits > 0) out += B32[(val << (5 - bits)) & 31]; return out; }
function unb32(s) { let bits = 0, val = 0; const out = []; for (const ch of String(s).toUpperCase().replace(/=+$/, '')) { const i = B32.indexOf(ch); if (i < 0) continue; val = (val << 5) | i; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(out); }
function totpAt(key, step) { const b = Buffer.alloc(8); b.writeUInt32BE(Math.floor(step / 4294967296), 0); b.writeUInt32BE(step >>> 0, 4); const h = crypto.createHmac('sha1', key).update(b).digest(), o = h[19] & 15; return String(((h.readUInt32BE(o) & 0x7fffffff) % 1e6)).padStart(6, '0'); }
function totpOk(secretB32, code, now) { const key = unb32(secretB32), s = Math.floor((now || Date.now()) / 30000), c = String(code || '').replace(/\D/g, ''); if (c.length !== 6) return false; return [-1, 0, 1].some(d => totpAt(key, s + d) === c); }

const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n || 200);
const okEmail = e => /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[a-z]{2,}$/i.test(e);
const today = () => new Date().toISOString().slice(0, 10);
const ipOf = req => String((req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip'])) || '').split(',')[0].trim();
const fileSafe = s => String(s || '').normalize('NFKD').replace(/[^\w.-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '').slice(0, 90) || 'file';

async function adminEmails(a) {
  const list = StaffLib.owners().slice();
  try { (await StaffLib.team(a)).forEach(m => { if (m.role === 'owner' && m.email && list.indexOf(m.email) === -1) list.push(m.email); }); } catch (e) {}
  return list;
}
async function grants(a) { const g = await read(a, 'meta/grants.json', { list: [] }); g.list = Array.isArray(g.list) ? g.list : []; return g; }
function grantLive(g) { return g && g.status === 'active' && (!g.expires || g.expires >= today()); }

async function log(a, who, ev, extra, req) {
  const ym = new Date().toISOString().slice(0, 7), p = 'meta/log/' + ym + '.json';
  try {
    const L = await read(a, p, { ev: [] }); L.ev = Array.isArray(L.ev) ? L.ev : [];
    L.ev.push(Object.assign({ at: new Date().toISOString(), who: who || null, ev, ip: req ? H(ipOf(req) + secret()).slice(0, 10) : null, ua: req ? clean(req.headers && req.headers['user-agent'], 90) : null }, extra || {}));
    await write(a, p, L);
  } catch (e) { console.error('[dataroom log]', e.message); }
}
async function recentLog(a, months) {
  const out = []; const d = new Date();
  for (let i = 0; i < (months || 2); i++) { const ym = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)).toISOString().slice(0, 7); const L = await read(a, 'meta/log/' + ym + '.json', { ev: [] }); out.push(...(L.ev || [])); }
  return out.sort((x, y) => x.at < y.at ? 1 : -1);
}

/* ---------- emails (FTM design: navy header, gold line, footer with the slogan, logo, risk note and unsubscribe) ---------- */
const P = t => '<p style="font-size:16px;line-height:1.55;color:#333;margin:0 0 14px;">' + t + '</p>';
const Small = t => '<p style="font-size:13px;line-height:1.5;color:#666;margin:0 0 12px;">' + t + '</p>';
const BTN = (href, label) => '<table cellpadding="0" cellspacing="0" style="margin:22px 0 26px;"><tr><td bgcolor="#E5323E" style="border-radius:999px;"><a href="' + esc(href) + '" style="display:inline-block;padding:15px 30px;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none;border-radius:999px;">' + esc(label) + '</a></td></tr></table>';
async function mail(to, subject, title, body, pre) { return Mail.sendMail({ to, subject, html: Tpl.shell(title, body, { pre }), fromName: 'FTM Investor Relations', replyTo: 'ftmwebnation@gmail.com' }); }

/* ---------- public: access request + page visits ---------- */
const FIELDS = { name: 120, email: 160, org: 160, web: 200, role: 120, focus: 200, ticket: 60, geo: 80, reason: 1500, next: 30 };
async function requestAccess(a, req, b) {
  const f = {}; Object.keys(FIELDS).forEach(k => { f[k] = clean(b[k], FIELDS[k]); });
  f.email = f.email.toLowerCase();
  if (clean(b.website2, 50)) return { s: 200, j: { ok: true } }; // honeypot: bots get a silent success
  if (b.t0 && Date.now() - Number(b.t0) < 4000) return { s: 200, j: { ok: true } };
  const miss = ['name', 'email', 'org', 'role', 'focus', 'ticket', 'geo', 'reason'].filter(k => !f[k]);
  if (miss.length) return { s: 400, j: { ok: false, error: 'MISSING', fields: miss } };
  if (!okEmail(f.email)) return { s: 400, j: { ok: false, error: 'EMAIL' } };
  if (b.consent !== true && b.consent !== 'yes') return { s: 400, j: { ok: false, error: 'CONSENT' } };
  if (f.web && !/^https?:\/\/[^\s<>"]+$/i.test(f.web)) f.web = 'https://' + f.web.replace(/^[a-z]+:\/\//i, '').replace(/[\s<>"]/g, '');
  const day = today(), ipk = H(ipOf(req) + secret()).slice(0, 16);
  const rl = await read(a, 'meta/rl.json', {}); const k = day + ':' + ipk, ke = day + ':' + emailKey(f.email);
  Object.keys(rl).forEach(x => { if (x.slice(0, 10) !== day) delete rl[x]; });
  if ((rl[k] || 0) >= 5 || (rl[ke] || 0) >= 3) return { s: 429, j: { ok: false, error: 'LIMIT' } };
  rl[k] = (rl[k] || 0) + 1; rl[ke] = (rl[ke] || 0) + 1; await write(a, 'meta/rl.json', rl);
  const R = await read(a, 'meta/requests.json', { list: [] }); R.list = Array.isArray(R.list) ? R.list : [];
  const id = 'R' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(2).toString('hex').toUpperCase();
  R.list.unshift(Object.assign({ id, at: new Date().toISOString(), status: 'new', consent_at: new Date().toISOString(), src: clean(b.src, 20) || null }, f));
  await write(a, 'meta/requests.json', R);
  await log(a, f.email, 'request', { id }, req);
  try {
    await mail(f.email, 'We received your FTM investor request', 'Thank you, ' + f.name.split(' ')[0],
      P('We received your request for a private FTM investor review.') + P('Our team will review it and reply within two working days. Please do not send confidential documents by email; if access is approved you receive a personal, secure login.') + Small('Request reference: <b>' + esc(id) + '</b>'), 'Your request reference is ' + id);
  } catch (e) { console.error('[investor receipt]', e.message); }
  try {
    const rows = [['Name', f.name], ['Work email', f.email], ['Organisation', f.org], ['Website / LinkedIn', f.web || '-'], ['Role', f.role], ['Investment focus', f.focus], ['Typical ticket', f.ticket], ['Geography', f.geo], ['Wants', f.next === 'call' ? '20-minute introduction' : 'Private investor review'], ['Reason', f.reason]]
      .map(r => '<tr><td style="padding:6px 12px 6px 0;color:#666;font-size:14px;vertical-align:top;white-space:nowrap;">' + esc(r[0]) + '</td><td style="padding:6px 0;font-size:14px;color:#0b1640;">' + esc(r[1]).replace(/\n/g, '<br>') + '</td></tr>').join('');
    const to = await adminEmails(a);
    await mail(to.join(','), 'New investor request: ' + f.name + ' (' + f.org + ')', 'New investor request',
      P('A new request for a private investor review arrived. Verify the person and organisation before giving access.') + '<table cellpadding="0" cellspacing="0" style="margin:6px 0 10px;">' + rows + '</table>' + BTN(SITE() + '/dataroom#requests', 'Review the request'), f.name + ', ' + f.org);
  } catch (e) { console.error('[investor notify]', e.message); }
  return { s: 200, j: { ok: true, id } };
}
async function visit(a, b) {
  const S = await read(a, 'meta/stats.json', { visits: {}, src: {} }); const d = today();
  S.visits = S.visits || {}; S.src = S.src || {}; S.visits[d] = (S.visits[d] || 0) + 1;
  const s = clean(b.src, 20).replace(/[^\w-]/g, ''); if (s) S.src[s] = (S.src[s] || 0) + 1;
  Object.keys(S.visits).sort().slice(0, -400).forEach(x => delete S.visits[x]);
  await write(a, 'meta/stats.json', S);
  return { s: 200, j: { ok: true } };
}

/* ---------- login ---------- */
async function whoIs(a, email) {
  if ((await adminEmails(a)).indexOf(email) !== -1) return { role: 'admin' };
  const g = (await grants(a)).list.find(x => x.email === email);
  return grantLive(g) ? { role: 'investor', grant: g } : null;
}
async function loginStart(a, req, b) {
  const email = clean(b.email, 160).toLowerCase(); const same = { s: 200, j: { ok: true, sent: true } };
  if (!okEmail(email)) return { s: 400, j: { ok: false, error: 'EMAIL' } };
  const who = await whoIs(a, email);
  if (!who) { await log(a, email, 'login_denied', { why: 'no access' }, req); return same; }
  const p = 'meta/auth/' + emailKey(email) + '.json', A = await read(a, p, {});
  const now = Date.now(); A.sent = (A.sent || []).filter(t => now - t < 3600e3);
  if (A.lock && A.lock > now) return { s: 429, j: { ok: false, error: 'LOCKED', minutes: Math.ceil((A.lock - now) / 60000) } };
  if (A.sent.length >= 6) return { s: 429, j: { ok: false, error: 'LIMIT' } };
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
  A.otp = H(code + ':' + email + ':' + secret()); A.exp = now + OTP_MIN * 60e3; A.tries = 0; A.sent.push(now);
  await write(a, p, A);
  await mail(email, 'Your FTM data room code: ' + code, 'Your FTM data room code',
    P('Enter this code on the FTM data room login screen.') + '<p style="margin:20px 0 6px;font-size:36px;font-weight:bold;letter-spacing:.32em;color:#0b1640;">' + code + '</p>'
    + Small('The code works once and expires in ' + OTP_MIN + ' minutes. If you did not ask for it, ignore this email.'), 'The code expires in ' + OTP_MIN + ' minutes');
  return same;
}
async function loginVerify(a, req, b) {
  const email = clean(b.email, 160).toLowerCase(), code = String(b.code || '').replace(/\D/g, '');
  const p = 'meta/auth/' + emailKey(email) + '.json', A = await read(a, p, {}), now = Date.now();
  const fail = async why => {
    A.tries = (A.tries || 0) + 1; A.fails = (A.fails || []).filter(t => now - t < 3600e3).concat(now);
    if (A.tries >= OTP_TRIES || A.fails.length >= 10) { A.lock = now + LOCK_MIN * 60e3; A.otp = null; }
    await write(a, p, A); await log(a, email, 'login_fail', { why }, req);
    return { s: 401, j: { ok: false, error: A.lock && A.lock > now ? 'LOCKED' : 'CODE' } };
  };
  if (A.lock && A.lock > now) return { s: 429, j: { ok: false, error: 'LOCKED', minutes: Math.ceil((A.lock - now) / 60000) } };
  if (!A.otp || !A.exp || A.exp < now) return fail('expired');
  if (H(code + ':' + email + ':' + secret()) !== A.otp) return fail('code');
  const who = await whoIs(a, email); if (!who) return fail('no access');
  const hasTotp = !!(A.totp && A.totp.on);
  if (hasTotp) {
    if (!b.totp) return { s: 200, j: { ok: true, need_totp: true } };
    if (!totpOk(dec(A.totp.enc), b.totp)) return fail('authenticator');
  }
  A.otp = null; A.tries = 0; A.lock = null; A.last = now; await write(a, p, A);
  const hours = who.role === 'admin' ? 8 : 12;
  const token = sign({ e: email, r: who.role, mfa: hasTotp, sid: crypto.randomBytes(8).toString('hex'), exp: now + hours * 3600e3 });
  await log(a, email, 'login', { role: who.role, mfa: hasTotp }, req);
  return { s: 200, j: { ok: true, token, role: who.role, mfa: hasTotp, needs_mfa_setup: who.role === 'admin' && !hasTotp } };
}
async function session(a, req) {
  const auth = String(req.headers.authorization || ''); const p = unsign(auth.startsWith('Bearer ') ? auth.slice(7) : '');
  if (!p) return null;
  const who = await whoIs(a, p.e); if (!who || who.role !== p.r) return null;
  return { email: p.e, role: who.role, mfa: !!p.mfa, grant: who.grant || null };
}
async function mfaEnroll(a, s) {
  const p = 'meta/auth/' + emailKey(s.email) + '.json', A = await read(a, p, {});
  if (A.totp && A.totp.on) return { s: 409, j: { ok: false, error: 'ALREADY' } };
  const sec = b32(crypto.randomBytes(20)); A.totp = { enc: enc(sec), on: false, at: Date.now() }; await write(a, p, A);
  const uri = 'otpauth://totp/' + encodeURIComponent('FTM data room:' + s.email) + '?secret=' + sec + '&issuer=' + encodeURIComponent('FTM data room') + '&algorithm=SHA1&digits=6&period=30';
  let svg = null; try { svg = await require('qrcode').toString(uri, { type: 'svg', margin: 1, color: { dark: '#0b1640', light: '#ffffff' } }); } catch (e) { svg = null; }
  return { s: 200, j: { ok: true, secret: sec, uri, svg } };
}
async function mfaConfirm(a, req, s, b) {
  const p = 'meta/auth/' + emailKey(s.email) + '.json', A = await read(a, p, {});
  if (!A.totp || A.totp.on) return { s: 409, j: { ok: false, error: 'NOTHING' } };
  if (!totpOk(dec(A.totp.enc), b.code)) return { s: 401, j: { ok: false, error: 'CODE' } };
  A.totp.on = true; await write(a, p, A); await log(a, s.email, 'mfa_on', {}, req);
  const token = sign({ e: s.email, r: s.role, mfa: true, sid: crypto.randomBytes(8).toString('hex'), exp: Date.now() + (s.role === 'admin' ? 8 : 12) * 3600e3 });
  return { s: 200, j: { ok: true, token } };
}

/* ---------- documents ---------- */
async function index(a) { const I = await read(a, 'meta/index.json', { files: [] }); I.files = Array.isArray(I.files) ? I.files : []; return I; }
function visibleFiles(I, folders, admin, sens) {
  return I.files.filter(f => !f.hidden && (admin || (folders.indexOf(f.folder) !== -1 && f.status !== 'draft' && (!f.sensitive || sens)))).map(f => {
    const v = f.versions[f.versions.length - 1] || {};
    return { id: f.id, folder: f.folder, title: f.title, req: admin ? f.req || null : undefined, name: v.name, date: v.date, v: v.v, size: v.size, type: v.type, sensitive: !!f.sensitive, status: f.status || 'final', reviewed: f.reviewed || null,
      versions: admin ? f.versions.map(x => ({ v: x.v, name: x.name, date: x.date, at: x.at, by: x.by, size: x.size, note: x.note || '' })) : f.versions.map(x => ({ v: x.v, name: x.name, date: x.date })) };
  });
}
function folderList(folders, admin) { return FOLDERS.map(f => ({ id: f[0], name: f[1], about: f[2], open: admin || folders.indexOf(f[0]) !== -1 })); }

async function watermark(buf, s, title) {
  const { PDFDocument, rgb, StandardFonts, degrees } = require('pdf-lib');
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true }); const font = await doc.embedFont(StandardFonts.Helvetica);
  const who = (s.grant && s.grant.name ? s.grant.name + ' · ' : '') + s.email, line = 'Confidential · ' + who + ' · ' + today() + ' · FTM data room';
  for (const pg of doc.getPages()) {
    const { width, height } = pg.getSize(), size = Math.max(10, Math.min(22, width / 32));
    pg.drawText(line, { x: width * 0.12, y: height * 0.22, size, font, color: rgb(0.08, 0.16, 0.48), opacity: 0.12, rotate: degrees(Math.atan2(height, width) * 180 / Math.PI) });
    pg.drawText(line, { x: 24, y: 10, size: 7, font, color: rgb(0.35, 0.38, 0.5), opacity: 0.85 });
  }
  doc.setTitle(title || 'FTM data room document'); return Buffer.from(await doc.save());
}
async function openFile(a, req, res, s, b) {
  const I = await index(a), f = I.files.find(x => x.id === b.id);
  const admin = s.role === 'admin';
  if (!f || f.hidden || (!admin && (f.status === 'draft' || (f.sensitive && !s.grant.sensitive) || (s.grant.folders || []).indexOf(f.folder) === -1))) { await log(a, s.email, 'denied', { file: b.id, title: f ? f.title : null }, req); return { s: 403, j: { ok: false, error: 'DENIED' } }; }
  const v = (b.v ? f.versions.find(x => x.v === +b.v) : null) || f.versions[f.versions.length - 1];
  if (!v) return { s: 404, j: { ok: false, error: 'NOFILE' } };
  await log(a, s.email, b.download ? 'download' : 'view', { file: f.id, folder: f.folder, title: f.title, v: v.v }, req);
  if (/pdf/i.test(v.type || '') && (v.size || 0) <= 3.5e6) {
    const r = await within(20000, a.storage.from(BUCKET).download(v.path)); if (r.error || !r.data) return { s: 404, j: { ok: false, error: 'NOFILE' } };
    let out = Buffer.from(await r.data.arrayBuffer()), marked = true;
    try { out = await watermark(out, s, f.title); } catch (e) { marked = false; console.error('[watermark]', e.message); if (!admin) return { s: 500, j: { ok: false, error: 'WATERMARK' } }; }
    res.setHeader('Content-Type', 'application/pdf'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Watermarked', marked ? '1' : '0');
    res.setHeader('Content-Disposition', (b.download ? 'attachment' : 'inline') + '; filename="' + fileSafe(v.name) + '"');
    res.status(200).end(out); return null;
  }
  const u = await within(8000, a.storage.from(BUCKET).createSignedUrl(v.path, 60, b.download ? { download: fileSafe(v.name) } : undefined));
  if (u.error) return { s: 500, j: { ok: false, error: 'LINK' } };
  return { s: 200, j: { ok: true, url: u.data.signedUrl, expires_in: 60 } };
}

/* ---------- admin ---------- */
const NAME_RE = /^\d{4}-\d{2}-\d{2}_[A-Za-z0-9][A-Za-z0-9_-]*_v\d+\.[a-z0-9]{2,5}$/;
async function uploadUrl(a, req, s, b) {
  const folder = String(b.folder || ''); if (FOLDER_IDS.indexOf(folder) === -1) return { s: 400, j: { ok: false, error: 'FOLDER' } };
  const I = await index(a); let f = b.id ? I.files.find(x => x.id === b.id) : null;
  if (b.id && !f) return { s: 404, j: { ok: false, error: 'NOFILE' } };
  const ext = (String(b.filename || '').match(/\.([a-z0-9]{2,5})$/i) || [])[1]; if (!ext) return { s: 400, j: { ok: false, error: 'EXT' } };
  const vn = f ? f.versions.length + 1 : 1, date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : today();
  const docName = fileSafe(b.docname || (f && f.docname) || String(b.filename).replace(/\.[^.]+$/, '')).replace(/_v\d+$/i, '').replace(/^\d{4}-\d{2}-\d{2}_/, '');
  const name = date + '_' + docName + '_v' + vn + '.' + ext.toLowerCase();
  const id = f ? f.id : 'F' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(2).toString('hex').toUpperCase();
  const path = 'files/' + folder + '/' + id + '/v' + vn + '_' + name;
  const u = await within(8000, a.storage.from(BUCKET).createSignedUploadUrl(path));
  if (u.error) return { s: 500, j: { ok: false, error: 'UPLOAD_URL', detail: u.error.message } };
  const P0 = await read(a, 'meta/pending.json', {}); P0[path] = { id, folder, name, date, docname: docName, title: clean(b.title, 140) || docName.replace(/_/g, ' '), sensitive: b.sensitive != null ? !!b.sensitive : SENSITIVE_DEFAULT.indexOf(folder) !== -1, note: clean(b.note, 300), req: clean(b.req, 140), type: clean(b.type, 80), at: Date.now(), by: s.email };
  await write(a, 'meta/pending.json', P0);
  return { s: 200, j: { ok: true, url: u.data.signedUrl, path, name, valid_name: NAME_RE.test(name) } };
}
async function uploadDone(a, req, s, b) {
  const P0 = await read(a, 'meta/pending.json', {}), pend = P0[b.path];
  if (!pend) return { s: 404, j: { ok: false, error: 'NOPENDING' } };
  const dir = b.path.split('/').slice(0, -1).join('/'), base = b.path.split('/').pop();
  const L = await within(8000, a.storage.from(BUCKET).list(dir, { search: base }));
  const obj = (L.data || []).find(x => x.name === base); if (!obj) return { s: 409, j: { ok: false, error: 'NOT_UPLOADED' } };
  const I = await index(a); let f = I.files.find(x => x.id === pend.id);
  if (!f) { f = { id: pend.id, folder: pend.folder, title: pend.title, docname: pend.docname, sensitive: pend.sensitive, versions: [], status: 'final' }; I.files.push(f); }
  if (f.versions.some(v => v.path === b.path)) return { s: 200, j: { ok: true } };
  f.versions.push({ v: f.versions.length + 1, path: b.path, name: pend.name, date: pend.date, size: (obj.metadata && obj.metadata.size) || null, type: (obj.metadata && obj.metadata.mimetype) || pend.type, at: new Date().toISOString(), by: s.email, note: pend.note });
  if (pend.title) f.title = pend.title; if (pend.req) f.req = pend.req;
  await write(a, 'meta/index.json', I); delete P0[b.path]; await write(a, 'meta/pending.json', P0);
  await log(a, s.email, 'upload', { file: f.id, folder: f.folder, title: f.title, v: f.versions.length }, req);
  return { s: 200, j: { ok: true, id: f.id, v: f.versions.length } };
}

async function overview(a) {
  const [R, G, I, S, L, REG, SN, F] = await Promise.all([read(a, 'meta/requests.json', { list: [] }), grants(a), index(a), read(a, 'meta/stats.json', { visits: {}, src: {} }), recentLog(a, 3), read(a, 'meta/register.json', { accounts: [] }), read(a, 'meta/snapshots.json', { list: [] }), read(a, 'meta/followups.json', { list: [] })]);
  const vis = n => { let t = 0; for (let i = 0; i < n; i++) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); t += (S.visits || {})[d] || 0; } return t; };
  const viewed = {}; L.filter(e => e.ev === 'view' || e.ev === 'download').forEach(e => { const k = e.who; (viewed[k] = viewed[k] || {})[e.file] = { title: e.title, at: (viewed[k][e.file] && viewed[k][e.file].at > e.at) ? viewed[k][e.file].at : e.at, n: ((viewed[k][e.file] || {}).n || 0) + 1 }; });
  const checklist = {}; FOLDER_IDS.forEach(id => { const have = I.files.filter(f => f.folder === id && !f.hidden && f.status !== 'draft'); checklist[id] = (REQUIRED[id] || []).map(t => { const f = have.find(x => x.req === t); return { item: t, done: !!f, file: f ? f.title : null }; }); });
  G.list.forEach(g => { if (g.status === 'active' && g.expires && g.expires < today()) g.status_view = 'expired'; });
  return { s: 200, j: { ok: true, folders: folderList([], true), stages: STAGES, requests: R.list || [], grants: G.list, files: visibleFiles(I, [], true), hidden: I.files.filter(f => f.hidden).map(f => ({ id: f.id, folder: f.folder, title: f.title })),
    checklist, register: REG.accounts || [], snapshots: SN.list || [], followups: F.list || [],
    analytics: { visits_7d: vis(7), visits_30d: vis(30), sources: S.src || {}, requests: (R.list || []).length, approved: G.list.length, active: G.list.filter(grantLive).length,
      meetings: G.list.filter(g => ['intro_call', 'demo', 'diligence', 'decision', 'closed'].indexOf(g.stage) !== -1).length, diligence: G.list.filter(g => g.stage === 'diligence').length,
      downloads_30d: L.filter(e => (e.ev === 'download' || e.ev === 'view') && Date.parse(e.at) > Date.now() - 30 * 864e5).length },
    viewed, log: L.slice(0, 300) } };
}
async function decide(a, req, s, b) {
  const R = await read(a, 'meta/requests.json', { list: [] }), r = (R.list || []).find(x => x.id === b.id);
  if (!r) return { s: 404, j: { ok: false, error: 'NOREQ' } };
  if (b.decision === 'delete') { R.list = R.list.filter(x => x.id !== b.id); await write(a, 'meta/requests.json', R); await log(a, s.email, 'request_deleted', { id: b.id }, req); return { s: 200, j: { ok: true } }; }
  r.status = b.decision === 'approve' ? 'approved' : 'declined'; r.decided_by = s.email; r.decided_at = new Date().toISOString(); r.note = clean(b.note, 500);
  await write(a, 'meta/requests.json', R); await log(a, s.email, 'request_' + r.status, { id: r.id, investor: r.email }, req);
  if (r.status === 'approved') return grantSet(a, req, s, { email: r.email, name: r.name, org: r.org, folders: b.folders || ['00'], expires: b.expires, stage: b.stage || 'intro_call', invite: b.invite !== false, request: r.id });
  return { s: 200, j: { ok: true } };
}
async function grantSet(a, req, s, b) {
  const email = clean(b.email, 160).toLowerCase(); if (!okEmail(email)) return { s: 400, j: { ok: false, error: 'EMAIL' } };
  const folders = (Array.isArray(b.folders) ? b.folders : []).filter(f => FOLDER_IDS.indexOf(f) !== -1);
  const exp = /^\d{4}-\d{2}-\d{2}$/.test(b.expires || '') ? b.expires : new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const G = await grants(a); let g = G.list.find(x => x.email === email); const isNew = !g;
  if (!g) { g = { email, created: new Date().toISOString(), by: s.email, followups: [] }; G.list.push(g); }
  const before = JSON.stringify({ f: g.folders, e: g.expires, s: g.status, st: g.stage, x: g.sensitive });
  Object.assign(g, { name: clean(b.name, 120) || g.name || '', org: clean(b.org, 160) || g.org || '', folders, expires: exp, status: b.status === 'revoked' ? 'revoked' : 'active', sensitive: !!b.sensitive, stage: STAGES.indexOf(b.stage) !== -1 ? b.stage : (g.stage || 'intro_call'), updated: new Date().toISOString(), request: b.request || g.request || null });
  await write(a, 'meta/grants.json', G);
  await log(a, s.email, isNew ? 'grant_created' : (g.status === 'revoked' ? 'access_revoked' : 'grant_changed'), { investor: email, folders, expires: exp, stage: g.stage, before: isNew ? null : before }, req);
  if (isNew && b.invite !== false) {
    try { await mail(email, 'Your access to the FTM data room', 'Welcome to the FTM data room', P('Hello ' + esc((g.name || '').split(' ')[0] || '') + ',') + P('Your personal access to the FTM data room is ready. Log in with this email address; we send you a one-time code each time.') + BTN(SITE() + '/dataroom', 'Open the data room') + Small('Access runs until <b>' + esc(exp) + '</b>. The documents are confidential and marked with your name. Please do not forward them.'), 'Personal access until ' + exp); } catch (e) { console.error('[invite]', e.message); }
  }
  return { s: 200, j: { ok: true, grant: g } };
}
async function followup(a, req, s, b) {
  const F = await read(a, 'meta/followups.json', { list: [] }); F.list = Array.isArray(F.list) ? F.list : [];
  if (b.id) { const x = F.list.find(y => y.id === b.id); if (!x) return { s: 404, j: { ok: false } }; ['owner', 'file', 'due', 'next_decision', 'status', 'answer'].forEach(k => { if (b[k] != null) x[k] = clean(b[k], 600); }); x.updated = new Date().toISOString(); }
  else F.list.unshift({ id: 'Q' + Date.now().toString(36).toUpperCase(), at: new Date().toISOString(), investor: clean(b.investor, 160).toLowerCase(), question: clean(b.question, 1500), owner: clean(b.owner, 120), file: clean(b.file, 200), due: clean(b.due, 10), next_decision: clean(b.next_decision, 10), status: 'open', by: s.email });
  await write(a, 'meta/followups.json', F); await log(a, s.email, 'followup', { id: b.id || F.list[0].id }, req);
  return { s: 200, j: { ok: true } };
}
async function askQuestion(a, req, s, b) {
  const q = clean(b.question, 1500); if (q.length < 3) return { s: 400, j: { ok: false, error: 'EMPTY' } };
  const F = await read(a, 'meta/followups.json', { list: [] }); F.list = Array.isArray(F.list) ? F.list : [];
  const id = 'Q' + Date.now().toString(36).toUpperCase(); F.list.unshift({ id, at: new Date().toISOString(), investor: s.email, question: q, owner: '', file: '', due: '', next_decision: '', status: 'open', by: s.email });
  await write(a, 'meta/followups.json', F); await log(a, s.email, 'question', { id }, req);
  try { await mail((await adminEmails(a)).join(','), 'Investor question from ' + s.email, 'Investor question', P('<b>' + esc(s.email) + '</b> asked in the data room:') + P(esc(q).replace(/\n/g, '<br>')) + BTN(SITE() + '/dataroom#followups', 'Answer in the data room'), q.slice(0, 90)); } catch (e) {}
  return { s: 200, j: { ok: true, id } };
}
async function fileSet(a, req, s, b) {
  const I = await index(a), f = I.files.find(x => x.id === b.id); if (!f) return { s: 404, j: { ok: false } };
  if (b.title != null) f.title = clean(b.title, 140); if (b.hidden != null) f.hidden = !!b.hidden; if (b.sensitive != null) f.sensitive = !!b.sensitive;
  if (b.folder && FOLDER_IDS.indexOf(b.folder) !== -1) f.folder = b.folder; if (b.req != null) f.req = clean(b.req, 140);
  await write(a, 'meta/index.json', I); await log(a, s.email, 'file_changed', { file: f.id, hidden: f.hidden, folder: f.folder }, req);
  return { s: 200, j: { ok: true } };
}
async function registerSet(a, req, s, b) {
  const REG = await read(a, 'meta/register.json', { accounts: [] }); REG.accounts = Array.isArray(REG.accounts) ? REG.accounts : [];
  if (b.remove) REG.accounts = REG.accounts.filter(x => x.id !== b.remove);
  else {
    const x = { id: clean(b.id, 20) || 'LA-' + String(REG.accounts.length + 1).padStart(2, '0'), owner_type: clean(b.owner_type, 60), broker: clean(b.broker, 80), server: clean(b.server, 80), account_type: clean(b.account_type, 40), currency: clean(b.currency, 8).toUpperCase(), live_start: /^\d{4}-\d{2}-\d{2}$/.test(b.live_start || '') ? b.live_start : '', login_email: clean(b.login_email, 160).toLowerCase(), account_number: clean(b.account_number, 30), permission: clean(b.permission, 120), weekly: b.weekly !== false };
    const i = REG.accounts.findIndex(y => y.id === x.id); if (i >= 0) REG.accounts[i] = x; else REG.accounts.push(x);
  }
  await write(a, 'meta/register.json', REG); await log(a, s.email, 'register_changed', { id: b.remove || b.id || null }, req);
  return { s: 200, j: { ok: true, accounts: REG.accounts } };
}

/* ---------- weekly live evidence ---------- */
function weekEnd(now) { const d = new Date(now || Date.now()); const day = d.getUTCDay(); const sat = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((day + 1) % 7))); return sat.getTime(); }
async function figuresFor(a, acc, from, to) {
  const Hist = require('../_lib/accountHistory');
  let u = null; for (let page = 1; page <= 50 && !u; page++) { const r = await a.auth.admin.listUsers({ page, perPage: 1000 }); if (r.error) throw new Error(r.error.message); u = (r.data.users || []).find(x => String(x.email || '').toLowerCase() === acc.login_email); if ((r.data.users || []).length < 1000) break; }
  if (!u) throw new Error('LOGIN_NOT_FOUND');
  const A = await Hist.accounts(u); const raw = A.raw.find(x => String(x.account_number || x.login || '') === acc.account_number), m = A.mapped.find(x => String(x.number || '') === acc.account_number);
  if (!m || !m.accountId) throw new Error('ACCOUNT_NOT_FOUND');
  const { es, closed, M } = await Hist.load(u, m);
  const inP = closed.filter(t => t.closeTime >= from && t.closeTime < to);
  const flows = (es.flows || []).filter(f => f.t >= from && f.t < to);
  const live0 = acc.live_start ? Date.parse(acc.live_start + 'T00:00:00Z') : null;
  const r2 = x => x == null || !isFinite(x) ? null : Math.round(x * 100) / 100;
  return {
    account: acc.id, account_number: acc.permission && /anonym/i.test(acc.permission) ? null : acc.account_number, currency: m.currency || acc.currency || null,
    period_from: new Date(from).toISOString(), period_to: new Date(to).toISOString(),
    ending_balance: r2(M.balAt(to)), equity_now: r2(M.equity), floating_now: r2(M.floating), realised_pl: r2(M.seg(from, to).pl), net_return_pct: r2(M.seg(from, to).pct),
    since_live_pct: live0 ? r2(M.seg(live0, to).pct) : null, max_drawdown_pct: es.maxDDPct != null ? r2(es.maxDDPct) : r2(M.ddEq.pct), drawdown_source: es.maxDDPct != null ? 'engine (closed balance)' : 'ftm-calc',
    trades: inP.length, wins: inP.filter(t => t.pl > 0).length, open_positions: raw ? (raw.open_positions != null ? +raw.open_positions : null) : null,
    deposits: r2(flows.filter(f => f.amt > 0).reduce((x, f) => x + f.amt, 0)), withdrawals: r2(-flows.filter(f => f.amt < 0).reduce((x, f) => x + f.amt, 0)),
    method: 'Figures read from the FTM engine (broker MT5 deal history) and calculated with ftm-calc.js: return % is time-weighted (each closed trade on the balance at that moment, chained); deposits and withdrawals change the balance only and are shown separately; maximum drawdown is the engine\'s closed-balance figure.',
    generated_at: new Date().toISOString()
  };
}
async function snapshotPdf(f, acc) {
  const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
  const doc = await PDFDocument.create(), pg = doc.addPage([595.28, 841.89]), B = await doc.embedFont(StandardFonts.HelveticaBold), R = await doc.embedFont(StandardFonts.Helvetica);
  const navy = rgb(11 / 255, 22 / 255, 64 / 255), gold = rgb(212 / 255, 175 / 255, 55 / 255), ink = rgb(0.1, 0.12, 0.2), mute = rgb(0.4, 0.42, 0.5);
  pg.drawRectangle({ x: 0, y: 841.89 - 70, width: 595.28, height: 70, color: navy });
  pg.drawRectangle({ x: 32, y: 841.89 - 52, width: 34, height: 34, color: rgb(31 / 255, 58 / 255, 147 / 255) });
  pg.drawLine({ start: { x: 38, y: 841.89 - 44 }, end: { x: 47, y: 841.89 - 34 }, thickness: 2.4, color: gold }); pg.drawLine({ start: { x: 47, y: 841.89 - 34 }, end: { x: 52, y: 841.89 - 39 }, thickness: 2.4, color: gold }); pg.drawLine({ start: { x: 52, y: 841.89 - 39 }, end: { x: 60, y: 841.89 - 26 }, thickness: 2.4, color: gold });
  pg.drawText('FTM', { x: 74, y: 841.89 - 44, size: 20, font: B, color: rgb(1, 1, 1) });
  const t = 'Weekly Live-Account Snapshot'; pg.drawText(t, { x: 595.28 - 32 - B.widthOfTextAtSize(t, 14), y: 841.89 - 42, size: 14, font: B, color: gold });
  pg.drawRectangle({ x: 0, y: 841.89 - 73, width: 595.28, height: 3, color: gold });
  let y = 841.89 - 110; const line = (k, v, bold) => { pg.drawText(k, { x: 40, y, size: 10.5, font: R, color: mute }); pg.drawText(String(v == null ? 'not available' : v), { x: 250, y, size: 10.5, font: bold ? B : R, color: ink }); y -= 19; };
  const d = x => x == null ? null : x; const ccy = f.currency ? ' ' + f.currency : '';
  const num = x => x == null ? null : Number(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  pg.drawText('Account ' + acc.id + (f.account_number ? ' (' + f.account_number + ')' : ' (anonymised)'), { x: 40, y, size: 15, font: B, color: navy }); y -= 22;
  pg.drawText('Period: ' + f.period_from.slice(0, 10) + ' to ' + new Date(Date.parse(f.period_to) - 1).toISOString().slice(0, 10) + ' (UTC)', { x: 40, y, size: 10.5, font: R, color: mute }); y -= 28;
  [['Broker', acc.broker], ['Server', acc.server], ['Account type', acc.account_type], ['Owner type', acc.owner_type], ['Live start date', acc.live_start], ['Base currency', f.currency]].forEach(r => line(r[0], r[1] || '-'));
  y -= 10; pg.drawText('Figures', { x: 40, y, size: 12.5, font: B, color: navy }); y -= 22;
  [['Ending balance', num(f.ending_balance) && num(f.ending_balance) + ccy, true], ['Equity at snapshot time', num(f.equity_now) && num(f.equity_now) + ccy], ['Floating P/L at snapshot time', num(f.floating_now) && num(f.floating_now) + ccy],
    ['Realised P/L in period', num(f.realised_pl) && num(f.realised_pl) + ccy, true], ['Net return in period (time-weighted)', f.net_return_pct == null ? null : (f.net_return_pct >= 0 ? '+' : '') + f.net_return_pct.toFixed(2) + '%', true],
    ['Return since live start (time-weighted)', f.since_live_pct == null ? null : (f.since_live_pct >= 0 ? '+' : '') + f.since_live_pct.toFixed(2) + '%'], ['Maximum drawdown', f.max_drawdown_pct == null ? null : f.max_drawdown_pct.toFixed(2) + '% (' + f.drawdown_source + ')'],
    ['Closed trades in period', f.trades + ' (' + f.wins + ' in profit)'], ['Open positions at snapshot time', d(f.open_positions)], ['Deposits in period', num(f.deposits) + ccy], ['Withdrawals in period', num(f.withdrawals) + ccy]].forEach(r => line(r[0], r[1], r[2]));
  y -= 14; pg.drawText('Calculation method', { x: 40, y, size: 12.5, font: B, color: navy }); y -= 18;
  const wrap = (txt, w) => { const out = []; let cur = ''; txt.split(' ').forEach(wd => { const n = cur ? cur + ' ' + wd : wd; if (R.widthOfTextAtSize(n, 9.5) > w) { out.push(cur); cur = wd; } else cur = n; }); if (cur) out.push(cur); return out; };
  wrap(f.method, 515).forEach(l => { pg.drawText(l, { x: 40, y, size: 9.5, font: R, color: ink }); y -= 14; });
  y -= 10; wrap('Status: ' + (f.reviewed ? 'reconciled to the broker statement by ' + f.reviewed.by + ' on ' + f.reviewed.date + (f.reviewed.source ? ' (source: ' + f.reviewed.source + ')' : '') + '.' : 'DRAFT. Not yet reconciled to the broker statement; not for distribution.'), 515).forEach(l => { pg.drawText(l, { x: 40, y, size: 9.5, font: B, color: f.reviewed ? navy : rgb(0.9, 0.2, 0.24) }); y -= 14; });
  pg.drawText('Generated ' + f.generated_at.slice(0, 16).replace('T', ' ') + ' UTC from the FTM engine. Source statement kept unedited in folder 03.', { x: 40, y: 60, size: 8, font: R, color: mute });
  pg.drawRectangle({ x: 0, y: 0, width: 595.28, height: 34, color: navy });
  const sl = 'Invest today, secure tomorrow.'; pg.drawText(sl, { x: (595.28 - B.widthOfTextAtSize(sl, 11)) / 2, y: 12, size: 11, font: B, color: gold });
  doc.setTitle('FTM Weekly Live-Account Snapshot ' + acc.id); return Buffer.from(await doc.save());
}
async function storeSnapshot(a, f, acc, by) {
  const SN = await read(a, 'meta/snapshots.json', { list: [] }); SN.list = Array.isArray(SN.list) ? SN.list : [];
  const key = acc.id + '|' + f.period_to.slice(0, 10); let sn = SN.list.find(x => x.key === key);
  if (sn && sn.reviewed) return sn; // a reconciled snapshot is never replaced
  const pdf = await snapshotPdf(f, acc), date = new Date(Date.parse(f.period_to) - 1).toISOString().slice(0, 10);
  const I = await index(a); let file = sn ? I.files.find(x => x.id === sn.file) : null;
  const id = file ? file.id : 'S' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(2).toString('hex').toUpperCase();
  const vn = file ? file.versions.length + 1 : 1, name = date + '_Live_Account_Snapshot_' + fileSafe(acc.id) + '_v' + vn + '.pdf', path = 'files/03/' + id + '/v' + vn + '_' + name;
  const up = await within(10000, a.storage.from(BUCKET).upload(path, pdf, { contentType: 'application/pdf', upsert: false })); if (up.error) throw new Error('SNAP_UPLOAD: ' + up.error.message);
  if (!file) { file = { id, folder: '03', title: 'Weekly snapshot ' + acc.id + ', week ending ' + date, docname: 'Live_Account_Snapshot_' + fileSafe(acc.id), sensitive: false, versions: [], status: 'draft' }; I.files.push(file); }
  file.versions.push({ v: vn, path, name, date, size: pdf.length, type: 'application/pdf', at: new Date().toISOString(), by: by || 'weekly job', note: 'Generated from the FTM engine' });
  await write(a, 'meta/index.json', I);
  if (!sn) { sn = { key, account: acc.id, week_ending: date, file: id }; SN.list.unshift(sn); }
  Object.assign(sn, { figures: f, status: 'draft', generated_at: f.generated_at });
  await write(a, 'meta/snapshots.json', SN); return sn;
}
async function weekly(a, req, by, at) {
  const to = weekEnd(at), from = to - 7 * 864e5, REG = await read(a, 'meta/register.json', { accounts: [] }), done = [];
  for (const acc of (REG.accounts || []).filter(x => x.weekly !== false && x.login_email && x.account_number)) {
    try { const f = await figuresFor(a, acc, from, to); const sn = await storeSnapshot(a, f, acc, by); done.push({ account: acc.id, ok: true, status: sn.status }); }
    catch (e) { done.push({ account: acc.id, ok: false, error: e.message }); }
  }
  await log(a, by || 'weekly job', 'snapshot_run', { results: done }, req);
  const day = today();
  for (const p of ['meta/requests.json', 'meta/grants.json', 'meta/index.json', 'meta/register.json', 'meta/snapshots.json', 'meta/followups.json', 'meta/stats.json']) {
    try { const x = await read(a, p, null); if (x) await write(a, 'backup/' + day + '/' + p.split('/').pop(), x); } catch (e) {}
  }
  if (done.length && !by) { try { await mail((await adminEmails(a)).join(','), 'Weekly live-account snapshot ready for review', 'Weekly snapshot: please reconcile', P('This week\'s live-account snapshot drafts are ready. Compare each with the broker statement, upload the statement to folder 03, then record who reconciled it. Investors see a snapshot only after that.') + P(done.map(d => esc(d.account) + ': ' + (d.ok ? 'draft ready' : 'could not be generated (' + esc(d.error) + ')')).join('<br>')) + BTN(SITE() + '/dataroom#evidence', 'Review the snapshots'), 'Reconcile before investors see it'); } catch (e) {} }
  return { s: 200, j: { ok: true, period_to: new Date(to).toISOString(), results: done } };
}
async function reviewSnapshot(a, req, s, b) {
  const SN = await read(a, 'meta/snapshots.json', { list: [] }), sn = (SN.list || []).find(x => x.key === b.key);
  if (!sn) return { s: 404, j: { ok: false } };
  const by = clean(b.reviewer, 120), date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : today();
  if (by.length < 3) return { s: 400, j: { ok: false, error: 'REVIEWER' } };
  const I = await index(a), src = b.source ? I.files.find(x => x.id === b.source) : null;
  if (!src) return { s: 400, j: { ok: false, error: 'SOURCE' } };
  const REG = await read(a, 'meta/register.json', { accounts: [] }), acc = (REG.accounts || []).find(x => x.id === sn.account) || { id: sn.account };
  sn.figures.reviewed = { by, date, source: src.versions[src.versions.length - 1].name };
  const pdf = await snapshotPdf(sn.figures, acc), file = I.files.find(x => x.id === sn.file);
  const vn = file.versions.length + 1, name = sn.week_ending + '_Live_Account_Snapshot_' + fileSafe(acc.id) + '_v' + vn + '.pdf', path = 'files/03/' + file.id + '/v' + vn + '_' + name;
  const up = await within(10000, a.storage.from(BUCKET).upload(path, pdf, { contentType: 'application/pdf', upsert: false })); if (up.error) return { s: 500, j: { ok: false, error: 'UPLOAD' } };
  file.versions.push({ v: vn, path, name, date: sn.week_ending, size: pdf.length, type: 'application/pdf', at: new Date().toISOString(), by: s.email, note: 'Reconciled by ' + by + ' on ' + date });
  file.status = 'final'; file.reviewed = { by, date, source: src.id };
  sn.status = 'approved'; sn.reviewed = { by, date, source: src.id, recorded_by: s.email, at: new Date().toISOString() };
  await write(a, 'meta/index.json', I); await write(a, 'meta/snapshots.json', SN);
  await log(a, s.email, 'snapshot_reconciled', { key: sn.key, reviewer: by, source: src.id }, req);
  return { s: 200, j: { ok: true } };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const a = sb();
  try {
    await ensureBucket(a);
    if (req.method === 'GET') {
      if (req.query && req.query.cron === 'weekly') {
        const sec = process.env.CRON_SECRET; if (sec && req.headers.authorization !== 'Bearer ' + sec) return res.status(401).json({ ok: false });
        const r = await weekly(a, req, null); return res.status(r.s).json(r.j);
      }
      return res.status(405).json({ ok: false });
    }
    if (req.method !== 'POST') return res.status(405).json({ ok: false });
    const b = (req.body && typeof req.body === 'object') ? req.body : (() => { try { return JSON.parse(req.body || '{}'); } catch (e) { return {}; } })();
    const act = String(b.action || '');
    let r;
    if (act === 'request') r = await requestAccess(a, req, b);
    else if (act === 'visit') r = await visit(a, b);
    else if (act === 'login_start') r = await loginStart(a, req, b);
    else if (act === 'login_verify') r = await loginVerify(a, req, b);
    else {
      const s = await session(a, req);
      if (!s) return res.status(401).json({ ok: false, error: 'LOGIN' });
      const admin = s.role === 'admin';
      if (act === 'me') {
        const folders = admin ? FOLDER_IDS : (s.grant.folders || []); const I = await index(a);
        r = { s: 200, j: { ok: true, email: s.email, role: s.role, mfa: s.mfa, name: s.grant ? s.grant.name : null, expires: s.grant ? s.grant.expires : null, stage: s.grant ? s.grant.stage : null, folders: folderList(folders, admin), files: visibleFiles(I, folders, false, admin || !!(s.grant && s.grant.sensitive)), updated: I.files.reduce((m, f) => { const v = f.versions[f.versions.length - 1]; return v && v.at > m ? v.at : m; }, '') } };
        if (!admin) await log(a, s.email, 'room_opened', {}, req);
      }
      else if (act === 'mfa_enroll') r = await mfaEnroll(a, s);
      else if (act === 'mfa_confirm') r = await mfaConfirm(a, req, s, b);
      else if (act === 'file') { r = await openFile(a, req, res, s, b); if (!r) return; }
      else if (act === 'ask') r = admin ? { s: 400, j: { ok: false } } : await askQuestion(a, req, s, b);
      else if (act === 'logout') { await log(a, s.email, 'logout', {}, req); r = { s: 200, j: { ok: true } }; }
      else if (!admin) r = { s: 403, j: { ok: false, error: 'DENIED' } };
      else if (!s.mfa) r = { s: 403, j: { ok: false, error: 'MFA_REQUIRED' } };
      else if (act === 'overview') r = await overview(a);
      else if (act === 'decide') r = await decide(a, req, s, b);
      else if (act === 'grant') r = await grantSet(a, req, s, b);
      else if (act === 'upload_url') r = await uploadUrl(a, req, s, b);
      else if (act === 'upload_done') r = await uploadDone(a, req, s, b);
      else if (act === 'file_set') r = await fileSet(a, req, s, b);
      else if (act === 'followup') r = await followup(a, req, s, b);
      else if (act === 'register') r = await registerSet(a, req, s, b);
      else if (act === 'snapshot_run') r = await weekly(a, req, s.email, b.at ? Date.parse(b.at) : undefined);
      else if (act === 'snapshot_review') r = await reviewSnapshot(a, req, s, b);
      else r = { s: 400, j: { ok: false, error: 'ACTION' } };
    }
    return res.status(r.s).json(r.j);
  } catch (e) {
    console.error('[investor]', e && e.message);
    return res.status(500).json({ ok: false, error: 'SERVER' });
  }
};
module.exports._t = { totpOk, totpAt, b32, unb32, sign, unsign, weekEnd, NAME_RE, FOLDERS, REQUIRED };
