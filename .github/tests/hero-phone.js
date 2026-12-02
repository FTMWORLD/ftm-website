// On phones every homepage hero photo is centred on its group of people (owner 1 Dec 2026: "the picture is shifted to one
// side"). Phones get their own crop (hero-bg-N-m.webp) shown with plain object-fit centring, which every browser draws the same
// way; each slide keeps its own photo. Run: node .github/tests/hero-phone.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const w of [360,390,430]){ const p=await b.newPage({viewport:{width:w,height:844}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(1500);
    for(let k=0;k<6;k++){ await p.waitForTimeout(6100); if(await p.evaluate(()=>[...document.querySelectorAll('.hero-photo .hp-alt')].every(i=>i.getAttribute('src')))) break; } // the slides load one ahead of the show (sales loop 2 Dec: lighter first visit)
    const r=await p.evaluate(()=>{ const box=document.querySelector('.hero-photo').getBoundingClientRect(); return [...document.querySelectorAll('.hero-photo img')].map(i=>{ const q=i.getBoundingClientRect(), cs=getComputedStyle(i); return {src:(i.currentSrc||i.src).split('/').pop(), dl:Math.round(q.left-box.left), dw:Math.round(q.width-box.width), fit:cs.objectFit, pos:cs.objectPosition}; }); });
    ok(r.length===5 && r.every(x=>/-m\.webp/.test(x.src)), w+'px: every slide uses its phone crop ('+r.map(x=>x.src).join(' ')+')');
    ok(new Set(r.map(x=>x.src)).size===5, w+'px: the five slides show five different photos');
    ok(r.every(x=>x.dl===0 && x.dw===0 && x.fit==='cover' && /^50%/.test(x.pos)), w+'px: each photo fills the box and is centred ('+JSON.stringify(r[0])+')');
    ok(!errs.length, w+'px: no script errors '+(errs[0]||'')); await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'HERO PHONE OK'); process.exit(fails?1:0); })();
