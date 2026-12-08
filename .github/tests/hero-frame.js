// Homepage hero like a framed card (owner 8 Dec 2026, Deriv as the example): a thin white border around the hero and its rating
// strip with rounded corners; the rating strip is centred with a link to our Trustpilot reviews; on laptops the people photo ends
// as far from the right edge as the headline starts from the left, so the hero sits in the centre. Run: node .github/tests/hero-frame.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const w of [1920,1440,1100,821,390,360]){ const p=await b.newPage({viewport:{width:w,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(800);
    const r=await p.evaluate(()=>{ const R=e=>e.getBoundingClientRect(), h=document.querySelector('.hero'), s=document.querySelector('.hero-score'), hs=getComputedStyle(h), ss=getComputedStyle(s);
      const kids=[...document.querySelector('.hero-score-in').children].map(R), L=Math.min(...kids.map(k=>k.left)), Rt=Math.max(...kids.map(k=>k.right));
      const H=R(h), S=R(s), ph=R(document.querySelector('.hero-photo')), t=R(document.querySelector('.hero h1')), a=document.querySelector('.hero-score a.hs-tp');
      return {hl:H.left, hr:innerWidth-H.right, ht:H.top+scrollY, sl:S.left, sr:innerWidth-S.right, gap:S.top-H.bottom, rTop:parseFloat(hs.borderTopLeftRadius), rBot:parseFloat(ss.borderBottomRightRadius),
        mid:Math.abs((L+Rt)/2-(S.left+S.right)/2), tp:a?a.href:'', photoGap:H.right-ph.right, textGap:t.left-H.left, sw:document.documentElement.scrollWidth, cw:innerWidth}; });
    const m=w<=600?8:16;
    ok(r.hl===m && r.hr===m && r.ht===(w<=600?8:12), w+'px: white border around the hero ('+r.hl+'/'+r.hr+', top '+r.ht+')');
    ok(r.sl===r.hl && r.sr===r.hr && Math.abs(r.gap)<1, w+'px: the rating strip closes the same card');
    ok(r.rTop>=20 && r.rBot>=20, w+'px: rounded corners (top '+r.rTop+', bottom '+r.rBot+')');
    ok(r.mid<=2, w+'px: rating strip centred (off by '+r.mid.toFixed(1)+'px)');
    ok(/trustpilot\.com\/review\/ftmwealthnation\.com/.test(r.tp), w+'px: link to our Trustpilot reviews');
    if(w>=1280) ok(Math.abs(r.photoGap-(r.textGap-24))<=6, w+'px: photo ends as far from the right as the text starts on the left ('+r.photoGap+' vs '+(r.textGap-24)+' + 24 gutter)');
    ok(r.sw<=r.cw, w+'px: no sideways scroll');
    ok(!errs.length, w+'px: no script errors '+(errs[0]||'')); await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'HERO FRAME OK'); process.exit(fails?1:0); })();
