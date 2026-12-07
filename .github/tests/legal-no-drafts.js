// Owner 7 Dec 2026: the lawyer confirmed the Terms and Privacy pages, so no draft notes ("[period]", "[Counsel to confirm ...]")
// may show to visitors, in English or in any translation. Run: node .github/tests/legal-no-drafts.js
const fs=require('fs'),path=require('path'); let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const bad=s=>/class="todo"|\[(?:period|Counsel|Confirm|Hosting)[^\]]*\]/.test(s);
for(const f of ['terms.html','privacy.html']) ok(!bad(fs.readFileSync(f,'utf8').replace('.todo{','')),f+': no draft notes');
const dir='i18n/legal'; let n=0;
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.json'))){ const d=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
  for(const [k,v] of Object.entries(d)) if(/class="todo"/.test(k+v)){ n++; if(n<5) console.log('  '+f+': '+k.slice(0,80)); } }
ok(n===0,'translations: no draft notes ('+n+')');
console.log(fails?'LEGAL NO DRAFTS BROKEN':'LEGAL NO DRAFTS OK'); process.exit(fails?1:0);
