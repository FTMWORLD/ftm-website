// Every figure FTM emails a member is written the way that member's own language writes it, as the
// website already writes it. English keeps "1,234.56"; German, Turkish, Portuguese and the rest read
// that comma as a decimal point, so the same text tells them a thousandth of the truth.
// Run: node .github/tests/email-figures.js
const path = require('path'), fs = require('fs');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const L = p => path.join(__dirname, '../../api/_lib/' + p);
const N = require(L('num.js'));

// 1. the shared rule itself
const want = {
  en: ['+$13,250,959.50', '-€1,234.56', '-32.73%', '8%', '0.42%'],
  de: ['+$13.250.959,50', '-€1.234,56', '-32,73%', '8%', '0,42%'],
  fr: ['+$13 250 959,50', '-€1 234,56', '-32,73%', '8%', '0,42%'],
  es: ['+$13.250.959,50', '-€1234,56', '-32,73%', '8%', '0,42%'],
  pt: ['+$13.250.959,50', '-€1.234,56', '-32,73%', '8%', '0,42%'],
  tr: ['+$13.250.959,50', '-€1.234,56', '-32,73%', '8%', '0,42%'],
};
for (const lang of Object.keys(want)) {
  // A narrow no-break space is invisible next to an ordinary one, so compare them as the same thing.
  const flat = x => String(x).replace(/[\u202f\u00a0]/g, ' ');
  const got = [N.money(13250959.5, 'USD', lang), N.money(-1234.56, 'EUR', lang), N.pct(-32.73, lang), N.upto(8, lang) + '%', N.upto(0.42, lang) + '%'];
  const w = want[lang], same = flat(got.join(' | ')) === flat(w.join(' | '));
  ok(same, lang + ': ' + w.join(' ') + (same ? '' : '  (got ' + got.join(' ') + ')'));
}
// A figure never carries two signs, and a language we do not know falls back to English instead of
// stopping an email from going out.
ok(!/[+-]{2}/.test(N.money(-5, 'EUR', 'de') + N.money(5, 'EUR', 'de') + N.pct(-5, 'de')), 'no figure carries two signs');
ok(N.money(1234.5, 'EUR', 'zz-ZZ') === '+€1,234.50' && N.money(1234.5, 'EUR', null) === '+€1,234.50', 'an unknown language still produces a figure, in English');
ok(N.money(0, 'USD', 'de') === '$0,00' && N.pct(0, 'de') === '0,00%', 'nothing is written without a sign');
// A result keeps both decimals - "+12.5%" instead of "+12.50%" reads like a rounder, less exact figure
// than it is. Only a figure that is not about money, such as a share of the company, drops a trailing zero.
ok(N.num(12.5, 'en', 2) === '12.50' && N.num(12.5, 'de', 2) === '12,50' && N.pct(12.5, 'de') === '+12,50%', 'a result keeps its two decimals');
ok(N.upto(12.5, 'en') === '12.5' && N.upto(2500, 'en') === '2,500', 'a share drops a trailing zero');
// Latin digits, as the dashboard shows them, so the inbox and the page agree.
ok(/^\+\$1\.234,56$/.test(N.money(1234.56, 'USD', 'ar')) === false && /[0-9]/.test(N.money(1234.56, 'USD', 'ar')), 'Arabic keeps Latin digits, like the client area');

// 2. the four emails that carry a member's own figures
const PE = require(L('passwordEmail.js'));
const w2 = PE.remindWords('r2');
ok(/\+10\.45%/.test(PE.remindHtml(w2, { link: 'https://x', name: 'A', mtd: 10.45 })), 'the reminder email in English reads +10.45%');
ok(/\+10,45%/.test(PE.remindHtml(w2, { link: 'https://x', name: 'A', mtd: 10.45, lang: 'de' })), 'the reminder email in German reads +10,45%');
ok(!/\+10\.45%/.test(PE.remindHtml(w2, { link: 'https://x', name: 'A', mtd: 10.45, lang: 'de' })), 'and no English figure is left in it');

const SM = require(L('shareMail.js'));
const share = (lang, share, lost) => SM.factsLine({ lang, share, lost, lostCur: 'EUR', group: lost ? 'early' : 'public', since: '2026-01-01', serial: 1 });

// 3. nothing new may format a member-facing figure in English. passwordEmail's topup2000 template is
//    written in English from end to end and is sent without a language, so its figure matches its text;
//    every other hardcoded locale in a mail builder is the bug this test exists for.
//    results.js keeps one: the one-line summary it writes for the PUBLIC post and the day-result API,
//    which is English everywhere it appears.
const ALLOWED = { 'passwordEmail.js': 2, 'results.js': 1 };
const MAIL = ['results.js', 'renewals.js', 'shareMail.js', 'passwordEmail.js', 'affMail.js', 'journeyMail.js', 'partnerMail.js', 'letter.js', 'letterAuto.js', 'reach.js', 'nudge.js', 'announce.js', 'birthdays.js'];
for (const f of MAIL) {
  const p = L(f); if (!fs.existsSync(p)) continue;
  const hits = (fs.readFileSync(p, 'utf8').match(/toLocale(?:String|DateString|TimeString)\(\s*'en-(?:US|GB)'/g) || []).length;
  const allow = ALLOWED[f] || 0;
  ok(hits <= allow, f + ': ' + (allow ? 'at most ' + allow + ' English-only figure' + (allow === 1 ? '' : 's') : 'no figure is written in English') + ' (' + hits + ')');
}

(async () => {
  const en = share('en', null, 2500), de = share('de', null, 2500);
  ok(/2,500 EUR/.test(en), 'the share email in English reads 2,500 EUR');
  ok(/2\.500 EUR/.test(de) && !/2,500 EUR/.test(de), 'the share email in German reads 2.500 EUR');
  const pe = share('en', 0.42, 0), pd = share('de', 0.42, 0);
  ok(/0\.42% of FTM/.test(pe), 'a shareholder in English reads 0.42% of FTM');
  ok(/0,42% of FTM/.test(pd), 'a shareholder in German reads 0,42% of FTM');
  if (fails) { console.log('EMAIL FIGURES BROKEN (' + fails + ')'); process.exit(1); }
  console.log('EMAIL FIGURES OK');
})().catch(e => { console.log('BROKEN ' + e.message); process.exit(1); });
