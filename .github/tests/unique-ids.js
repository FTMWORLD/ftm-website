// An id must name ONE element. When two elements share one, getElementById returns whichever comes first in
// the document, so the second is unreachable and whatever is written to it lands on the wrong thing. Found on
// 27 December 2026 on the live site: the Face ID toast's paragraph and the FTM Community profile's "Message"
// button both carried id="pkMsg", so every Face ID message ftm-dash.js wrote ("Face ID login is on for this
// device.") replaced the Message button's label while the toast kept its old sentence. The FTM Community
// dialog carried aria-labelledby="ppTitle", which resolved to the plan picker's "Choose your plan", so a
// screen reader announced it by the wrong name. Both were invisible to every other test.
// This reads the markup, not the rendered page, so ids that scripts write into innerHTML are not counted:
// those replace each other inside one container and are never in the document at the same time.
// Run: node .github/tests/unique-ids.js
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','..');
const PAGES=['index.html','performance.html','terms.html','privacy.html'];
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

// the markup only: drop <script> and <style> bodies, so ids inside JS strings and CSS are out of scope
const markup = s => s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ');

for(const f of PAGES){
  const m=markup(fs.readFileSync(path.join(ROOT,f),'utf8'));
  const seen=new Map();
  for(const g of m.matchAll(/\sid=(["'])([^"']+)\1/g)) seen.set(g[2],(seen.get(g[2])||0)+1);
  const dup=[...seen].filter(([,n])=>n>1).map(([k,n])=>k+' x'+n);
  ok(dup.length===0, f+': every id names one element'+(dup.length?' ('+dup.join(', ')+')':''));

  // every reference by id must find exactly one element
  for(const attr of ['aria-labelledby','aria-describedby','aria-controls','for']){
    const bad=[];
    for(const g of m.matchAll(new RegExp('\\s'+attr+'=(["\'])([^"\']+)\\1','g'))){
      for(const id of g[2].trim().split(/\s+/)){
        const n=seen.get(id)||0;
        if(n===0) bad.push(id+' (nothing has it)');
        else if(n>1) bad.push(id+' (x'+n+')');
      }
    }
    ok(bad.length===0, f+': every '+attr+' points at one element'+(bad.length?' ('+[...new Set(bad)].slice(0,6).join(', ')+')':''));
  }
}

// the two collisions that started this, named so they cannot quietly return
const idx=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const dash=fs.readFileSync(path.join(ROOT,'ftm-dash.js'),'utf8');
ok(/<p id="pkToastMsg">/.test(idx),'the Face ID toast has its own id');
ok(/\$\('pkToastMsg'\)/.test(dash),'ftm-dash.js writes the Face ID message into that toast');
ok(/<b id="ppcTitle">FTM Community<\/b>/.test(idx),'the FTM Community dialog has its own title');
ok(/aria-labelledby="ppcTitle"/.test(idx),'and is announced by it');

/* One page, one top-level heading. A screen reader user navigates by heading level, so every <h1>
   is announced as "the heading of this page". index.html had three: the hero, the FAQ dialog and the
   payment-received dialog - so a blind visitor on the home page was told the page was called
   "Payment received" when nothing had been paid. The two dialog titles keep their <h1> tag (their
   size comes from contextual CSS) and carry aria-level="2", which is what assistive tech reads. */
for (const f of ['index.html', 'performance.html', 'terms.html', 'privacy.html']) {
  const h = markup(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const tops = (h.match(/<h1\b[^>]*>/gi) || []).filter(t => !/aria-level\s*=\s*["'](?!1["'])/i.test(t));
  ok(tops.length === 1, f + ' has exactly one top-level heading (found ' + tops.length + ': ' +
     tops.join(' ') + ')');
}

console.log(fails?('UNIQUE IDS FAILED: '+fails):'UNIQUE IDS OK');
process.exit(fails?1:0);
