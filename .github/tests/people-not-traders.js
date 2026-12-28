/* Owner instruction, 10 November 2026: "FTM is for everyone, not only traders. In every text
   (all pages, emails, Ask here, all languages) call customers and members 'people' or 'members',
   never 'traders'."

   That rule had no guard, and on 28 December a sample member's bio still read
   "Swing trader turned automation convert." — FTM calling one of its own members a trader.

   The word itself is not banned: MetaTrader 5 is a product, Trader's Hub is Deriv's own screen,
   and a broker's web address is a web address. What is banned is NEW text that calls a person a
   trader. So every occurrence that exists today is listed below with the reason it is allowed;
   anything else fails, and whoever adds it must either reword it or add it here on purpose. */

const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
let bad = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('BROKEN: ' + m); } };

const FILES = ['index.html', 'performance.html', 'terms.html', 'privacy.html',
               'ftm-app.js', 'ftm-dash.js', 'api/v1/chat.js'];

/* Allowed because none of them calls a person a trader. */
const KNOWN = [
  ['MetaTrader',              'the name of the platform the backtests ran in'],
  ["Trader\\'s Hub",          "Deriv's own screen, which a member has to find by its name"],
  ["Trader's Hub",            "Deriv's own screen, which a member has to find by its name"],
  ['trader.ftmo.com',         'a broker web address'],
  ['webtrader.avatrade.com',  'a broker web address'],
  ['FundedTraderMarkets',     'the name of an MT5 server a member picks from a list'],
  /* The legacy fallback dictionary inside ftm-app.js: these say who BUILT FTM, not what we call
     the people who use it, and the live dictionaries in i18n/ override every one of them. */
  ['Trader pour',                 'legacy fallback, unused: no element asks for hero.eyebrow'],
  ['par des traders, analystes',  'legacy fallback: who built FTM, overridden by i18n/fr.json'],
  ['por traders, analistas',      'legacy fallback: who built FTM, overridden by i18n/es.json'],
  ['von Tradern, Analysten',      'legacy fallback: who built FTM, overridden by i18n/de.json'],
  ['por traders, analistas, investidores', 'legacy fallback: who built FTM, overridden by i18n/pt.json'],
  ['da trader, analisti',         'legacy fallback: who built FTM, overridden by i18n/it.json'],
];

for (const f of FILES) {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) { ok(false, f + ' is missing'); continue; }
  const s = fs.readFileSync(p, 'utf8');
  const found = [];
  const re = /[Tt]rader/g;
  let m;
  while ((m = re.exec(s))) {
    const around = s.slice(Math.max(0, m.index - 60), m.index + 60);
    if (KNOWN.some(k => around.includes(k[0]))) continue;
    found.push('line ' + (s.slice(0, m.index).split('\n').length) + ': …' +
               around.replace(/\s+/g, ' ').trim().slice(0, 90) + '…');
  }
  ok(found.length === 0, f + ' calls somebody a trader — say people or members instead:\n      ' +
     found.join('\n      '));
}

/* The one that was wrong, so it cannot come back by itself. */
const app = fs.readFileSync(path.join(ROOT, 'ftm-app.js'), 'utf8');
ok(!/Swing trader/.test(app), 'no member is introduced as a swing trader');
ok(/Did it by hand for years/.test(app), 'that member is introduced by what she did, not by a label');

/* Every allowed entry must still be earning its place. */
for (const [k] of KNOWN) {
  const anywhere = FILES.some(f => {
    const p = path.join(ROOT, f);
    return fs.existsSync(p) && fs.readFileSync(p, 'utf8').includes(k);
  });
  ok(anywhere, 'the allowed "' + k + '" is still in the site (remove it from this list if it is gone)');
}

console.log(bad ? ('PEOPLE NOT TRADERS FAILED: ' + bad + ' of ' + n)
                : ('PEOPLE NOT TRADERS OK (' + n + ' checks)'));
process.exit(bad ? 1 : 0);
