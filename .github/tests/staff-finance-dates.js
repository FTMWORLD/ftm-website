// Owner 14 December 2026: "If there is no automatic way to update this feature ... then you remove it.
// Automatic updates or remove." Every cost in the staff console now counts in every period by itself: a cost
// with no start date of its own is counted from the day it entered FTM's books, and a new cost is stamped with
// that day the moment it is saved. Nobody ever types a date to make a period add up.
// The same day: Messages and the monthly Letter are one page, not two ("they are basically doing almost the
// same thing. Put them together.").
// Run: node .github/tests/staff-finance-dates.js
const fs = require('fs');
const F = require(__dirname + '/../../api/_lib/finance.js');
const staff = fs.readFileSync(__dirname + '/../../ftm-staff.js', 'utf8');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

// 1. Every seeded cost has a start date, with nobody typing one.
const seeded = F.dated(F.SEED.map(x => Object.assign(F.clean(x), { added: F.BUDGET_DATE })));
ok(seeded.length > 0 && seeded.every(x => /^\d{4}-\d{2}-\d{2}$/.test(x.since)), 'every cost has a start date (' + seeded.filter(x => !x.since).length + ' without one)');
ok(seeded.filter(x => x.since_auto).length > 0, 'a cost with no date of its own says its date is the automatic one');

// 2. A cost added later starts the day it was added, not at the beginning of FTM.
const later = F.dated([Object.assign(F.clean({ name: 'New tool', amount: 9, cycle: 'month' }), { added: '2027-04-02' })]);
ok(later[0].since === '2027-04-02', 'a cost added later counts from the day it was added (' + later[0].since + ')');

// 3. A date the owner typed himself is kept; the automatic one is never frozen into the file.
ok(F.clean({ name: 'x', since: '2026-01-05' }).since === '2026-01-05', 'a start date the owner typed is kept');
ok(F.clean({ name: 'x', since: '2026-01-05', since_auto: true }).since === null, 'the automatic date is not written into the file, so it stays derived');
ok(F.startOf({ added: '2026-12-01' }) === '2026-12-01' && F.startOf({}) === F.BUDGET_DATE, 'with nothing else, a cost counts from the day the books opened');

// 4. The console no longer asks anyone to type a date, and no cost is left out of a period.
ok(!/Without a start date/.test(staff), 'the console no longer shows costs as "without a start date"');
ok(!/add .Started on. so it counts/.test(staff), 'the console no longer asks the owner to add a start date');
ok(/since_auto/.test(staff), 'the cost editor says when the date is the automatic one');

// 5. Messages and the Letter are one page.
ok(!/\['letter','Letter'\]/.test(staff), 'there is no separate Letter tab');
ok(/\['messages','Messages','Communication'\]/.test(staff), 'Messages is still there, under Communication');
ok(/if\(t==='letter'\) t='messages'/.test(staff), 'an old link to the Letter opens Messages');
ok(/pane\('messages'\)\.appendChild\(lp\)/.test(staff) || /mp\.appendChild\(lp\)/.test(staff), 'the Letter is shown inside the Messages page');

console.log(fails ? 'FAILED: ' + fails : 'STAFF FINANCE DATES OK');
process.exit(fails ? 1 : 0);
