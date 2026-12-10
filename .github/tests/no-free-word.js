// Owner 23 Nov 2026: "FTM is not chasing a free market." No customer-facing text says "free account", "start free"
// or the like. The create-account window - where almost every visitor from a social link lands - said "Create a free
// account" until 10 Dec 2026. It says "Create your account" now, and "No card needed." carries the no-risk message.
// terms.html and privacy.html are left alone: their "free or paid", "error-free" and "free of downtime" are legal
// wording and are never edited here.
// Run: node .github/tests/no-free-word.js
const fs=require('fs'), path=require('path');
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const R=p=>fs.readFileSync(path.join(__dirname,'../..',p),'utf8');
// What a visitor can actually read: the markup with scripts and styles taken out. A class name (.mm-free), a
// function (free()) or an analytics event name ('Free account', kept so the owner's sign-up series stays unbroken)
// is not customer-facing text. Strings that scripts put on the screen are registered in
// i18n/_tools/source_strings_js.json by the CLAUDE.md rule, so they are checked there instead.
const shown=p=>R(p).replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ');

const BANNED=[/\bfree account\b/i, /\bstart(ing)? free\b/i, /\bfor free\b/i, /\bwatch free\b/i,
               /\bfree to (watch|start|join|use)\b/i, /\btry (it )?free\b/i, /\bfree trial\b/i, /\bfree plan\b/i];
for (const f of ['index.html','performance.html']) {
  const s=shown(f);
  for (const re of BANNED) ok(!re.test(s), f+': nothing a visitor reads says '+re.source.replace(/\\b|\(\?i\)|\(ing\)\?|\(it \)\?/g,'').replace(/[()|]/g,' ').trim());
}
{ const js=R('i18n/_tools/source_strings_js.json');
  for (const re of BANNED) ok(!re.test(js), 'no message built in JavaScript says '+re.source.replace(/\\b/g,'').replace(/[()|?]/g,' ').trim()); }

// the sign-up path says the owner's own replacement wording instead
const idx=R('index.html');
ok(idx.indexOf('Create your account')!==-1, 'the sign-up window says "Create your account"');
ok((idx.match(/Create your account/g)||[]).length>=6, 'every place that invited a "free account" now says it ('+(idx.match(/Create your account/g)||[]).length+')');
ok(/No card needed\./.test(idx), '"No card needed." still answers the risk question without the word free');
ok(!/Create a free account|Create free account/.test(idx), 'the old wording is gone from the page');
ok(!/Create a free account/.test(R('api/v1/chat.js')), 'Ask here no longer tells people to create a free account');

// every language carries the replacement, so no visitor sees English where the rest is translated
const dir=path.join(__dirname,'../../i18n');
const codes=fs.readdirSync(dir).filter(f=>/\.json$/.test(f)&&!f.startsWith('_')).map(f=>f.slice(0,-5));
const missing=codes.filter(c=>{ const d=JSON.parse(fs.readFileSync(path.join(dir,c+'.json'),'utf8')); return !d['Create your account']; });
ok(missing.length===0, 'all '+codes.length+' languages have it'+(missing.length?' (missing: '+missing.join(', ')+')':''));

// terms.html keeps its legal wording: this test must never push anyone to edit it
ok(/free or paid/.test(R('terms.html')), 'terms.html keeps its legal "free or paid", which this rule does not touch');

console.log(fails? ('\n'+fails+' failed') : '\nNO FREE WORD OK');
process.exit(fails?1:0);
