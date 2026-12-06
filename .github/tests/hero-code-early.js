// First screen speed, part 2 (sales loop 6 Dec 2026): the faint code text behind the homepage hero was built by a small
// script placed after ftm-app.js, so on a slow phone it appeared about 7 s after the first screen and became the page's
// "largest paint" (LCP 5.2 s live). The builder now sits right after the hero element, so the code text paints with the
// first screen. Checks: builder directly follows .hero-code and comes before every script file in <body>; while
// ftm-app.js is still downloading, the code text is already there (same text, 4 copies, still faint and hidden from
// screen readers); after load it exists once; no script errors; phone + laptop.
// Run: node .github/tests/hero-code-early.js [baseUrl]
const fs=require('fs'), path=require('path'); let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const idx=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
const hc=idx.indexOf('<div class="hero-code"'), hcEnd=idx.indexOf('</div>',hc)+6, bld=idx.indexOf("document.querySelector('.hero-code')");
const firstSrc=idx.indexOf('<script src=',idx.indexOf('<body'));
ok(hc>0&&idx.slice(hcEnd,hcEnd+8)==='<script>'&&bld>hcEnd&&bld<hcEnd+120,'the code text builder sits right after the hero element');
ok(bld>0&&firstSrc>0&&bld<firstSrc,'the builder runs before any script file in <body>');
ok(idx.split("document.querySelector('.hero-code')").length===2,'the code text is built in one place only');
(async()=>{ const b=await pw.chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});
  for(const [name,vp] of [['phone',{width:390,height:844}],['laptop',{width:1366,height:850}]]){
    const c=await b.newContext({viewport:vp}); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
    let release; const held=new Promise(r=>release=r), seen=new Promise(r=>p.route(/\/ftm-app\.js/,async rt=>{ r(); await held; rt.continue(); }));
    const nav=p.goto(BASE+'/',{waitUntil:'load'});
    await seen; await p.waitForTimeout(800);
    const e=await p.evaluate(()=>{ const box=document.querySelector('.hero-code'), pre=box&&box.querySelector('pre'); if(!pre) return null; const r=pre.getBoundingClientRect(), cs=getComputedStyle(pre);
      return { app:!!(window.FTM&&FTM.openArea), copies:pre.textContent.split('def ftm_machine').length-1, h:Math.round(r.height), hidden:box.getAttribute('aria-hidden'), faint:parseFloat((cs.color.match(/[\d.]+\)$/)||['1'])[0]) };});
    release(); await nav; await p.waitForTimeout(800);
    ok(!!e&&!e.app,name+': the code text is on screen while the app script is still loading '+JSON.stringify(e));
    if(e){ ok(e.copies===4&&e.h>300,name+': same code text, 4 copies, filling the hero'); ok(e.hidden==='true'&&e.faint<0.2,name+': still faint and hidden from screen readers'); }
    const n=await p.evaluate(()=>document.querySelectorAll('.hero-code pre').length);
    ok(n===1,name+': after loading the code text exists once ('+n+')');
    ok(!errs.length,name+': no script error '+JSON.stringify(errs));
    await c.close(); }
  await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0); })();
