// Owner, 29 November 2026: a visitor must never find anything on FTM that "looks cheap or fake".
// A result figure with no period is the fastest way to look like both. "$13.3M from $10k" or
// "+3,658% Gold, Growth" on the join screen reads either as a promise FTM never made or as an
// invented number, and a stranger from TikTok who does not believe us simply leaves. FTM's own
// standard is already on the sign-up panel - "FTM MACHINE Portfolio, Growth, backtest since 2020" -
// so this only holds the little cards to it: every figure that states a RESULT says over what time.
// Figures that are not results (5 markets, 24/7, 50 languages, a commission share) need no period.
// Run: node .github/tests/figure-period.js
const fs = require('fs');
const root = __dirname + '/../../';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const html = fs.readFileSync(root + 'index.html', 'utf8');
const re = /<b>([^<]{1,24})<\/b><small>([^<]{1,80})<\/small>/g;
// A result is a gain or a money figure: +1,234%, $13.3M, 95-183%, "53 of 82".
// A plain "50%" is a share of something (commission, profit split), not a result. A result carries a
// sign, or is a range of returns, or is an amount of money grown.
const RESULT = /^[+\-][\d.,]+%$|^\$[\d.,]+[KMB]?$|^[\d.,]+\s*[–-]\s*[\d.,]+%$/;
// A period is a year, a span of years, or a count of months or years.
const PERIOD = /\b(19|20)\d{2}\b|\b\d+\s+(months?|years?)\b|\bof\s+\d+\s+(months?|years?)\b/i;

let seen = 0, missing = [];
let m;
while ((m = re.exec(html))) {
  const fig = m[1].trim(), what = m[2].trim();
  if (!RESULT.test(fig)) continue;
  seen++;
  if (!PERIOD.test(what) && !PERIOD.test(fig)) missing.push('"' + fig + '  ' + what + '"');
}
const uniq = [...new Set(missing)];
ok(seen > 8, 'the little result cards are still there to check (' + seen + ' found)');
ok(uniq.length === 0, 'every result figure on the join screens says over what time'
  + (uniq.length ? ' — ' + uniq.join(' | ') : ''));

// A period typed by hand goes stale the month FTM MACHINE delivers a new one (owner 14 December 2026:
// "I don't want our site to ever look outdated"). So the span these cards claim is read from the trade
// files themselves, and this fails the day they disagree.
const dir = root + 'data/trades/all5/10000/g2';
const months = fs.readdirSync(dir).filter(f => /^\d{4}-\d{2}\.json$/.test(f)).sort();
const span = months[0].slice(0, 4) + '-' + months[months.length - 1].slice(0, 4);
ok(months.length > 60, 'the trade files are there to read the span from (' + months.length + ' months)');
const wrong = [...new Set((html.match(/<small>[^<]*\b(19|20)\d{2}\s*[–-]\s*(19|20)\d{2}[^<]*<\/small>/g) || [])
  .filter(t => !t.includes(span)))];
ok(wrong.length === 0, 'every span on the little cards is the span the trade files cover (' + span + ')'
  + (wrong.length ? ' — ' + wrong.join(' | ') : ''));
ok(html.includes('<small>from $10k, ' + span + '</small>'), 'the $13.3M card says what it grew from and when');
ok(!/<small>Gold, Growth<\/small>/.test(html), 'no market card is left without its period');

console.log(fails ? 'FAILED: ' + fails : 'FIGURE PERIOD OK');
process.exit(fails ? 1 : 0);
