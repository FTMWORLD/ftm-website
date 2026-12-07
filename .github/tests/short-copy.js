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
   const over=[...document.querySelectorAll('.auto-chips li,.sec-chips li,.pc-chips li,.trust-card,.partner-card,.how-steps li > *')].filter(e=>e.scrollWidth>e.clientWidth+2||e.getBoundingClientRect().right>innerWidth+1).map(e=>e.textContent.trim().slice(0,30));
   return {trust:txt('.trust-card p'), steps:txt('.how-steps li p'), sub:txt('#how .perf-sub,#performance .perf-sub'), tiles:txt('.perf-tile small'),
     auto:[...document.querySelectorAll('.auto-chips li')].filter(vis).length, sec:[...document.querySelectorAll('.sec-chips li')].filter(vis).length,
     stepN:[...document.querySelectorAll('.how-steps li')].filter(vis).length, tl:(()=>{const t=document.querySelector('.calc-toggle'); const c=document.querySelector('#ivCalc .calc-toggle'); if(c&&getComputedStyle(c).display!=='none') c.click(); const L=[...document.querySelectorAll('#ivcTl li')]; return {n:L.length, last:L.length?L[L.length-1].className:'', over:L.filter(e=>e.scrollWidth>e.clientWidth+2).length}; })(), pc:[...document.querySelectorAll('.partner-card .pc-chips li')].filter(vis).length, pcFtm:(document.querySelector('.pc-ftm')||{textContent:''}).textContent, autoP:(document.querySelector('#auto .feature p:not(.eyebrow)')||{textContent:''}).textContent, over, wide:document.documentElement.scrollWidth>innerWidth+1};
  });
  const L=dev+' '+lang+': ';
  if(lang==='en'){
   ok(s.trust.length===3&&s.trust.every(t=>words(t)<=8), L+'each trust card says it in one short line ('+s.trust.map(words).join(',')+' words)');
   ok(s.steps.length===4&&s.steps.every(t=>words(t)<=7), L+'each step is one short line ('+s.steps.map(words).join(',')+' words)');
   ok(s.sub.every(t=>words(t)<=8), L+'section lines stay short ('+s.sub.map(words).join(',')+' words)');
   ok(s.tiles.every(t=>words(t)<=7), L+'performance tile notes stay short');
   ok(words(s.autoP)<=11, L+'Auto Trading says it in one line ('+words(s.autoP)+' words)');
  }
  ok(s.auto===3, L+'the three Auto Trading chips are shown ('+s.auto+')');
  ok(s.sec===3, L+'the three "Your funds stay yours" chips are shown ('+s.sec+')');
  ok(s.stepN===4, L+'all four steps are shown');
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
 await b.close(); console.log(fails.length?'FAILED: '+fails.length:'SHORT COPY OK'); process.exit(fails.length?1:0);
})();
