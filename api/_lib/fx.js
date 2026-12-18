/* One place for exchange rates on the server (owner 18 December 2026: the money that unlocks a withdrawal must be
   ONE figure, and the website may never guess it).

   /api/v1/fx serves the browser. This file is for the server's own arithmetic: adding euros, dollars, pounds and
   naira into one euro figure when a rule depends on it (the 50,000 that unlocks dividends and salaries).
   The rates are read from the same two public sources, kept in memory for an hour and written to the private
   bucket, so a short outage at the source never changes a figure. If FTM has never read a rate, foreign money is
   counted one for one and `exact` is false, so the page can say the figure is still being converted. */
const P = require('./push');

const KEY = 'staff/fx.json';
const FRESH = 60 * 60e3;
let memo = null;

function within(ms, p) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT')), ms))]); }

const SOURCES = [
  async () => { const r = await within(6000, fetch('https://open.er-api.com/v6/latest/USD')); const j = await r.json(); if (j && j.rates) return j.rates; throw new Error('er-api'); },
  async () => { const r = await within(6000, fetch('https://api.frankfurter.app/latest?from=USD')); const j = await r.json(); if (j && j.rates) { j.rates.USD = 1; return j.rates; } throw new Error('frankfurter'); }
];

function clean(raw) {
  const rates = {};
  Object.keys(raw || {}).forEach(k => { const v = +raw[k]; if (/^[A-Z]{3}$/.test(k) && v > 0 && isFinite(v)) rates[k] = v; });
  return rates.EUR ? rates : null;
}

/* { at, usd } - how many of each currency one US dollar buys - or null when FTM has never read a rate. */
async function rates(admin) {
  if (memo && Date.now() - memo.at < FRESH) return memo;
  let stored = null;
  try { stored = await P.read(admin, KEY, null); } catch (e) { stored = null; }
  if (stored && stored.usd && Date.now() - Date.parse(stored.at) < FRESH) { memo = stored; return stored; }
  for (const src of SOURCES) {
    try {
      const usd = clean(await src());
      if (!usd) continue;
      const out = { at: new Date().toISOString(), usd };
      memo = out;
      try { await P.write(admin, KEY, out); } catch (e) { console.error('fx write', e.message); }
      return out;
    } catch (e) { /* the next source */ }
  }
  if (stored && stored.usd) { memo = stored; return stored; }
  return null;
}

/* One euro figure from { EUR: 1200, USD: 300 }. `exact` is false when a currency had no rate. */
function eur(byCur, R) {
  const usd = (R && R.usd) || null;
  let total = 0, exact = true;
  Object.keys(byCur || {}).forEach(c => {
    const a = +byCur[c] || 0;
    if (!a) return;
    if (c === 'EUR') { total += a; return; }
    const from = usd && +usd[c], to = usd && +usd.EUR;
    if (from > 0 && to > 0) total += a / from * to;
    else { total += a; exact = false; }
  });
  return { amount: Math.round(total * 100) / 100, exact };
}

async function toEur(admin, byCur) { return eur(byCur, await rates(admin).catch(() => null)); }

module.exports = { rates, eur, toEur, KEY };
