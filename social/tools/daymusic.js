/* Builds data/daymusic.json: what every day of the year IS in the world, and which FTM piece belongs to it
   (owner 17 December 2026: "we will have the anthem of every country ... a song related to it, either the anthem
   or a song related to that stuff, will be playing on the background of the website").

   Where the days come from: the public holidays of all 207 countries (npm date-holidays) and each country's
   musical region (npm world-countries). Nothing is typed by hand, so the file can be rebuilt every year and
   never goes stale. A day is kept when it is a national day of at most six countries, or when at least eight
   countries keep it (which is what makes a day a world day: Christmas, Easter, Eid, New Year, Workers' Day).
   Rank = how many countries keep it, so the biggest day of a date is first and the homepage takes it.

   Run:  npm install date-holidays world-countries      (once, anywhere on the machine)
         node social/tools/daymusic.js [firstYear] [years]
*/
const fs = require('fs'), path = require('path');
function need(n) { try { return require(n); } catch (e) {} 
  for (const d of [process.env.HOME + '/node_modules', '/tmp/claude-0/s/044779360259/scratchpad/hol/node_modules', '/opt/node-tools/node_modules'])
    { try { return require(d + '/' + n); } catch (e) {} }
  throw new Error('Install it first: npm install ' + n); }
const Holidays = need('date-holidays'), COUNTRIES = need('world-countries');

const REGION = {
  'Western Africa': 'af', 'Middle Africa': 'af', 'Eastern Africa': 'af', 'Southern Africa': 'af',
  'Northern Africa': 'arab', 'Western Asia': 'arab',
  'Southern Asia': 'india',
  'Eastern Asia': 'asia', 'South-Eastern Asia': 'asia', 'Central Asia': 'asia',
  'South America': 'latin', 'Central America': 'latin', 'Caribbean': 'latin',
  'Southern Europe': 'med', 'Northern Europe': 'nordic',
  'Eastern Europe': 'slav', 'Central Europe': 'slav', 'Southeast Europe': 'slav',
  'Western Europe': 'euro', 'North America': 'anglo', 'Australia and New Zealand': 'anglo',
  'Melanesia': 'pacific', 'Micronesia': 'pacific', 'Polynesia': 'pacific'
};
const OWN = { IL: 'med', CY: 'med', AM: 'med', GE: 'med', MT: 'med', US: 'anglo', CA: 'anglo', GB: 'anglo', IE: 'anglo' };
const CC = {}, NAME = {};
COUNTRIES.forEach(c => { CC[c.cca2] = OWN[c.cca2] || REGION[c.subregion] || 'peace'; NAME[c.cca2] = c.name.common; });

const NATIONAL = /\b(independen\w*|national day|republic day|day of the republic|liberation|unification|reunification|constitution day|revolution|statehood|sovereignty|proclamation|union day|freedom day|foundation day|national holiday|national foundation|accession|bastille|f[eê]te nationale)\b/i;
const OCCASION = [
  [/christmas|nativity|navidad|weihnacht|boxing day|st\.? stephen/i, 'noel'],
  [/easter|resurrection|good friday|holy saturday|palm sunday|ascension|pentecost|whit/i, 'easter'],
  [/eid|id el|ramadan|ramazan|fitr|adha|kabir|hijri|islamic new year|ashura|mawlid|prophet/i, 'eid'],
  [/diwali|deepavali|holi|dussehra|dasain|tihar|vesak|buddha|thai pongal/i, 'diwali'],
  [/lunar new year|chinese new year|spring festival|tet|seollal|tsagaan/i, 'lunar'],
  [/new year|nowruz|navruz|nauryz|new ?year's/i, 'newyear'],
  [/all saints|all souls|assumption|immaculate|epiphany|corpus christi|annunciation|st\.? mary|virgin/i, 'easter'],
  [/remembrance|memorial|armistice|martyr|heroes|fallen|genocide|liberation of|holocaust/i, 'remember'],
  [/labour|labor|worker|may day/i, 'peace'],
  [/women|human rights|peace|children|youth|family|teacher|thanksgiving|harvest|earth/i, 'peace']
];
function songFor(name, ccs) {
  for (const [re, id] of OCCASION) if (re.test(name)) return id;
  if (ccs.length === 1) return CC[ccs[0]] || 'peace';
  const votes = {}; ccs.forEach(c => { const r = CC[c] || 'peace'; votes[r] = (votes[r] || 0) + 1; });
  return Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0] || 'peace';
}
function tidyName(n, ccs) {
  let s = String(n).replace(/\s+/g, ' ').trim();
  if (ccs.length === 1) { const c = NAME[ccs[0]]; if (c && s.toLowerCase().indexOf(c.toLowerCase()) === -1) s += ', ' + c; }
  return s.slice(0, 80);
}

