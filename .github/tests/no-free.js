// Owner, 23 November 2026: FTM is not chasing a free market. No customer-facing text says "free".
// The one exception is the sign-up call to action ("Create a free account" / "Create free account").
// Every visible English string on the site is a key of the language files and of source_strings*.json,
// so checking those covers index.html, the scripts, Ask here and the emails.
const fs = require('fs');
const OK = /free account/i;
const bad = [];
const seen = new Set();
const check = (s, where) => {
  if (typeof s !== 'string' || !/\bfree\b/i.test(s) || OK.test(s)) return;
  const key = where + '|' + s;
  if (seen.has(key)) return; seen.add(key);
  bad.push(where + '  ' + s.replace(/\s+/g, ' ').slice(0, 90));
};
for (const f of ['i18n/_tools/source_strings.json', 'i18n/_tools/source_strings_js.json']) {
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  (Array.isArray(d) ? d : Object.keys(d)).forEach(s => check(s, f));
}
const langs = fs.readdirSync('i18n').filter(f => /^[a-z]{2,3}(-[a-z]{2})?\.json$/.test(f));
for (const f of langs) {
  const d = JSON.parse(fs.readFileSync('i18n/' + f, 'utf8'));
  Object.keys(d).forEach(k => check(k, 'i18n (English key)'));
}
if (bad.length) {
  console.log(bad.slice(0, 40).join('\n'));
  console.log('FAILED: ' + bad.length + ' customer texts still say "free"');
  process.exit(1);
}
console.log('NO FREE OK (' + langs.length + ' language files, 2 string lists)');
