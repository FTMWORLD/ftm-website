// Sales loop 2 Dec 2026: the pricing section shows the price before the visitor opens the plan chooser ("is the price clear?").
// The line must match the chooser's own prices (Monthly to Lifetime, owner 2 Dec), fit on a phone and be translated. Run: node .github/tests/price-line.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const [n,vp] of [['laptop',{width:1366,height:850}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]){
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(800);
    await p.evaluate(()=>document.querySelector('.mx-price').scrollIntoView({block:'center'})); await p.waitForTimeout(400);
    const r=await p.evaluate(()=>{ const e=document.querySelector('.mx-price'), q=e.getBoundingClientRect(), bt=document.querySelector('#pricing .mx-go').getBoundingClientRect(); return {t:e.textContent, right:q.right, w:innerWidth, above:q.bottom<=bt.top+1}; });
    await p.click('#pricing .mx-go'); await p.waitForTimeout(400);
    const pl=await p.evaluate(()=>[...document.querySelectorAll('#ppPlan option')].map(o=>o.textContent));
    const mo=(pl.find(x=>/Monthly/.test(x))||'').split('·').pop().trim(), an=(pl.find(x=>/Lifetime/i.test(x))||'').split('·').pop().trim();
    ok(mo && an && r.t.includes(mo) && r.t.includes(an) && /lifetime/i.test(r.t),n+': the price line goes from the monthly to the lifetime price, as in the chooser ('+r.t+' | '+mo+' / '+an+')');
    ok(r.right<=r.w && r.above,n+': it sits above the Activate button, inside the screen');
    if(vp.width<=600){ const sb=await p.evaluate(()=>{ const e=document.querySelector('.mx .sale-banner'), q=e.getBoundingClientRect(); return {h:q.height, r:q.right, w:innerWidth, ws:getComputedStyle(e).whiteSpace}; });
      ok(sb.h<=32 && sb.r<=sb.w && sb.ws==='nowrap', n+': the sale flag is one slim line on the phone, inside the screen (owner 2 Dec) '+JSON.stringify(sb)); }
    ok(!errs.length,n+': no script errors '+(errs[0]||'')); await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'PRICE LINE OK'); process.exit(fails?1:0); })();
