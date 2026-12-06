// Trust engine speed (sales loop 4 Dec 2026): the 4.1 MB of backtest data lives in /perf-data.js instead of inside performance.html,
// so the page itself is about 160 KB, the data is cached by the browser, and the homepage fetches both quietly once a visitor
// scrolls a performance link into view or points at one (not on Data Saver or 2G/3G), so the trust engine then opens at once.
// The ?v= code must be the file's own fingerprint, so a changed file is never served from an old cache.
// Part 2 (sales loop 6 Dec 2026): the trade lists of every single month (2.6 MB, only shown in a month's pop-up) moved to
// /perf-months.js, loaded after the page has finished loading, so the figures appear about 60% sooner on a slow phone.
// The month pop-up still shows "Trades this month" (it waits for that file if someone opens a month very early).
// Run: node .github/tests/perf-data.js [baseUrl]
const fs=require('fs'), path=require('path'), crypto=require('crypto'), vm=require('vm'); const R=path.join(__dirname,'../..');
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const data=fs.readFileSync(path.join(R,'perf-data.js'),'utf8'), perf=fs.readFileSync(path.join(R,'performance.html'),'utf8'), idx=fs.readFileSync(path.join(R,'index.html'),'utf8');
const v=crypto.createHash('sha1').update(data).digest('hex').slice(0,10), url='/perf-data.js?v='+v;
const months=fs.readFileSync(path.join(R,'perf-months.js'),'utf8'), mv=crypto.createHash('sha1').update(months).digest('hex').slice(0,10);
const ctx={}; let parsed=true; try{ vm.runInNewContext(data+';'+months+';this.N=[GS,BS,SJ,SU,SX,SHK,SA,SE].length;this.M=Object.keys(PM).sort().join();this.inl=[GS,BS,SJ,SU,SX,SHK,SA].some(o=>Object.values(o).some(z=>Object.values(z).some(q=>q&&q.months)));this.cnt=Object.values(PM).reduce((n,o)=>n+Object.values(o).reduce((a,z)=>a+Object.keys(z).length,0),0)',ctx); }catch(e){ parsed=false; console.log(e.message); }
ok(parsed && ctx.N===8, 'perf-data.js parses and holds the 8 data sets the page draws');
ok(parsed && ctx.M==='BS,GS,SA,SHK,SJ,SU,SX' && ctx.cnt>=66 && !ctx.inl, 'the month trade lists of all 7 markets are in perf-months.js only ('+ctx.cnt+' size/profile sets)');
ok(data.length<2000000, 'perf-data.js stays small ('+Math.round(data.length/1024)+' KB)');
ok(perf.includes("'/perf-months.js?v="+mv+"'"), 'performance.html loads the month data with its current fingerprint ('+mv+')');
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
  for(const early of [false,true]){
    const c=await b.newContext({viewport:{width:390,height:844}}); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    let mAt=0, release; const held=new Promise(r=>release=r);
    await p.route(/perf-months\.js/,async r=>{ mAt=Date.now(); if(early) await held; r.fallback(); });
    await p.goto(BASE+'/performance.html',{waitUntil:'domcontentloaded'}); const dcl=Date.now();
    await p.waitForLoadState('load'); const loadAt=Date.now(); await p.waitForTimeout(early?600:2500);
    const L=early?'month opened before the trade lists arrived: ':'';
    if(!early) ok(mAt>=loadAt-50, 'the month trade lists are fetched only after the page has loaded');
    for(const mk of ['all','gold']){
      await p.evaluate(m=>{ const c=document.querySelector('.mblock[data-mk="'+m+'"] .heat [data-m]'); c.scrollIntoView(); c.click(); },mk); await p.waitForTimeout(300);
      if(early&&mk==='all'){ const h=await p.evaluate(()=>document.getElementById('m-trades').hidden); release(); await p.waitForTimeout(1200); ok(h,L+'the trades part waits (hidden) instead of showing empty'); }
      else await p.waitForTimeout(600);
      const t=await p.evaluate(()=>({vis:!document.getElementById('m-trades').hidden, txt:document.getElementById('m-trades-body').textContent.slice(0,60), open:!document.getElementById('mback').hidden}));
      ok(t.open&&t.vis&&/Trades closed/.test(t.txt), L+mk+': the month pop-up shows "Trades this month" '+JSON.stringify(t));
      await p.evaluate(()=>closeMonth()); await p.waitForTimeout(200); }
    ok(!errs.length, L+'no script errors '+(errs[0]||''));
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
