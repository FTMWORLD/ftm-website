// Trust engine speed (sales loop 4 Dec 2026): the 4.1 MB of backtest data lives in /perf-data.js instead of inside performance.html,
// so the page itself is about 160 KB, the data is cached by the browser, and the homepage fetches both quietly once a visitor
// scrolls a performance link into view or points at one (not on Data Saver or 2G/3G), so the trust engine then opens at once.
// The ?v= code must be the file's own fingerprint, so a changed file is never served from an old cache.
// Run: node .github/tests/perf-data.js [baseUrl]
const fs=require('fs'), path=require('path'), crypto=require('crypto'), vm=require('vm'); const R=path.join(__dirname,'../..');
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const data=fs.readFileSync(path.join(R,'perf-data.js'),'utf8'), perf=fs.readFileSync(path.join(R,'performance.html'),'utf8'), idx=fs.readFileSync(path.join(R,'index.html'),'utf8');
const v=crypto.createHash('sha1').update(data).digest('hex').slice(0,10), url='/perf-data.js?v='+v;
const ctx={}; let parsed=true; try{ vm.runInNewContext(data+';this.N=[GS,BS,SJ,SU,SX,SHK,SA,SE,GMD,BMD].length',ctx); }catch(e){ parsed=false; console.log(e.message); }
ok(parsed && ctx.N===10, 'perf-data.js parses and holds all 10 data sets');
ok(!/const (GS|BS|SJ|SU|SX|SHK|SA|SE|GMD|BMD)=\{/.test(perf), 'performance.html no longer carries the data inline');
ok(perf.includes('<script src="'+url+'"></script>') && perf.includes('<link rel="preload" href="'+url+'" as="script">'), 'performance.html loads the data with its current fingerprint ('+v+')');
ok(perf.indexOf('<script src="'+url+'"')<perf.indexOf('\nlet SIZE='), 'the data loads before the trust engine script that uses it');
ok(idx.includes("var D='"+url+"'"), 'the homepage prefetches the same data file');
ok(perf.length<400000, 'performance.html is small ('+Math.round(perf.length/1024)+' KB)');
(async()=>{ const b=await pw.chromium.launch();
  { const c=await b.newContext({viewport:{width:390,height:844}}); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/performance.html',{waitUntil:'load'}); await p.waitForTimeout(1500);
    const s=await p.evaluate(()=>({growth:((document.getElementById('h-growth-a')||{}).textContent||'').slice(0,80), years:((document.getElementById('h-years-a')||{}).textContent||'').slice(0,60)}));
    ok(/grew to/.test(s.growth) && /years/.test(s.years) && !errs.length, 'the trust engine shows its figures with the data from the file, no script errors '+JSON.stringify(s)+' '+(errs[0]||''));
    await c.close(); }
  for(const [name,saver] of [['phone',false],['phone on Data Saver',true]]){
    const c=await b.newContext({viewport:{width:390,height:844}}); if(saver) await c.addInitScript(()=>{ Object.defineProperty(navigator,'connection',{get:()=>({saveData:true,effectiveType:'4g'})}); });
    const p=await c.newPage(); await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{}); const got=[]; p.on('request',r=>{ if(/perf-data\.js/.test(r.url())) got.push(r.url()); });
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(1500);
    const early=got.length;
    await p.evaluate(()=>{ const a=[...document.querySelectorAll('a[href^="/performance.html"]')].find(x=>!x.closest('nav,header,.mobile-menu,.nav,.dd')&&x.offsetParent); a&&a.scrollIntoView({block:'center'}); }); await p.waitForTimeout(2000);
    const links=await p.evaluate(()=>[...document.querySelectorAll('link[rel=prefetch]')].map(l=>l.getAttribute('href')));
    if(saver) ok(!links.length && !got.length, name+': nothing is fetched ahead ('+JSON.stringify(links)+')');
    else ok(early===0 && links.includes('/performance.html') && links.some(u=>u.indexOf('/perf-data.js?v=')===0), name+': nothing extra on the first screen; once a performance link is in view the trust engine is fetched ahead '+JSON.stringify(links));
    await c.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'PERF DATA OK'); process.exit(fails?1:0); })();
