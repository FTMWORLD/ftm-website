// A refresh leaves a member where they were.
//
// Owner, 22 December 2026: "when you're at a certain section and then you refresh, it takes you to
// the main page of that section, maybe at the dashboard, or it takes you to the home page. When you
// refresh, it should keep you where you are. Just refresh the information."
//
// Run: node .github/tests/keeps-your-place.js

const fs = require('fs');
let fail = 0;
const say = (ok, m) => { if (!ok) fail++; console.log((ok ? 'ok   ' : 'BAD  ') + m); };

const app = fs.readFileSync('ftm-app.js', 'utf8');
const staff = fs.readFileSync('ftm-staff.js', 'utf8');

// the section a member is reading is written down as they move
say(/function show\(name\)\{[\s\S]{0,200}sessionStorage\.setItem\('ftm_view',name\)/.test(app),
  'every section a member opens is remembered');
// and read back when the client area opens again
say(/sessionStorage\.getItem\('ftm_view'\)/.test(app), 'the client area reads it on the way in');
say(/FTM\.showView\(held\|\|'metrics'\)/.test(app), 'it opens that section, and the dashboard only when there is none');
const guard = (app.match(/if\(!\/\^\(metrics\|[^\n]*\)\$\/\.test\(held\|\|''\)\) held=null;/) || [''])[0];
say(guard.length > 20, 'only a section FTM actually has is accepted');
['port', 'community', 'earn', 'accounts', 'calendar', 'prop', 'kyc', 'staff'].forEach(v => {
  say(guard.indexOf(v) !== -1, 'a refresh holds ' + v);
});
// it is this browser tab only, so a shared or reopened browser starts clean
say(!/localStorage\.setItem\('ftm_view'/.test(app), 'it is kept for this tab only, never left on the device');

// the staff console comes back to the same tab too
say(/sessionStorage\.setItem\('ftm_staff_tab',t\)/.test(staff), 'the console remembers the tab');
say(/sessionStorage\.getItem\('ftm_staff_tab'\)/.test(staff), 'and opens on it after a refresh');

console.log(fail ? fail + ' failed' : 'all good');
process.exit(fail ? 1 : 0);
