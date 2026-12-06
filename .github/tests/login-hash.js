// Log in links that open the window straight away (/#login, used by the Log in link on terms.html and privacy.html):
// the window must open without a script error and work like the Log in button: close button, Escape, and the email
// step sends the code and shows the code field (6 Dec 2026: opening from /#login threw "Cannot set properties of
// undefined", which stopped the rest of the log in set-up, so Continue reloaded the page and the close button did nothing).
// Run: node .github/tests/login-hash.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const [name,opt] of [['phone',{viewport:{width:390,height:800},isMobile:true,hasTouch:true}],['laptop',{viewport:{width:1366,height:800}}]]){
    const c=await b.newContext(opt);
    await c.addInitScript(()=>{ try{ localStorage.setItem('ftm_nudge','1'); localStorage.setItem('ftm_nudge_c','9'); localStorage.setItem('ftm-sound','off'); }catch(e){} });
    const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
    await p.goto(BASE+'/#login',{waitUntil:'load'}); await p.waitForTimeout(900);
    const live=await p.evaluate(()=>!!(window.FTM&&FTM.auth&&FTM.auth.ready()));
    ok(live,name+': log in library ready (the window runs in its real mode)');
    ok(!errs.length,name+': no script error when opened from /#login '+JSON.stringify(errs));
    const st=await p.evaluate(()=>({open:!document.getElementById('authOverlay').hidden, hash:location.hash}));
    ok(st.open,name+': the log in window is open');
    ok(st.hash==='',name+': the #login is removed from the address');
    await p.click('#authClose'); await p.waitForTimeout(250);
    ok(await p.evaluate(()=>document.getElementById('authOverlay').hidden),name+': the close button closes the window');
    await p.goto('about:blank'); await p.goto(BASE+'/#login',{waitUntil:'load'}); await p.waitForTimeout(900);
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    ok(await p.evaluate(()=>document.getElementById('authOverlay').hidden),name+': Escape closes the window');
    await p.goto('about:blank'); await p.goto(BASE+'/#login',{waitUntil:'load'}); await p.waitForTimeout(900);
    await p.evaluate(()=>{ window.__sent=[]; FTM.auth.sendOtp=function(m){ window.__sent.push(m); return Promise.resolve(); }; window.__same=1; });
    await p.fill('#authEmail','person@example.com'); await p.click('#authSubmit'); await p.waitForTimeout(500);
    const r=await p.evaluate(()=>({same:window.__same===1, sent:window.__sent||[], code:!document.getElementById('authOtpRow').hidden}));
    ok(r.same,name+': Continue does not reload the page');
    ok(r.sent.length===1&&r.sent[0]==='person@example.com',name+': Continue sends the code to the email');
    ok(r.code,name+': the code field shows after Continue');
    ok(!errs.length,name+': no script error in the whole flow '+JSON.stringify(errs));
    await c.close(); }
  await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0); })();
