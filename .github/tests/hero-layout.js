// Homepage hero keeps its designed shape whatever the words (owner 4 Dec 2026: "I only asked you to change the words, not how it looked").
// A shorter sub-line once made the text block narrower, so it re-centred and moved right into the photo. On laptops the block now always
// fills its container, so the headline, the line under it and Get started start at the same left edge for any wording or language.
// The removed proof line (7 of 7 / No emotions) must not come back under Get started (owner 4 Dec 2026).
// Run: node .github/tests/hero-layout.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const [w,h] of [[1000,625],[1280,800],[1440,900],[1920,1080],[390,844],[360,740]]){
    const c=await b.newContext({viewport:{width:w,height:h}}); const p=await c.newPage();
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(900);
    const measure=()=>p.evaluate(()=>{ const r=s=>{ const q=document.querySelector(s).getBoundingClientRect(); return {l:Math.round(q.left),r:Math.round(q.right),t:Math.round(q.top)}; };
      return {h1:r('.hero h1'), sub:r('.hero .sub'), btn:r('.hero .hero-cta .btn'), proof:!!document.querySelector('.hero-proof'), vw:document.documentElement.clientWidth}; });
    const a=await measure();
    ok(!a.proof, w+'px: no proof line under Get started');
    ok(a.sub.r<=a.vw && a.btn.r<=a.vw, w+'px: the line and the button stay on the screen '+JSON.stringify(a.sub));
    if(w>820){
      ok(a.h1.l===a.sub.l && a.sub.l===a.btn.l, w+'px: headline, line and Get started share one left edge '+JSON.stringify([a.h1.l,a.sub.l,a.btn.l]));
      const fm=Math.min(56,Math.max(16,a.vw*0.0285)), inner=a.vw-2*fm, want=Math.round(fm+(inner-Math.min(1240,inner))/2)+24; ok(Math.abs(a.sub.l-want)<=2, w+'px: the text block starts at the container edge ('+a.sub.l+' vs '+want+'), not pushed towards the photo');
      await p.evaluate(()=>{ document.querySelector('.hero .sub').textContent='Short.'; }); await p.waitForTimeout(200);
      const s=await measure(); ok(s.sub.l===a.sub.l && s.h1.l===a.h1.l, w+'px: a shorter line does not move the block ('+a.sub.l+' then '+s.sub.l+')');
    }
    await c.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'HERO LAYOUT OK'); process.exit(fails?1:0); })();
