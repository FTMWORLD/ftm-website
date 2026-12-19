// "Open account" opens "How would you like to join?". Owner 16 December 2026: a card's own button no longer shows a price
// first - it leads the person INTO the client area. Activate FTM MACHINE and Invest now open the log-in window (and
// remember what was chosen, so the client area lands on it); Become an affiliate still opens the affiliate form.
// The express buttons on the page itself (Activate FTM MACHINE in the sections, Invest now in the Investment section)
// still go straight to payment. The buttons stay the same size, colour and line as before.
// Run: node .github/tests/get-started-buy.js [baseUrl]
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
    await p.evaluate(()=>document.querySelector('.nav-right .js-start').click()); await p.waitForTimeout(700);
    const a=await p.evaluate(()=>{ const ov=document.getElementById('gsOverlay'), btn=ov.querySelector('.gs-main .gs-buy'), x=document.getElementById('gsClose');
      if(!btn) return null; const r=btn.getBoundingClientRect(), xr=x.getBoundingClientRect();
      return {open:!ov.hidden, top:r.top, bottom:r.bottom, text:btn.textContent.trim(), xTop:xr.top, scroll:ov.scrollTop, vh:innerHeight}; });
    if(!a){ ok(false,n+': Auto Trading card has an Activate button'); await c.close(); continue; }
    ok(a.open, n+': Open account opens the "How would you like to join?" window');
    ok(a.scroll===0 && a.xTop>=0, n+': the window opens at its top, close button visible (scroll '+a.scroll+', close at '+Math.round(a.xTop)+')');
    if(phone) ok(a.bottom<=a.vh, n+': Activate button is on the first screen ('+Math.round(a.bottom)+' of '+a.vh+')');
    ok(lang==='en'?a.text==='Activate FTM MACHINE':(a.text!=='Activate FTM MACHINE'&&/FTM MACHINE/.test(a.text)), n+': button text in the reader\'s language ('+a.text+')');
    // the card's Activate leads into the client area: log in first, and the client area remembers what was chosen
    await p.evaluate(()=>{ try{ sessionStorage.removeItem('ftm_open'); }catch(e){} });
    await p.click('#gsOverlay .gs-buy',{force:true}); await p.waitForTimeout(700);
    const r=await p.evaluate(()=>{ const au=document.getElementById('authOverlay'); let wish=null; try{ wish=sessionStorage.getItem('ftm_open'); }catch(e){}
      return {gs:document.getElementById('gsOverlay').hidden, pick:document.getElementById('planPick').hidden, auth:!!au&&!au.hidden, wish}; });
    ok(r.gs && r.auth, n+': Activate closes the window and opens the log-in window '+JSON.stringify(r));
    ok(r.pick, n+': Activate does not ask for money first (no plan chooser)');
    ok(r.wish==='auto', n+': the client area will open on FTM MACHINE (remembered "'+r.wish+'")');
    await p.evaluate(()=>{ const x=document.getElementById('authClose'); if(x) x.click(); }); await p.waitForTimeout(300);
    // the express button on the page itself still goes straight to the plan chooser and Stripe
    await p.evaluate(()=>{ const t=document.querySelector('.mx-go.js-activate')||document.querySelector('.pv-btns .js-activate')||document.querySelector('.js-activate'); t.click(); }); await p.waitForTimeout(700);
    const ex=await p.evaluate(()=>({pick:document.getElementById('planPick').hidden, go:document.getElementById('ppGo').getAttribute('href')||''}));
    ok(!ex.pick, n+': Activate FTM MACHINE on the page itself still opens the plan chooser');
    ok(/^https:\/\/buy\.stripe\.com\//.test(ex.go), n+': the chooser\'s Continue goes to Stripe ('+ex.go.slice(0,32)+')');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(()=>window.scrollTo(0,0)); await p.evaluate(()=>document.querySelector('.nav-right .js-start').click()); await p.waitForTimeout(600);
    await p.click('#gsOverlay .gs-main .gs-go',{force:true}); await p.waitForTimeout(900);
    const s=await p.evaluate(()=>({gs:document.getElementById('gsOverlay').hidden, pick:document.getElementById('planPick').hidden, top:Math.round(document.getElementById('auto').getBoundingClientRect().top)}));
    ok(s.gs && s.pick && s.top>=0 && s.top<200, n+': "See Auto Trading" still scrolls to the Auto Trading section (top '+s.top+')');
    { await p.evaluate(()=>window.scrollTo(0,0)); await p.evaluate(()=>document.querySelector('.nav-right .js-start').click()); await p.waitForTimeout(600);
      await p.mouse.move(2,2); await p.waitForTimeout(300);  // the last click leaves the cursor on a button, and :hover lightens its blue
      const q=await p.evaluate(()=>[...document.querySelectorAll('#gsOverlay .gs-card')].map(c=>{ const x=c.querySelector('.gs-buy'); if(!x) return null; const r=x.getBoundingClientRect(); return {top:Math.round(r.top), w:Math.round(r.width), h:Math.round(r.height), bg:getComputedStyle(x).backgroundColor}; }));
      ok(q.every(Boolean), n+': every card has its own button');
      ok(q[0]&&q[0].bg==='rgb(36, 80, 214)' && q[1]&&q[1].bg==='rgb(229, 50, 62)' && q[2]&&q[2].bg==='rgb(212, 175, 55)', n+': Activate is blue, Invest now red, Become an affiliate gold '+JSON.stringify(q.map(x=>x&&x.bg)));
      ok(q.every(x=>x&&Math.abs(x.w-q[0].w)<=1&&x.h===q[0].h), n+': the three buttons are the same size (owner 4 Dec) '+JSON.stringify(q.map(x=>x&&[x.w,x.h])));
      if(!phone) ok(q.every(x=>x&&x.top===q[0].top), n+': the three buttons sit on one line '+JSON.stringify(q.map(x=>x&&x.top)));
      await p.click('#gsOverlay [data-buy-aff]',{force:true}); await p.waitForTimeout(800);
      const af=await p.evaluate(()=>{ const m=document.getElementById('afModal'); return {gs:document.getElementById('gsOverlay').hidden, af:!!m&&!m.hidden&&getComputedStyle(m).display!=='none'}; });
      ok(af.gs && af.af, n+': Become an affiliate closes the window and opens the affiliate form '+JSON.stringify(af));
      await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(800); await p.evaluate(()=>document.querySelector('.nav-right .js-start').click()); await p.waitForTimeout(600);
      await p.evaluate(()=>{ try{ sessionStorage.removeItem('ftm_open'); }catch(e){} });
      await p.click('#gsOverlay [data-buy-invest]',{force:true}); await p.waitForTimeout(900);
      const iv=await p.evaluate(()=>{ const au=document.getElementById('authOverlay'), m=document.getElementById('investPay'); let wish=null; try{ wish=sessionStorage.getItem('ftm_open'); }catch(e){}
        return {auth:!!au&&!au.hidden, pay:!!m&&!m.hidden&&getComputedStyle(m).display!=='none', wish}; });
      ok(iv.auth && !iv.pay, n+': Invest now in the window opens the log-in window, not a payment page '+JSON.stringify(iv));
      ok(iv.wish==='invest', n+': the client area will open on Investment (remembered "'+iv.wish+'")');
      await p.evaluate(()=>{ const x=document.getElementById('authClose'); if(x) x.click(); }); await p.waitForTimeout(300);
      const reqs=[]; p.on('request',r=>reqs.push(r.url()));
      await p.evaluate(()=>{ document.querySelector('#invest .js-invest, .js-invest').click(); }); await p.waitForTimeout(900);
      const ip=await p.evaluate(()=>{ const m=document.getElementById('investPay'), v=i=>{ const e=document.getElementById(i); return !!e&&!e.hidden; };
        return {open:!!m&&!m.hidden&&getComputedStyle(m).display!=='none', card:v('ipCard'), usdt:v('ipUsdt'), btc:v('ipBtc')}; });
      ok(ip.open&&ip.card&&ip.usdt&&ip.btc, n+': Invest now on the page itself still asks how to pay: card, USDT or Bitcoin '+JSON.stringify(ip));
      await p.click('#ipCard',{force:true}); await p.waitForTimeout(900);
      ok(reqs.some(u=>/^https:\/\/buy\.stripe\.com\//.test(u)), n+': Pay by card goes to the investment payment page'); }
    ok(!errs.length, n+': no script errors '+(errs[0]||''));
    await c.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'GET STARTED BUY OK'); process.exit(fails?1:0); })();
