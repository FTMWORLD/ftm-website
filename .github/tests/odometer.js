// The rolling figures on the FTM MACHINE card must be readable on a phone.
// Each digit is its own little window (.od) with a column of 0-9 inside it (.od-c), and the
// window is clipped (overflow:hidden). The windows sit in an inline-flex row, so unless they
// are told not to shrink, a long figure (+638.56%) squeezes every window narrower than the
// digit it holds: the glyphs are cut off and print on top of each other. On a 390 px phone
// "Best year" read as an unreadable smear.
// So: no digit window may ever be narrower than its digit, the figure shrinks its font
// instead, and the three figures standing side by side share one size.
// Run: node .github/tests/odometer.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

async function look(b,w){
  const ctx=await b.newContext({viewport:{width:w,height:860},isMobile:w<700,hasTouch:w<700,deviceScaleFactor:1,reducedMotion:'reduce'});
  const p=await ctx.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  await p.goto(BASE+'/',{waitUntil:'load',timeout:90000});
  await p.waitForTimeout(2000);
  const y=await p.evaluate(()=>{ const n=document.getElementById('lcBY'); return n?n.getBoundingClientRect().y+scrollY:-1; });
  if(y<0){ await ctx.close(); return {missing:true,errs}; }
  await p.evaluate(v=>scrollTo(0,v-150),y);
  // The card cycles through the profiles; watch it long enough to see more than one.
  let seen=[], worst=null;
  for(let i=0;i<10;i++){
    await p.waitForTimeout(900);
    const r=await p.evaluate(()=>{
      const ids=['lcRet','lcBY','lcTr','lcDD'], out=[];
      ids.forEach(function(id){
        const e=document.getElementById(id); if(!e||!e.offsetParent) return;
        const cut=[].slice.call(e.querySelectorAll('.od')).filter(function(o){ return o.scrollWidth>o.clientWidth+0.5; }).length;
        out.push({id:id,label:e.getAttribute('aria-label')||'',cut:cut,
          spill:+(e.scrollWidth-e.clientWidth).toFixed(1),
          fs:+parseFloat(getComputedStyle(e).fontSize).toFixed(2)});
      });
      return out;
    });
    r.forEach(function(x){ if(seen.indexOf(x.label)<0) seen.push(x.label); if(x.cut&&!worst) worst=x; });
    const bad=r.filter(function(x){ return x.cut>0; });
    if(bad.length) return {ctx:ctx,bad:bad,errs:errs,seen:seen};
    // the three tiles stand in one row: one size for all three
    const tiles=r.filter(function(x){ return x.id!=='lcRet'; });
    if(tiles.length===3){
      const sz=tiles.map(function(x){ return x.fs; });
      if(Math.max.apply(null,sz)-Math.min.apply(null,sz)>0.3) return {ctx:ctx,uneven:tiles,errs:errs,seen:seen};
    }
  }
  await ctx.close();
  return {errs:errs,seen:seen};
}

(async()=>{
  const b=await pw.chromium.launch();
  for(const w of [360,390,1280]){
    const r=await look(b,w);
    if(r.ctx) await r.ctx.close();
    ok(!r.missing,'the FTM MACHINE figures are on the page ('+w+' px)');
    if(r.missing) continue;
    ok(!r.bad,'no digit is cut off at '+w+' px'+(r.bad?' ('+r.bad.map(function(x){return x.id+' '+x.label+': '+x.cut+' cut';}).join(', ')+')':''));
    ok(!r.uneven,'the three figures share one size at '+w+' px'+(r.uneven?' ('+r.uneven.map(function(x){return x.id+' '+x.fs;}).join(', ')+')':''));
    ok((r.seen||[]).length>1,'the card showed more than one set of figures at '+w+' px');
    ok(!r.errs.length,'no script error at '+w+' px'+(r.errs.length?' ('+r.errs[0]+')':''));
  }
  await b.close();
  console.log(fails?('\nODOMETER FAILED: '+fails):'\nODOMETER OK');
  process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
