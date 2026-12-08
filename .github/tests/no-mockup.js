// The log in window must never tell a visitor that FTM is a design mock-up (8 Dec 2026: the window carried a yellow
// "Preview only. This is a design mock-up, not a real account system" note with three demo email addresses; it was
// hidden only once the log in library had loaded and reported ready, so a slow or failed load showed it to a real
// customer on the one screen where they type their password). Checked twice: with the library, and with it blocked.
// Run: node .github/tests/no-mockup.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const BAD=/mock-?up|preview only|preview password|not a real account|sam@example\.com|investor@example\.com/i;
(async()=>{ const b=await pw.chromium.launch();
  for(const [name,opt] of [['phone',{viewport:{width:390,height:800},isMobile:true,hasTouch:true}],['laptop',{viewport:{width:1366,height:800}}]]){
    for(const blocked of [false,true]){
      const c=await b.newContext(opt);
      await c.addInitScript(()=>{ try{ localStorage.setItem('ftm_nudge','1'); localStorage.setItem('ftm_nudge_c','9'); localStorage.setItem('ftm-sound','off'); }catch(e){} });
      const p=await c.newPage(); const errs=[];
      p.on('pageerror',e=>errs.push(String(e).slice(0,120)));
      if(blocked) await p.route('**/vendor/supabase*', r=>r.abort());
      const L=name+(blocked?' (log in library blocked)':'')+': ';
      await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(1200);
      await p.evaluate(()=>{ const a=document.querySelector('.js-login')||document.querySelector('[href="#login"]'); if(a) a.click(); else location.hash='#login'; });
      await p.waitForTimeout(1500);
      const s=await p.evaluate(()=>{ const o=document.getElementById('authOverlay');
        const seen=[...document.querySelectorAll('#authOverlay *')].filter(e=>e.offsetParent||e===document.body).map(e=>e.textContent||'').join(' ');
        return { open:!!(o&&!o.hidden), seen:seen.replace(/\s+/g,' '),
                 email:!!document.querySelector('#authEmail'),
                 submit:!!document.querySelector('#authForm button[type=submit],#authForm .btn') }; });
      ok(s.open, L+'the log in window opens');
      ok(!BAD.test(s.seen), L+'it says nothing about a mock-up, a preview or demo logins');
      ok(s.email&&s.submit, L+'the email field and the button are there');
      ok(!errs.length, L+'no script errors ('+errs.join(' | ')+')');
      await c.close();
    }
  }
  await b.close(); console.log(fails?'FAILED: '+fails:'NO MOCKUP OK'); process.exit(fails?1:0);
})();
