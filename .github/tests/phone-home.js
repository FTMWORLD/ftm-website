// Owner 1 January 2027, from the road: "especially on mobile view, we must not have too many write ups ... few key
// words are okay with drops that lead to more details when necessary". So on a phone (360 and 390 px) the first
// screen of every home-page section shows its headline, its figure and its button, and at most a few words of
// prose outside a drop-down: the trust cards, the year bars, the "Your funds stay yours" list and the explanation
// lines wait behind an arrow; the gold eyebrow of a section whose picture or video sits above its text is above
// that picture; the three Auto Trading chips and the three company figures sit on one row. On a laptop nothing is
// folded. Run: node .github/tests/phone-home.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const MAX=36; // words of prose a section may show on its first phone screen outside a drop-down
(async()=>{ const b=await pw.chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});
  for(const [n,vp] of [['phone',{width:390,height:844}],['small phone',{width:360,height:740}],['laptop',{width:1366,height:900}]]){
    const c=await b.newContext({viewport:vp}); await c.addInitScript(()=>{ try{ localStorage.setItem('ftm-sound','off'); localStorage.setItem('ftm_nudge','1'); }catch(e){} });
    const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(800);
    const H=await p.evaluate(()=>document.documentElement.scrollHeight); for(let y=0;y<H;y+=600){ await p.evaluate(y=>scrollTo(0,y),y); await p.waitForTimeout(60); }
    await p.evaluate(()=>scrollTo(0,0)); await p.waitForTimeout(300);
    const L=n+': '; const phone=vp.width<=600;
    const vis=s=>p.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>{ const r=e.getBoundingClientRect(); return getComputedStyle(e).display!=='none'&&r.width>0&&r.height>0; }).length,s);
    // 1. prose per section on the first screen
    const W=await p.evaluate(h=>{ const out=[]; const vis=e=>{ const r=e.getBoundingClientRect(); const cs=getComputedStyle(e); return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.opacity!=='0'; };
      for(const s of document.querySelectorAll('main#top>section, .hero')){ if(s.classList.contains('reviews')) continue; const top=s.getBoundingClientRect().top+scrollY, lim=top+h; let words=0;
        for(const e of s.querySelectorAll('p,li,dd,small')){ if(e.closest('h1,h2,h3,h4,a,button,.btn,[role=button],.hw-chips,.sec-chips,.auto-chips,dl,.calc,.ax-cap,.stats-track,.pc-chips,.inv-facts,.prop-facts,.hero-mini,.lcx-auto,[data-tip]')) continue; if(!vis(e)) continue;
          if(e.getBoundingClientRect().top+scrollY>lim) continue; if(e.querySelector('p,li')) continue; const t=(e.innerText||'').trim(); if(t) words+=t.split(/\s+/).length; }
        out.push([s.id||s.className.split(' ')[0],words]); } return out; },vp.height);
    if(phone){ const over=W.filter(x=>x[1]>MAX); ok(!over.length,L+'every section\'s first screen shows at most '+MAX+' words of prose outside a drop-down '+JSON.stringify(W)); }
    // 2. what waits behind an arrow on a phone, and is open on a laptop
    const folded=[['.td-p p','trust card sentences',3,'.td-p2 h3'],['#lcxChart .lcx-b','year bars',null,'#axCap'],['.sec-chips li','the four "Your funds stay yours" chips',4,'#hwSecT']];
    for(const [sel,what,count,tap] of folded){
      const shown=await vis(sel);
      if(phone){ ok(shown===0,L+what+' wait behind an arrow ('+shown+' shown)');
        await p.evaluate(s=>document.querySelector(s).scrollIntoView({block:'center'}),tap); await p.waitForTimeout(200); await p.click(tap); await p.waitForTimeout(500);
        const after=await vis(sel); ok(after>0,L+'a tap on the row opens '+what+' ('+after+')');
        ok((await p.getAttribute(tap,'aria-expanded'))==='true',L+'and the row says it is open');
      } else ok(count===null?shown>0:shown===count,L+what+' are open on a laptop ('+shown+')');
    }
    // 3. explanation lines: hidden on a phone, shown on a laptop
    for(const [sel,what] of [['.compound-note','the calculator note'],['.inv-calc-note','the investment calculator note'],['.company .feature>div>p:not(.eyebrow)','the company paragraph']]){
      const shown=await vis(sel); ok(phone?shown===0:shown===1,L+what+(phone?' is not shown on a phone':' is shown on a laptop')+' ('+shown+')');
    }
    // 4. the eyebrow above the picture or video
    for(const [sec,media] of [['#pricing','.mx-media'],['#invest','.inv-deal-card'],['#prop','.inv-deal-txt>.inv-title']]){ if(!await p.$(sec+' '+media)) { ok(false,L+sec+' has no '+media); continue; }
      const r=await p.evaluate(({sec,media})=>{ const s=document.querySelector(sec); const eb=[...s.querySelectorAll('.eyebrow,.inv-eyebrow')].filter(e=>{ const b=e.getBoundingClientRect(); return b.width>0&&b.height>0; }); const m=s.querySelector(media).getBoundingClientRect();
        return {n:eb.length,above:eb.length?eb[0].getBoundingClientRect().bottom<=m.top+1:false,text:eb.map(e=>e.textContent.trim())}; },{sec,media});
      ok(r.n===1,L+sec+' shows exactly one eyebrow ('+r.n+': '+r.text.join(' | ')+')');
      if(phone) ok(r.above,L+sec+' eyebrow sits above the picture or video');
    }
    // 5. one row: chips and figures
    if(phone){
      const rows=await p.evaluate(()=>{ const tops=s=>[...document.querySelectorAll(s)].filter(e=>e.getBoundingClientRect().width>0).map(e=>Math.round(e.getBoundingClientRect().top)); const one=a=>a.length>0&&Math.max(...a)-Math.min(...a)<=2;
        const chips=tops('.auto-chips li'), roll=!!document.querySelector('.stats-track.st-roll'), stats=roll?[...document.querySelectorAll('.stats-track .stat')].slice(0,3).map(e=>e.offsetTop):tops('.stats-track .stat:not([aria-hidden="true"]) b'); return {chips:one(chips)&&chips.length===3,stats:one(stats)&&stats.length===3,chipsW:[...document.querySelectorAll('.auto-chips li')].every(e=>e.scrollWidth<=e.clientWidth+1)}; });
      ok(rows.chips,L+'the three Auto Trading chips sit on one row'); ok(rows.stats,L+'the three company figures sit on one row'); ok(rows.chipsW,L+'no chip cuts its words');
    }
    ok(!errs.length,L+'no page errors '+errs.join(' | ')); await c.close();
  }
  // owner 1 January 2027, night: the sticky Activate button never shows on a device that already has an FTM account
  {
    const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}); const p=await c.newPage();
    await p.addInitScript(()=>{ try{ localStorage.setItem('ftm_customer','1'); }catch(e){} });
    await p.goto(BASE+'/'); await p.waitForTimeout(600); await p.evaluate(()=>scrollTo(0,innerHeight*2)); await p.waitForTimeout(500);
    ok(await p.evaluate(()=>!document.getElementById('mCta')&&!document.getElementById('mCtaBar')),'a device with an FTM account: the sticky Activate FTM MACHINE button is not on the page');
    await c.close();
    const c2=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}); const p2=await c2.newPage();
    await p2.goto(BASE+'/'); await p2.waitForTimeout(600); await p2.evaluate(()=>scrollTo(0,innerHeight*2)); await p2.waitForTimeout(600);
    ok(await p2.evaluate(()=>{ const e=document.getElementById('mCta'); return !!e&&e.classList.contains('on'); }),'a new visitor: the sticky button is there after the first screen');
    await c2.close();
  }
  await b.close(); console.log(fails?fails+' BROKEN':'PHONE HOME OK'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
