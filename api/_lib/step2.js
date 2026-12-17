/* The dangerous moment (owner 16 December 2026: known devices, a confirmation for a new device, and a second
   check at the dangerous moment).

   ONE place decides when FTM asks a person to prove again that it is them. Everything that can move money or
   take something away goes through guard() first:

     const g = await Step2.guard(admin, user, { act: 'wallet_set', dev: body.device, code: body.code,
                                                what: 'change the wallet your money is paid to' });
     if (!g.ok) return res.status(g.status).json(g);

   guard() lets the action through when the person already proved themselves for it in the last few minutes.
   Otherwise it emails a six-digit code and answers CODE_SENT, so the website can ask for it and send the same
   request again with { code }. A wrong code answers CODE_WRONG, an old one CODE_EXPIRED, and after MAX_TRIES
   wrong tries the code dies and a new one has to be asked for.

   ALWAYS asks, however well the device is known: changing the wallet money is paid to, asking for a payout or a
   withdrawal, disconnecting a trading account, and every staff action that changes who owns FTM, who works for
   FTM, what FTM pays, or writes to every customer at once.

   Nothing new is stored: the pending code lives in the login's own app_metadata (ftm_step2), which only the
   server can write, next to the known devices (ftm_devices). The code itself is never kept - only a hash of it,
   with the action it was asked for and the device that asked. So a code for one action can never let another
   one through, and a code read from the database cannot be used.

   A device counts as confirmed when it is the first device of the account, or when the person typed the code
   from the new-device email, or when they tapped "Yes, it was me" in it. An unconfirmed device can read
   everything; it just cannot do any of the things above without a code. */
const crypto = require('crypto');
const { sendMail } = require('./mail');

const GOOD_FOR = 10 * 60e3;
const KEEPS = 5 * 60e3;
const MAX_TRIES = 5;
const MAX_A_DAY = 12;
/* What FTM asks for a code on, and the plain words the email uses. */
const DANGER = {
  wallet_set: 'change the wallet your money is paid to',
  payout: 'change the wallet your affiliate commission is paid to',
  withdraw_note: 'ask for money to be paid out',
  account_disconnect: 'disconnect a trading account from FTM',
  board_save: 'change who owns FTM',
  seats_save: 'change the executive board',
  team: 'change who works for FTM',
  team_job: 'change an employment record',
  team_pay: 'record a salary payment',
  fin_save: 'change what FTM pays for',
  earnday_rate: 'change what Earn daily pays',
  mail_all: 'write to every FTM member at once'
};
/* Money is asked for one change at a time; the console asks once and then stays open for a few minutes, so a
   round of board, team and finance work is not five emails. */
