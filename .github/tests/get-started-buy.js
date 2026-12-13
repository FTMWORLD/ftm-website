// "Get started" opens "How would you like to join?". The Auto Trading card has its own "Activate FTM MACHINE" button that
// opens the plan chooser at once (sales loop 4 Dec 2026: the card only led to more reading, so paying took 4 taps; now 2).
// The button is on the first screen of small phones, the window opens at its top (close button visible), and the card's
// "See Auto Trading" link still scrolls to the section. Owner 4 Dec 2026: Investment and Affiliate Marketing have their own button too
// (Activate blue, Invest now red, Become an affiliate gold), all three the same size and on one line on laptops. Run: node .github/tests/get-started-buy.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const [w,h,lang] of [[360,640,'en'],[390,664,'fr'],[1366,768,'en']]){
    const n=w+'x'+h+' '+lang, phone=w<700;
    const c=await b.newContext({viewport:{width:w,height:h},isMobile:phone,hasTouch:phone});
    await c.addInitScript(l=>{ try{ localStorage.setItem('ftm-lang',l); localStorage.setItem('ftm-lang-manual','1'); localStorage.setItem('ftm_nudge','1'); localStorage.setItem('ftm_nudge_c','9'); localStorage.setItem('ftm-sound','off'); }catch(e){} },lang);
    const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(1200);
    await p.click('.hero .js-start'); await p.waitForTimeout(700);
    const a=await p.evaluate(()=>{ const ov=document.getElementById('gsOverlay'), btn=ov.querySelector('.gs-main .gs-buy'), x=document.getElementById('gsClose');
      if(!btn) return null; const r=btn.getBoundingClientRect(), xr=x.getBoundingClientRect();
      return {open:!ov.hidden, top:r.top, bottom:r.bottom, text:btn.textContent.trim(), xTop:xr.top, scroll:ov.scrollTop, vh:innerHeight}; });
    if(!a){ ok(false,n+': Auto Trading card has an Activate button'); await c.close(); continue; }
    ok(a.open, n+': Get started opens the "How would you like to join?" window');
    ok(a.scroll===0 && a.xTop>=0, n+': the window opens at its top, close button visible (scroll '+a.scroll+', close at '+Math.round(a.xTop)+')');
    if(phone) ok(a.bottom<=a.vh, n+': Activate button is on the first screen ('+Math.round(a.bottom)+' of '+a.vh+')');
    ok(lang==='en'?a.text==='Activate FTM MACHINE':(a.text!=='Activate FTM MACHINE'&&/FTM MACHINE/.test(a.text)), n+': button text in the reader\'s language ('+a.text+')');
    const mv=await p.evaluate(()=>new Promise(res=>{ const e=document.querySelector('#gsOverlay .gs-buy'), seen=new Set(); let n=0;
      const f=()=>{ const q=e.getBoundingClientRect(); seen.add(Math.round(q.top)+','+Math.round(q.left)); if(++n<12) requestAnimationFrame(f); else res([...seen]); }; f(); }));
    if(mv.length>1) console.log('NOTE   '+n+': Activate button moved between frames '+mv.join(' | '));
    // GitHub's headless browser reports this button as never "stable" although it is still here; a real tap at its centre
    // (force skips only that wait) must still open the plan chooser, which the next checks prove.
    await p.click('#gsOverlay .gs-buy',{force:true}); await p.waitForTimeout(600);
    const r=await p.evaluate(()=>({gs:document.getElementById('gsOverlay').hidden, pick:document.getElementById('planPick').hidden, go:document.getElementById('ppGo').getAttribute('href')||''}));
    ok(r.gs && !r.pick, n+': Activate closes the window and opens the plan chooser');
    ok(/^https:\/\/buy\.stripe\.com\//.test(r.go), n+': the chooser\'s Continue goes to Stripe ('+r.go.slice(0,32)+')');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(()=>window.scrollTo(0,0)); await p.click('.hero .js-start'); await p.waitForTimeout(600);
    await p.click('#gsOverlay .gs-main .gs-go',{force:true}); await p.waitForTimeout(900);
    const s=await p.evaluate(()=>({gs:document.getElementById('gsOverlay').hidden, pick:document.getElementById('planPick').hidden, top:Math.round(document.getElementById('auto').getBoundingClientRect().top)}));
    ok(s.gs && s.pick && s.top>=0 && s.top<200, n+': "See Auto Trading" still scrolls to the Auto Trading section (top '+s.top+')');
    { await p.evaluate(()=>window.scrollTo(0,0)); await p.click('.hero .js-start'); await p.waitForTimeout(600);
      await p.mouse.move(2,2); await p.waitForTimeout(300);  // the last click leaves the cursor on a button, and :hover lightens its blue
      const q=await p.evaluate(()=>[...document.querySelectorAll('#gsOverlay .gs-card')].map(c=>{ const x=c.querySelector('.gs-buy'); if(!x) return null; const r=x.getBoundingClientRect(); return {top:Math.round(r.top), w:Math.round(r.width), h:Math.round(r.height), bg:getComputedStyle(x).backgroundColor}; }));
      ok(q.every(Boolean), n+': every card has its own button');
      ok(q[0]&&q[0].bg==='rgb(36, 80, 214)' && q[1]&&q[1].bg==='rgb(229, 50, 62)' && q[2]&&q[2].bg==='rgb(212, 175, 55)', n+': Activate is blue, Invest now red, Become an affiliate gold '+JSON.stringify(q.map(x=>x&&x.bg)));
      ok(q.every(x=>x&&Math.abs(x.w-q[0].w)<=1&&x.h===q[0].h), n+': the three buttons are the same size (owner 4 Dec) '+JSON.stringify(q.map(x=>x&&[x.w,x.h])));
      if(!phone) ok(q.every(x=>x&&x.top===q[0].top), n+': the three buttons sit on one line '+JSON.stringify(q.map(x=>x&&x.top)));
      const reqs=[]; p.on('request',r=>reqs.push(r.url())); await p.click('#gsOverlay [data-buy-aff]',{force:true}); await p.waitForTimeout(800);
      const af=await p.evaluate(()=>{ const m=document.getElementById('afModal'); return {gs:document.getElementById('gsOverlay').hidden, af:!!m&&!m.hidden&&getComputedStyle(m).display!=='none'}; });
      ok(af.gs && af.af, n+': Become an affiliate closes the window and opens the affiliate form '+JSON.stringify(af));
      await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(800); await p.click('.hero .js-start'); await p.waitForTimeout(600);
      reqs.length=0; await p.click('#gsOverlay [data-buy-invest]',{force:true}); await p.waitForTimeout(900);
      const ip=await p.evaluate(()=>{ const m=document.getElementById('investPay'), v=i=>{ const e=document.getElementById(i); return !!e&&!e.hidden; };
        return {open:!!m&&!m.hidden&&getComputedStyle(m).display!=='none', card:v('ipCard'), usdt:v('ipUsdt'), btc:v('ipBtc')}; });
      ok(ip.open&&ip.card&&ip.usdt&&ip.btc, n+': Invest now asks how to pay: card, USDT or Bitcoin '+JSON.stringify(ip));
      await p.click('#ipCard',{force:true}); await p.waitForTimeout(900);
      ok(reqs.some(u=>/^https:\/\/buy\.stripe\.com\//.test(u)), n+': Pay by card goes to the investment payment page, like the Investment section\'s Invest now'); }
    ok(!errs.length, n+': no script errors '+(errs[0]||''));
    await c.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'GET STARTED BUY OK'); process.exit(fails?1:0); })();
