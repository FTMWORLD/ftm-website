/* What today IS in the world, and which FTM piece belongs to it (owner 17 December 2026: "we will have the anthem of
   every country… a song related to it will be playing on the background of the website… If it's a day that we have so
   many powerful things happening around the world… then the homepage can have song of one, the client area can have
   song of one").

   data/daymusic.json is built by social/tools/daymusic.js from the public holidays of all 207 countries, so nothing is
   typed by hand and the calendar does not go stale. Each day lists what it is, in order of how many countries keep it.
   The homepage takes the biggest, the client area the second, every other page the third.

   The pieces are FTM's own synthesis (social/tools/daysong.py): no anthem recording and no borrowed melody, so there
   is nothing to licence. One piece per musical region of the world, one per occasion. A real anthem can be added later
   as a piece of its own, one country at a time, where its music is out of copyright. */
let CAL = { years: {} };
try { CAL = require('../../data/daymusic.json'); } catch (e) { CAL = { years: {} }; }

const SONGS = {
  af: 'For a day of Africa', arab: 'For a day of North Africa and the Middle East', india: 'For a day of South Asia',
  asia: 'For a day of East and South-East Asia', latin: 'For a day of Latin America', med: 'For a day of the Mediterranean',
  nordic: 'For a day of Northern Europe', slav: 'For a day of Eastern Europe', euro: 'For a day of Western Europe',
  anglo: 'For a day of North America, Britain and Australia', pacific: 'For a day of the Pacific',
  noel: 'For Christmas', easter: 'For Easter and the Christian feasts', eid: 'For Eid and the days of Islam',
  diwali: 'For Diwali and the days of South Asia', lunar: 'For the Lunar New Year', newyear: 'For a New Year',
  peace: 'For a world day', remember: 'For a day of remembrance'
};
const FTM = { id: 'ftm', title: 'The FTM song', src: '/sound/site.mp3?v=3' };
function piece(id) { return SONGS[id] ? { id, title: SONGS[id], src: '/sound/day/' + id + '.mp3' } : FTM; }
function all() { return Object.keys(SONGS).map(piece); }

/* Berlin, like every other FTM day edge, so the song changes with the day the company works in. */
function md(at) {
  const d = new Date(at || Date.now());
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  return { y: p.slice(0, 4), md: p.slice(5, 10), day: p };
}
function today(at) { const k = md(at); return { day: k.day, events: ((CAL.years || {})[k.y] || {})[k.md] || [] }; }
/* home = the biggest thing about today, app = the second, other pages = the third; with one thing, every page has it. */
const SLOT = { home: 0, app: 1, other: 2 };
function forPage(page, at) {
  const t = today(at), L = t.events, i = SLOT[page] == null ? 0 : SLOT[page];
  const e = L[i] || L[0] || null;
  if (!e) return { song: FTM, why: '', day: t.day, events: L };
  return { song: piece(e.s), why: e.t, day: t.day, events: L };
}
module.exports = { forPage, today, all, piece, SONGS, FTM, made: CAL.made || '', from: CAL.from || 0 };