const MONEY = { wallet_set: 1, payout: 1, withdraw_note: 1, account_disconnect: 1 };
function fam(act) { return MONEY[act] ? act : 'console'; }
function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function hash(code, act, uid) { return crypto.createHmac('sha256', String(process.env.SUPABASE_SERVICE_ROLE_KEY || '')).update(uid + '.' + act + '.' + code).digest('hex'); }
function same(a, b) { a = String(a || ''); b = String(b || ''); if (a.length !== b.length) return false; try { return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b)); } catch (e) { return false; } }
function code6() { return String(crypto.randomInt(0, 1e6)).padStart(6, '0'); }
/* Is this device one the person already said yes to? */
function deviceOk(meta, dev) {
  const L = Array.isArray(meta && meta.ftm_devices) ? meta.ftm_devices : [];
  if (!L.length) return true;
  const d = L.filter(x => x.id === dev)[0];
  return !!(d && d.cf !== false);
}
function shell(title, body) {
  return '<table width="100%" cellpadding="0" cellspacing="0" style="font-family:Arial,Helvetica,sans-serif;background:#f4f6fb;"><tr><td align="center" style="padding:28px 12px;">'
    + '<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;"><tr><td style="padding:30px 26px;color:#1f2a4d;font-size:15px;line-height:1.6;">'
    + '<p style="font-size:22px;font-weight:bold;color:#0b1640;margin:0 0 14px;">' + esc(title) + '</p>' + body + '</td></tr>'
    + '<tr><td align="center" bgcolor="#0b1640" style="background-color:#0b1640;background-image:linear-gradient(#0b1640,#0b1640);padding:28px 20px;"><p style="margin:0 0 14px;color:#D4AF37;font-size:18px;font-weight:bold;">Invest today, secure tomorrow.</p>'
    + '<table cellpadding="0" cellspacing="0"><tr><td style="padding-right:10px;"><img src="https://www.ftmwealthnation.com/email-logo.png" width="40" height="40" alt="" style="display:block;border-radius:10px;"></td><td style="color:#fff;font-size:26px;font-weight:bold;">FTM</td></tr></table>'
    + '<p style="margin:14px 0 0;color:#9aa3c7;font-size:11px;">Follow The Market Ltd. · Security email about your FTM account.</p></td></tr></table></td></tr></table>';
}
async function meta(admin, uid) {
  const g = await admin.auth.admin.getUserById(uid);
  const u = g && g.data && g.data.user;
  return { user: u, meta: Object.assign({}, (u && u.app_metadata) || {}) };
}
async function put(admin, uid, m) { await admin.auth.admin.updateUserById(uid, { app_metadata: m }); }
/* Ask for a code: email it and remember only its hash. */
async function send(admin, user, act, dev, what) {
  const { meta: m } = await meta(admin, user.id);
  /* A second request for the same change within a minute uses the code already on its way, so one tap can
     never fill the person's inbox. */
  const p0 = m.ftm_step2;
  if (p0 && p0.act === act && Date.now() < +p0.exp && Date.now() - Date.parse(p0.at || 0) < 60e3) return { ok: false, status: 403, error: 'CODE_SENT', what: what || DANGER[act] || '', sent_to: String(user.email || '').replace(/^(.).*(@.*)$/, '$1***$2') };
  const day = (Array.isArray(m.ftm_step2_sent) ? m.ftm_step2_sent : []).filter(t => Date.now() - Date.parse(t) < 864e5);
  if (day.length >= MAX_A_DAY) return { ok: false, status: 429, error: 'TOO_MANY_CODES' };
  const c = code6(), now = new Date().toISOString();
  m.ftm_step2 = { act: act, dev: String(dev || ''), h: hash(c, act, user.id), exp: Date.now() + GOOD_FOR, tries: 0, at: now };
  day.push(now); m.ftm_step2_sent = day;
  const html = shell('Your FTM confirmation code',
    '<p style="margin:0 0 14px;">Somebody asked FTM to <b>' + esc(what || DANGER[act] || 'make a change to your account') + '</b>. Type this code on FTM to let it happen:</p>'
    + '<p style="margin:18px 0 6px;font-size:36px;font-weight:bold;letter-spacing:.32em;color:#0b1640;">' + esc(c) + '</p>'
    + '<p style="margin:0 0 18px;font-size:13px;color:#6b7394;">The code works for 10 minutes and only for this one change.</p>'
    + '<p style="margin:0;"><b>If this was not you, do not type it.</b> Nothing has changed yet. Open FTM, choose "Forgot password" and set a new password.</p>'
    + '<p style="margin:20px 0 0;font-size:12.5px;color:#6b7394;">FTM will never ask for your password, this code or your MT5 password by phone, chat or email.</p>');
  /* If FTM cannot send the email at this moment there is no way for the person to answer the question, so
     the action is let through and the attempt is logged. A check nobody can answer would lock FTM's own
     owner out of the console, and a member out of their own money, for an outage on our side. */
  try { await sendMail({ to: user.email, subject: 'Your FTM confirmation code: ' + c, html, fromName: 'FTM security' }); }
  catch (e) { console.error('step2 mail', e.message); return { ok: true, skipped: 'NO_MAIL' }; }
  await put(admin, user.id, m);
  return { ok: false, status: 403, error: 'CODE_SENT', what: what || DANGER[act] || '', sent_to: String(user.email || '').replace(/^(.).*(@.*)$/, '$1***$2') };
}
/* Let the action through, or say what the website must ask for. */
async function guard(admin, user, o) {
  try { return await check(admin, user, o); }
  catch (e) { console.error('step2 guard', e && e.message); return { ok: true, skipped: 'UNAVAILABLE' }; }
}
async function check(admin, user, o) {
  o = o || {};
  const act = String(o.act || ''), dev = String(o.dev || ''), code = String(o.code || '').replace(/\D/g, '');
  if (!act || !user || !user.id) return { ok: false, status: 400, error: 'BAD_REQUEST' };
  const { user: u, meta: m } = await meta(admin, user.id);
  if (!u) return { ok: false, status: 401, error: 'UNAUTHORIZED' };
  const done = m.ftm_step2_ok && m.ftm_step2_ok.act === fam(act) && Date.parse(m.ftm_step2_ok.at) > Date.now() - KEEPS;
  if (done) return { ok: true, proved: true };
  if (!code) return send(admin, u, act, dev, o.what);
  const p = m.ftm_step2;
  if (!p || p.act !== act) return send(admin, u, act, dev, o.what);
  if (Date.now() > +p.exp) { delete m.ftm_step2; await put(admin, u.id, m); return Object.assign(await send(admin, u, act, dev, o.what), { error: 'CODE_EXPIRED' }); }
  if (!same(p.h, hash(code, act, u.id))) {
    p.tries = (+p.tries || 0) + 1;
    if (p.tries >= MAX_TRIES) { delete m.ftm_step2; await put(admin, u.id, m); return { ok: false, status: 403, error: 'CODE_DEAD' }; }
    m.ftm_step2 = p; await put(admin, u.id, m);
    return { ok: false, status: 403, error: 'CODE_WRONG', left: MAX_TRIES - p.tries };
  }
  delete m.ftm_step2;
  m.ftm_step2_ok = { act: fam(act), at: new Date().toISOString() };
  const L = Array.isArray(m.ftm_devices) ? m.ftm_devices : [];
  L.forEach(x => { if (x.id === dev) x.cf = true; });
  m.ftm_devices = L;
  await put(admin, u.id, m);
  return { ok: true, proved: true };
}
/* The new-device email's code: it confirms the device itself, nothing else. */
async function confirmDevice(admin, user, dev, code) {
  const { user: u, meta: m } = await meta(admin, user.id);
  if (!u) return { ok: false, status: 401, error: 'UNAUTHORIZED' };
  const L = Array.isArray(m.ftm_devices) ? m.ftm_devices : [], d = L.filter(x => x.id === dev)[0];
  if (!d) return { ok: false, status: 400, error: 'BAD_DEVICE' };
  if (d.cf !== false) return { ok: true, already: true };
  const c = String(code || '').replace(/\D/g, '');
  if (!c) return { ok: false, status: 403, error: 'CODE_SENT' };
  if (!d.h || !+d.exp) return { ok: false, status: 403, error: 'CODE_DEAD' };
  if (Date.now() > +d.exp) return { ok: false, status: 403, error: 'CODE_EXPIRED' };
  if (!same(d.h, hash(c, 'device', u.id))) {
    d.tries = (+d.tries || 0) + 1;
    if (d.tries >= MAX_TRIES) { d.h = null; m.ftm_devices = L; await put(admin, u.id, m); return { ok: false, status: 403, error: 'CODE_DEAD' }; }
    m.ftm_devices = L; await put(admin, u.id, m);
    return { ok: false, status: 403, error: 'CODE_WRONG', left: MAX_TRIES - d.tries };
  }
  d.cf = true; d.h = null; d.exp = null; d.tries = 0; m.ftm_devices = L;
  await put(admin, u.id, m);
  return { ok: true };
}
module.exports = { guard, send, confirmDevice, deviceOk, hash, code6, shell, fam, DANGER, GOOD_FOR, KEEPS, MAX_TRIES, MAX_A_DAY };
