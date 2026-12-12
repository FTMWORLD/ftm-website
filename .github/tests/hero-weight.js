/* Sales loop 12 Dec 2026, first screen on a cheap phone. Measured live: the homepage pulls 805 KB on arrival,
   and 65 KB of that was the SECOND hero photo, fetched 300 ms after load although the slideshow does not show
   it for another 6 s. It now waits for the browser to go idle, so it never competes with the first screen, and
   visitors on Save-Data or a 2G connection do not download the slideshow at all (about 260 KB over the four
   photos). The hidden decorative people drawing (173 nodes, display:none everywhere) was deleted with it.
   Run: node .github/tests/hero-weight.js [baseUrl] */
let pw; try{ pw=require('playwright'); }catch(e){ pw=require('/opt/node-tools/node_modules/playwright'); }
const fs=require('fs'), path=require('path');
const BASE=process.argv[2]||'http://localhost:8765';
let bad=0; const ok=(c,m)=>{ console.log((c?'OK    ':'BROKEN')+' '+m); if(!c) bad++; };

(async()=>{
  const idx=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
  ok(!/hero-people/.test(idx),'the hidden people drawing is gone from the homepage');
  ok(/requestIdleCallback\(function\(\)\{ load\(0\); \}/.test(idx),'the first slideshow photo waits for the browser to go idle, not for load+300ms');

  const b=await pw.chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{args:['--no-sandbox']});

  // a normal phone: the second photo waits, then arrives in time for the first change
  {
    const ctx=await b.newContext(pw.devices['iPhone 13']); const p=await ctx.newPage(); const got=[];
    p.on('request',r=>got.push(r.url()));
    await p.goto(BASE+'/',{waitUntil:'load'});
    await p.waitForTimeout(8500);
    ok(got.some(u=>/hero-bg-2/.test(u)),'the second hero photo is fetched in time for the slideshow');
    ok(await p.evaluate(()=>!!document.querySelector('.hero-photo .hp-alt.on')),'the slideshow still changes picture');
    await ctx.close();
  }

  // Save-Data: no slideshow photos at all, and the first photo is still there
  for(const [nm,js] of [['Save-Data',"saveData:true,effectiveType:'4g'"],['2G',"saveData:false,effectiveType:'2g'"]]){
    const ctx=await b.newContext(pw.devices['iPhone 13']); const p=await ctx.newPage(); const got=[];
    await p.addInitScript(new Function(`Object.defineProperty(navigator,'connection',{get:function(){return {${js}};},configurable:true});`));
    p.on('request',r=>got.push(r.url()));
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(9000);
    ok(!got.some(u=>/hero-bg-[2-5]/.test(u)),nm+': the slideshow photos are not downloaded');
    ok(got.some(u=>/hero-bg-1/.test(u)),nm+': the hero still has its first photo');
    ok((await p.evaluate(()=>[...document.querySelectorAll('.hero h1,.hero .sub')].every(e=>e.getBoundingClientRect().height>0))),nm+': the headline and its line are still there');
    await ctx.close();
  }

  await b.close();
  console.log(bad?bad+' failed':'HERO WEIGHT OK'); process.exit(bad?1:0);
})();
