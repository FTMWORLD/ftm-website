// Lines the client area builds in code must be translated like everything else.
// Found on 24 December 2026: the engine was only ever exported as window.FTM_I18N, but about fifty
// helpers across index.html and ftm-app.js test `window.I18NE && I18NE.t` before translating. That
// name did not exist, so every one of them silently handed back the English - in all 49 languages.
// A second fault sat on top of it: several messages were joined together in code
// ("Code sent to " + mail + ". It expires shortly...") and so never reached the dictionary at all.
// This test holds both ends: the engine is reachable under the name the helpers check, the joined
// messages are {} templates that really translate, and a key we do not have falls back to English
// rather than to nothing.
// Run: node .github/tests/js-text-i18n.js [baseUrl]
process.env.TZ = 'Europe/Berlin';
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium, devices } = pw;
const BASE = process.argv[2] || 'http://localhost:8765';
const fails = [];
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails.push(m); };

// One per writing system, so a missing file or a broken slot shows up somewhere.
const LANGS = ['fr', 'ar', 'ja', 'hi', 'ru'];

// Every message the client area now builds through FTM_T. Each must come back changed.
const BUILT = [
  ['Code sent to {}. It expires shortly, so enter it soon.', ['a@b.c']],
  ['Use a different email, or resend the code', []],
  ['Back to log in', []],
  ['{} avg win day', ['+1.20%']],
  ['{} avg loss day', ['-0.40%']],
  ['{} trade closed this day. Click a row for full details.', [1]],
  ['{} trades closed this day. Click a row for full details.', [7]],
  ['Next: {} opens in {}', ['London', '2h 10m']],
  ['All sessions open', []],
  ['No account', []],
  ['You are reporting {}. They will not be told who reported them.', ['Ada']],
  ['Posts by {}', ['Ada']],
  ['Value', []],
  ['{}, type a value', ['Value']]
];

(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const ctx = await b.newContext(Object.assign({}, devices['iPhone 13']));
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'load' });
  await p.waitForFunction(() => !!(window.FTM_I18N && window.FTM_I18N.set && window.FTM_T), { timeout: 30000 });

  ok(await p.evaluate(() => typeof window.I18NE === 'object' && window.I18NE === window.FTM_I18N),
    'the engine answers to the name the helpers ask for');

  // The guard that nearly fifty helpers use, exactly as they write it.
  ok(await p.evaluate(() => !!(window.I18NE && window.I18NE.t)), 'the guard those helpers test is true');

  for (const lang of LANGS) {
    await p.evaluate(l => window.FTM_I18N.set(l), lang);
    await p.waitForTimeout(400);

    const same = await p.evaluate(list => list
      .map(([key, args]) => [key, window.FTM_T.apply(null, [key].concat(args))])
      .filter(([key, out]) => out === key.replace(/\{\}/g, m => m))
      .map(([key]) => key), BUILT.map(([k, a]) => [k, a]));

    // A template with slots never comes back identical, so compare against the English it would build.
    const english = await p.evaluate(list => {
      const outs = {};
      list.forEach(([key, args]) => { outs[key] = window.FTM_T.apply(null, [key].concat(args)); });
      return outs;
    }, BUILT.map(([k, a]) => [k, a]));

    await p.evaluate(() => window.FTM_I18N.set('en'));
    await p.waitForTimeout(250);
    const base = await p.evaluate(list => {
      const outs = {};
      list.forEach(([key, args]) => { outs[key] = window.FTM_T.apply(null, [key].concat(args)); });
      return outs;
    }, BUILT.map(([k, a]) => [k, a]));

    const untranslated = Object.keys(base).filter(k => base[k] === english[k]);
    ok(untranslated.length === 0, lang + ': every message the client area builds is translated'
      + (untranslated.length ? ' (still English: ' + untranslated.slice(0, 3).join(' | ') + ')' : ''));
    void same;
  }

  // Nothing may ever come back empty: a key we do not have must fall back to the English.
  await p.evaluate(() => window.FTM_I18N.set('fr'));
  await p.waitForTimeout(300);
  const unknown = await p.evaluate(() => window.FTM_T('A sentence FTM has never written anywhere {}', 'x'));
  ok(unknown === 'A sentence FTM has never written anywhere x', 'an unknown line falls back to English, never to nothing');

  await b.close();
  console.log(fails.length ? '\n' + fails.length + ' BROKEN' : '\nJS TEXT I18N OK');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
