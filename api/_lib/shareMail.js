/* The email a person gets the moment their shares in FTM are registered (owner 20 December 2026: "people who are
   approved to be a founding member and get founding member shares, they don't get any email, any congratulatory
   email. This is very bad, very very bad"). Written in English and translated into the person's language with the
   same translator as the monthly letter, exactly like the affiliate emails.
   No approval ever happens silently again: api/v1/staff.js calls this from person_shares. */
const Tpl = require('./passwordEmail');
const Mail = require('./mail');
const N = require('./num');
const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function words(W, lang) {
  if (!lang || lang === 'en' || !process.env.ANTHROPIC_API_KEY) return W;
  try { const L = require('./letter'); if (!L.LANG_EN[lang]) return W; return Object.assign({}, W, await L.translate(W, lang)); } catch (e) { return W; }
}
const p = t => '<p style="font-size:15px;line-height:1.6;color:#1a2246;margin:0 0 14px;">' + t + '</p>';
const box = t => '<p style="font-size:16px;line-height:1.5;color:#0b1640;margin:0 0 12px;padding:14px 16px;border:1px solid #D4AF37;border-radius:10px;background:#fbf7e8;"><b>' + t + '</b></p>';
const BTN = (href, t) => '<p style="margin:22px 0 8px;"><a href="' + esc(href) + '" style="display:inline-block;background:#E5323E;color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:999px;">' + esc(t) + '</a></p>';
const site = () => (process.env.SITE_URL || 'https://www.ftmwealthnation.com').replace(/\/$/, '');
const amount = (v, cur, lang) => N.upto(Math.round(+v * 100) / 100, lang, 2) + ' ' + String(cur || 'EUR');

/* What is registered in this person's name, as one line. Its figures are written the way the
   person's own language writes them, so the email agrees with their FTM shares page. */
function factsLine(h, founding) {
  if (founding == null) founding = h.group === 'early';
  return [founding ? (+h.lost > 0 ? amount(h.lost, h.lostCur, h.lang) : '') : (h.share != null ? N.upto(Math.round(+h.share * 100) / 100, h.lang, 2) + '% of FTM' : ''),
    h.since || '', h.serial ? 'No. ' + h.serial : ''].filter(Boolean).join(' &middot; ');
}

/* h: { email, name, lang, group, share, lost, lostCur, since, serial } */
async function registered(h) {
  const founding = h.group === 'early';
  const name = h.name || (h.email || '').split('@')[0];
  const W = founding
    ? { subject: 'Congratulations: you are an FTM founding member', title: 'Congratulations, founding member',
        hi: 'Congratulations, ' + name + '!',
        l1: 'Your place among the FTM founding members is registered. You were with FTM at the beginning, and FTM does not forget that.',
        hold: 'What is registered in your name',
        l2: 'The founding members together hold a tenth of FTM\u2019s public shares. Your part of that tenth follows what you put in at the beginning, next to every other founding member, and it is worked out again every time a founding member is added, so the founding members always come to the same tenth together.',
        l3: 'Open FTM shares in your client area to see your share of FTM, what it is worth today, and any dividend waiting for you.',
        cta: 'Open my FTM shares' }
    : { subject: 'Your shares in FTM are registered', title: 'Your shares in FTM',
        hi: 'Congratulations, ' + name + '!',
        l1: 'Your shares in FTM are registered in your name.',
        hold: 'What is registered in your name',
        l2: 'Your share of FTM entitles you to your part of the profit FTM shares with its shareholders, paid when FTM pays out.',
        l3: 'Open FTM shares in your client area to see your share of FTM, what it is worth today, and any dividend waiting for you.',
        cta: 'Open my FTM shares' };
  const w = await words(W, h.lang);
  const facts = factsLine(h, founding);
  const body = p(esc(w.hi)) + p(esc(w.l1)) + (facts ? box(esc(w.hold) + ': ' + facts) : '') + p(esc(w.l2)) + p(esc(w.l3)) + BTN(site() + '/?open=shares', w.cta);
  await Mail.sendMail({ to: h.email, subject: w.subject, html: Tpl.shell(w.title, body) });
  return true;
}

module.exports = { registered, factsLine };
