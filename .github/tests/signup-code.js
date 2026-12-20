// Creating an account must finish on the page the visitor is already on (sales loop 12 Dec 2026).
// Before: the sign-up email carried only a link, so a person from a social post had to leave the site,
// find the email, tap the link and come back - and most never did (hence the three reminder emails).
// Now the same email carries the code, in the subject line as well, and the sign-up window has a code box:
// type it and the account is created without leaving the page. The link still works. The code is made by the
// login service and its length is a setting there, so the page must take it at WHATEVER length it arrives
// (owner 20 December 2026: a member in Malta was emailed 8 digits while the box took 6).
// Run: node .github/tests/signup-code.js [baseUrl]
const fs=require('fs'), path=require('path'); const R=path.join(__dirname,'../..');
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

(async()=>{
  // --- the email carries the code ---
  process.env.BREVO_API_KEY='test-key'; delete process.env.RESEND_API_KEY; delete process.env.SMTP_USER; delete process.env.SMTP_PASS;
  const sent=[]; global.fetch=async(u,o)=>{ try{ sent.push(JSON.parse(o.body)); }catch(e){ sent.push({}); } return {ok:true,status:201,text:async()=>'{}'}; };
  const admin={auth:{admin:{generateLink:async({type})=>({data:{user:{id:'u1'},properties:{action_link:'https://x/'+type,email_otp:'482913'}}})},
    resetPasswordForEmail:async()=>({data:{}}), signInWithOtp:async()=>({data:{}})}};
  const E=require(path.join(R,'api/_lib/passwordEmail.js'));
  await E.sendPasswordEmail(admin,'new@x.com',{free:true,name:'Ada'});
  const m1=sent[sent.length-1]||{};
  ok(/482913/.test(m1.subject||''), 'the sign-up email shows the code in the subject, so the phone notification already has it ('+(m1.subject||'')+')');
  const body1=(m1.htmlContent||m1.html||'');
  ok(/482913/.test(body1), 'the code is in the email itself too');
  ok(/Create my password/.test(body1), 'the one-tap button is still there for anyone who prefers it');
  ok(body1.indexOf('482913') < body1.indexOf('Create my password'), 'the code comes first, the button after it');
  sent.length=0; await E.sendPasswordEmail(admin,'paid@x.com',{});
  ok(/482913/.test((sent[sent.length-1]||{}).htmlContent||''), 'paying customers get the code in their welcome email as well');
  // an older Supabase that returns no code must not break the email
  const noOtp={auth:{admin:{generateLink:async({type})=>({data:{user:{id:'u1'},properties:{action_link:'https://x/'+type}}})},
    resetPasswordForEmail:async()=>({data:{}}), signInWithOtp:async()=>({data:{}})}};
  sent.length=0; await E.sendPasswordEmail(noOtp,'nocode@x.com',{free:true});
  const m2=sent[sent.length-1]||{};
  ok(/Create my password/.test(m2.htmlContent||'') && !/Type this code/.test(m2.htmlContent||'') && /Welcome to FTM/.test(m2.subject||''),
    'with no code from Supabase the email is the old link email, never a broken one');

  // --- the browser side ---
  const app=fs.readFileSync(path.join(R,'ftm-app.js'),'utf8'), idx=fs.readFileSync(path.join(R,'index.html'),'utf8');
  ok(/window\.FTM_signupCode\s*=/.test(app), 'ftm-app.js owns the one place that turns a sign-up code into an account');
  ok(idx.split('FTM_signupCode(').length===2, 'index.html calls it once, instead of repeating the login code anywhere');
  // A sign-up code for an email that already exists is a recovery code, and Supabase announces PASSWORD_RECOVERY for it.
  // Without a guard that announcement opens "Reset your password" on top of the welcome window.
  ok(/function fireRecovery\(kind\)\{\s*\n?\s*if\(Date\.now\(\) < codeVerifyUntil\) return;/.test(app),
    'a code typed into the page is never also handled as if an email link had been opened');
  ok(/codeVerifyUntil = Date\.now\(\) \+ 8000;/.test(app) && /settled=function\(\)\{ codeVerifyUntil/.test(app),
    'that guard lasts only while the typed code is being checked');

  const b=await pw.chromium.launch();
  for(const [name,vp,mob] of [['laptop',{width:1366,height:850},false],['phone',{width:390,height:844},true],['small phone',{width:360,height:640},true]]){
    const c=await b.newContext({viewport:vp,isMobile:mob,hasTouch:mob}); const p=await c.newPage();
    const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
    await p.goto(BASE+'/?start=tt',{waitUntil:'load'}); await p.waitForTimeout(1400);

    ok(await p.evaluate(()=>typeof window.FTM_signupCode==='function'), name+': the page can finish a sign-up on its own');
    ok(await p.evaluate(()=>{const s=document.getElementById('signupPane');return !!(s&&!s.hidden);}), name+': a visitor from a social post lands on the create-account window');

    await p.evaluate(()=>{ window.__kinds=null;
      window.FTM.auth.verifyOtp=function(email,code,kinds){ window.__kinds=kinds;
        if(code!=='482913') return Promise.reject(new Error('That code is not correct.'));
        return Promise.resolve({email:email,products:[],userId:'u1',name:'',passwordSet:false}); }; });
    await p.fill('#suEmail','ada@example.com');
    await p.click('#signupPane form.js-news button[type=submit]');
    await p.waitForTimeout(600);
    const s1=await p.evaluate(()=>{ const q=id=>document.getElementById(id);
      const t=(q('suSent').textContent||'').replace(/\s+/g,' ').trim();
      return { shown:!q('suSent').hidden, box:!!q('suCode'), focus:document.activeElement&&document.activeElement.id,
        wide:q('suCode').getBoundingClientRect().width, scroll:document.documentElement.scrollWidth>document.documentElement.clientWidth,
        btnAt:t.indexOf('Create my password'), codeAt:t.indexOf('Or type the code'), tells:t.slice(0,70) }; });
    ok(s1.shown && s1.box, name+': the sent panel and the code box are there');
    ok(!s1.scroll && s1.wide>120, name+': the code box fits the screen ('+Math.round(s1.wide)+' px, no sideways scroll)');
    /* Owner 20 December 2026: "Normally it was they put in their email, then get a button to which they click and set
       their password. Why this pass code of a thing?" The email carries both, so the page leads with the button and
       keeps the code as the second way - and it never opens the keyboard on the code box, which pushed people to it. */
    ok(s1.btnAt>-1 && s1.codeAt>s1.btnAt, name+': the panel names the email button first and the code after it');
    ok(s1.focus!=='suCode', name+': the keyboard is not forced into the code box ('+(s1.focus||'nothing focused')+')');
    ok(/Check your email/.test(s1.tells), name+': it tells the person to check their email ('+s1.tells+')');

    await p.fill('#suCode','123456'); await p.waitForTimeout(1200);
    const bad=await p.evaluate(()=>{ const e=document.getElementById('suCodeErr');
      return { msg:e.hidden?'':e.textContent, resend:!document.getElementById('suResend').hidden,
        still:!document.getElementById('suSent').hidden }; });
    ok(/not correct/i.test(bad.msg) && bad.resend && bad.still, name+': a wrong code says so and offers a new one ('+bad.msg+')');

    await p.fill('#suCode',''); await p.fill('#suCode','482913'); await p.waitForTimeout(1400);
    const good=await p.evaluate(()=>({ kinds:window.__kinds, pw:!document.getElementById('pwModal').hidden,
      title:(document.getElementById('pwTitle')||{}).textContent, closed:document.getElementById('authOverlay').hidden }));
    ok(good.kinds && good.kinds[0]==='invite' && good.kinds.indexOf('recovery')===1, name+': a sign-up code is checked as a sign-up first ('+(good.kinds||[]).join(',')+')');
    ok(good.pw && /create your password/i.test(good.title||'') && good.closed, name+': six digits and the person is choosing their password, still on the same page');

    // the window reopens clean next time
    await p.evaluate(()=>{ document.getElementById('pwModal').hidden=true; window.FTM_openSignup(); });
    const fresh=await p.evaluate(()=>({ form:!document.querySelector('#signupPane form.js-news').hidden,
      sent:document.getElementById('suSent').hidden, code:document.getElementById('suCode').value,
      err:document.getElementById('suCodeErr').hidden }));
    ok(fresh.form && fresh.sent && fresh.code==='' && fresh.err, name+': opening it again starts clean, with no old code left behind');
    // Owner 20 December 2026: the code arrives at whatever length the login service is set to.
    await p.evaluate(()=>{ window.__got=null;
      window.FTM.auth.verifyOtp=function(email,code){ window.__got=code;
        if(code!=='48291374') return Promise.reject(new Error('That code is not correct.'));
        return Promise.resolve({email:email,products:[],userId:'u1',name:'',passwordSet:false}); }; });
    await p.fill('#suEmail','ada@example.com');
    await p.click('#signupPane form.js-news button[type=submit]');
    await p.waitForTimeout(700);
    const lim=await p.evaluate(()=>document.getElementById('suCode').getAttribute('maxlength'));
    ok(+lim>=8, name+': the code box takes a code longer than six digits (maxlength '+lim+')');
    await p.fill('#suCode','48291374'); await p.waitForTimeout(1400);
    const long=await p.evaluate(()=>({ got:window.__got, pw:!document.getElementById('pwModal').hidden,
      err:(document.getElementById('suCodeErr')||{}).textContent||'' }));
    ok(long.got==='48291374', name+': every digit of an 8-digit code is sent, not the first six ('+long.got+')');
    ok(long.pw, name+': a code of another length creates the account just the same ('+long.err+')');
    { const html=fs.readFileSync(path.join(R,'index.html'),'utf8'), app=fs.readFileSync(path.join(R,'ftm-app.js'),'utf8');
      ok(!/6-digit/i.test(html), name+': no line on the page promises a number of digits for the code FTM emails');
      ok(!/6-digit/i.test(app), name+': and neither does the client area');
      ok(/\\d\{4,10\}/.test(html)&&/\\d\{4,10\}/.test(app), name+': both check the code as a code, not as six digits'); }
    /* Owner 20 December 2026, Nigerian customers: "after putting in their email, they don't receive any code while it's
       requesting them to put in code". A send that FTM could not make must never end in the code box with nothing said:
       the person is told, in their own language, and can try again. */
    await p.evaluate(()=>{ const m=document.getElementById('pwModal'); if(m) m.hidden=true; window.FTM_openSignup(); });
    await p.waitForTimeout(200);
    await p.unroute('**/api/v1/**').catch(()=>{});
    await p.route('**/api/v1/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
    await p.route('**/api/v1/auth-email',r=>r.fulfill({status:429,contentType:'application/json',body:'{"ok":false,"error":"TOO_MANY"}'}));
    await p.fill('#suEmail','busy@example.com');
    await p.click('#signupPane form.js-news button[type=submit]');
    await p.waitForTimeout(1200);
    const rl=await p.evaluate(()=>{ const m=document.querySelector('#signupPane form.js-news .su-msg');
      return { msg:m&&!m.hidden?(m.textContent||'').trim():'', bad:!!(m&&/bad/.test(m.className)),
        sent:!document.getElementById('suSent').hidden,
        btn:!document.querySelector('#signupPane form.js-news button[type=submit]').disabled }; });
    ok(rl.msg && rl.bad && !rl.sent, name+': a refused send says so and never asks for a code ('+rl.msg.slice(0,60)+')');
    ok(rl.btn, name+': and the person can try again straight away');
    ok(!errs.length, name+': no script errors '+(errs[0]||''));
    await c.close();
  }
  await b.close();
  console.log(fails?'FAILED: '+fails:'SIGNUP CODE OK'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
