// The site document (api/v1/site) carries the owner's Technicals settings: the words he has changed
// and the day's music. Two scripts want it on every page load - ftm-app.js reads j.words, sound.js
// reads j.music - and each used to fetch it for itself, so every visitor on every page paid for the
// same request twice: two round trips on a slow connection and two server reads per visit. live.js
// now holds one reader (window.FTMSite) that asks once per page key and hands the same promise to
// both. This test holds that: the page asks once, both callers still get their answer, and asking
// for a different page (the client area) is still a new question.
// Run: node .github/tests/site-once.js (site on :8765)
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const fs=require('fs'),path=require('path');
const BASE=process.argv[2]||'http://localhost:8765';
const ROOT=path.join(__dirname,'..','..');
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

const live=fs.readFileSync(path.join(ROOT,'live.js'),'utf8');
ok(/window\.FTMSite\s*=\s*\(function\(\)\{/.test(live),'live.js holds the one reader of the site document');
ok(/delete P\[k\]/.test(live),'a failed read is not kept, so a later caller can try again');
for(const f of ['ftm-app.js','sound.js']){
  const src=fs.readFileSync(path.join(ROOT,f),'utf8');
  ok(/window\.FTMSite\?window\.FTMSite\(/.test(src),f+' asks through the one reader');
  ok((src.match(/fetch\('\/api\/v1\/site/g)||[]).length<=1,f+' keeps a single direct fetch only as a fallback');
}
// Both files are hand-versioned, so the real risk is a bump applied to one page and not the others:
// a visitor on the page that was missed keeps the cached old file. Hold the agreement, not a number,
// so raising a version is never a test to edit.
const vers={};
for(const f of ['index.html','performance.html','terms.html','privacy.html']){
  const h=fs.readFileSync(path.join(ROOT,f),'utf8');
  for(const js of ['live.js','sound.js']){
    const m=h.match(new RegExp(js.replace('.','\\.')+'\\?v=(\\d+)'));
    ok(!!m, f+' serves '+js+' with a version');
    if(m){ (vers[js]=vers[js]||{})[f]=m[1]; }
  }
}
for(const js of Object.keys(vers)){
  const seen=[...new Set(Object.values(vers[js]))];
  ok(seen.length===1, 'every page serves the same '+js+' ('+JSON.stringify(vers[js])+')');
}

(async()=>{
  const b=await pw.chromium.launch();
  for(const [label,W] of [['phone',390],['laptop',1280]]){
    const c=await b.newContext({viewport:{width:W,height:844},isMobile:W<900,hasTouch:W<900,deviceScaleFactor:2});
    const p=await c.newPage(); const hits=[]; const errs=[];
    p.on('pageerror',e=>errs.push(e.message.slice(0,90)));
    p.on('request',r=>{ if(r.url().includes('/api/v1/site')) hits.push(r.url()); });
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'});
    await p.waitForTimeout(3500);
    const home=hits.filter(u=>/page=home/.test(u));
    ok(home.length===1,'['+label+'] the home page asks for the site document once ('+home.length+' times)');
    ok(!errs.length,'['+label+'] no script error '+(errs.slice(0,2).join(' | ')||''));
    const got=await p.evaluate(()=>typeof window.FTMSite==='function'&&window.FTMSite('home')===window.FTMSite('home'));
    ok(got,'['+label+'] asking twice for the same page hands back the same answer, not a second request');
    const other=await p.evaluate(()=>{ const a=window.FTMSite('home'), b=window.FTMSite('app'); return a!==b; });
    ok(other,'['+label+'] the client area is still a question of its own');
    await c.close();
  }
  await b.close();
  console.log(fails?('SITE ONCE FAILED: '+fails):'SITE ONCE OK');
  process.exit(fails?1:0);
})();
