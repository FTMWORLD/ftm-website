/* One place where FTM writes a figure for a member.
 *
 * English writes a thousand as "1,234.56". German, Dutch, Turkish, Indonesian, Greek, Portuguese,
 * Romanian and Vietnamese read that comma as a DECIMAL point, so an email that says "+$1,234.56"
 * tells a German member they made a thousandth of what they made. French, Czech, Russian, Swedish,
 * Ukrainian and Uzbek group with a narrow space; Spanish, Italian, Polish and Hungarian do not group
 * a four-digit number at all. The website already writes every figure the reader's way (FTMNUM in
 * live.js, FTM_NUMLOCALE in the client area); an email must say the same thing as the page it is
 * about, so it asks the same source - Intl - rather than carrying a second idea of what a number is.
 *
 * Digits stay Latin, as they are on the site: a member who reads Arabic sees the same "1.234,56"
 * in their inbox as in their dashboard.
 */
const LOCALE = { zh: 'zh-CN', 'zh-tw': 'zh-TW', en: 'en-GB' };
const SYM = { USD: '$', EUR: '€', GBP: '£' };
const cache = {};

function loc(lang) { return LOCALE[lang] || lang || 'en-GB'; }

/* A formatter is remembered per language and per number of decimals: building one is the expensive
   part, and a results run formats thousands of figures. An unknown language falls back to English
   rather than throwing, so a bad language code can never stop an email going out. */
function fmt(lang, dec) {
  const key = loc(lang) + '|' + dec;
  if (cache[key] !== undefined) return cache[key];
  let f = null;
  try { f = new Intl.NumberFormat(loc(lang), { numberingSystem: 'latn', minimumFractionDigits: dec, maximumFractionDigits: dec }); }
  catch (e) {
    try { f = new Intl.NumberFormat('en-GB', { numberingSystem: 'latn', minimumFractionDigits: dec, maximumFractionDigits: dec }); } catch (e2) { f = null; }
  }
  return (cache[key] = f);
}

function num(v, lang, dec) {
  const d = dec == null ? 2 : dec, n = Number(v) || 0, f = fmt(lang, d);
  return f ? f.format(n) : n.toFixed(d);
}

/* "At most" so many decimals: a share of 8% stays "8%" and one of 0.42% stays "0,42%", instead of
   every whole number growing a ",00" it never had. */
function upto(v, lang, max) {
  const m = max == null ? 2 : max, n = Number(v) || 0;
  const key = loc(lang) + '|upto' + m;
  if (cache[key] === undefined) {
    try { cache[key] = new Intl.NumberFormat(loc(lang), { numberingSystem: 'latn', maximumFractionDigits: m }); }
    catch (e) { try { cache[key] = new Intl.NumberFormat('en-GB', { numberingSystem: 'latn', maximumFractionDigits: m }); } catch (e2) { cache[key] = null; } }
  }
  return cache[key] ? cache[key].format(n) : String(n);
}

/* The sign is written here, not by the caller, so that a figure never carries two of them. */
function sign(v) { return v > 0 ? '+' : v < 0 ? '-' : ''; }

/* money(-1234.56, 'EUR', 'de') -> "-€1.234,56"   money(12.5, 'NGN', 'en') -> "12.50 NGN" */
function money(v, cur, lang) {
  const s = num(Math.abs(Number(v) || 0), lang, 2), sym = SYM[cur] || '';
  return sign(v) + (sym ? sym + s : s + ' ' + (cur || ''));
}

/* pct(1.5, 'de') -> "+1,50%" */
function pct(v, lang, dec) {
  return sign(v) + num(Math.abs(Number(v) || 0), lang, dec == null ? 2 : dec) + '%';
}

module.exports = { num, upto, money, pct, loc, LOCALE };
