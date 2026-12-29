// The plan pop-up shows the price in the visitor's own money (about X), while the charge stays in euros.
// Euro-country visitors see no extra line. Run: node .github/tests/local-price.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const {chromium}=pw; const BASE=process.argv[2]||'http://localhost:8765';
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const RATES={ok:true,base:'USD',rates:{USD:1,EUR:0.92,NGN:1500,INR:88,GBP:0.79}};

async function run(b,geo,label,check){
  const c=await b.newContext({viewport:{width:390,height:844}});
  await c.addInitScript(()=>{ try{ localStorage.setItem('ftm_nudge','1'); localStorage.setItem('ftm_nudge_c','9'); }catch(e){} });
  await c.route('**/api/v1/geo',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(geo)}));
  await c.route('**/api/v1/fx',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(RATES)}));
  const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(900);
  await p.evaluate(()=>document.querySelector('.js-activate').click());
  await p.waitForTimeout(1200);
  const read=()=>p.evaluate(()=>{ const e=document.getElementById('ppLocal');
    return {shown:!!e&&!e.hidden, text:e?e.textContent:'', now:(document.getElementById('ppNow')||{}).textContent||''}; });
  await check(p,read);
  ok(!errs.length, label+': no script errors '+(errs[0]||''));
  await c.close();
}
(async()=>{ const b=await chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{});
 await run(b,{ok:true,country:'NG',ccy:'NGN'},'Nigeria',async(p,read)=>{
   let r=await read();
   ok(r.shown, 'Nigeria: the plan pop-up shows the price in naira ('+r.text+')');
   // Written as MONEY, not a bare run of digits. Until 29 December 2026 this read "About 814000": a
   // var money=... earlier in the SAME script block overwrote the hoisted currency formatter, so the one
   // every non-euro visitor needs could never run and the payment screen showed a naked number.
   ok(/(₦|NGN\s?)814,000/.test(r.text.replace(/ /g,' ')), 'Nigeria: 499€ a year reads as about ₦814,000, with its mark and its commas ('+r.text+')');
   ok(/^About /.test(r.text)&&/euro/i.test(r.text), 'Nigeria: it says about, and that the charge is in euros ('+r.text+')');
   ok(r.now.indexOf('499')===0, 'Nigeria: the euro price stays the headline figure ('+r.now+')');
   await p.evaluate(()=>document.querySelector('#ppPills .pp-pill[data-k="monthly"]').click());
   await p.waitForTimeout(250); r=await read();
   ok(/(₦|NGN\s?)161,000/.test(r.text.replace(/ /g,' ')), 'Nigeria: switching to Monthly updates the naira figure, still as money ('+r.text+')');
 });
 await run(b,{ok:true,country:'DE',ccy:'EUR'},'Germany',async(p,read)=>{
   const r=await read(); ok(!r.shown, 'Germany: a euro country sees no second price ('+r.text+')'); });
 await run(b,{ok:true,country:'',ccy:''},'Unknown',async(p,read)=>{
   const r=await read(); ok(!r.shown, 'Unknown country: no second price, the euro price stands alone'); });
 // One question, one answer. Four places on this page used to fetch the exchange rates themselves, so a
 // visitor could hold four answers to one question, and the plan pop-up asked for them AGAIN at the moment
 // of payment, after its own geo call: two round trips on a slow phone before a Nigerian sees their price.
 const html=require('fs').readFileSync(require('path').join(__dirname,'../../index.html'),'utf8');
 ok((html.match(/fetch\('\/api\/v1\/fx'\)/g)||[]).length===1, 'the page asks for the exchange rates in exactly one place');
 ok((html.match(/FTM\.rates\(\)/g)||[]).length===4, 'and all four places that need them read that one answer');
 ok(/ccyMoney\(Math\.round/.test(html), 'the local price is written by the currency formatter, which nothing can overwrite');
 await b.close(); console.log(fails?'FAILED: '+fails:'LOCAL PRICE OK'); process.exit(fails?1:0); })();
