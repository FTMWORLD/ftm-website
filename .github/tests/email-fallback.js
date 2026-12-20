// Account emails (create password, login code, reset) must still reach people when Brevo refuses to send
// (for example while Brevo reviews the account): the same secure link goes out through Supabase's own mailer.
// Also: the sign-up endpoint limits how many emails one sender can trigger and ignores bots. Run: node .github/tests/email-fallback.js
const path=require('path'), Module=require('module'); let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{
  process.env.BREVO_API_KEY='test-key';
  global.fetch=async()=>({ok:false,status:403,text:async()=>'{"code":"permission_denied","message":"account under review"}'});
  const calls=[]; const admin={auth:{admin:{generateLink:async({type,email})=>({data:{user:{id:'u1'},properties:{action_link:'https://x/'+type,email_otp:'123456'}}})},
    resetPasswordForEmail:async(email,o)=>{ calls.push(['reset',email,o&&o.redirectTo]); return {data:{}}; },
    signInWithOtp:async(o)=>{ calls.push(['otp',o.email]); return {data:{}}; }}};
  const E=require(path.join(__dirname,'../../api/_lib/passwordEmail.js'));
  const r1=await E.sendPasswordEmail(admin,'paid@x.com',{name:'P'}); ok(r1.via==='supabase' && calls.some(c=>c[0]==='reset'&&c[1]==='paid@x.com'&&/setpw=1/.test(c[2])), 'paid "create your password" email falls back to Supabase with the set-password link');
  await E.sendLoginEmail(admin,'login@x.com',{}); ok(calls.some(c=>c[0]==='otp'&&c[1]==='login@x.com'), 'login code falls back to Supabase');
  await E.sendResetEmail(admin,'reset@x.com',{}); ok(calls.some(c=>c[0]==='reset'&&c[1]==='reset@x.com'), 'password reset falls back to Supabase');
  // when Brevo works, Supabase is not used
  calls.length=0; global.fetch=async()=>({ok:true,status:201,text:async()=>'{}'});
  const r2=await E.sendPasswordEmail(admin,'ok@x.com',{free:true}); ok(r2.via==='brevo' && !calls.length, 'normally the branded Brevo email is used');
  // auth-email: bots and floods
  const orig=Module._load; Module._load=function(req,...a){ if(req==='@supabase/supabase-js') return {createClient:()=>({auth:{admin:{listUsers:async()=>({data:{users:[]}}),generateLink:admin.auth.admin.generateLink},resetPasswordForEmail:admin.auth.resetPasswordForEmail,signInWithOtp:admin.auth.signInWithOtp}})}; return orig.call(this,req,...a); };
  const H=require(path.join(__dirname,'../../api/v1/auth-email.js'));
  const runJ=async(body,ip)=>{ let code=0, j=null; await H({method:'POST',headers:{'x-forwarded-for':ip},body},{status:c=>{code=c; return {json:x=>{j=x;}};}}); return {code,j:j||{}}; };
  const run=async(body,ip)=>(await runJ(body,ip)).code;
  let sent=0; global.fetch=async()=>{ sent++; return {ok:true,status:201,text:async()=>'{}'}; };
  await run({email:'bot@x.com',mode:'signup',website:'http://spam'},'1.1.1.1'); ok(sent===0, 'a bot filling the hidden field gets no email sent');
  /* A mobile carrier puts thousands of customers behind ONE address: in Nigeria, India and Indonesia most people
     reach the internet that way. Ten different people opening an account on the same carrier must ALL get their
     email (owner 20 December 2026: "they don't receive any code"). The ceiling is only there to bound a flood. */
  sent=0; const codes=[]; for(let i=0;i<10;i++) codes.push(await run({email:'p'+i+'@x.com',mode:'signup'},'2.2.2.2'));
  ok(codes.every(c=>c===200) && sent===10, 'ten people on one mobile carrier all get their email ('+codes.join(',')+', sent '+sent+')');
  sent=0; const many=[]; for(let i=0;i<55;i++) many.push(await run({email:'q'+i+'@x.com',mode:'signup'},'2.2.2.2'));
  ok(many.slice(0,50).every(c=>c===200) && many[many.length-1]===429, 'a flood from one address is still stopped, at 60 an hour ('+sent+' sent, last '+many[many.length-1]+')');
  ok(await run({email:'other@x.com',mode:'signup'},'3.3.3.3')===200, 'other people are not affected by one sender\'s limit');
  /* The real guard for a stranger: five emails an hour to the same address. FTM sends no more - and says so, instead
     of answering a bare {ok:true} that made the page tell the person to check an email that was never sent. */
  sent=0; const same=[]; for(let i=0;i<7;i++) same.push(await runJ({email:'same@x.com',mode:'signup'},'4.4.4.4'));
  ok(sent===5, 'one address is emailed at most five times an hour ('+sent+')');
  ok(same[6].code===200 && same[6].j.sent==='already', 'and after that the page is told nothing was sent, never a bare ok ('+JSON.stringify(same[6].j)+')');
  ok(same[0].j.sent==='yes' && same[0].j.via==='ftm', 'a real send answers which mailer took it ('+JSON.stringify(same[0].j)+')');
  // Google Workspace (SMTP) is used as soon as SMTP_USER and SMTP_PASS are set; Brevo is then not called at all
  const sentSmtp=[]; let smtpFail=false; const orig2=Module._load;
  Module._load=function(req,...a){ if(req==='nodemailer') return {createTransport:(cfg)=>({ cfg, sendMail:async(m)=>{ if(smtpFail) throw new Error('535 auth failed'); sentSmtp.push(Object.assign({cfg},m)); return {messageId:'x'}; }, verify:async()=>true })}; return orig2.call(this,req,...a); };
  process.env.SMTP_USER='support@ftmwealthnation.com'; process.env.SMTP_PASS='abcd efgh ijkl mnop'; process.env.SMTP_FROM='ftm@ftmwealthnation.com';
  const M=require(path.join(__dirname,'../../api/_lib/mail.js')); M._reset(); let brevoCalls=0; global.fetch=async()=>{ brevoCalls++; return {ok:true,status:201,text:async()=>'{}'}; };
  calls.length=0; const r3=await E.sendPasswordEmail(admin,'new@x.com',{free:true});
  const m=sentSmtp[0]||{};
  ok(r3.via==='google', 'with Google set up, the password email is sent through Google ('+r3.via+')');
  ok(m.to&&m.to[0]==='new@x.com' && m.from&&m.from.address==='ftm@ftmwealthnation.com' && m.replyTo==='support@ftmwealthnation.com' && brevoCalls===0, 'sent from support@ftmwealthnation.com, replies go to support@, Brevo not used');
  ok(m.cfg&&m.cfg.host==='smtp.gmail.com'&&m.cfg.port===587&&m.cfg.auth.pass==='abcdefghijklmnop', 'Google SMTP settings: smtp.gmail.com:587, app password spaces removed');
  smtpFail=true; calls.length=0; global.fetch=async()=>({ok:false,status:403,text:async()=>'suspended'}); await E.sendLoginEmail(admin,'l2@x.com',{}); ok(calls.some(c=>c[0]==='otp'), 'if every provider refuses, the login email still goes out through Supabase');
  ok(await M.verify()!==null, 'the hourly watchdog can check the Google login');
  // Resend first; if Resend refuses, the mailbox (Gmail) sends; Brevo is not needed
  smtpFail=false; sentSmtp.length=0; brevoCalls=0; process.env.RESEND_API_KEY='re_test'; const resendCalls=[]; let resendOk=true;
  global.fetch=async(u,o)=>{ if(String(u).includes('api.resend.com')){ resendCalls.push(JSON.parse(o.body)); return resendOk?{ok:true,status:200,text:async()=>'{"id":"1"}'}:{ok:false,status:403,text:async()=>'{"message":"blocked"}'}; } brevoCalls++; return {ok:true,status:201,text:async()=>'{}'}; };
  const r4=await E.sendPasswordEmail(admin,'r@x.com',{free:true}); const rc=resendCalls[0]||{};
  ok(typeof rc.text==='string' && rc.text.length>20 && !/<[a-z]/i.test(rc.text), 'every email also carries a plain-text copy (keeps account emails out of Promotions) ('+String(rc.text).slice(0,60).replace(/\n/g,' ')+')');
  ok(r4.via==='resend' && rc.from==='FTM <ftm@ftmwealthnation.com>' && rc.to[0]==='r@x.com' && rc.reply_to==='support@ftmwealthnation.com' && !sentSmtp.length, 'with Resend set up, emails go through Resend from support@ftmwealthnation.com ('+r4.via+')');
  resendOk=false; const r5=await E.sendPasswordEmail(admin,'r2@x.com',{free:true}); ok(r5.via==='google' && sentSmtp.length===1 && brevoCalls===0, 'if Resend refuses, the Gmail backup sends it automatically ('+r5.via+')');
  global.fetch=async()=>({ok:false,status:401,json:async()=>({name:'restricted_api_key',message:'This API key is restricted to only send emails'})});
  let vr; try { vr=await M.verify(); } catch(e) { vr='threw: '+e.message; }
  ok(/Resend key ok \(sending access\)/.test(vr||''), 'a Resend key with Sending access counts as working in the status check ('+vr+')');
  global.fetch=async()=>({ok:false,status:401,json:async()=>({name:'validation_error',message:'API key is invalid'})});
  let vb; try { vb=await M.verify(); } catch(e) { vb='threw: '+e.message; }
  ok(/refused/.test(vb), 'a wrong Resend key is still reported ('+vb+')');
  delete process.env.RESEND_API_KEY;
  Module._load=orig2; delete process.env.SMTP_USER; delete process.env.SMTP_PASS;
  Module._load=orig;
  console.log(fails?'FAILED: '+fails:'EMAIL FALLBACK OK'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
