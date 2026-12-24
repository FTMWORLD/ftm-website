// A link a thumb cannot hit is a link nobody follows.
// The home page's action links are set in small type on purpose (Take a plan, Open account,
// Open performance, Log in, Questions? Read the FAQ, Open the results, Contact us, Read it on
// Trustpilot, the panel's Log in). Measured on a phone they were 15 to 27 px tall, well under
// the 44 px Apple asks for and the 48 px Google asks for, so on a 390 px screen the thumb lands
// beside them. They keep their size and their place; a rule under @media (pointer:coarse) gives
// each one an invisible 44 px hit area centred on the text, so nothing moves and every tap lands.
// This checks the hit area is really there: the link answers a tap 20 px above and below its
// middle, and no two of them steal each other's taps.
// Run: node .github/tests/touch-targets.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const SEL='.hw-go,.js-faq,.rv-link,a.link,button.link,.hs-tp,.auth-foot a';
const REACH=20; // how far above and below the middle a 44 px area must answer

async function run(b,w){
  const ctx=await b.newContext({viewport:{width:w,height:860},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'});
  const p=await ctx.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  await p.goto(BASE+'/',{waitUntil:'load',timeout:90000});
  await p.waitForTimeout(2500);
  const coarse=await p.evaluate(()=>matchMedia('(pointer:coarse)').matches);
  const total=await p.evaluate(sel=>document.querySelectorAll(sel).length,SEL);
  const bad=[], thin=[]; let found=0, measured=0;
  for(let k=0;k<total;k++){
    let ready=false, name='';
    for(let t=0;t<14;t++){
      const st=await p.evaluate(function(a){
        const e=document.querySelectorAll(a.sel)[a.k];
        if(!e||!e.offsetParent) return null;
        const b=e.getBoundingClientRect();
        if(b.width<2||b.height<2) return null;
        const bar=document.querySelector('.m-cta-bar.on');
        const foot=bar?bar.getBoundingClientRect().height+14:48;
        if(b.top>=48&&b.bottom<=innerHeight-foot) return (e.textContent||'').trim().slice(0,30)||'link';
        e.scrollIntoView({block:'center'});
        return 'again';
      },{sel:SEL,k:k}).catch(()=>null);
      if(st===null) break;
      if(st!=='again'){ ready=true; name=st; break; }
      await p.waitForTimeout(130);
    }
    if(!ready) continue;
    found++;
    // Measure and tap in one go, on a rect that has stopped moving: the page is still settling
    // (smooth scroll, the sticky bar sliding in, a picture loading above), and when the measuring
    // and the tapping were two separate round-trips a slow machine could move the link between them.
    const m=await p.evaluate(async function(a){
      const e=document.querySelectorAll(a.sel)[a.k];
      if(!e||!e.offsetParent) return null;
      const frame=()=>new Promise(r=>requestAnimationFrame(()=>r()));
      let b=e.getBoundingClientRect();
      for(let s=0;s<30;s++){
        await frame(); await frame();
        const c=e.getBoundingClientRect();
        if(Math.abs(c.top-b.top)<0.5&&Math.abs(c.left-b.left)<0.5){ b=c; break; }
        b=c;
      }
      if(b.width<2) return null;
      let cx=b.left+b.width/2, cy=b.top+b.height/2;
      const mine=function(py){
        const n=document.elementFromPoint(cx,py);
        return !!(n && (n===e||e.contains(n)||(n.closest&&n.closest(a.sel)===e)));
      };
      for(let tryn=0;tryn<3;tryn++){
        const hits=[mine(cy),mine(cy-a.reach),mine(cy+a.reach)];
        const after=e.getBoundingClientRect();
        if(Math.abs(after.top-b.top)<0.5&&Math.abs(after.left-b.left)<0.5) return {h:Math.round(b.height), hits:hits};
        b=after; cx=b.left+b.width/2; cy=b.top+b.height/2;
        await frame(); await frame();
      }
      return {h:Math.round(b.height), hits:[mine(cy),mine(cy-a.reach),mine(cy+a.reach)]};
    },{sel:SEL,k:k,reach:REACH}).catch(()=>null);
    if(!m) continue;
    measured++;
    if(m.h<44) thin.push(name+' ('+m.h+' px)');
    if(m.hits.indexOf(false)>-1) bad.push(name+' '+m.hits.map(function(x){return x?'1':'0';}).join(''));
  }
  await ctx.close();
  return {coarse:coarse, n:found, measured:measured, bad:bad, thin:thin, errs:errs};
}

(async()=>{
  const b=await pw.chromium.launch();
  for(const w of [360,390]){
    const r=await run(b,w);
    ok(r.coarse,'the phone is read as a touch screen at '+w+' px');
    ok(r.n>=6,'the home page has its small action links at '+w+' px ('+r.n+' found)');
    ok(r.measured>=10,'each one was really measured at '+w+' px ('+r.measured+' of '+r.n+')');
    ok(!r.bad.length,'every one of them answers a tap 20 px above and below its middle at '+w+' px'
      +(r.bad.length?' (missed: '+r.bad.join(', ')+')':''));
    ok(!r.errs.length,'no script error at '+w+' px'+(r.errs.length?' ('+r.errs[0]+')':''));
    if(r.thin.length) console.log('       (drawn small, hit area added: '+r.thin.join(', ')+')');
  }
  await b.close();
  console.log(fails?('\nTOUCH TARGETS FAILED: '+fails):'\nTOUCH TARGETS OK');
  process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
