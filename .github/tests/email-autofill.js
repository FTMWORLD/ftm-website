// Every email field that creates or opens an account must let the phone offer the address the person already has
// (10 Dec 2026: the Create account field - the one almost every visitor from a social link lands on, and the only
// path to the owner's 10 accounts a day - was the one account field on the site with no autocomplete at all, so the
// browser never offered a saved address and the person typed it by hand on a phone keyboard; a typo there ends the
// sign-up silently, because the confirmation mail goes to an address nobody reads). Most of our visitors arrive
// inside the Instagram or TikTok in-app browser, which is exactly where these attributes are least often inferred
// from type="email" alone, so they are written out.
// Run: node .github/tests/email-autofill.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await c.addInitScript(()=>{ try{ localStorage.setItem('ftm_nudge','1'); localStorage.setItem('ftm_nudge_c','9'); localStorage.setItem('ftm-sound','off'); }catch(e){} });
  const p=await c.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(String(e).slice(0,140)));
  // a visitor from a social post: the sign-up window is opened for them
  await p.goto(BASE+'/?start=ig',{waitUntil:'load'}); await p.waitForTimeout(2500);

  const su=await p.$('#suEmail');
  ok(!!su,'the Create account field is on the page');
  if(su){
    const a=await su.evaluate(e=>({ac:e.getAttribute('autocomplete'),im:e.getAttribute('inputmode'),cap:e.getAttribute('autocapitalize'),sp:e.getAttribute('spellcheck'),t:e.getAttribute('type')}));
    ok(a.t==='email','Create account: type="email", so the keyboard carries @ ('+a.t+')');
    ok(a.ac==='email','Create account: autocomplete="email", so the phone offers the saved address ('+a.ac+')');
    ok(a.im==='email','Create account: inputmode="email" for in-app browsers ('+a.im+')');
    ok(a.cap==='off','Create account: autocapitalize="off", so the address is not capitalised ('+a.cap+')');
    ok(a.sp==='false','Create account: spellcheck="false", no red underline under the address ('+a.sp+')');
  }

  // the honeypot next to it must stay out of autofill, or a filled bot field would reject a real person
  const hp=await p.$('form[data-source="signup"] .hp-f');
  if(hp) ok(await hp.evaluate(e=>e.getAttribute('autocomplete'))==='off','the spam trap beside it still says autocomplete="off"');

  // typing still reaches the handler, which reads input[type=email]
  if(su){ await su.fill('someone@example.com');
    ok(await p.$eval('#suEmail',e=>e.value)==='someone@example.com','the field still takes an address normally'); }

  // every other account email field keeps its autofill too
  const all=await p.$$eval('input[type=email]',es=>es.map(e=>({id:e.id||'',ac:e.getAttribute('autocomplete')||''})));
  for(const id of ['authEmail','upEmail','fcGateMail']){
    const f=all.find(x=>x.id===id);
    if(f) ok(/email|username/.test(f.ac),id+' keeps its autocomplete ('+f.ac+')');
  }
  // the footer newsletter field, which is also an email field a person should not retype
  const foot=await p.$('form[data-source="footer"] input[type=email]');
  if(foot) ok(await foot.evaluate(e=>e.getAttribute('autocomplete'))==='email','the footer subscribe field offers the saved address too');

  ok(errs.length===0,'no script errors on the page ('+errs.slice(0,2).join(' ~ ')+')');
  await b.close();
  console.log(fails?('\n'+fails+' BROKEN'):'\nEMAIL AUTOFILL OK');
  process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
