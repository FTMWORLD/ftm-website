// The Vision 2030 figures (10M+ users, $1T+ monthly volume) are goals for 2030, not what FTM has today.
// On the live site they read as a claim: big numbers first, a small gold "Vision 2030" far below, and in the
// other 49 languages that line stayed English. A visitor who reads them as today's figures stops believing
// everything else on the page. So the strip now says in every language what it is, above the figures, and every
// figure carries its own badge: "2030 goal" on the two goals, "Today" on "Established since 2021".
// Checks: the line sits above the figures and is translated, every visible figure has the right badge, the badge
// is readable and fits its figure (on laptop the strip runs sideways, so it may be half off screen there),
// Vision 2030 stays under them (owner 7 Dec), no script errors.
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
      const box=document.querySelector('.stats-marquee'), aim=box.querySelector('.stats-aim'), mq=box.querySelector('.marquee');
      const stats=[...box.querySelectorAll('.stats-track .stat:not([aria-hidden])')].map(e=>({
        fig:(e.querySelector('b')||{}).textContent.trim(),
        tag:vis(e.querySelector('.st-tag'))?e.querySelector('.st-tag').textContent.trim():'',
        now:!!e.querySelector('.st-tag.st-now'),
        fs:e.querySelector('.st-tag')?parseFloat(getComputedStyle(e.querySelector('.st-tag')).fontSize):0,
        inside:(()=>{ const t=e.querySelector('.st-tag'); if(!t) return false; const r=t.getBoundingClientRect(); return r.left>=-1&&r.right<=innerWidth+1; })(),
        fits:(()=>{ const t=e.querySelector('.st-tag'); if(!t) return false; return t.getBoundingClientRect().width<=e.getBoundingClientRect().width+2&&t.scrollWidth<=t.clientWidth+2; })(),
        under:(()=>{ const t=e.querySelector('.st-tag'), g=e.querySelector('b'); return t&&g&&t.getBoundingClientRect().top>=g.getBoundingClientRect().bottom-1; })()
      }));
      const v=box.querySelector('.stats-vision');
      return { aim:vis(aim)?aim.textContent.trim():'', aimAbove:!!(aim&&mq&&aim.getBoundingClientRect().bottom<=mq.getBoundingClientRect().top+2),
        aimIn:!!(aim&&aim.getBoundingClientRect().left>=-1&&aim.getBoundingClientRect().right<=innerWidth+1&&aim.scrollWidth<=aim.clientWidth+2),
        stats, vision:vis(v)?v.textContent.trim():'',
        visionUnder:!!(v&&mq&&v.getBoundingClientRect().top>=mq.getBoundingClientRect().bottom-2),
        wide:document.documentElement.scrollWidth>innerWidth+1 };
    });
    ok(s.aim.length>10&&s.aim.indexOf('2030')!==-1,n+'the strip says what the figures are, above them ('+s.aim.slice(0,60)+')');
    ok(s.aimAbove&&s.aimIn,n+'that line sits above the figures and fits the screen');
    ok(s.stats.length===3&&s.stats.every(x=>x.tag.length>0&&x.under&&x.fits&&x.fs>=10),n+'every figure carries its own badge under it ('+s.stats.map(x=>x.fig+'='+x.tag).join(' · ')+')');
    if(name!=='laptop') ok(s.stats.every(x=>x.inside),n+'the badges stay on the screen');
    ok(s.stats.filter(x=>!x.now).length===2&&s.stats.filter(x=>!x.now).every(x=>/2030/.test(x.tag)),n+'the two goals are marked for 2030');
    ok(s.stats.filter(x=>x.now).length===1&&s.stats.find(x=>x.now).fig==='2021',n+'only "Established since 2021" is marked as true today');
    if(lang==='de'){
      ok(!/What FTM is building/.test(s.aim)&&/2030/.test(s.aim),n+'the line is translated ('+s.aim.slice(0,50)+')');
      ok(s.stats.filter(x=>!x.now).every(x=>!/goal/i.test(x.tag)),n+'the goal badge is translated ('+s.stats[0].tag+')');
    }
    ok(/2030/.test(s.vision)&&s.visionUnder,n+'Vision 2030 stays under the figures ('+s.vision+')');
    ok(!s.wide,n+'nothing pushes the page sideways');
    ok(errs.length===0,n+'no script errors ('+errs.slice(0,2).join(' | ')+')');
    await c.close();
  }
  await b.close(); console.log(fails?('VISION GOALS '+fails+' BROKEN'):'VISION GOALS OK'); process.exit(fails?1:0);
})();
