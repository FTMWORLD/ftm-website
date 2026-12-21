/*
 * Builds index.html's two stylesheets from one source.
 *
 * index.html carries ~436 KB of CSS. While it all sat in <head>, the browser had to
 * download and parse every byte of it before the hero markup even arrived, so on a
 * cheap phone the first screen appeared after about 6 seconds.
 *
 * This writes the sheet twice:
 *   <style id="first-screen">  in <head>  - only the rules the first screen needs
 *   <style id="all-styles">    after the hero - the COMPLETE sheet, original order
 *
 * The complete sheet comes last, so once it lands the cascade is exactly what it was
 * before the split: "first-screen" only decides what the visitor sees while the rest
 * is still arriving. Never hand-edit "first-screen"; edit "all-styles" and run:
 *
 *   python3 -m http.server 8766 --bind 127.0.0.1 &
 *   node .github/tools/firstscreen.js http://127.0.0.1:8766
 *
 * .github/tests/first-paint.js checks the two stay in step.
 */
const fs = require('fs');
const path = require('path');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }

/*
 * States the first screen can ENTER before the complete sheet lands, so nothing on the
 * page carries these classes when the critical sheet is measured and the measurement
 * alone would always miss them. 21 December 2026: on a 400 kbps phone a visitor who
 * tapped "Create your account" 3.2 s in waited until 9.6 s for the panel, and the
 * button never moved, because .btn.is-busy - the spinner that says FTM heard the tap -
 * lived only in the deferred sheet. Add a selector here when a rule styles a state the
 * first screen reaches by itself, never to force in an ordinary rule.
 */
const ALWAYS = ['.btn.is-busy', '.btn.is-busy::after'];

const BASE = process.argv[2] || 'http://127.0.0.1:8766';
const FILE = process.argv[3] || path.join(__dirname, '..', '..', 'index.html');

function stripComments(css) {
  let out = '', i = 0;
  while (i < css.length) {
    if (css.startsWith('/*', i)) { const j = css.indexOf('*/', i + 2); i = j < 0 ? css.length : j + 2; }
    else { out += css[i++]; }
  }
  return out;
}

function topItems(css) {
  const items = []; let i = 0, start = 0, depth = 0, instr = null;
  while (i < css.length) {
    const c = css[i];
    if (instr) { if (c === '\\') { i += 2; continue; } if (c === instr) instr = null; i++; continue; }
    if (c === '"' || c === "'") { instr = c; i++; continue; }
    if (c === '{') { depth++; i++; continue; }
    if (c === '}') { depth--; i++; if (depth === 0) { items.push(css.slice(start, i).trim()); start = i; } continue; }
    if (c === ';' && depth === 0) { const r = css.slice(start, i + 1).trim(); if (r) items.push(r); start = ++i; continue; }
    i++;
  }
  const tail = css.slice(start).trim(); if (tail) items.push(tail);
  return items.filter(Boolean);
}

const atOf = raw => (raw.match(/^\s*(@[-\w]+)/) || [])[1]?.toLowerCase() || null;
const preludeOf = raw => { const i = raw.indexOf('{'); return i < 0 ? raw.trim() : raw.slice(0, i).trim(); };
const bodyOf = raw => { const i = raw.indexOf('{'), j = raw.lastIndexOf('}'); return i < 0 || j < i ? '' : raw.slice(i + 1, j); };

function readSheet(src) {
  const all = /<style id="all-styles">([\s\S]*?)<\/style>/.exec(src);
  if (all) return { css: all[1], mode: 'rebuild' };
  const headEnd = src.indexOf('</head>');
  let best = null;
  for (const m of src.matchAll(/<style([^>]*)>([\s\S]*?)<\/style>/g)) {
    if (m.index > headEnd) break;
    if (!best || m[2].length > best[2].length) best = m;
  }
  if (!best) throw new Error('no stylesheet found in <head>');
  return { css: best[2], mode: 'first', match: best };
}

const VIEWS = [[360, 740], [390, 844], [414, 896], [768, 1024], [1024, 768], [1366, 850], [1920, 1080]];

