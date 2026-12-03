// Numbers follow the reader's language: English shows 10,000€ and +5,667%, German 10.000€, Arabic keeps Latin digits.
// Never German grouping on an English page (owner audit 3 Dec 2026: "+5.667% profit" read as five per cent).
// Run: node .github/tests/number-format.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const {chromium}=pw; const BASE=process.argv[2]||'http://localhost:8765';
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{});
 for(const [lang,want] of [['en',{res:'576,650€',pct:'+5,667% profit'}],['de',{res:'576.650€',pct:'+5.667% profit'}],['ar',{latin:true}]]){
  const c=await b.newContext({viewport:{width:390,height:844}});
  await c.addInitScript(l=>{ try{ localStorage.setItem('ftm-lang',l); localStorage.setItem('ftm-lang-manual','1'); localStorage.setItem('ftm_nudge','1'); localStorage.setItem('ftm_nudge_c','9'); }catch(e){} },lang);
  const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(1800);
  const r=await p.evaluate(()=>{ const g=id=>document.getElementById(id).textContent; return {lang:document.documentElement.lang,start:g('cStartOut'),res:g('cResult'),gain:g('cGain'),pct:g('cPct'),rate:g('cRateOut'),yrs:g('cYearsOut')}; });
  if(want.latin){ ok(/^[0-9.,\s  ٬€]+$/.test(r.res) && /576/.test(r.res.replace(/\D/g,'')), lang+': calculator keeps Latin digits ('+r.res+')'); }
  else { ok(r.rate==='50%'&&r.yrs==='10', lang+': calculator starts at 50% for 10 years ('+r.rate+', '+r.yrs+')');
    ok(r.res===want.res, lang+': projected balance '+r.res+' (want '+want.res+')');
    ok(r.pct.indexOf(want.pct.replace(' profit',''))===0, lang+': profit % '+r.pct+' (want '+want.pct+')'); }
  const typed=await p.evaluate(()=>{ const box=document.getElementById('cStartOut').nextElementSibling, inp=box&&box.querySelector('input'); if(!inp) return 'no field';
    inp.focus(); inp.value='25000'; inp.dispatchEvent(new Event('change',{bubbles:true})); return document.getElementById('cStartOut').textContent; });
  ok(typed.replace(/\D/g,'')==='25000', lang+': typing 25000 sets the starting balance ('+typed+')');
  ok(!errs.length, lang+': no script errors '+(errs[0]||''));
  await c.close(); }
 const p=await b.newPage(); await p.goto(BASE+'/'); const txt=await p.evaluate(()=>document.body.innerText);
 ok(!/\b\d{1,3}\.\d{3}€/.test(txt), 'English homepage has no German-style amounts like 1.000€ ('+((txt.match(/\b\d{1,3}\.\d{3}€/)||[''])[0])+')');
 await b.close(); console.log(fails?'FAILED: '+fails:'NUMBER FORMAT OK'); process.exit(fails?1:0); })();
