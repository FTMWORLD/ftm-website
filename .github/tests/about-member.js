// A member's About, the way Facebook has it, and the staff way into that client's own page.
//
// Owner, 22 December 2026: "There should be also another about button ... If the person is a staff
// ... then it can take the person to the accounts area of the staff console ... Then the second
// clicking then just basically opens more thing about the person that we can disclose, but we're
// not disclosing the person's account balance. Okay, never."
//
// Run: node .github/tests/about-member.js

const fs = require('fs');
let fail = 0;
const say = (ok, m) => { if (!ok) fail++; console.log((ok ? 'ok   ' : 'BAD  ') + m); };

const html = fs.readFileSync('index.html', 'utf8');
const app = fs.readFileSync('ftm-app.js', 'utf8');
const api = fs.readFileSync('api/v1/community.js', 'utf8');
const staff = fs.readFileSync('ftm-staff.js', 'utf8');

// --- it is a row of two, not one big button
say(/id="pkSegPosts"/.test(html) && /id="pkSegAbout"/.test(html), 'the card carries Posts and About beside each other');
say(/class="pk-seg"[^>]*role="tablist"/.test(html), 'they are a segmented row, read as tabs');
say(/<div class="pk-about" id="pkAbout" hidden>/.test(html), 'the About panel starts closed');
say(/\.pk-seg\{/.test(html) && /\.pk-ab\{/.test(html) && /\.pk-staff\{/.test(html), 'the panel is designed, not unstyled');

// --- what it shows, and what it never shows
const about = (app.match(/function renderAbout\(x\)\{[\s\S]*?\n    \}/) || [''])[0];
say(about.length > 200, 'the About panel is built in one place');
say(!/balance|equity|deposit|withdraw/i.test(about), 'no balance, equity, deposit or withdrawal is ever on it');
['From', 'With FTM since', 'Profit so far', 'Risk profile', 'Leaderboard', 'Reach them', 'Link'].forEach(k => {
  say(about.indexOf("'" + k + "'") !== -1, 'it can show ' + k);
});
say(/if\(!html\)/.test(about), 'a member who shared nothing still gets a sentence, never an empty box');
say(/CM\.staff&&x\.email/.test(about), 'the way into the console is offered to staff only');

// --- the member decides what is on it
say(/id="cRisk"/.test(html) && /id="cReach"/.test(html) && /id="cLink"/.test(html), 'the member can fill the three fields themselves');
say(/<option value="">Keep this private<\/option>/.test(html), 'the risk profile can be kept private');
say(/Your balance is never shown to anybody/.test(html), 'the form says so in as many words');
say(/risk:\(el\('cRisk'\)\|\|\{\}\)\.value/.test(app), 'what they fill in is what is saved');

// --- the server is the one that decides
say(/\['Conservative', 'Balanced', 'Growth'\]\.indexOf/.test(api), 'only the three profile names are accepted');
say(/if \(link && !\/\^https\?:/.test(api), 'a link that is not a link is dropped');
say(/SELLING\.test\(bio\) \|\| SELLING\.test\(reach\)/.test(api), 'the selling filter covers the new field too');
const prof = (api.match(/if \(action === 'profile'\)[\s\S]*?\n    \}/) || [''])[0];
say(/\['owner', 'staff'\]\.indexOf\(await StaffLib\.role\(admin, user\)\) !== -1/.test(prof), 'the email is read only for staff');
say(!/balance/i.test(prof.replace(/\/\*[\s\S]*?\*\//g, '')), 'the profile answer carries no balance');
say(/function emailOfMid/.test(api), 'a member id can be traced back to a login for staff, since the id is one-way');
say(/u: user\.id/.test(api), 'the login id is kept on the record, so the trace is normally one read');

// --- and the console opens that client
say(/window\.FTM\.staffLookup=function\(q\)/.test(staff), 'the console offers the lookup to the About button');
say(/F\.showView\('staff'\); if\(F\.staffLookup&&mail\)/.test(app), 'the button opens the console, then that client');

console.log(fail ? fail + ' failed' : 'all good');
process.exit(fail ? 1 : 0);
