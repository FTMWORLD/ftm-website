// Homepage speed (sales loop 4 Dec 2026): the 440 KB client-area script lives in /ftm-app.js instead of inside index.html,
// so returning visitors no longer download it with every page view and phones reuse the compiled script from their cache.
// It loads at the same place as before (a normal script tag), so everything runs in the same order.
// The ?v= code must be the file's own fingerprint, so a changed file is never served from an old cache.
// Run: node .github/tests/app-script.js [baseUrl]
const fs=require('fs'), path=require('path'), crypto=require('crypto'); const R=path.join(__dirname,'../..');
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const app=fs.readFileSync(path.join(R,'ftm-app.js'),'utf8'), idx=fs.readFileSync(path.join(R,'index.html'),'utf8');
const v=crypto.createHash('sha1').update(app).digest('hex').slice(0,10), url='/ftm-app.js?v='+v;
let parsed=true; try{ new Function(app); }catch(e){ parsed=false; console.log(e.message); }
ok(parsed && /window\.FTM\.auth\s*=/.test(app), 'ftm-app.js parses and holds the client area (FTM.auth)');
ok(idx.split('<script src="'+url+'"></script>').length===2, 'index.html loads it once with its current fingerprint ('+v+')');
ok(!/window\.FTM\.auth\s*=\s*\(function/.test(idx), 'index.html no longer carries the client-area script inline');
const big=[...idx.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1].length).sort((a,b)=>b-a)[0]||0;
ok(big<200000, 'no inline script in index.html is larger than 200 KB (largest '+Math.round(big/1024)+' KB)');
const vc=JSON.parse(fs.readFileSync(path.join(R,'vercel.json'),'utf8')), rule=(vc.headers||[]).find(h=>new RegExp('^'+h.source.replace(/\(\.\*\)/g,'.*')+'$').test('/ftm-app.js'));
ok(rule && /immutable/.test(JSON.stringify(rule.headers)), 'ftm-app.js is cached for a year (safe because the address changes with every edit)');
// Staff console and dashboard cards (sales loop 5 Dec 2026) follow the same rule: own file, own fingerprint, cached for a year.
for(const [f,mark] of [['ftm-staff.js',/var MAINT=/],['ftm-dash.js',/riskCard/]]){
  const src=fs.readFileSync(path.join(R,f),'utf8'), fv=crypto.createHash('sha1').update(src).digest('hex').slice(0,10), u='/'+f+'?v='+fv;
  let okp=true; try{ new Function(src); }catch(e){ okp=false; console.log(e.message); }
  ok(okp && mark.test(src), f+' parses and holds its code');
  const n=f==='ftm-staff.js'?idx.split("x.src='"+u+"'").length:idx.split('<script src="'+u+'"></script>').length;
  ok(n===2, 'index.html loads '+f+' once with its current fingerprint ('+fv+')'+(f==='ftm-staff.js'?', after the page has loaded':''));
  const r2=(vc.headers||[]).find(h=>new RegExp('^'+h.source.replace(/\(\.\*\)/g,'.*')+'$').test('/'+f));
  ok(r2 && /immutable/.test(JSON.stringify(r2.headers)), f+' is cached for a year');
}
(async()=>{ const b=await pw.chromium.launch();
  for(const [name,vp] of [['phone',{width:390,height:844}],['laptop',{width:1366,height:850}]]){
    const c=await b.newContext({viewport:vp}); const p=await c.newPage(); const errs=[], logs=[]; p.on('pageerror',e=>errs.push(e.message));
    p.on('request',r=>{ if(/\/api\/v1\/client-log/.test(r.url())) logs.push((r.postData()||'').slice(0,120)); });
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(1200);
    const s=await p.evaluate(()=>({auth:!!(window.FTM&&window.FTM.auth), render:!!(window.FTM&&window.FTM.render), gs:!!document.getElementById('gsOverlay')}));
    ok(s.auth && s.render && s.gs && !errs.length, name+': homepage runs the client area from the file, no script errors '+JSON.stringify(s)+' '+(errs[0]||''));
    ok(!logs.length, name+': a visitor who is not logged in reports no fault (the error log keeps only real ones) '+logs.join(' | '));
    await c.close(); }
  /* Owner 18 December 2026: "Why this thing is always logging out and in? What's going on here?" One refused
     request and one failed token refresh used to end the session. A blink of the network is not proof that a
     login is over, so FTM now waits, tries again, and never signs anybody out while their phone is offline. */
  { const src=require('fs').readFileSync(require('path').join(__dirname,'../../ftm-app.js'),'utf8');
    ok(/function liveExpired\(n\)/.test(src),'a session is only ended after more than one try');
    ok(/if\(tries<2\)\{ liveLog\('session_wait'/.test(src),'it waits and tries again before it gives up');
    ok(/navigator\.onLine===false\)\{ F\._expiring=false/.test(src),'nobody is signed out while their phone is offline');
    ok(/if\(!tries\)\{ if\(F\._expiring\) return; F\._expiring=true; \}/.test(src),'two refused requests do not start two sign-outs'); }
  /* A file the client area hands over (a feed video, the statement PDF, a staff CSV) is read by the browser
     through its blob address AFTER the click returns, so letting go of that address a few seconds later cancels
     the download on a slow phone or a long export. Six places each wrote that dance by hand, with timers of
     500 ms and 4 s. One shared FTM.saveFile now does it once, and this keeps it the only place that can. */
  { const dash=fs.readFileSync(path.join(R,'ftm-dash.js'),'utf8'), staff=fs.readFileSync(path.join(R,'ftm-staff.js'),'utf8');
    const m=app.match(/window\.FTM\.saveFile = function\(blob,name\)\{[\s\S]*?\n  \};/);
    ok(!!m,'one shared function hands over every file the client area saves');
    ok(!!m && /URL\.revokeObjectURL\(u\); \},60000\)/.test(m[0]||''),'it lets go of the file a minute later, never after a few seconds, so a big file on a slow phone still arrives');
    ok(!!m && /parentNode\.removeChild\(a\); \},0\)/.test(m[0]||''),'and it takes the link out on the next tick, not while the browser is still reading it');
    const n=s=>(s.match(/revokeObjectURL/g)||[]).length;
    ok(n(app)===1 && n(dash)===0 && n(staff)===0,'it is the only place in the client area that lets a file go, so no download can be cut short again (app '+n(app)+', dashboard '+n(dash)+', staff '+n(staff)+')');
    const blobs=s=>(s.match(/createObjectURL/g)||[]).length, worker=(staff.match(/new Worker\(URL\.createObjectURL/g)||[]).length;
    ok(blobs(app)===1 && blobs(dash)===0 && blobs(staff)===worker,'and the only blob address the client area makes for a download is its own, so a new download cannot hand-roll the dance again (app '+blobs(app)+', dashboard '+blobs(dash)+', staff '+blobs(staff)+' of which '+worker+' for a worker)');
    ok(/function dl\(blob,name\)\{ return F\(\)\.saveFile\(blob,name\); \}/.test(staff) && (staff.match(/\bdl\(new Blob/g)||[]).length===3,'the three staff exports go through it'); }
  { const c=await b.newContext({viewport:{width:390,height:844},acceptDownloads:true}); const p=await c.newPage();
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>!!(window.FTM&&window.FTM.saveFile),null,{timeout:30000}).catch(()=>{});
    const MB=6; let dl=null;
    try{ [dl]=await Promise.all([p.waitForEvent('download',{timeout:60000}),
      p.evaluate(n=>{ const b=new Blob([new Uint8Array(n*1024*1024)],{type:'text/csv'}); window.FTM.saveFile(b,'ftm-big-export.csv'); },MB)]); }catch(e){}
    ok(!!dl,'a file the client area saves really reaches the visitor');
    let size=0; if(dl){ const f=await dl.path().catch(()=>null); if(f) size=fs.statSync(f).size; }
    ok(size===MB*1024*1024,'and the whole of it arrives, not a part cut off when the page let the address go ('+size+' of '+(MB*1024*1024)+' bytes)');
    if(dl) ok(dl.suggestedFilename()==='ftm-big-export.csv','under the name it was given: '+dl.suggestedFilename());
    const left=await p.evaluate(()=>document.querySelectorAll('a[download]').length);
    ok(left===0,'and the hidden link is gone from the page afterwards ('+left+' left)');
    await c.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'APP SCRIPT OK'); process.exit(fails?1:0); })();
