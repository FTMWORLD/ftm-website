// Space between sections (owner 8 Dec 2026: "Deriv always spaces between sections ... our own is too close"). Every band on the
// homepage keeps a wide, even run of empty space above and below its content, so nothing starts right under the thing before it;
// and in "All your markets in one place" each market card grows out of the phone as the phone slides in, the red connector
// drawing after it, instead of simply sitting there. Run: node .github/tests/section-space.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const IDS=['auto','performance','how','invest','partner','reviews','markets','platforms','company','support'];
(async()=>{ const b=await pw.chromium.launch();
  for(const [name,w,min] of [['laptop',1440,100],['small laptop',1100,80],['phone',390,56]]){
    const p=await b.newPage({viewport:{width:w,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(900);
    const pad=await p.evaluate(ids=>{ const out={}; const t=document.querySelector('main#top>section.trust');
      if(t){ const c=getComputedStyle(t); out.trust=[parseFloat(c.paddingTop),parseFloat(c.paddingBottom)]; }
      for(const id of ids){ const e=document.getElementById(id); if(!e||e.tagName!=='SECTION') continue; const c=getComputedStyle(e); out[id]=[parseFloat(c.paddingTop),parseFloat(c.paddingBottom)]; }
      return out; },IDS);
    const thin=Object.keys(pad).filter(k=>Math.min(pad[k][0],pad[k][1])<min);
    ok(!thin.length,name+': every section keeps at least '+min+'px of air above and below its content '+(thin.length?JSON.stringify(thin.map(k=>k+' '+pad[k].join('/'))):'('+Object.keys(pad).length+' sections)'));
    await p.close();
  }
  // the market cards come out of the phone
  { const p=await b.newPage({viewport:{width:1440,height:900}});
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(600);
    const hid=await p.evaluate(()=>{ const t=document.querySelector('.market-stage .mk-ph:not(.active) .chip.mk-tile'); if(!t) return null;
      const c=getComputedStyle(t); return {op:+c.opacity, tf:c.transform}; });
    ok(hid && hid.op<0.1 && hid.tf!=='none', 'a market card waits inside its phone until the phone comes in '+JSON.stringify(hid));
    await p.evaluate(()=>{ const s=document.querySelector('#markets'); s.scrollIntoView(); });
    await p.waitForTimeout(2600);
    const sh=await p.evaluate(()=>{ const ph=document.querySelector('.market-stage .mk-ph.active'); if(!ph) return null;
      const t=ph.querySelector('.chip.a.mk-tile'), d=ph.querySelector('.mk-dev'), l=ph.querySelector('.mk-link');
      const c=getComputedStyle(t), R=e=>e.getBoundingClientRect();
      return {op:+c.opacity, out:Math.abs(R(t).left-R(d).left)>60, line:getComputedStyle(l).clipPath}; });
    ok(sh && sh.op>0.9 && sh.out, 'once the phone is in, the card has grown out of it and sits beside the phone '+JSON.stringify(sh));
    const drawn=!sh?false:sh.line==='none'||!/\b([1-9]\d*(\.\d+)?)(px|%)/.test(sh.line.replace(/^inset\(/,'').replace(/\)$/,''));
    ok(drawn, 'the red connector between phone and card is fully drawn ('+(sh&&sh.line)+')');
    await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'SECTION SPACE OK'); process.exit(fails?1:0); })();
