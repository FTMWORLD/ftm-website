// First screen speed (sales loop 6 Dec 2026): on a slow phone network the homepage drew nothing until the 58 KB log in
// library in <head> had downloaded and run, and every visitor also downloaded the 39 KB staff console. The log in library
// and ftm-calc.js now load right before ftm-app.js (the only code that uses them, same order as before), and the staff
// console is no longer downloaded at all unless the person signed in is staff (sales loop 8 Dec 2026: it was 37 KB
// gzipped of internal tooling on every visit). Checks: no blocking script file in <head>; log in and figures still load;
// a visitor who is not staff never requests the staff console; no script errors; phone + laptop.
// Run: node .github/tests/head-speed.js [baseUrl]
const fs=require('fs'), path=require('path'); let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const idx=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8'), head=idx.slice(0,idx.indexOf('<body'));
const block=[...head.matchAll(/<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)>/g)].filter(m=>!/\b(defer|async)\b/.test(m[1]+m[3])).map(m=>m[2]);
ok(!block.length,'no script file blocks the first screen from <head> '+JSON.stringify(block));
const order=['/vendor/supabase-','/ftm-calc.js','/ftm-app.js?v='].map(s=>idx.indexOf('<script src="'+s));
ok(order.every(i=>i>0)&&order[0]<order[1]&&order[1]<order[2]&&idx.slice(order[0],order[2]).split('<script').length===3,'log in library and ftm-calc.js load right before ftm-app.js, in this order');
(async()=>{ const b=await pw.chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});
  for(const [name,vp] of [['phone',{width:390,height:844}],['laptop',{width:1366,height:850}]]){
    const c=await b.newContext({viewport:vp}); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(1500);
    const s=await p.evaluate(()=>{ const n=performance.getEntriesByType('navigation')[0], st=performance.getEntriesByType('resource').filter(r=>/\/ftm-staff\.js/.test(r.name));
      return { sb:!!window.supabase, calc:!!window.FTMCalc, auth:!!(window.FTM&&FTM.auth&&FTM.auth.ready&&FTM.auth.ready()), staff:st.length, after:st.length?st[0].startTime>=n.loadEventStart:false,
        nav:getComputedStyle(document.querySelector('.nav-wrap')||document.body).visibility!=='hidden' }; });
    ok(s.sb&&s.calc&&s.auth,name+': log in library and figures code are ready, log in works in its real mode '+JSON.stringify(s));
    ok(s.staff===0,name+': a visitor who is not staff never downloads the staff console ('+s.staff+' requests)');
    ok(!errs.length,name+': no script error '+JSON.stringify(errs));
    await c.close(); }
  await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0); })();
