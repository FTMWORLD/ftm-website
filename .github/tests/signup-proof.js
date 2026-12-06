// Sign-up window on phones (sales loop 6 Dec 2026): people from social posts land straight in "Create a free account"
// (?start=ig, tg, li...). Laptops show the proof panel beside the form; phones hid it, so the first screen was a bare
// email form. Phones now show a compact proof card above the title (the trust engine headline figure and "Your money
// stays with your broker"), the same figure as the laptop panel. The card, the close button and the Create button stay
// on the first screen of a 360x640 phone, nothing runs off the screen, and laptops keep the side panel only.
// Run: node .github/tests/signup-proof.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  const sizes=[['360x640',{viewport:{width:360,height:640},isMobile:true,hasTouch:true}],['390x844',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}],['laptop',{viewport:{width:1366,height:800}}]];
  for(const [name,opt] of sizes) for(const lang of ['en','de']){
    const c=await b.newContext(opt);
    await c.addInitScript(()=>{ try{ localStorage.setItem('ftm-sound','off'); }catch(e){} });
    const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
    await p.goto(BASE+'/?start=ig'+(lang==='en'?'':'&lang='+lang),{waitUntil:'load'}); await p.waitForTimeout(1500);
    const r=await p.evaluate(()=>{ const box=s=>{ const e=document.querySelector(s); if(!e||!e.offsetParent) return null; const q=e.getBoundingClientRect(); return {t:q.top,b:q.bottom,l:q.left,r:q.right}; };
      const big=document.querySelector('.su-proof-big'), side=document.querySelector('.auth-media .am-big');
      return {pane:!document.getElementById('signupPane').hidden, proof:box('.su-proof'), media:box('.auth-media'), btn:box('#signupPane button[type=submit]'), close:box('#authClose'), title:box('#signupPane h2'),
        big:big&&big.textContent.trim(), side:side&&side.textContent.trim(), safe:(document.querySelector('.su-proof-safe span')||{}).textContent||'',
        kids:[...document.querySelectorAll('.su-proof *')].filter(e=>e.offsetParent).map(e=>{ const q=e.getBoundingClientRect(); return [q.left,q.right]; }),
        iw:innerWidth, ih:innerHeight, sw:document.documentElement.scrollWidth}; });
    const n=name+' '+lang+': ';
    ok(r.pane,n+'the sign-up window opens from a social link');
    ok(!errs.length,n+'no script error '+JSON.stringify(errs));
    if(name==='laptop'){
      ok(!r.proof,n+'the phone proof card is hidden (the side panel shows the proof)');
      ok(!!r.media,n+'the side panel with the figure is shown');
    } else {
      ok(!!r.proof,n+'the proof card is shown above the title');
      ok(r.proof&&r.title&&r.proof.b<=r.title.t,n+'the card sits above "Create a free account"');
      ok(r.big===r.side&&/^\+[\d,]+%$/.test(r.big||''),n+'the card shows the same headline figure as the laptop panel ('+r.big+' / '+r.side+')');
      ok(r.safe.length>10,n+'the card says where the money stays');
      ok(r.kids.every(k=>k[0]>=0&&k[1]<=r.iw),n+'nothing in the card runs off the screen');
      ok(r.close&&r.close.t>=0,n+'the close button is on the screen');
      ok(r.proof&&r.proof.t>=0,n+'the card is not cut off at the top');
      ok(r.btn&&r.btn.b<=r.ih,n+'the Create button is on the first screen ('+(r.btn&&Math.round(r.btn.b))+' of '+r.ih+')');
    }
    ok(r.sw<=r.iw,n+'no sideways scroll');
    await c.close(); }
  await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0); })();
