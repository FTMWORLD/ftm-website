// The homepage hero shows a short proof line on the first screen: "7 of 7 years profitable" (link to the trust engine)
// and "No emotions: every trade follows the rules" (sales loop 4 Dec 2026: a first-time phone visitor saw a slogan, a photo
// and a button, but no reason to trust FTM). It must be on the first screen, overlap neither the text nor the button, and
// follow the reader's language. Run: node .github/tests/hero-proof.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const hit=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;
(async()=>{ const b=await pw.chromium.launch();
  for(const [w,h,lang] of [[360,640,'en'],[390,664,'en'],[390,664,'de'],[820,1180,'en'],[1366,768,'en']]){
    const c=await b.newContext({viewport:{width:w,height:h},isMobile:w<1000,hasTouch:w<1000});
    await c.addInitScript(l=>{ try{ localStorage.setItem('ftm-lang',l); localStorage.setItem('ftm-lang-manual','1'); localStorage.setItem('ftm_nudge','1'); localStorage.setItem('ftm_nudge_c','9'); }catch(e){} },lang);
    const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(1500);
    const r=await p.evaluate(()=>{ const box=s=>{ const q=document.querySelector(s).getBoundingClientRect(); return {left:q.left,right:q.right,top:q.top,bottom:q.bottom}; };
      const pr=document.querySelector('.hero-proof'); if(!pr) return null; const cs=getComputedStyle(pr);
      const line=s=>{ const e=document.querySelector(s), rg=document.createRange(); rg.selectNodeContents(e); const q=rg.getBoundingClientRect(); return {left:q.left,right:q.right,top:q.top,bottom:q.bottom}; };
      return {proof:box('.hero-proof'), items:[...pr.querySelectorAll('li')].map(li=>{ const q=li.getBoundingClientRect(); return {left:q.left,right:q.right,top:q.top,bottom:q.bottom}; }),
        sub:line('.hero .sub'), cta:box('.hero .js-start'), vis:cs.display!=='none'&&cs.visibility!=='hidden'&&+cs.opacity>0,
        text:pr.innerText.replace(/\s+/g,' ').trim(), href:(pr.querySelector('a')||{}).getAttribute&&pr.querySelector('a').getAttribute('href'),
        vw:innerWidth, vh:innerHeight, sw:document.documentElement.scrollWidth }; });
    const n=w+'x'+h+' '+lang;
    if(!r){ ok(false,n+': the hero proof line exists'); await c.close(); continue; }
    ok(r.vis && r.proof.bottom<=r.vh && r.proof.top>=0, n+': proof line on the first screen (top '+Math.round(r.proof.top)+', bottom '+Math.round(r.proof.bottom)+' of '+r.vh+')');
    ok(r.items.every(i=>i.left>=0&&i.right<=r.vw), n+': proof items stay inside the screen');
    ok(!r.items.some(i=>hit(i,r.sub)||hit(i,r.cta)), n+': proof line covers neither the sentence nor the Get started button');
    ok(r.href==='/performance.html', n+': "7 of 7" opens the trust engine ('+r.href+')');
    ok(lang==='en' ? /7 of 7 years profitable/.test(r.text)&&/No emotions/.test(r.text) : !/years profitable|No emotions/.test(r.text), n+': text in the reader\'s language ('+r.text+')');
    ok(r.sw<=r.vw, n+': no sideways scroll');
    ok(!errs.length, n+': no script errors '+(errs[0]||''));
    await c.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'HERO PROOF OK'); process.exit(fails?1:0); })();
