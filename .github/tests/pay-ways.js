// Sales loop 13 Dec 2026: a visitor could pay with USDT or Bitcoin but nothing on the page said so until the plan
// window was open. "Can I even pay?" is the first doubt of a visitor who has no card in euros, and the Nigeria ad
// sends exactly those people. So the subscription section itself names the three ways, with their own marks.
// Run: node .github/tests/pay-ways.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const [n,vp,lang] of [['laptop',{width:1366,height:850},''],['phone',{width:390,height:844},''],['small phone',{width:360,height:740},'fr']]){
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/'+(lang?'?lang='+lang:''),{waitUntil:'load'}); await p.waitForTimeout(900);
    await p.evaluate(()=>document.querySelector('#pricing').scrollIntoView({block:'center'})); await p.waitForTimeout(500);
    const r=await p.evaluate(()=>{ const e=document.querySelector('#pricing .mx-pay'); if(!e) return null;
      const q=e.getBoundingClientRect(), W=document.documentElement.clientWidth, go=document.querySelector('#pricing .mx-go').getBoundingClientRect();
      const fills=[...e.querySelectorAll('.mx-mk')].map(s=>{ const c=s.querySelector('circle'); return c?c.getAttribute('fill'):'stroke'; });
      return {txt:e.textContent.trim(), marks:fills, h:Math.round(q.height), inside:q.right<=W+1&&q.left>=-1,
        below:q.top>=go.bottom-1, pageOver:document.documentElement.scrollWidth>W+1}; });
    ok(!!r, n+': the subscription section names how you can pay');
    if(r){
      ok(r.marks.length===3 && r.marks[0]==='stroke' && r.marks[1]==='#26A17B' && r.marks[2]==='#F7931A',
        n+': card, USDT and Bitcoin marks, in their own colours '+JSON.stringify(r.marks));
      ok(/USDT/.test(r.txt) && /Bitcoin/i.test(r.txt), n+': the line names USDT and Bitcoin ('+r.txt+')');
      ok(r.h<=34, n+': it stays on one line ('+r.h+'px)');
      ok(r.inside && !r.pageOver, n+': it fits the screen and nothing scrolls sideways');
      ok(r.below, n+': it sits under the Activate button, where the decision is made');
      if(lang) ok(!/^Pay by card/.test(r.txt), n+': translated for the reader ('+r.txt+')');
    }
    await p.click('#pricing .mx-go'); await p.waitForTimeout(600);
    const c=await p.evaluate(()=>{ const v=i=>{ const e=document.getElementById(i); return !!e&&!e.hidden&&getComputedStyle(e).display!=='none'; };
      return {pick:!document.getElementById('planPick').hidden, usdt:v('ppUsdt'), btc:v('ppBtc')}; });
    ok(c.pick && c.usdt && c.btc, n+': the plan window behind the button offers USDT and Bitcoin '+JSON.stringify(c));
    ok(!errs.length, n+': no script errors '+(errs[0]||'')); await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'PAY WAYS OK'); process.exit(fails?1:0); })();
