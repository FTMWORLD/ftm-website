// Few words, more pictures (owner 7 Dec 2026, after studying deriv.com: "make things short and exact... in few words,
// telling every story, representing things better with images, videos, diagrams"). The homepage keeps every fact and
// every step, but each card says it in one short line, lists become icon chips, and the steps are joined by arrows.
// Checks the word budget of these lines, that the chips and steps are all there and visible, and that nothing overflows
// on laptop, phone and a small phone, in English and German.
// Run: node .github/tests/short-copy.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const {chromium}=pw; const BASE=process.argv[2]||'http://localhost:8765';
const fails=[]; const ok=(c,m)=>{console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails.push(m);};
const words=s=>s.trim().split(/\s+/).filter(Boolean).length;
(async()=>{
 const b=await chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{});
 for(const [dev,vp] of [['laptop',{width:1366,height:850}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]) for(const lang of ['en','de']){
  const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{try{localStorage.setItem('ftm-sound','off');localStorage.setItem('ftm_nudge','1')}catch(e){}});
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  await p.goto(BASE+'/'+(lang==='en'?'':'?lang='+lang),{waitUntil:'load'}); await p.waitForTimeout(1200);
  const s=await p.evaluate(()=>{
   const vis=e=>{const r=e.getBoundingClientRect(), c=getComputedStyle(e); return r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.display!=='none';};
   const txt=q=>[...document.querySelectorAll(q)].map(e=>e.textContent.trim());
   const over=[...document.querySelectorAll('.auto-chips li,.sec-chips li,.pc-chips li,.td-p,.partner-card,.how-steps li > *')].filter(e=>e.scrollWidth>e.clientWidth+2||e.getBoundingClientRect().right>innerWidth+1).map(e=>e.textContent.trim().slice(0,30));
   return {trust:txt('.td-p p'), steps:txt('.how-steps li p'), sub:txt('#how .perf-sub,#performance .perf-sub'), tiles:txt('.perf-tile small'),
     vw:innerWidth, auto:[...document.querySelectorAll('.auto-chips li')].filter(vis).length, sec:[...document.querySelectorAll('.sec-chips li')].filter(vis).length,
     stepN:[...document.querySelectorAll('.how-steps li')].filter(vis).length, tl:(()=>{const t=document.querySelector('.calc-toggle'); const c=document.querySelector('#ivCalc .calc-toggle'); if(c&&getComputedStyle(c).display!=='none') c.click(); const L=[...document.querySelectorAll('#ivcTl li')]; return {n:L.length, last:L.length?L[L.length-1].className:'', over:L.filter(e=>e.scrollWidth>e.clientWidth+2).length}; })(), pc:[...document.querySelectorAll('.partner-card .pc-chips li')].filter(vis).length, pcFtm:(document.querySelector('.pc-ftm')||{textContent:''}).textContent, autoP:(document.querySelector('#auto .ax-copy p:not(.eyebrow)')||{textContent:''}).textContent, over, wide:document.documentElement.scrollWidth>innerWidth+1};
  });
  const L=dev+' '+lang+': ';
  if(lang==='en'){
   ok(s.trust.length===3&&s.trust.every(t=>words(t)<=8), L+'each trust card says it in one short line ('+s.trust.map(words).join(',')+' words)');
   ok(s.steps.length===3&&s.steps.every(t=>words(t)<=7), L+'each step is one short line ('+s.steps.map(words).join(',')+' words)');
   ok(s.sub.every(t=>words(t)<=8), L+'section lines stay short ('+s.sub.map(words).join(',')+' words)');
   ok(s.tiles.every(t=>words(t)<=7), L+'performance tile notes stay short');
   ok(words(s.autoP)<=11, L+'Auto Trading says it in one line ('+words(s.autoP)+' words)');
  }
  ok(s.auto===3, L+'the three Auto Trading chips are shown ('+s.auto+')');
  // owner 1 January 2027: on a phone the four chips wait behind the "Your funds stay yours" row and open on a tap
  if(dev==='laptop'||s.vw>760) ok(s.sec===4, L+'the four "Your funds stay yours" chips are shown, the last one "FTM never asks for your code or password." ('+s.sec+')');
  else {
    ok(s.sec===0, L+'phone: the four security chips wait behind the row ('+s.sec+')');
    await p.evaluate(()=>document.getElementById('hwSecT').scrollIntoView({block:'center'})); await p.click('#hwSecT'); await p.waitForTimeout(400);
    const o=await p.evaluate(()=>[...document.querySelectorAll('.sec-chips li')].filter(e=>e.getBoundingClientRect().width>0&&getComputedStyle(e).display!=='none').length);
    ok(o===4, L+'a tap on the row shows the four chips ('+o+')');
  }
  ok(s.stepN===3, L+'the heading says three steps and three steps are shown');
  ok(s.tl.n===6&&s.tl.last==='end'&&!s.tl.over, L+'the investment payout shows as a 6-step timeline ending with capital + the rest ('+s.tl.n+' steps)');
  ok(s.pc===6, L+'the partner cards show their key points as chips, phone included ('+s.pc+' of 6)');
  ok(/10%/.test(s.pcFtm)&&/5%/.test(s.pcFtm)&&/50/.test(s.pcFtm), L+'the FTM affiliate card keeps 10%, 5% off and the 50 minimum');
  ok(!s.over.length && !s.wide, L+'nothing overflows ('+s.over.join(' | ')+')');
  ok(!errs.length, L+'no page errors ('+errs.join(' | ')+')');
  await p.close();
 }
 // The trust engine (performance.html) says the same in few words too: short notes, a colour key for the month grid.
 for(const [dev,vp] of [['laptop',{width:1366,height:850}],['small phone',{width:360,height:740}]]){
  const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{try{localStorage.setItem('ftm-sound','off');localStorage.setItem('ftm_nudge','1')}catch(e){}});
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  await p.goto(BASE+'/performance.html',{waitUntil:'load'}); await p.waitForTimeout(1500);
  const s=await p.evaluate(()=>{const vis=e=>e.getBoundingClientRect().height>0;
   const notes=['#compare-a .note','#growth-a .note','#compare-a .hint'].map(q=>(document.querySelector(q)||{textContent:''}).textContent.trim());
   const k=document.querySelector('#months-a .heat-key'); const r=k&&k.getBoundingClientRect();
   return {lead:(document.getElementById('hero-lead')||{textContent:''}).textContent, notes, key:!!(k&&vis(k)&&r.right<=innerWidth+1), month:(document.querySelector('#months-a .note')||{textContent:''}).textContent, wide:document.documentElement.scrollWidth>innerWidth+1};});
  const L='trust engine '+dev+': ';
  ok(words(s.lead)<=14, L+'the opening line is short ('+words(s.lead)+' words)');
  ok(s.notes.every(t=>t&&words(t)<=12), L+'chart notes stay short ('+s.notes.map(words).join(',')+' words)');
  ok(s.key, L+'the month grid has its loss/gain colour key');
  ok(/30 November 2026/.test(s.month), L+'the month note still says where the test ends');
  ok(!s.wide&&!errs.length, L+'no overflow, no page errors ('+errs.join(' | ')+')');
  await p.close();
 }
 // Connect account, password step: the 50-word paragraph became one line and four check/cross chips (all facts kept).
 for(const [dev,vp] of [['phone',{width:390,height:844}],['small phone',{width:360,height:740}],['laptop',{width:1366,height:900}]]) for(const lang of ['en','de']){
  const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{try{localStorage.setItem('ftm-sound','off');localStorage.setItem('ftm_nudge','1')}catch(e){}});
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  await p.route('**/api/v1/**',r=>{ const u=r.request().url(), J=o=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(o)});
   if(/\/customer\/accounts(\?|$)/.test(u)) return J({ok:true,account_limit:{max:3,used:0},accounts:[]});
   if(u.includes('/billing')) return J({status:'ACTIVE',plan:'ANNUAL',period_end:new Date(Date.now()+300*864e5).toISOString()});
   if(u.includes('/history')) return J({ok:true,trades:[],page:{offset:0,limit:200,total:0}});
   return J({ok:true,positions:[]}); });
  await p.goto(BASE+'/'+(lang==='en'?'':'?lang='+lang),{waitUntil:'load'}); await p.waitForTimeout(1000);
  await p.evaluate(()=>{ const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('t'),signOut:()=>Promise.resolve()}); F.session={email:'n@example.com',products:['auto'],name:''}; return F.loadLive().then(()=>F.openArea('auto')); });
  await p.waitForTimeout(1500);
  await p.evaluate(()=>{ FTM.cxWizard.open(); document.querySelectorAll('.cw-step').forEach(e=>e.classList.toggle('on',e.dataset.s==='3')); }); await p.waitForTimeout(500);
  const s=await p.evaluate(()=>{ const L=[...document.querySelectorAll('.pw-chips li')].filter(e=>e.offsetParent); const h=document.querySelector('.cw-step[data-s="3"] .pw-hint');
   return {n:L.length, no:L.filter(e=>e.classList.contains('no')).length, hint:h?h.textContent:'', over:L.filter(e=>e.getBoundingClientRect().right>innerWidth+1||e.scrollWidth>e.clientWidth+2).length, txt:L.map(e=>e.textContent).join(' | ')}; });
  const L='connect '+dev+' '+lang+': ';
  ok(s.n===4&&s.no===1, L+'the password step shows its 4 facts as chips, one marked as what not to use ('+s.txt+')');
  if(lang==='en'){ ok(words(s.hint)<=10, L+'the password line is short ('+words(s.hint)+' words)'); ok(/withdraw/i.test(s.txt)&&/MT5/.test(s.txt)&&/investor/i.test(s.txt), L+'chips still say: cannot withdraw, change it in MT5, not the investor password'); }
  ok(!s.over&&!errs.length, L+'no chip overflows, no page errors ('+errs.join(' | ')+')');
  await p.close();
 }
 // Free members: the upgrade banner says it in one short line, and Upgrade stays on the same row on phones.
 for(const [dev,vp] of [['phone',{width:390,height:844}],['small phone',{width:360,height:740}],['laptop',{width:1366,height:900}]]){
  const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{try{localStorage.setItem('ftm-sound','off');localStorage.setItem('ftm_nudge','1')}catch(e){}});
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  await p.route('**/api/v1/**',r=>{ const u=r.request().url(), J=o=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(o)});
   if(/\/customer\/accounts(\?|$)/.test(u)) return J({ok:true,account_limit:{max:3,used:0},accounts:[]});
   if(u.includes('/billing')) return J({status:'NONE'});
   if(u.includes('/history')) return J({ok:true,trades:[],page:{offset:0,limit:200,total:0}});
   return J({ok:true,positions:[]}); });
  await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(1000);
  await p.evaluate(()=>{ const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('t'),signOut:()=>Promise.resolve()}); F.session={email:'f@example.com',products:[],name:''}; return F.loadLive().then(()=>F.openArea('auto')); });
  await p.waitForTimeout(1800);
  const s=await p.evaluate(()=>{ const bar=document.getElementById('freeBar'); const t=bar?bar.querySelector('p'):null, a=bar?bar.querySelector('.js-free-plans'):null;
   return {shown:!!(bar&&!bar.hidden&&bar.offsetParent), txt:t?t.textContent.trim():'', btn:!!(a&&a.offsetParent), over:bar?bar.scrollWidth>bar.clientWidth+2:true}; });
  const L='free banner '+dev+': ';
  ok(s.shown&&s.btn, L+'free members see the banner with its Upgrade button');
  ok(words(s.txt)<=16&&/master/.test(s.txt)&&/Subscribe/.test(s.txt), L+'it says it in one short line ('+words(s.txt)+' words)');
  ok(!s.over&&!errs.length, L+'no overflow, no page errors ('+errs.join(' | ')+')');
  await p.close();
 }
 await b.close(); console.log(fails.length?'FAILED: '+fails.length:'SHORT COPY OK'); process.exit(fails.length?1:0);
})();
