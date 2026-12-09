// Owner 9 Dec 2026: the FTM Auto Trading subscription section shows NO prices and NO return figures.
// "Already when you click on Activate FTM MACHINE you get to see the pricing range, so you don't need to show it
// here already. And 95 to 183 and 7 of 7 years, we already have in about 2 other places on the website."
// So the section carries the promise, the sale flag and the button; the prices live in the chooser behind the button.
// Run: node .github/tests/price-line.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const [n,vp] of [['laptop',{width:1366,height:850}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]){
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(800);
    await p.evaluate(()=>document.querySelector('#pricing').scrollIntoView({block:'center'})); await p.waitForTimeout(400);
    const r=await p.evaluate(()=>{ const s=document.querySelector('#pricing'); return {t:s.innerText.replace(/\s+/g,' '), price:!!s.querySelector('.mx-price'), note:!!s.querySelector('.mx-note')}; });
    ok(!r.price&&!r.note,n+': no price line and no backtest sentence in the section');
    ok(!/\b\d{2,3}\s*[€$]|[€$]\s*\d/.test(r.t),n+': no money amount in the section ('+r.t.slice(0,90)+')');
    ok(!/95\s*[–-]\s*183|7 of 7|\b7 von 7\b/i.test(r.t),n+': neither 95–183% nor 7 of 7 in the section');
    ok(/Activate/i.test(r.t),n+': the Activate FTM MACHINE button is still there');
    await p.click('#pricing .mx-go'); await p.waitForTimeout(500);
    const pl=await p.evaluate(()=>[...document.querySelectorAll('#ppPlan option')].map(o=>o.textContent));
    ok(pl.some(x=>/Monthly/.test(x)&&/\d/.test(x))&&pl.some(x=>/Lifetime/i.test(x)&&/\d/.test(x)),n+': the chooser behind the button still shows every price ('+pl.length+' plans)');
    if(vp.width<=600){ const sb=await p.evaluate(()=>{ const e=document.querySelector('.mx .sale-banner'), q=e.getBoundingClientRect(); return {h:q.height, r:q.right, w:innerWidth, ws:getComputedStyle(e).whiteSpace}; });
      ok(sb.h<=32 && sb.r<=sb.w && sb.ws==='nowrap', n+': the sale flag is one slim line on the phone, inside the screen (owner 2 Dec) '+JSON.stringify(sb)); }
    // owner 9 Dec 2026: on the phone the people in the clips sit clear of the profit alerts in the bottom-right corner
    if(vp.width<=820){ const v=await p.evaluate(()=>{ const e=document.querySelector('.mx-vid'), m=new DOMMatrixReadOnly(getComputedStyle(e).transform); return {x:m.e, w:e.getBoundingClientRect().width, sx:m.a}; });
      ok(v.sx>1.05&&v.x<=-0.05*v.w,n+': the clips are framed to the left of the alerts '+JSON.stringify(v)); }
    ok(!errs.length,n+': no script errors '+(errs[0]||'')); await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'PRICE LINE OK'); process.exit(fails?1:0); })();
