// The page's own title and description must be live in every language, not only English.
// The site is translated into 49 languages and every ?lang= URL is in the sitemap, but until
// 19 December 2026 each of them served the English <title> and <meta name="description">.
// A person searching in Spanish, Hindi or Arabic could therefore never find FTM, and the blue
// link in their search results would have been in a language they did not ask for.
// This test fails if the head of a language page is left in English, if a language file is
// missing one of the three head strings, or if og/twitter stop matching what the page says.
// Run: node .github/tests/head-i18n.js [http://localhost:8765]
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..');
const BASE = process.argv[2] || 'http://localhost:8765';
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const TITLE = 'FTM \u2014 Follow The Market | Automated trading on your own account';
const DESC  = 'FTM MACHINE trades gold, forex, indices and crypto on your own account, around the clock. Your money stays with your broker. FTM only places the trades.';
const OGT   = 'FTM \u2014 Automated trading that follows the market, not the mood.';
const KEYS  = [TITLE, DESC, OGT];
const SAMPLE = ['es', 'fr', 'hi', 'ar', 'zh', 'pt'];

function langs() {
  return fs.readdirSync(path.join(ROOT, 'i18n'))
    .filter(f => f.endsWith('.json') && !f.startsWith('_'))
    .map(f => f.slice(0, -5)).sort();
}

(async () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const head = html.slice(0, html.indexOf('</head>'));
  ok(head.includes('<title>' + TITLE + '</title>'), 'index.html still carries the English title this test knows');
  ok(head.includes('content="' + DESC + '"'), 'index.html still carries the English description this test knows');
  ok(head.includes('content="' + OGT + '"'), 'index.html still carries the English social title this test knows');

  const all = langs();
  const miss = [];
  for (const c of all) {
    const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'i18n', c + '.json'), 'utf8'));
    for (const k of KEYS) {
      const v = d[k];
      if (!v || v === k) { miss.push(c + ' ' + k.slice(0, 34)); continue; }
      if (k === TITLE && v.indexOf('FTM \u2014 Follow The Market | ') !== 0) miss.push(c + ' title drops the brand');
      if (k === DESC && v.indexOf('FTM') < 0) miss.push(c + ' description drops the brand');
    }
  }
  ok(miss.length === 0, all.length + ' language files carry a translated title, description and social title' + (miss.length ? ' (' + miss.slice(0, 6).join('; ') + ')' : ''));

  const { chromium } = require('playwright');
  const br = await chromium.launch({ args: ['--no-sandbox'] });
  const read = async q => {
    const pg = await br.newPage();
    await pg.goto(BASE + '/' + q, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await pg.waitForFunction(() => document.documentElement.lang && document.title, null, { timeout: 30000 }).catch(() => {});
    await pg.waitForTimeout(3500);
    const o = await pg.evaluate(() => {
      const c = s => { const e = document.querySelector(s); return e ? e.getAttribute('content') : null; };
      const l = document.querySelector('link[rel=canonical]');
      return {
        lang: document.documentElement.lang, title: document.title,
        desc: c('meta[name="description"]'), ogd: c('meta[property="og:description"]'),
        twd: c('meta[name="twitter:description"]'), ogt: c('meta[property="og:title"]'),
        twt: c('meta[name="twitter:title"]'), can: l ? l.getAttribute('href') : null
      };
    });
    await pg.close(); return o;
  };

  const en = await read('');
  ok(en.title === TITLE, 'English keeps its own title');
  ok(en.desc === DESC, 'English keeps its own description');
  ok(en.ogt === OGT, 'English keeps its own social title');

  for (const c of SAMPLE) {
    const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'i18n', c + '.json'), 'utf8'));
    const o = await read('?lang=' + c);
    ok(o.lang === c, c + ': the page reports its own language');
    ok(o.title === d[TITLE], c + ': the browser tab and the search result read ' + JSON.stringify((d[TITLE] || '').slice(26, 60)));
    ok(o.desc === d[DESC], c + ': the description under the search result is in ' + c);
    ok(o.ogt === d[OGT], c + ': a shared link shows the ' + c + ' headline');
    ok(o.ogd === o.desc && o.twd === o.desc, c + ': og and twitter descriptions say the same as the page');
    ok(o.twt === o.ogt, c + ': og and twitter titles say the same as the page');
    ok(o.can && o.can.indexOf('lang=' + c) > 0, c + ': the page points search engines at itself, not at the English page');
  }

  await br.close();
  console.log(fails ? '\n' + fails + ' FAILED' : '\nHEAD I18N OK');
  process.exit(fails ? 1 : 0);
})();
