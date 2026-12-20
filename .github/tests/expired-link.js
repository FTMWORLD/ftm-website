// A login or password link that has expired or was already used must never drop the person on a silent homepage.
// Every FTM account email comes back to the site with the person's address (&e=), so the window opens with it filled in.
// Run: node .github/tests/expired-link.js (site on :8765)
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const path=require('path');
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const ERR='#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired';
const CASES=[
  ['the one-tap login link','/?login=1&e=kenny%40example.com'+ERR,'kenny@example.com',/code/i],
  ['the password reset link','/?e=gospel%40example.com'+ERR,'gospel@example.com',/code/i],
  ['an older link with no address','/'+ERR,'',/code/i],
  ['the create-password link','/?setpw=1&free=1&e=ada%40example.com'+ERR,'ada@example.com',/Create my password|code/i]
];
(async()=>{
  const b=await pw.chromium.launch();
  for(const vp of [{width:390,height:844},{width:1280,height:900}]){
    for(const [what,url,mail,want] of CASES){
      const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
      await p.route('**/api/v1/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
      await p.goto(BASE+url); await p.waitForTimeout(1200);
      await p.evaluate(()=>{ if(window.FTM&&FTM.auth) FTM.auth.ready=()=>true; });
      await p.waitForTimeout(1500);
      const v=await p.evaluate(()=>{ const o=document.getElementById('authOverlay'), s=document.getElementById('authSub'), e=document.getElementById('authEmail'), pr=document.getElementById('authPassRow');
        return {open:!!(o&&!o.hidden), sub:s?s.textContent.trim():'', mail:e?e.value:'', pass:!!(pr&&!pr.hidden&&getComputedStyle(pr).display!=='none') }; });
      const tag='['+vp.width+'px] '+what;
      ok(v.open,tag+': the log in window opens instead of a silent homepage');
      ok(/expired|already used/i.test(v.sub),tag+': it says what happened — "'+v.sub.slice(0,80)+'"');
      ok(want.test(v.sub),tag+': it says how to get back in');
      if(mail) ok(v.mail===mail,tag+': the email from the link is filled in ('+v.mail+')');
      if(/setpw/.test(url)) ok(v.pass,tag+': the password field stays, as that message tells people to leave it empty');
      else ok(!v.pass,tag+': only the email is asked for, so Continue sends the code');
      ok(!errs.length,tag+': no script errors '+errs.join(' | '));
      await p.close();
    }
  }
  await b.close();
  // every account email sends the person back with their address, so the window can fill it in
  const E=require(path.join(__dirname,'../../api/_lib/passwordEmail.js'));
  const seen=[]; const admin={auth:{admin:{generateLink:async({type,email,options})=>{ seen.push([type,options&&options.redirectTo]); return {data:{user:{id:'u1'},properties:{action_link:'https://x/'+type,email_otp:'123456'}}}; }},
    resetPasswordForEmail:async(email,o)=>{ seen.push(['reset',o&&o.redirectTo]); return {data:{}}; }, signInWithOtp:async(o)=>{ seen.push(['otp',o.options&&o.options.emailRedirectTo]); return {data:{}}; }}};
  process.env.BREVO_API_KEY=''; process.env.RESEND_API_KEY=''; process.env.SMTP_USER=''; process.env.SMTP_PASS='';
  global.fetch=async()=>({ok:false,status:403,text:async()=>'no'});
  try{ await E.sendLoginEmail(admin,'kenny@example.com',{}); }catch(e){}
  try{ await E.sendResetEmail(admin,'gospel@example.com',{}); }catch(e){}
  const all=seen.map(s=>s[1]||'').join(' ');
  ok(/[?&]login=1&e=kenny%40example\.com/.test(all),'the login email comes back with the address: '+(seen.find(s=>/login=1/.test(s[1]||''))||[])[1]);
  ok(/\/\?e=gospel%40example\.com/.test(all),'the reset email comes back with the address too');
  console.log(fails?'FAILED: '+fails:'EXPIRED LINK OK'); process.exit(fails?1:0);
})();
