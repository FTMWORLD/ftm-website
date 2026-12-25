// Sign-up window on phones (sales loop 6 Dec 2026): people from social posts land straight in "Create your account"
// (?start=ig, tg, li...). Laptops show the proof panel beside the form; phones hid it, so the first screen was a bare
// email form. Phones now show a compact proof card above the title (the trust engine headline figure and "Your money
// stays with your broker"), the same figure as the laptop panel. The card, the close button and the Create button stay
// on the first screen of a 360x640 phone, nothing runs off the screen, and laptops keep the side panel only.
// 10 Dec 2026: this test only ever measured English and German, and eleven other languages had the red Create button
// at or below the fold of a 360 px phone without anyone noticing. Every language the site ships is measured now.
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
      ok(r.proof&&r.title&&r.proof.b<=r.title.t,n+'the card sits above the title');
      ok(r.big===r.side&&/^\+[\d.,\u202f\u00a0 ]+%$/.test(r.big||''),n+'the card shows the same headline figure as the laptop panel ('+r.big+' / '+r.side+')');
      ok(r.safe.length>10,n+'the card says where the money stays');
      ok(r.kids.every(k=>k[0]>=0&&k[1]<=r.iw),n+'nothing in the card runs off the screen');
      ok(r.close&&r.close.t>=0,n+'the close button is on the screen');
      ok(r.proof&&r.proof.t>=0,n+'the card is not cut off at the top');
      ok(r.btn&&r.btn.b<=r.ih,n+'the Create button is on the first screen ('+(r.btn&&Math.round(r.btn.b))+' of '+r.ih+')');
      // A hover lift on a touch screen makes a button move out from under a resting finger, un-hover, drop back and
      // hover again, for ever. It cost a red CI run on 10 Dec 2026 and it flickers for a real person too.
      const bb=await p.evaluate(()=>{ const e=document.querySelector('#signupPane button[type=submit]'); const q=e.getBoundingClientRect();
        return {x:q.left+q.width/2,y:q.top+q.height/2,t:Math.round(q.top*100)/100,l:Math.round(q.left*100)/100}; });
      await p.mouse.move(bb.x,bb.y); await p.waitForTimeout(350);
      const bb2=await p.evaluate(()=>{ const e=document.querySelector('#signupPane button[type=submit]'); const q=e.getBoundingClientRect();
        return {t:Math.round(q.top*100)/100,l:Math.round(q.left*100)/100,tr:getComputedStyle(e).transform}; });
      ok(bb.t===bb2.t&&bb.l===bb2.l&&bb2.tr==='none',n+'the Create button stays still under a finger (no hover lift on a touch screen, transform '+bb2.tr+')');
    }
    ok(r.sw<=r.iw,n+'no sideways scroll');
    await c.close(); }
  // Every language, on the smallest phone we design for: the Create button has to be reachable without scrolling,
  // whatever the translation does to the height of the title, the sub-line and the agreement note.
  const fs=require('fs');
  const codes=fs.readdirSync(__dirname+'/../../i18n').filter(f=>/^[a-z]{2}(-[a-z]{2})?\.json$/.test(f)).map(f=>f.replace('.json',''));
  const worst=[];
  for(const lang of codes){
    const c=await b.newContext({viewport:{width:360,height:640},isMobile:true,hasTouch:true});
    await c.addInitScript(()=>{ try{ localStorage.setItem('ftm-sound','off'); }catch(e){} });
    const p=await c.newPage();
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
    await p.goto(BASE+'/?start=ig&lang='+lang,{waitUntil:'load'}); await p.waitForTimeout(1200);
    const r=await p.evaluate(()=>{ const q=s=>{ const e=document.querySelector(s); if(!e||!e.offsetParent) return null; const x=e.getBoundingClientRect(); return {t:Math.round(x.top),b:Math.round(x.bottom)}; };
      return {btn:q('#signupPane button[type=submit]'), proof:q('.su-proof'), sw:document.documentElement.scrollWidth, iw:innerWidth, ih:innerHeight}; });
    const bad=!r.btn||r.btn.b>r.ih||!r.proof||r.proof.t<0||r.sw>r.iw;
    if(bad) worst.push(lang+' (button ends at '+(r.btn?r.btn.b:'hidden')+' of '+r.ih+', page width '+r.sw+')');
    await c.close(); }
  ok(!worst.length,codes.length+' languages: the Create button and the proof card are on the first screen of a 360x640 phone '+(worst.length?'- NOT in '+worst.join(', '):''));
  await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0); })();
