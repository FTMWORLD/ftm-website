/* Most people who meet FTM arrive on a social link (?start=tt, ?start=ig...) and the create-account window
   that opens over the homepage IS their landing page. Until 11 Dec 2026 that window was opened by a script
   at the very end of index.html plus a 900 ms timer, so on a cheap phone on a slow network it appeared after
   about 25 seconds and almost everyone had left. The opener now lives with the window's own markup, and the
   source is recorded in the head so a visitor who leaves early is still counted.
   Run: node .github/tests/social-landing.js http://localhost:8765 */
const fs=require('fs'), path=require('path');
let pw; try{ pw=require('playwright'); }catch(e){ pw=require('/opt/node-tools/node_modules/playwright'); }
const BASE=process.argv[2]||'http://localhost:8765', R=path.join(__dirname,'..','..');
let bad=0; const ok=(c,m)=>{ console.log((c?'OK    ':'BROKEN')+' '+m); if(!c) bad++; };

const src=fs.readFileSync(path.join(R,'index.html'),'utf8');
{
  const def=src.indexOf('FTM_openSignup=function'), hand=src.indexOf("querySelectorAll('.js-signup')"),
        start=src.indexOf('window.FTM_START=');
  ok(def>0, 'the create-account window has one opener, FTM_openSignup');
  ok(def<src.length*0.7, 'that opener is in place before 70% of the page has arrived ('+Math.round(def/src.length*100)+'%)');
  ok(hand>def, 'the Create your account buttons use that same opener, they do not carry their own copy');
  ok(/js-signup[\s\S]{0,200}?FTM_openSignup\(\)/.test(src), 'the button handler only calls it');
  ok(start>0 && start<src.length*0.05, 'the social source is recorded in the head, before the page is drawn ('+Math.round(start/src.length*100)+'%)');
  ok(!/setTimeout\(function\(\)\{ if\(F\.session&&F\.session\.email\) return;[^]{0,120}\},900\)/.test(src), 'no blind 900 ms wait before the window opens');
}

(async()=>{
  const b=await pw.chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{args:['--no-sandbox']});
  for(const [nm,dev] of [['laptop',{viewport:{width:1440,height:900}}],['phone',pw.devices['iPhone 13']],['small',{viewport:{width:360,height:640},isMobile:true,hasTouch:true}]]){
    const c=await b.newContext(dev), p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
    const st=()=>p.evaluate(()=>{ const ao=document.getElementById('authOverlay'), sp=document.getElementById('signupPane'),
      lp=document.querySelector('#authOverlay .auth-form:not(#signupPane)');
      return {open:!!ao&&!ao.hidden, signup:!!sp&&!sp.hidden, login:!!lp&&!lp.hidden, body:document.body.style.overflow,
        focus:(document.activeElement||{}).id||'', src:(()=>{try{return localStorage.getItem('ftm_src')}catch(e){return null}})(), q:location.search}; });

    // a person arriving from TikTok
    await p.goto(BASE+'/?start=tt'); await p.waitForTimeout(1800);
    let s=await st();
    ok(s.open&&s.signup&&!s.login, nm+': a social link opens the create-account window '+JSON.stringify({open:s.open,signup:s.signup}));
    ok(s.focus==='suEmail', nm+': the email box is ready to type in ('+s.focus+')');
    ok(/"s":"tt"/.test(s.src||''), nm+': where they came from is recorded ('+s.src+')');
    ok(!/start=/.test(s.q), nm+': the link is tidied out of the address ("'+s.q+'")');

    // the window itself still behaves
    await p.evaluate(()=>document.getElementById('signupToLogin').click()); await p.waitForTimeout(220);
    s=await st(); ok(s.open&&!s.signup&&s.login, nm+': "Log in" switches to the log in side');
    await p.evaluate(()=>document.getElementById('authToSignup').click()); await p.waitForTimeout(220);
    s=await st(); ok(s.open&&s.signup&&!s.login, nm+': "Create your account" switches back');
    await p.evaluate(()=>{ const x=document.querySelector('#authOverlay .auth-x,#authOverlay [data-close]'); if(x) x.click(); else document.getElementById('authOverlay').click(); });
    await p.waitForTimeout(260); ok(!(await st()).open, nm+': it closes again');
    await p.evaluate(()=>document.querySelector('.js-signup').click()); await p.waitForTimeout(260);
    s=await st(); ok(s.open&&s.signup&&s.body==='hidden', nm+': the Create your account button opens it from the page itself');

    // a member who is already signed in must never have it thrown at them
    await p.evaluate(()=>{ try{ localStorage.removeItem('ftm_src'); }catch(e){} });
    await c.addInitScript(()=>{ window.FTM=window.FTM||{};
      const me={email:'a@b.com',products:['auto'],name:'A'};
      Object.defineProperty(window.FTM,'session',{get:()=>me,set:()=>{},configurable:false}); });
    await p.goto(BASE+'/?start=ig'); await p.waitForTimeout(2600);
    s=await st(); ok(!s.signup, nm+': a member who is already signed in is never shown "Create your account" '+JSON.stringify({signup:s.signup,login:s.login}));
    ok(/"s":"ig"/.test(s.src||''), nm+': their source is still recorded');

    // someone with a sign-in trace but no live session: the window may open, but never mid-page -
    // that wait is what stops it being thrown at a member while their session is still being restored
    const c2=await b.newContext(dev), p2=await c2.newPage(); await p2.route(/(binance|coinbase|gold-api)/,r=>r.abort());
    await p2.goto(BASE+'/'); await p2.evaluate(()=>{ try{ localStorage.setItem('sb-test-auth-token','{"x":1}'); }catch(e){} });
    await p2.addInitScript(()=>{ window.__t0=Date.now(); window.__log=[];
      const d=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'hidden');
      Object.defineProperty(HTMLElement.prototype,'hidden',{get:d.get,set:function(v){
        if(this.id==='authOverlay'&&v===false&&!window.__op) window.__op=Date.now()-window.__t0; d.set.call(this,v); }});
      window.addEventListener('load',()=>{ window.__ld=Date.now()-window.__t0; }); });
    await p2.goto(BASE+'/?start=ig'); await p2.waitForTimeout(2600);
    const tm=await p2.evaluate(()=>({op:window.__op||null, ld:window.__ld||null}));
    ok(tm.op!=null && tm.ld!=null && tm.op>=tm.ld, nm+': with a sign-in trace it waits for the page before opening (opened '+tm.op+'ms, page ready '+tm.ld+'ms)');
    await c2.close();
    ok(!errs.length, nm+': no script errors '+(errs[0]||''));
    await c.close();
  }
  await b.close();
  console.log(bad?('FAILED: '+bad):'SOCIAL LANDING OK'); process.exit(bad?1:0);
})();
