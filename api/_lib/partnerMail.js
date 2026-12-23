/* A letter from FTM to someone who is not a member: an influencer, a partner, a company.
   Owner 23 December 2026, on writing to the comedian Sabinus: "I think it's high time I also give you access to
   our email so you can send emails through our email. Or perhaps we should send it through our website. Okay, so
   we're going to send it through our website."
   The letter goes out from FTM's own mailer, in the FTM design, and every one of them is in the permanent record.
   It is NOT a member email: nothing here reads an account, and the footer never claims the reader has one. */
const Tpl = require('./passwordEmail');
const Mail = require('./mail');
const P = require('./prop');

const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const FILE = 'staff/letters.json';
const OK_MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* Each blank line in what the owner typed becomes a paragraph; a line that is only **bold** becomes a sub-heading,
   so he can shape a proposal without writing any HTML. */
function bodyHtml(text) {
  return String(text || '').replace(/\r/g, '').split(/\n\s*\n/).map(b => {
    let lines = b.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) return '';
    let out = '';
    /* a line in ** on its own leads its block as a heading, so a proposal reads in sections */
    const head = lines[0].match(/^\*\*(.+)\*\*$/);
    if (head) { out += '<p style="font-size:17px;font-weight:bold;color:#0b1640;margin:24px 0 10px;">' + esc(head[1]) + '</p>'; lines = lines.slice(1); }
    if (!lines.length) return out;
    if (lines.every(l => /^(\d+[.)]|[-*\u2022])\s/.test(l)))
      return out + '<ol style="font-size:15.5px;line-height:1.65;color:#1a2246;margin:0 0 16px;padding-left:22px;">'
        + lines.map(l => '<li style="margin:0 0 9px;">' + inline(l.replace(/^(\d+[.)]|[-*\u2022])\s+/, '')) + '</li>').join('') + '</ol>';
    /* a line the owner broke himself stays broken: a signature is not a sentence */
    return out + '<p style="font-size:15.5px;line-height:1.7;color:#1a2246;margin:0 0 15px;">' + lines.map(inline).join('<br>') + '</p>';
  }).join('');
}
function inline(t) { return esc(t).replace(/\*\*([^*]+)\*\*/g, '<b style="color:#0b1640;">$1</b>'); }

/* o: { to, name, subject, title, text, button, link, replyTo } */
async function send(admin, o, by) {
  const to = String(o.to || '').trim().toLowerCase();
  if (!OK_MAIL.test(to)) throw Object.assign(new Error('BAD_ADDRESS'), { code: 'BAD_ADDRESS' });
  const subject = String(o.subject || '').trim().slice(0, 160);
  const title = String(o.title || '').trim().slice(0, 90);
  const text = String(o.text || '').trim().slice(0, 12000);
  if (!subject || !title || !text) throw Object.assign(new Error('LETTER_INCOMPLETE'), { code: 'LETTER_INCOMPLETE' });
  const link = String(o.link || '').trim().slice(0, 300), label = String(o.button || '').trim().slice(0, 48);
  const btn = label && /^https?:\/\//.test(link)
    ? '<table cellpadding="0" cellspacing="0" style="margin:24px 0 8px;"><tr><td bgcolor="#E5323E" style="border-radius:999px;"><a href="' + esc(link) + '" style="display:inline-block;padding:15px 30px;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none;border-radius:999px;">' + esc(label) + '</a></td></tr></table>'
    : '';
  const html = Tpl.shell(title, bodyHtml(text) + btn, { head: true, pre: subject, reason: 'partner' });
  const r = await Mail.sendMail({ to, subject, html, fromName: 'FTM Wealth Nation', replyTo: String(o.replyTo || '').trim() || undefined });
  const via = r && (r.via || r.id) ? (r.via || 'sent') : '';
  if (!via) throw Object.assign(new Error('MAILER_REFUSED'), { code: 'MAILER_REFUSED' });
  await keep(admin, { at: new Date().toISOString(), to, name: String(o.name || '').slice(0, 90), subject, by: by || '', via });
  return { via, to, subject };
}

async function keep(admin, row) {
  try {
    const cur = await read(admin);
    cur.letters = (cur.letters || []).concat([row]);
    await admin.storage.from(P.BUCKET).upload(FILE, Buffer.from(JSON.stringify(cur, null, 2)), { upsert: true, contentType: 'application/json', cacheControl: '0' });
  } catch (e) { console.error('partner letter index:', e && e.message); }
}
async function read(admin) {
  try {
    const r = await admin.storage.from(P.BUCKET).download(FILE);
    if (r.error || !r.data) return { letters: [] };
    const j = JSON.parse(await r.data.text()); return j && Array.isArray(j.letters) ? j : { letters: [] };
  } catch (e) { return { letters: [] }; }
}
async function sent(admin) { return (await read(admin)).letters.slice(-60).reverse(); }

module.exports = { send, sent, bodyHtml, FILE };
