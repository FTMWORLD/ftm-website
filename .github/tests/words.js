// Owner 14 December 2026: "In everything we do, we should use words that are financial, that are sustainable,
// that are authentic, that are wealthy, that are elegant, that are excellent. Our words should not be cheap."
// FTM is a financial company; the words on its pages have to sound like one.
// Run: node .github/tests/words.js
const fs = require('fs');
const root = __dirname + '/../../';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

// Cheap or unfinancial wording, and what FTM says instead.
const BANNED = [
  [/>\s*Get started\b/i, '"Get started" — say "Create your account"'],
  [/\bGet (this|the|your|an|a) account\b/i, '"Get … account" — say "Take this account", "Buy the account" or "Create your account"'],
  [/\bGrab (your|a|the|it)\b/i, '"Grab" — say "Take" or "Open"'],
  [/\bSign up now\b/i, '"Sign up now" — say "Create your account"'],
  [/\bJoin now\b/i, '"Join now" — say "Create your account"'],
  [/\bHurry\b/i, '"Hurry" — FTM never rushes anyone'],
  [/\bcheap(er|est)?\b/i, '"cheap" — say "lower cost" or give the figure'],
  [/\bmake money fast\b/i, '"make money fast" — FTM promises no results'],
  [/\bget rich\b/i, '"get rich" — FTM promises no results']
];
// Owner 19 December 2026: "the create account beside the login, just rename it to get started... that open account,
// and click it, so it should be get started". The two buttons that open the chooser (the header one beside Log in and
// the one in the mobile menu) carry that exact label by his instruction. Nothing else on the site may say it, so only
// those two elements are lifted out before the scan, not the words themselves.
const OWNER_SAID = [
  '<a class="btn btn-red btn-sm js-start" href="#get-started">Get started</a>',
  '<a class="btn btn-red js-start mm-start" href="#get-started">Get started</a>'
];
const FILES = ['index.html', 'performance.html', 'terms.html', 'privacy.html', 'i18n/en.json'].filter(f => fs.existsSync(root + f));

FILES.forEach(f => {
  let t = fs.readFileSync(root + f, 'utf8');
  OWNER_SAID.forEach(x => { t = t.split(x).join(''); });
  BANNED.forEach(([re, why]) => {
    const m = t.match(new RegExp(re.source, re.flags.replace('g', '') + 'g'));
    ok(!m, f + ': ' + why + (m ? ' — found ' + m.length + ' (' + m.slice(0, 3).join(', ') + ')' : ''));
  });
});

// The words FTM does use are there, so this test fails loudly if someone takes them away.
const idx = fs.readFileSync(root + 'index.html', 'utf8');
ok(/Create your account/.test(idx), 'index.html: the call to action is "Create your account"');
ok(/Take this account/.test(idx), 'index.html: FTM prop says "Take this account", not "Get this account"');

// Owner 17 December 2026: "Each one takes you straight to a section that's active or activates it, not to
// explain. Our wording should always be directional, leading the customer somewhere." So no tappable label
// may open with a word that promises an explanation instead of naming what happens when it is tapped.
const LEAD = [
  [/^see\b/i, 'say "Open …" or "Take …"'],
  [/^learn more/i, 'say "Open …"'],
  [/^read more/i, 'say "Open …"'],
  [/^find out/i, 'say "Open …"'],
  [/^click here/i, 'name what happens'],
  [/^choose a plan to/i, 'say "Take a plan"']
];
const PAGES = ['index.html', 'performance.html', 'terms.html', 'privacy.html'].filter(f => fs.existsSync(root + f));
let labels = 0, bad = [];
PAGES.forEach(f => {
  const t = fs.readFileSync(root + f, 'utf8');
  let m; const re = /<(a|button)\b[^>]*>([\s\S]{0,400}?)<\/\1>/gi;
  while ((m = re.exec(t))) {
    const txt = m[2].replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim();
    if (!txt || txt.length > 90) continue;
    labels++;
    LEAD.forEach(([lre, why]) => { if (lre.test(txt)) bad.push(f + ': "' + txt + '" — ' + why); });
  }
});
ok(bad.length === 0, 'every tappable label names what happens when it is tapped (' + labels + ' labels read)'
  + (bad.length ? ' — ' + bad.slice(0, 6).join(' | ') : ''));

// The same for the labels the scripts build. A full sentence (it ends in a full stop) is prose, not a label.
const SCRIPTS = ['index.html', 'ftm-app.js', 'ftm-staff.js', 'ftm-dash.js', 'performance.html'].filter(f => fs.existsSync(root + f));
let jbad = [];
SCRIPTS.forEach(f => {
  const t = fs.readFileSync(root + f, 'utf8');
  let m; const re = /\btr\(\s*(['"])([^'"\\]{2,80})\1/g;
  while ((m = re.exec(t))) {
    const txt = m[2].trim();
    if (/[.!?]$/.test(txt)) continue;
    LEAD.forEach(([lre, why]) => { if (lre.test(txt)) jbad.push(f + ': "' + txt + '" — ' + why); });
  }
});
ok(jbad.length === 0, 'every label a script builds is directional too'
  + (jbad.length ? ' — ' + jbad.slice(0, 6).join(' | ') : ''));

// Owner 21 November 2026: "Say 'profit days' and 'loss days' (and 'loss weeks'), never 'good days / bad days' or
// 'green days / red days'." Owner 27 November: because some loss days are not posted, FTM never claims it shows every
// day; it says "Every trade is on our website". And the standing orders of 9 and 10 December 2026 ended the daily
// result: one post a week on Saturday at 18:00, and the week and the month by email, never the day.
// These rules were broken for weeks in the texts FTM SENDS a member - the welcome email promised a result "every
// evening at 11 p.m." with "good days and bad days", and Ask here told customers a daily 23:00 email existed - because
// this guard only ever read the four public pages. It reads the member-facing texts too now.
const SENT = ['api/_lib/journeyMail.js', 'api/v1/chat.js', 'ftm-app.js', 'ftm-dash.js'].filter(f => fs.existsSync(root + f));
const DRIFT = [
  [/good days and bad days|\bgood days? *\/ *bad\b/i, '"good days and bad days" — say "profit days and loss days"'],
  [/\b(red|green) days\b/i, '"red / green days" — say "loss days" and "profit days"'],
  [/\bred ones\b/i, '"the red ones" — say "loss days"'],
  [/every day,? shown|shows? you every day\b/i, 'claims every day is shown — say "Every trade is on our website"'],
  [/\bwe show every loss day\b/i, 'claims every loss day is shown — not true, and the owner forbade it'],
  [/(every evening|each evening|daily)[^.\n]{0,40}(11 ?p\.?m\.?|23:00)/i,
   'promises a daily result at 11 p.m. — the daily result ended on 9 December 2026'],
  [/every Friday at 23:00|Friday weekly/i, 'a Friday week — the week runs Saturday 18:00 to Saturday 18:00']
];
const sbad = [];
SENT.forEach(f => {
  const t = fs.readFileSync(root + f, 'utf8');
  t.split('\n').forEach((ln, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(ln)) return;
    DRIFT.forEach(([re, why]) => { if (re.test(ln)) sbad.push(f + ':' + (i + 1) + ' ' + why); });
  });
});
ok(sbad.length === 0, 'what FTM sends a member matches what FTM actually does'
  + (sbad.length ? ' — ' + sbad.slice(0, 6).join(' | ') : ''));

console.log(fails ? 'FAILED: ' + fails : 'WORDS OK');
process.exit(fails ? 1 : 0);
