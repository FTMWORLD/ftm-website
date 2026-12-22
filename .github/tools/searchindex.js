// Builds data/search-index.json: every place on the public site that a word can be found.
//
// Owner, 22 December 2026: "put a button ... where you can search a word and it will list everywhere
// in that website that connects with that has that word you need ... because we are building this
// website to be very vast and deep, that at some point you need to search to find your way around."
//
// The index is built from the pages themselves, in a real browser, so it can never describe a page
// that no longer exists. Each entry is one place a visitor can be sent to: a heading with the text
// that belongs to it, and the anchor that scrolls there. The English text is the key, which is what
// the 50 language dictionaries are keyed by, so search.js can show a result in the visitor's own
// language and still find it from an English word.
//
// Run (the site must be served locally):
//   python3 -m http.server 8766 --bind 127.0.0.1 &
//   node .github/tools/searchindex.js http://127.0.0.1:8766
//
// Test: .github/tests/site-search.js

const { chromium } = require('playwright');
const fs = require('fs');

const BASE = process.argv[2] || 'http://127.0.0.1:8766';
const OUT = 'data/search-index.json';

// page path, the name a visitor reads, and the short code the index stores
const PAGES = [
  { url: '/', p: '/', name: 'Home' },
  { url: '/performance.html', p: '/performance.html', name: 'Trust engine' },
  { url: '/terms.html', p: '/terms.html', name: 'Terms' },
  { url: '/privacy.html', p: '/privacy.html', name: 'Privacy' },
];

const MAXTEXT = 420;     // characters of body text kept per place
const MINTEXT = 12;      // a place with less than this says nothing

(async () => {
  const browser = await chromium.launch();
  const out = [];
  for (const page of PAGES) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 2000 } });
    const p = await ctx.newPage();
    await p.goto(BASE + page.url, { waitUntil: 'load' });
    await p.waitForTimeout(1200);
    const rows = await p.evaluate((lim) => {
      const SKIP = 'script,style,noscript,svg,.marquee,.rv-band,.lang-menu,.mobile-menu,.auth-overlay,.app,#fzModal,[aria-hidden="true"],.hw-track,.dd-panel,.float-support,.m-cta-bar';
      const skip = (el) => { for (let a = el; a; a = a.parentElement) if (a.matches && a.matches(SKIP)) return true; return false; };
      const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

      // the anchor a visitor would be sent to: the nearest id above this heading
      const anchorOf = (el) => {
        for (let a = el; a; a = a.parentElement) {
          if (a.id && /^[a-zA-Z][\w-]*$/.test(a.id)) return a.id;
          if (a === document.body) break;
        }
        return '';
      };

      const heads = [].slice.call(document.querySelectorAll('h1,h2,h3'));
      const res = [];
      for (const h of heads) {
        if (skip(h)) continue;
        const title = clean(h.textContent);
        if (!title || title.length > 140) continue;
        // the text that belongs to this heading: its siblings until the next heading of the same or higher rank
        const rank = +h.tagName[1];
        let text = '';
        let n = h.nextElementSibling;
        const stop = (e) => e && /^H[1-3]$/.test(e.tagName) && +e.tagName[1] <= rank;
        while (n && !stop(n) && text.length < lim) {
          if (!skip(n)) text += ' ' + clean(n.textContent);
          n = n.nextElementSibling;
        }
        if (text.length < lim && h.parentElement && !stop(h.parentElement.nextElementSibling)) {
          let m = h.parentElement.nextElementSibling;
          while (m && !stop(m) && text.length < lim) {
            if (!skip(m)) text += ' ' + clean(m.textContent);
            m = m.nextElementSibling;
          }
        }
        res.push({ t: title, x: clean(text).slice(0, lim), a: anchorOf(h) });
      }
      // The questions and answers are the places a hesitant visitor really looks for: what it costs,
      // where the money is, whether they can stop. They live in <details> panels inside the FAQ
      // dialog, which no heading walk reaches, so each one is collected as a place of its own.
      [].slice.call(document.querySelectorAll('details.faq-q')).forEach(function (d) {
        const q = d.querySelector('summary'), a = d.querySelector('p');
        if (!q || !d.id) return;
        const title = clean(q.textContent);
        if (!title) return;
        res.push({ t: title, x: clean(a ? a.textContent : '').slice(0, lim), a: d.id, k: 'faq' });
      });

      return res;
    }, MAXTEXT);

    const seen = new Set();
    for (const r of rows) {
      const key = page.p + '#' + r.a + '|' + r.t;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!r.t) continue;
      if (r.x.length < MINTEXT && r.t.length < 6) continue;
      out.push(r.k ? { p: page.p, n: page.name, a: r.a, t: r.t, x: r.x, k: r.k }
                    : { p: page.p, n: page.name, a: r.a, t: r.t, x: r.x });
    }
    await ctx.close();
  }
  await browser.close();

  // stable order, so a rebuild with no content change makes no diff
  out.sort((a, b) => (a.p + a.a + a.t).localeCompare(b.p + b.a + b.t));
  fs.writeFileSync(OUT, JSON.stringify(out) + '\n');
  const bytes = fs.statSync(OUT).size;
  const pages = {};
  for (const r of out) pages[r.n] = (pages[r.n] || 0) + 1;
  console.log(out.length + ' places, ' + bytes.toLocaleString() + ' bytes | ' +
    Object.keys(pages).map(k => k + ' ' + pages[k]).join(' · '));
})();
