// What FTM looks like where people meet it first: the card WhatsApp, Telegram, Facebook and X draw for a shared link,
// and the snippet Google shows. Almost all our visitors arrive from a social post, and those links get forwarded, so
// this text is read far more often than any page. Until 10 Dec 2026 it called FTM "forex, metals, stocks, indices,
// commodities and crypto on one platform" - a venue to trade on, which FTM is not: the money stays with the person's
// own broker and FTM MACHINE only places the trades. Run: node .github/tests/share-preview.js
const fs = require('fs'), path = require('path');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };
const root = path.join(__dirname, '../..');
const get = (h, re) => { const m = h.match(re); return m ? m[1] : null; };
const meta = (h, n) => get(h, new RegExp('<meta\\s+(?:name|property)="' + n.replace(/[:]/g, '\\:') + '"\\s+content="([^"]*)"'));

// FTM is not a place to trade on: nothing that represents us may say it is
const NOT_A_PLATFORM = [/on one platform/i, /\btrading platform\b/i, /\bexchange\b/i, /\bbrokerage\b/i, /deposit (?:your )?funds/i];

for (const page of ['index.html', 'performance.html']) {
  const h = fs.readFileSync(path.join(root, page), 'utf8').slice(0, 20000);
  const title = get(h, /<title>([^<]*)<\/title>/), desc = meta(h, 'description');
  const ogT = meta(h, 'og:title'), ogD = meta(h, 'og:description'), ogI = meta(h, 'og:image');
  const twT = meta(h, 'twitter:title'), twD = meta(h, 'twitter:description'), twI = meta(h, 'twitter:image'), twC = meta(h, 'twitter:card');
  ok(!!title && title.length <= 70, page + ': the search result has a title of at most 70 characters (' + (title || '').length + ')');
  ok(!!desc && desc.length >= 70 && desc.length <= 160, page + ': the search snippet is 70 to 160 characters, so Google shows all of it (' + (desc || '').length + ')');
  ok(!!ogT && !!ogD && !!ogI, page + ': a shared link draws a card (title, text and picture)');
  ok(twC === 'summary_large_image' && !!twT && !!twD && !!twI, page + ': the card is the large picture kind');
  ok(ogD === twD && ogT === twT, page + ': every network is shown the same words');
  ok(/^https:\/\/www\.ftmwealthnation\.com\//.test(ogI || '') && ogI === twI, page + ': the picture is one full https address ' + ogI);
  const ogU = meta(h, 'og:url'), ogTy = meta(h, 'og:type');
  ok(ogTy === 'website' && /^https:\/\/www\.ftmwealthnation\.com\//.test(ogU || '') && ogU.endsWith(page === 'index.html' ? '/' : page),
    page + ': the card points at this page itself (' + ogTy + ' ' + ogU + ')');
  for (const text of [desc, ogD, ogT, twD, twT]) {
    const bad = NOT_A_PLATFORM.filter(r => r.test(text || ''));
    ok(!bad.length, page + ': does not call FTM a place to trade on ' + JSON.stringify(bad.map(String)) + ' in ' + JSON.stringify((text || '').slice(0, 60)));
  }
  // the picture a person actually sees in the chat: present, and the size every network crops to
  const img = (ogI || '').replace('https://www.ftmwealthnation.com/', '');
  const f = path.join(root, img);
  ok(img && fs.existsSync(f), page + ': the picture is in the site (' + img + ')');
  if (img && fs.existsSync(f)) {
    const b = fs.readFileSync(f);
    const png = b.slice(0, 8).toString('hex') === '89504e470d0a1a0a';
    const w = png ? b.readUInt32BE(16) : 0, hh = png ? b.readUInt32BE(20) : 0;
    ok(png && w === 1200 && hh === 630, page + ': the picture is 1200x630, the size the networks crop to (' + w + 'x' + hh + ')');
    ok(b.length < 1024 * 1024, page + ': the picture is under 1 MB, so the card appears on a slow phone (' + Math.round(b.length / 1024) + ' KB)');
  }
}

// the homepage is the page every social link lands on: it must answer "where is my money" in the card itself
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8').slice(0, 20000);
const d = meta(idx, 'og:description') || '';
ok(/your own account/i.test(d) && /stays with your broker/i.test(d), 'homepage card says the money stays with the person\'s own broker and FTM only places the trades');
ok(/FTM MACHINE/.test(d), 'homepage card names FTM MACHINE');
ok(!/\b(5\.0|v5|version 5)\b/i.test(d + (meta(idx, 'og:title') || '')), 'no FTM MACHINE version number is shown to the public');

console.log(fails ? 'FAILED: ' + fails : 'SHARE PREVIEW OK');
process.exit(fails ? 1 : 0);
