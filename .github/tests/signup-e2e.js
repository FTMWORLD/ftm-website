// Free sign-up: "Check your email" appears at once (even when the newsletter service is slow), the sign-up email's real result is shown,
// a failed email can be sent again, on phone and laptop. Run: node .github/tests/signup-e2e.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const {chromium,devices}=pw; const BASE=process.argv[2]||'http://localhost:8765';
const SLOW=3000;   // how long this test holds the newsletter service
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{});
for(const [n,opt] of [['laptop',{viewport:{width:1280,height:900}}],['phone',devices['iPhone 13']],['small phone',{viewport:{width:320,height:640},isMobile:true,hasTouch:true}]]){
  const c=await b.newContext(opt), p=await c.newPage(), errs=[]; p.on('pageerror',e=>errs.push(e.message));
  let mailMode='ok', mails=[];
  await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
  let newsDone=false;
  await p.route('**/api/v1/subscribe',async r=>{ await new Promise(x=>setTimeout(x,SLOW)); newsDone=true; r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}); });
  await p.route('**/api/v1/auth-email',async r=>{ mails.push(JSON.parse(r.request().postData()||'{}')); await new Promise(x=>setTimeout(x,300)); r.fulfill(mailMode==='ok'?{status:200,contentType:'application/json',body:'{"ok":true}'}:{status:502,contentType:'application/json',body:'{"ok":false,"error":"EMAIL_FAILED"}'}); });
  await p.goto(BASE+'/',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(1200);
  await p.evaluate(()=>{ FTM.auth.ready=()=>true; });
  const open=async()=>{ await p.evaluate(()=>{ const a=document.querySelector('.js-signup'); a.click(); }); await p.waitForSelector('#suEmail',{state:'visible'}); };
  await open(); await p.fill('#suEmail','new.member@example.com');
  ok(!(await p.$('#signupPane input[type=checkbox]')) && /including FTM emails/.test(await p.textContent('#signupPane .auth-agree-note')), n+': no checkbox; agreeing to the Terms (including FTM emails) is stated under the email');
  // What matters is that the panel never waits for the newsletter service, which this test holds for
  // SLOW ms. A fixed millisecond bound was failing at random when the suite runs four browsers at
  // once, so the claim is tied to the thing it is about: the panel is up, and that service has not
  // answered yet.
  const t0=Date.now(); await p.click('#signupPane button[type=submit]'); await p.waitForSelector('#suSent',{state:'visible',timeout:5000}).catch(()=>{}); const dt=Date.now()-t0;
  ok(!newsDone && dt<SLOW, n+': "Check your email" shows without waiting for the newsletter service ('+dt+' ms of its '+SLOW+' ms)');
  await p.waitForTimeout(700);
  let st=await p.evaluate(()=>[document.getElementById('suSentTo').textContent,document.getElementById('suState').textContent]);
  ok(st[0]==='new.member@example.com' && /^Sent/.test(st[1]), n+': the sign-up email is really sent and confirmed ('+st[1]+')');
  ok(mails.length===1 && mails[0].mode==='signup' && mails[0].email==='new.member@example.com', n+': one sign-up email request with the right email');
  ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), n+': nothing wider than the screen');
  /* Failure: the person is told, and can send again. Owner 20 December 2026, Nigerian customers: "after putting in
     their email, they don't receive any code while it's requesting them to put in code". So a send FTM could not make
     never opens the code panel at all - the message stays on the form, where the Create button is, and one more tap
     sends it again. */
  await p.evaluate(()=>{ document.getElementById('authOverlay').hidden=true; }); mailMode='fail';
  await open(); await p.fill('#suEmail','second@example.com'); await p.click('#signupPane button[type=submit]');
  await p.waitForFunction(()=>{ const m=document.querySelector('#signupPane form.js-news .su-msg'); return !!(m&&!m.hidden&&/could not send/i.test(m.textContent||'')); },null,{timeout:8000}).catch(()=>{});
  st=await p.evaluate(()=>{ const m=document.querySelector('#signupPane form.js-news .su-msg');
    return [m&&!m.hidden?(m.textContent||'').trim():'', document.getElementById('suSent').hidden,
      !document.querySelector('#signupPane form.js-news button[type=submit]').disabled]; });
  ok(/could not send/i.test(st[0]), n+': a failed email is said on the form ('+st[0].slice(0,60)+')');
  ok(st[1], n+': and the code panel never opens, so nobody is asked for a code that was never sent');
  ok(st[2], n+': the Create button works again at once');
  mailMode='ok';
  const again=mails.length;
  await p.click('#signupPane form.js-news button[type=submit]');
  await p.waitForSelector('#suSent',{state:'visible',timeout:8000}).catch(()=>{});
  st=await p.evaluate(()=>[document.getElementById('suState').textContent, document.getElementById('suSent').hidden]);
  ok(/^Sent/.test(st[0]||'') && !st[1] && mails.length===again+1, n+': tapping Create again sends it and opens the panel ('+st[0]+')');
  ok(!errs.length, n+': no script errors '+(errs[0]||''));
  await c.close(); }
await b.close(); console.log(fails?'FAILED: '+fails:'SIGNUP OK'); process.exit(fails?1:0); })();
