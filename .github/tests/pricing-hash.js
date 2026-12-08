// Links to /#pricing (the trust engine's "Start auto trading" buttons, the renewal email's "Renew now", the
// welcome emails' "See the plans") must open the plan chooser at once, as every #pricing link on the homepage
// does. Until 8 Dec 2026 they only scrolled to the middle of the homepage and the person had to find Activate.
// A refresh keeps the owner's rule: the page starts at the top and nothing opens by itself.
// Run: node .github/tests/pricing-hash.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const [name,opt] of [['phone 360',{viewport:{width:360,height:640},isMobile:true,hasTouch:true}],['laptop',{viewport:{width:1366,height:800}}]]){
    const c=await b.newContext(opt);
    await c.addInitScript(()=>{ try{ localStorage.setItem('ftm_nudge','1'); localStorage.setItem('ftm_nudge_c','9'); localStorage.setItem('ftm-sound','off'); }catch(e){} });
    const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
    await p.goto(BASE+'/performance.html',{waitUntil:'load'}); await p.waitForTimeout(500);
    const n=await p.$$eval('a[href="/#pricing"]',l=>l.length);
    ok(n>0,name+': the trust engine has links to /#pricing ('+n+')');
    await Promise.all([p.waitForNavigation({waitUntil:'load'}),p.evaluate(()=>document.querySelector('a[href="/#pricing"]').click())]);
    await p.waitForTimeout(1200);
    const st=await p.evaluate(()=>{ const ov=document.getElementById('planPick'), go=document.getElementById('ppGo'), r=go&&go.getBoundingClientRect();
      return {open:ov&&!ov.hidden, tiles:document.querySelectorAll('#ppPills .pp-pill').length, href:go&&go.getAttribute('href')||'', goVisible:!!r&&r.bottom<=innerHeight&&r.top>=0}; });
    ok(st.open,name+': arriving from "Start auto trading" opens the plan chooser');
    ok(st.tiles===4,name+': the chooser shows the 4 plans');
    ok(/buy\.stripe\.com/.test(st.href),name+': Continue goes to Stripe');
    ok(st.goVisible,name+': Continue is on the first screen');
    if(st.open){ await p.click('#planPick .pp-x'); await p.waitForTimeout(250); }
    ok(await p.evaluate(()=>document.getElementById('planPick').hidden),name+': the close button closes it');
    const y=await p.evaluate(()=>{ const s=document.getElementById('pricing').getBoundingClientRect(); return Math.abs(s.top)<innerHeight; });
    ok(y,name+': behind it the page is at the subscription section');
    await p.reload({waitUntil:'load'}); await p.waitForTimeout(1000);
    const rl=await p.evaluate(()=>({open:!document.getElementById('planPick').hidden, y:scrollY}));
    ok(!rl.open&&rl.y<5,name+': a refresh starts at the top with nothing open '+JSON.stringify(rl));
    ok(!errs.length,name+': no script error '+JSON.stringify(errs));
    await c.close(); }
  await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0); })();