const y0 = Number(process.argv[2]) || new Date().getUTCFullYear(), span = Number(process.argv[3]) || 5;
const codes = Object.keys(new Holidays().getCountries('en'));
const out = { made: new Date().toISOString().slice(0, 10), from: y0, years: {} };
for (let y = y0; y < y0 + span; y++) {
  const day = {};
  codes.forEach(cc => {
    let list = []; try { const H = new Holidays(cc, { languages: ['en'] }); list = H.getHolidays(y) || []; } catch (e) { return; }
    list.filter(h => h.type === 'public').forEach(h => {
      const d = String(h.date).slice(0, 10); if (d.slice(0, 4) !== String(y)) return;
      const k = d.slice(5) + '|' + String(h.name).replace(/\s+/g, ' ').trim().toLowerCase();
      (day[k] = day[k] || { on: d.slice(5), name: String(h.name).replace(/\s+/g, ' ').trim(), ccs: [] });
      if (day[k].ccs.indexOf(cc) === -1) day[k].ccs.push(cc);
    });
  });
  const keep = {};
  Object.values(day).forEach(e => {
    /* A country's national day is its own even when its overseas territories keep it too (the 14th of July is
       France and eleven more), so the count that still makes it one country's day is generous. */
    const nat = NATIONAL.test(e.name) && e.ccs.length <= 14, world = e.ccs.length >= 8;
    /* A world day first, then a country's national day, then that country's other holidays: the homepage takes
       the first, the client area the second, the other pages the third. */
    const r = (world ? 10000 : 0) + (nat ? 500 : 0) + e.ccs.length;
    /* c = whose day it is, and nat = it is that country's own national day. Both are there so the site can play
       that country's real anthem where its music is free (api/_lib/daymusic.js). */
    const row = { t: tidyName(e.name, e.ccs), n: e.ccs.length, s: songFor(e.name, e.ccs), r };
    if (e.ccs.length === 1) { row.c = e.ccs[0]; if (nat) row.nat = 1; }
    /* A national day a country keeps together with its overseas territories (the 14th of July is France and
       eleven more) still belongs to that one country, so its countries travel with it and the site can play
       its own anthem. */
    else if (nat && e.ccs.length <= 24) { row.cc = e.ccs.slice().sort().join(' '); row.nat = 1; }
    (keep[e.on] = keep[e.on] || []).push(row);
  });
  Object.keys(keep).forEach(d => { keep[d] = keep[d].sort((a, b) => b.r - a.r || a.t.localeCompare(b.t)).slice(0, 4)
    .map(x => { const o = { t: x.t, n: x.n, s: x.s }; if (x.c) o.c = x.c; if (x.cc) o.cc = x.cc; if (x.nat) o.nat = 1; return o; }); });
  out.years[y] = keep;
  console.error(y + ': ' + Object.keys(keep).length + ' days of the year carry something');
}
fs.writeFileSync(path.join(__dirname, '..', '..', 'data', 'daymusic.json'), JSON.stringify(out));
console.error('data/daymusic.json written, ' + Math.round(fs.statSync(path.join(__dirname, '..', '..', 'data', 'daymusic.json')).size / 1024) + ' KB');
