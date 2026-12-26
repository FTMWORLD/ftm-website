// Owner, 17 December 2026, about the forms a member fills in: "A form a member fills in never answers
// with one blank refusal: every reason the API can return has its own sentence." Know Your Customer is
// the form that matters most - it carries the leaderboard country and it stands between a member and
// being paid - and until today it had exactly two answers: "Please check your answers" for a 422, and
// "Something went wrong. Please try again." for everything else.
//
// That was wrong in a way that costs a member real time. /kyc-profile goes through the customer proxy
// to the FTM engine, so the reasons it can really return are UNAUTHENTICATED (the session ended),
// ENGINE_UNREACHABLE (FTM's own side), NOT_FOUND (no profile yet) and BAD_RESPONSE (the body was not
// JSON). Telling someone whose session has expired to "try again" sends them round the same loop for
// ever: the one thing that would fix it - logging in again - is the one thing the message does not say.
//
// So every reason the client can see now has its own sentence, and anything we have not seen before is
// beaconed to client-log exactly as FTM Community already does, so a new engine code teaches us its
// name instead of hiding behind the generic line.
// Run: node .github/tests/kyc-refusal.js
const fs = require('fs');
const root = __dirname + '/../../';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) fails++; };

const app = fs.readFileSync(root + 'ftm-app.js', 'utf8');

ok(/function kerr\(/.test(app), 'the KYC form has one place that turns a refusal into a sentence');
ok(/\.catch\(function\(e\)\{ btn\.disabled=false; say\(kerr\(e\),true\); \}\)/.test(app),
  'the Save button answers through it, not with a hand-written guess');

// Every reason the client itself can produce must be named. These are not invented: UNAUTHENTICATED is
// thrown by call() when no token comes back, BAD_RESPONSE when the body will not parse, and the other
// three come from api/v1/customer/proxy.js and the HTTP status.
const m = app.match(/var KERR=\{([\s\S]*?)\};/);
ok(!!m, 'the reasons are listed in one table');
const table = m ? m[1] : '';
['UNAUTHENTICATED', 'ENGINE_UNREACHABLE', 'NOT_FOUND', 'BAD_RESPONSE', 'VALIDATION_FAILED', 'RATE_LIMIT']
  .forEach(code => ok(table.indexOf(code + ':') >= 0, code + ' has its own sentence'));

// A member reads a status, not a code: 401 and 503 must land on the same sentences as their names.
const st = app.match(/var KSTAT=\{([\s\S]*?)\};/);
ok(!!st && /401:'UNAUTHENTICATED'/.test(st[1]) && /404:'NOT_FOUND'/.test(st[1]) && /422:'VALIDATION_FAILED'/.test(st[1]),
  'a bare 401, 404 or 422 with no code still gets the right sentence');
ok(!!st && /503:'ENGINE_UNREACHABLE'/.test(st[1]) && /504:'ENGINE_UNREACHABLE'/.test(st[1]),
  'a gateway timeout is named as FTM\'s own side, not as the member\'s answers');

// The session sentence is the one that was actively wrong before, so it is checked by its words.
ok(/UNAUTHENTICATED:'Your session has expired\. Log in again and retry\.'/.test(app),
  'an ended session tells the member to log in again, never to "try again"');

// Anything new must teach us its name instead of hiding.
const k = app.indexOf('function kerr(');
const body = app.slice(k, k + 600);
ok(/sendBeacon\('\/api\/v1\/client-log'/.test(body) && /kyc_error/.test(body),
  'a reason FTM has not seen before is reported, as FTM Community already does');
ok(/return tr2\('Something went wrong\. Please try again\.'\); \}/.test(body),
  'and the member still gets a sentence rather than a blank');

// Every sentence must exist in all 49 languages (check_translations.py proves the rest).
const de = JSON.parse(fs.readFileSync(root + 'i18n/de.json', 'utf8'));
const sentences = table.split(/,(?=[A-Z_]+:')/).map(s => (s.match(/:'(.*)'$/s) || [])[1]).filter(Boolean);
ok(sentences.length >= 6, 'every reason carries a sentence (' + sentences.length + ')');
const untranslated = sentences.filter(s => !de[s.replace(/\\'/g, "'")]);
ok(untranslated.length === 0, 'and each one is translated'
  + (untranslated.length ? ' — missing: ' + untranslated.join(' | ') : ''));

console.log(fails ? 'FAILED: ' + fails : 'KYC REFUSAL OK');
process.exit(fails ? 1 : 0);
