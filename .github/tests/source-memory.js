// Where a visitor came from must survive the walk to the sign-up, from WHICHEVER page they landed on.
// Until 28 December 2026 only index.html stored it. performance.html, terms.html and privacy.html read
// the memory through live.js but never wrote it, so a person who arrived on the trust engine - from
// Google, which has 49 translated entries for it, or from a shared link - reached the sign-up with no
// source and was recorded as "direct". That is the figure the owner judges every post by.
// The home page keeps its own head script, because its later scripts read the source while the page is
// still parsing, and because the a/b split for ads lives there. live.js must not disturb it.
// Run: node .github/tests/source-memory.js [http://localhost:8765]
const fs=require('fs'),path=require('path');
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765';
const ROOT=path.join(__dirname,'..','..');
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

const live=fs.readFileSync(path.join(ROOT,'live.js'),'utf8');
ok(/setItem\('ftm_src'/.test(live), 'live.js stores the source');
ok(/if\(!window\.FTM_START\)/.test(live), 'and only where the page has not stored it already');
const idx=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
ok(/window\.FTM_START=st/.test(idx) && /setItem\('ftm_src'/.test(idx), 'the home page keeps its own head script');
ok(/ftm_ab/.test(idx), 'with the a/b split for ads still in it');
for(const f of ['index.html','performance.html','terms.html','privacy.html'])
  ok(/live\.js\?v=5/.test(fs.readFileSync(path.join(ROOT,f),'utf8')), f+' serves the new live.js');

(async()=>{
  const b=await pw.chromium.launch();
  const page = async (ctx,url)=>{ const p=await ctx.newPage();
    const errs=[]; p.on('pageerror',e=>errs.push(e.message.slice(0,80)));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+url,{waitUntil:'load'}); await p.waitForTimeout(1400);
    return {p,errs}; };

  // a person who lands on the trust engine, then walks to the home page and opens the sign-up
  for(const landing of ['/performance.html','/terms.html','/privacy.html']){
    const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const a=await page(c, landing+'?start=tg');
    const stored=await a.p.evaluate(()=>{ try{ return JSON.parse(localStorage.getItem('ftm_src')||'null'); }catch(e){ return 'threw'; } });
    ok(stored&&stored.s==='tg', landing+'?start=tg is remembered ('+JSON.stringify(stored&&stored.s)+')');
    ok(a.errs.length===0, landing+': no script error'+(a.errs.length?' ('+a.errs[0]+')':''));
    const h=await page(c,'/');   // the home page, with no query at all
    const seen=await h.p.evaluate(()=>{ try{ const v=JSON.parse(localStorage.getItem('ftm_src')||'null'); return v&&v.s; }catch(e){ return null; } });
    ok(seen==='tg', 'and still known one page later, where they sign up ('+JSON.stringify(seen)+')');
    await c.close();
  }

  // the home page's own behaviour must be exactly as before
  {
    const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const h=await page(c,'/?start=ig');
    const r=await h.p.evaluate(()=>{ const v=JSON.parse(localStorage.getItem('ftm_src')||'null'); return {s:v&&v.s, start:window.FTM_START, nudge:!!localStorage.getItem('ftm_nudge')}; });
    ok(r.s==='ig'&&r.start==='ig', 'the home page still stores its source ('+r.s+')');
    ok(r.nudge, 'and still sets its nudge');
    await c.close();
    const c2=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const h2=await page(c2,'/?start=ttads');
    const r2=await h2.p.evaluate(()=>{ const v=JSON.parse(localStorage.getItem('ftm_src')||'null'); return v&&v.s; });
    ok(/^ttads_[ab]$/.test(r2||''), 'and an ad still gets its a/b half, not a plain name ('+r2+')');
    await c2.close();
  }

  // junk in the link must never be stored as-is
  {
    const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const a=await page(c,'/performance.html?start=' + encodeURIComponent('<b>TG</b> x'));
    const v=await a.p.evaluate(()=>{ const x=JSON.parse(localStorage.getItem('ftm_src')||'null'); return x&&x.s; });
    ok(v==='btgb'||/^[a-z0-9_-]{0,20}$/.test(v||''), 'a link with junk in it is cleaned before it is stored ('+JSON.stringify(v)+')');
    await c.close();
  }
  await b.close();
  console.log(fails?('SOURCE MEMORY FAILED: '+fails):'SOURCE MEMORY OK');
  process.exit(fails?1:0);
})();
