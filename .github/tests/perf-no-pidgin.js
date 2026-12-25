// A translated word inside an English sentence is worse than English. It reads as machine-made on the
// one page whose whole job is to be believed.
// Found on 25 December 2026: legal-i18n.js turned every "{}" key into a regex whose slot accepts
// anything, then returned the FIRST key that matched. A two-word key, "{} to {}", therefore matched
// almost any sentence and won against the precise one. The French trust engine showed
// "$10,000 grew a $13,250,959, about 183% a year" and "ended in de profit", while the correct French
// sentences sat unused in i18n/perf/fr.json. Fixed by two rules in legal-i18n.js: the key with the most
// literal text wins, and a slot may not run past four words, because a slot holds a value, not a clause.
// Run: node .github/tests/perf-no-pidgin.js [baseUrl]
process.env.TZ = 'Europe/Berlin';
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium, devices } = pw;
const BASE = process.argv[2] || 'http://localhost:8765';
const fails = [];
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails.push(m); };

// The sentences that lost to a wildcard, and the word each language must put in place of the English.
const SENTENCES = {
  fr: [[/grew to|est devenu/, 'est devenu'], [/The deepest drawdown|Le repli le plus profond/, 'Le repli le plus profond'],
       [/windows ended in profit|fenêtres de douze mois/, 'fenêtres de douze mois']],
  es: [[/grew to|creció/, 'creció'], [/The deepest drawdown|La mayor caída|La caída más/, 'caída'],
       [/windows ended in profit|ventanas de doce meses/, 'ventanas de doce meses']],
  de: [[/grew to|wurde zu|wuchs/, null], [/The deepest drawdown|Der tiefste/, 'Der tiefste'], [null, null]],
};
// The signature of the bug: an English sentence with one foreign connector dropped into it.
const PIDGIN = [/\bgrew (à|a|hasta|zu|bis)\b/i, /\bended in (de|en|con|mit)\b/i, /\brecovered (à|a|zu|bis) a new high/i,
  /\bfrom [^,]{3,14} (à|au|bis|hasta) \d/i];

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const ctx = await b.newContext(Object.assign({}, devices['iPhone 13']));
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 120)));

  for (const lang of Object.keys(SENTENCES)) {
    await p.goto(BASE + '/performance.html?lang=' + lang, { waitUntil: 'load' });
    await p.waitForTimeout(3500);
    const text = await p.evaluate(() => document.body.innerText);

    const seen = PIDGIN.filter(r => r.test(text));
    ok(seen.length === 0, lang + ': no sentence is left half-translated'
      + (seen.length ? ' (found: ' + (text.match(seen[0]) || [''])[0] + ')' : ''));

    for (const [, want] of SENTENCES[lang]) {
      if (!want) continue;
      ok(text.includes(want), lang + ': the real sentence is used, not a word swap ("' + want + '")');
    }
  }

  // A short, honest template must still work: these are values, not clauses.
  await p.goto(BASE + '/performance.html?lang=fr', { waitUntil: 'load' });
  await p.waitForTimeout(3000);
  const kept = await p.evaluate(() => {
    const t = document.body.innerText;
    return { total: /rendement total/.test(t), figures: (t.match(/[\d.]+%/g) || []).length };
  });
  ok(kept.total, 'the figure template still fills ("{}% total return" in French)');
  ok(kept.figures > 40, 'the figures are all still on the page (' + kept.figures + ' percentages)');
  ok(errs.length === 0, 'no script errors' + (errs.length ? ': ' + errs[0] : ''));

  await b.close();
  console.log(fails.length ? 'PIDGIN ' + fails.length + ' BROKEN' : 'NO PIDGIN OK');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
