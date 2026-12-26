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

// The figures themselves must not drift from what the rest of the site says.
ok(/<small>from \$10k, 2020-2026<\/small>/.test(html), 'the $13.3M card says what it grew from and when');
ok(!/<small>Gold, Growth<\/small>/.test(html), 'no market card is left without its period');

console.log(fails ? 'FAILED: ' + fails : 'FIGURE PERIOD OK');
process.exit(fails ? 1 : 0);
