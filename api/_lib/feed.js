/* Is the engine actually receiving prices? One shared verdict, given the `feed` of the engine's /api/v1/health.
   Used by the public Service status (api/v1/status.js) and served to the client area on /api/v1/health, so the
   status page and a member's own dashboard can never disagree about whether prices are arriving.

   Why it exists: on 9-10 Dec 2026 the engine answered every request while its price-feed terminal was logged out,
   so every figure that claims "right now" was frozen at the last tick and nothing on the website said so. */

// A market the engine says is open may still be quiet for a moment; only silence longer than this counts as a dead feed.
const MAX_AGE = 900;

/* A market the engine reports as closed is never a fault (at a weekend almost all of them are), so only markets it
   says are open count. Every open market silent is a dead feed whatever the engine's own stale flag says; one quiet
   market counts only when the engine also reports the feed stale, so a single slow symbol never raises a false alarm. */
function state(f) {
  if (!f || !f.markets) return { ok: true, detail: 'the engine sends no feed information' };
  const open = Object.keys(f.markets).filter(k => !(f.markets[k] || {}).market_closed);
  if (!open.length) return { ok: true, closed: true, detail: 'every market is closed right now' };
  const silent = open.filter(k => { const a = f.markets[k].tick_age_sec; return a == null || +a > MAX_AGE; });
  if (silent.length && (f.stale || silent.length === open.length)) return { ok: false, silent, detail: 'No prices on ' + silent.join(', ') + ' while ' + (silent.length === open.length ? 'every market is' : 'they are') + ' open. FTM MACHINE cannot trade or close a position until the feed is running again.' };
  return { ok: true, detail: open.length + ' market' + (open.length === 1 ? '' : 's') + ' open, prices arriving' };
}

module.exports = { state, MAX_AGE };