async function criticalSelectors(selectors) {
  const b = await pw.chromium.launch({ args: ['--no-sandbox'] });
  const critical = new Set();
  for (const [w, h] of VIEWS) {
    for (const dir of ['ltr', 'rtl']) {
      if (dir === 'rtl' && w !== 390 && w !== 1366) continue;
      const p = await b.newPage({ viewport: { width: w, height: h } });
      await p.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort()).catch(() => {});
      await p.goto(BASE + '/', { waitUntil: 'load', timeout: 90000 });
      await p.waitForTimeout(2500);
      if (dir === 'rtl') { await p.evaluate(() => { document.documentElement.dir = 'rtl'; }); await p.waitForTimeout(600); }
      const hits = await p.evaluate(sels => {
        const VH = innerHeight;
        const alwaysIds = ['mobileMenu', 'authOverlay', 'gsOverlay', 'mCtaBar', 'mCta', 'floatSupport', 'sessionGate'];
        const alwaysSel = '.nav-wrap, .lang-menu, .dd-panel, .mobile-menu, .hero-shell, .m-cta-bar, .float-support';
        const set = new Set();
        const add = e => { while (e && e.nodeType === 1 && !set.has(e)) { set.add(e); e = e.parentElement; } };
        for (const e of document.querySelectorAll('*')) {
          const r = e.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && r.top < VH && r.bottom > -1) add(e);
        }
        for (const id of alwaysIds) { const e = document.getElementById(id); if (e) { add(e); e.querySelectorAll('*').forEach(add); } }
        document.querySelectorAll(alwaysSel).forEach(e => { add(e); e.querySelectorAll('*').forEach(add); });
        const GLOBAL = /^(\*|html|body|:root|\[hidden\]|::selection|::-webkit|::backdrop|:focus-visible)/i;
        const relax = s => s.replace(/::[-\w]+(\([^)]*\))?/g, '')
          .replace(/:(hover|active|focus|focus-within|focus-visible|visited|target|checked|disabled|enabled|placeholder-shown|user-invalid|indeterminate|default|open|popover-open|autofill|-webkit-[-\w]+|-moz-[-\w]+)\b/g, '')
          .replace(/^\s*html[.#][-\w]+\s+/, '').replace(/^\s*body[.#][-\w]+\s+/, '').trim();
        const out = [];
        for (const s of sels) {
          if (!s) continue;
          if (GLOBAL.test(s.trim())) { out.push(s); continue; }
          let m; try { m = document.querySelectorAll(relax(s) || s); } catch (e) { out.push(s); continue; }
          for (const el of m) if (set.has(el)) { out.push(s); break; }
        }
        return out;
      }, selectors);
      hits.forEach(s => critical.add(s));
      await p.close();
    }
  }
  await b.close();
  return critical;
}

(async () => {
  const src = fs.readFileSync(FILE, 'utf8');
  const { css: rawCss, mode, match } = readSheet(src);
  const css = stripComments(rawCss);
  const items = topItems(css);

  const selectors = new Set();
  const collect = list => { for (const it of list) {
    if (atOf(it) === null) preludeOf(it).split(',').forEach(s => selectors.add(s.trim()));
    else if (['@media', '@supports', '@container'].includes(atOf(it))) collect(topItems(bodyOf(it)));
  } };
  collect(items);

  const crit = await criticalSelectors([...selectors].filter(Boolean));
  const isCrit = prelude => prelude.split(',').some(s => crit.has(s.trim()) || ALWAYS.includes(s.trim()));

  const first = [];
  for (const raw of items) {
    const at = atOf(raw);
    if (at && at !== '@media') { first.push(raw); continue; }
    if (!at) { if (isCrit(preludeOf(raw))) first.push(raw); continue; }
    const keep = [];
    for (const inner of topItems(bodyOf(raw))) {
      if (atOf(inner) !== null) keep.push(inner);
      else if (isCrit(preludeOf(inner))) keep.push(inner);
    }
    if (keep.length) first.push(preludeOf(raw) + '{' + keep.join('') + '}');
  }

  const headStyle = '<style id="first-screen">' + first.join('\n') + '</style>';
  const fullStyle = '<style id="all-styles">' + css + '</style>';

  let doc;
  if (mode === 'rebuild') {
    doc = src.replace(/<style id="first-screen">[\s\S]*?<\/style>/, headStyle)
             .replace(/<style id="all-styles">[\s\S]*?<\/style>/, fullStyle);
  } else {
    const rest = src.slice(0, match.index) + headStyle + src.slice(match.index + match[0].length);
    const at = rest.indexOf('<div class="m-cta-bar"');
    if (at < 0) throw new Error('cannot find the insertion point after the hero');
    doc = rest.slice(0, at) + fullStyle + rest.slice(at);
  }
  fs.writeFileSync(FILE, doc);
  console.log('first-screen ' + first.length + ' of ' + items.length + ' rules, ' +
    headStyle.length.toLocaleString() + ' bytes | all-styles ' + fullStyle.length.toLocaleString() +
    ' bytes | hero at byte ' + doc.indexOf('hero-shell').toLocaleString());
})();
