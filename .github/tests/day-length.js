// A local day is 23, 24 or 25 hours. Every "this day" window must end at the next local midnight,
// never at midnight plus 864e5: on the clock-change Sunday that loses or borrows a whole hour of trades.
// Run: node .github/tests/day-length.js
process.env.TZ = 'Europe/Berlin';
const path = require('path');
const FTMCalc = require(path.join(__dirname, '..', '..', 'ftm-calc.js'));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

ok(typeof FTMCalc.dayStart === 'function' && typeof FTMCalc.dayEnd === 'function',
   'the shared calculation file offers dayStart and dayEnd');

const H = 3600000;
const cases = [
  // [a moment inside the day, how many hours that local day has, what it is]
  ['2026-10-25T10:00:00+01:00', 25, 'the Sunday the clocks go back'],
  ['2026-03-29T10:00:00+01:00', 23, 'the Sunday the clocks go forward'],
  ['2026-06-15T10:00:00+02:00', 24, 'an ordinary summer day'],
  ['2026-12-21T10:00:00+01:00', 24, 'an ordinary winter day']
];
for (const [iso, hours, what] of cases) {
  const t = Date.parse(iso), s = FTMCalc.dayStart(t), e = FTMCalc.dayEnd(t);
  ok((e - s) / H === hours, what + ' is ' + hours + ' hours long (' + (e - s) / H + ')');
  ok(new Date(s).getHours() === 0 && new Date(s).getMinutes() === 0, what + ': the day starts at local midnight');
  ok(new Date(e).getHours() === 0 && new Date(e).getMinutes() === 0, what + ': the day ends at the next local midnight');
  ok(s <= t && t < e, what + ': the moment itself is inside its own day');
}

// The hour that used to be lost: 23:30 local on the long Sunday.
const lost = Date.parse('2026-10-25T23:30:00+01:00');
const s0 = FTMCalc.dayStart(lost);
ok(lost < FTMCalc.dayEnd(s0), 'a trade closing at 23:30 on the long Sunday is inside that day');
ok(lost >= s0 + 864e5, 'and it would have been outside a day built as midnight plus 864e5');

// No day may overlap the next one, in either direction.
for (const [iso] of cases) {
  const t = Date.parse(iso), e = FTMCalc.dayEnd(t);
  ok(FTMCalc.dayStart(e) === e, 'the end of a day is the start of the next one (' + new Date(e).toString().slice(0, 24) + ')');
}

console.log(fails ? 'FAILED: ' + fails : 'DAY LENGTH OK');
process.exit(fails ? 1 : 0);
