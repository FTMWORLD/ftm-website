// The Vision 2030 figures (10M+ users, $1T+ monthly volume, established 2021) under the trust dial.
// Owner 1 January 2027: the line "What FTM is building towards by 2030, not today's figures" is gone on laptop and phone,
// the "2030 goal" / "Today" badges under the figures are gone, and on a phone the three figures sit side by side in ONE
// row, the same size, not one under the other and not taking turns to grow. Vision 2030 stays under them (owner 7 Dec).
// Checks: no aim line, no badge, every figure visible and inside the screen; phone: one row, same size; no script errors.
// Run: node .github/tests/vision-goals.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const [name,opt] of [['laptop',{viewport:{width:1440,height:900}}],['390',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}],['360',{viewport:{width:360,height:640},isMobile:true,hasTouch:true}]]) for(const lang of ['en','de']){
    const c=await b.newContext(opt);
    await c.addInitScript(()=>{ try{ localStorage.setItem('ftm-sound','off'); localStorage.setItem('ftm_nudge','1'); localStorage.setItem('ftm_nudge_c','9'); }catch(e){} });
    const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
    await p.goto(BASE+'/'+(lang==='en'?'':'?lang='+lang),{waitUntil:'load'}); await p.waitForTimeout(1200);
    const n=name+' '+lang+': ';
    await p.evaluate(()=>document.querySelector('.stats-marquee').scrollIntoView({block:'center'})); await p.waitForTimeout(700);
    const s=await p.evaluate(()=>{
      const vis=e=>{ if(!e) return false; const r=e.getBoundingClientRect(),c=getComputedStyle(e); return r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.display!=='none'; };
      const box=document.querySelector('.stats-marquee'), mq=box.querySelector('.marquee');
      const stats=[...box.querySelectorAll('.stats-track .stat:not([aria-hidden])')].map(e=>{ const b=e.querySelector('b'), r=b.getBoundingClientRect(); return {
        fig:b.textContent.trim(), top:document.querySelector('.stats-track.st-roll')?e.offsetTop:Math.round(r.top), fs:parseFloat(getComputedStyle(b).fontSize), shown:vis(b)&&vis(e.querySelector('span')),
        inside:document.querySelector('.stats-track.st-roll')?(()=>{const t=e.parentElement.getBoundingClientRect();return t.left>=-1&&t.right<=innerWidth+1})():(r.left>=-1&&r.right<=innerWidth+1&&e.getBoundingClientRect().right<=innerWidth+1), fits:e.scrollWidth<=e.clientWidth+2,
        anim:getComputedStyle(e).animationName }; });
      const v=box.querySelector('.stats-vision');
      return { aim:!!box.querySelector('.stats-aim'), tags:box.querySelectorAll('.st-tag').length, stats, vision:vis(v)?v.textContent.trim():'',
        visionUnder:!!(v&&mq&&v.getBoundingClientRect().top>=mq.getBoundingClientRect().bottom-2),
        wide:document.documentElement.scrollWidth>innerWidth+1 };
    });
    ok(!s.aim,n+'the "building towards 2030" line is gone');
    ok(s.tags===0,n+'no "2030 goal" or "Today" badge under a figure');
    ok(s.stats.length===3&&s.stats.every(x=>x.shown&&x.fits),n+'the three figures and their names are shown ('+s.stats.map(x=>x.fig).join(' · ')+')');
    if(name!=='laptop'){
      ok(s.stats.every(x=>x.inside),n+'the figures stay on the screen');
      ok(s.stats.every(x=>x.top===s.stats[0].top),n+'phone: the three figures sit in one row ('+s.stats.map(x=>x.top).join(',')+')');
      ok(s.stats.every(x=>Math.abs(x.fs-s.stats[0].fs)<0.5)&&s.stats.every(x=>x.anim==='none'),n+'phone: the same size, none taking turns to grow ('+s.stats[0].fs+'px)');
    }
    ok(/2030/.test(s.vision)&&s.visionUnder,n+'Vision 2030 stays under the figures ('+s.vision+')');
    ok(!s.wide,n+'nothing pushes the page sideways');
    ok(errs.length===0,n+'no script errors ('+errs.slice(0,2).join(' | ')+')');
    await c.close();
  }
  await b.close(); console.log(fails?('VISION GOALS '+fails+' BROKEN'):'VISION GOALS OK'); process.exit(fails?1:0);
})();
