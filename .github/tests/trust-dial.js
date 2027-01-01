// "Your money, working around the clock" (owner 7 Dec 2026): the three cards and the stats strip became one 24-hour dial
// (market sessions, sweeping hand, automation gear, profit line inside, "24/7" in the centre) with the five markets
// around it and the three promises beside it. Phone: the dial comes first, the markets sit around it (tiny), the proof line
// under it. Under the section the figures move (sideways on laptop, upwards on phones) with Vision 2030 under them (owner 7 Dec).
// Checks: dial visible and round, 3 promises + 4 stats, markets and proof shown, nothing overflows or scrolls sideways,
// German translated, the animation runs only while the dial is on screen; laptop 1440 + phones 390 and 360.
// Run: node .github/tests/trust-dial.js [baseUrl]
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
    const off=await p.evaluate(()=>document.getElementById('tdDial').classList.contains('td-run'));
    await p.evaluate(()=>document.getElementById('tdDial').scrollIntoView({block:'center'})); await p.waitForTimeout(700);
    const s=await p.evaluate(()=>{ const d=document.getElementById('tdDial'), f=d.querySelector('.td-face').getBoundingClientRect(), sec=d.closest('section');
      const vis=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.display!=='none'&&+c.opacity>0;};
      const out=[...sec.querySelectorAll('.td-p,.td-p h3,.td-p p,.td-mk li,.td-proof,.td-core b,.td-key span')].filter(e=>{const r=e.getBoundingClientRect();return vis(e)&&(r.left<-1||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+2);}).map(e=>e.textContent.trim().slice(0,24));
      return {run:d.classList.contains('td-run'), w:f.width, h:f.height, core:d.querySelector('.td-core b').textContent.trim(),
        pill:[...sec.querySelectorAll('.td-p')].filter(vis).length, stats:sec.querySelectorAll('.stats-track .stat:not([aria-hidden])').length,
        anim:getComputedStyle(sec.querySelector('.stats-track')).animationName, vision:vis(sec.querySelector('.stats-vision'))?sec.querySelector('.stats-vision').textContent.trim():'',
        bg:getComputedStyle(sec).backgroundImage, tcol:getComputedStyle(sec.querySelector('.trust-title')).color,
        grid:getComputedStyle(sec,'::before').backgroundImage, secOp:getComputedStyle(sec).opacity, fades:sec.classList.contains('reveal'), innerFades:!!sec.querySelector(':scope>.container.reveal'),
        big:(function(){ var f=[...sec.querySelectorAll('.stats-track .stat:not([aria-hidden]) b')].map(function(b){ return parseFloat(getComputedStyle(b).fontSize); }); return f.length===3&&f[1]>f[0]*1.3&&f[1]>f[2]*1.3; })(),
        title:sec.querySelector('.trust-title').textContent.trim(), sub:sec.querySelector('.trust-head p').textContent.trim(), around:[...sec.querySelectorAll('.td-mk li')].every(e=>{const r=e.getBoundingClientRect();return r.top>=f.top-14&&r.bottom<=f.bottom+14&&r.left>=-1&&r.right<=innerWidth+1;}),
        mk:[...sec.querySelectorAll('.td-mk li')].filter(vis).map(e=>e.textContent.trim()), proof:vis(sec.querySelector('.td-proof'))?sec.querySelector('.td-proof').textContent.trim():'',
        h3:[...sec.querySelectorAll('.td-p h3')].map(e=>e.textContent.trim()), auto:d.querySelector('.td-auto').textContent.trim(),
        gridTop:sec.querySelector('.td-p1').getBoundingClientRect().top, dialTop:f.top, out, wide:document.documentElement.scrollWidth>innerWidth+1};});
    ok(!off,n+'the dial stands still while it is off screen');
    ok(s.run,n+'the dial moves while it is on screen');
    ok(s.w>=(name==='laptop'?440:280)&&Math.abs(s.w-s.h)<2,n+'the dial is big and round ('+Math.round(s.w)+'x'+Math.round(s.h)+')');
    ok(s.core==='24/7',n+'24/7 in the centre');
    ok(s.pill===3&&s.stats===3,n+'3 promises and the 3 figures are shown ('+s.pill+','+s.stats+')');
    // owner 11 Dec 2026 had the phone figures take turns; owner 1 January 2027: they sit in ONE row, the same size (vision-goals.js measures it)
    if(name==='laptop') ok(s.anim==='marquee',n+'the figures move sideways on laptop ('+s.anim+')');
    else ok(s.anim==='none',n+'phone: the figures stand still in one row ('+s.anim+')');
    ok(/2030/.test(s.vision),n+'Vision 2030 under them');
    // owner 9 Dec 2026: this section carries the navy of the homepage frame, laptop and phone, with white text on it
    ok(/11,\s*20,\s*64/.test(s.bg)&&/21,\s*42,\s*122/.test(s.bg),n+'the section has the homepage frame navy ('+s.bg.slice(0,70)+')');
    ok(/rgb\(255,\s*255,\s*255\)/.test(s.tcol),n+'the title is white on it ('+s.tcol+')');
    ok(/linear-gradient/.test(s.grid),n+'it carries the frame grid behind it');
    // owner 9 Dec 2026: "there is a spark ... it just sparks a little bit white" — the navy must never fade in from the white page
    ok(!s.fades&&s.secOp==='1'&&s.innerFades,n+'the navy is painted at once, only its contents fade in ('+s.secOp+')');
    ok(s.around,n+'the five markets sit around the dial (owner 7 Dec: on phones too)');
    // owner 1 January 2027: on a phone each promise shows only its title with an arrow; the sentence opens on a tap. Laptop unchanged.
    { const vis=s=>p.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>{const r=e.getBoundingClientRect();return getComputedStyle(e).display!=='none'&&r.width>0&&r.height>0;}).length,s);
      if(name==='laptop') ok(await vis('.trust .td-p p')===3,n+'laptop: the three sentences are in view');
      else {
        ok(await vis('.trust .td-p p')===0,n+'phone: the sentences are behind the arrow before a tap');
        await p.evaluate(()=>document.querySelector('.trust .td-p2').scrollIntoView({block:'center'})); await p.waitForTimeout(200);
        await p.click('.trust .td-p2 h3'); await p.waitForTimeout(300);
        const o=await p.evaluate(()=>{ const c=document.querySelector('.trust .td-p2'), q=c.querySelector('p').getBoundingClientRect(); return {open:c.classList.contains('td-open'), shown:q.height>0, inside:q.left>=0&&q.right<=innerWidth+1, aria:c.querySelector('h3').getAttribute('aria-expanded')}; });
        ok(o.open&&o.shown&&o.inside&&o.aria==='true',n+'a tap on the title opens its sentence on the screen '+JSON.stringify(o));
        ok(await vis('.trust .td-p p')===1,n+'only the tapped card opened');
      }
    }
    // owner 22 Dec 2026: "just money working 24/7", and it stays on one straight line on laptop and phone
    if(lang==='en') ok(s.title==='Money working 24/7'&&s.sub==='Automate your trading and investments with proven strategies.'&&/^7 of 7\s*Years in profit$/i.test(s.proof),n+'title says Money working 24/7, subtitle Automate your trading and investments; proof line without (backtest)');
    const oneLine=await p.evaluate(()=>{ const e=document.querySelector('.trust-title'); if(!e) return null;
      const cs=getComputedStyle(e), lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.2;
      return {lines:e.getBoundingClientRect().height/lh, nowrap:cs.whiteSpace.indexOf('nowrap')>-1}; });
    ok(oneLine&&oneLine.lines<1.6&&oneLine.nowrap,n+'the title is one straight line ('+(oneLine?oneLine.lines.toFixed(2):'-')+' lines)');
    ok(s.mk.length===5&&s.proof.length>5,n+'5 markets and the proof line are shown '+JSON.stringify(s.mk));
    ok(!s.out.length&&!s.wide,n+'nothing overflows or scrolls sideways '+JSON.stringify(s.out));
    if(name!=='laptop') ok(s.dialTop<s.gridTop,n+'on phones the dial comes first');
    if(lang==='de') ok(s.auto==='Automatisch'&&s.mk.includes('Aktienindizes')&&/Gewinn/.test(s.proof)&&!s.h3.includes('Verified Performance'),n+'German: '+s.auto+' / '+s.proof);
    ok(!errs.length,n+'no page errors '+errs.join(' | ').slice(0,200));
    await c.close();
  }
  await b.close(); console.log(fails?fails+' failed':'0 failed'); process.exit(fails?1:0);
})();
