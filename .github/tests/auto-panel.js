// Auto Trading section, design 3 (owner 7 Dec 2026): headline and button on top, one wide navy panel with the profile
// list (each profile with its total), the big figure, best year / trades / max drawdown and seven yearly towers, then
// the three promises and the performance link. Phones keep the owner's layout of 1 Dec: the panel sits under
// "Made for busy people" and the Auto Trading text keeps its chips and button.
// Checks: laptop 1440 and 1024 wide panel, 3 profiles in a column with their totals, 7 towers, switching a profile
// changes the figure, foot link shown; phones 390 and 360: panel moved, its own link shown, 3 chips, nothing overflows;
// German translated. Run: node .github/tests/auto-panel.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const [name,opt] of [['1440',{viewport:{width:1440,height:900}}],['1024',{viewport:{width:1024,height:800}}],['390',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}],['360',{viewport:{width:360,height:640},isMobile:true,hasTouch:true}]]) for(const lang of ['en','de']){
    const c=await b.newContext(opt);
    await c.addInitScript(()=>{ try{ localStorage.setItem('ftm-sound','off'); localStorage.setItem('ftm_nudge','1'); localStorage.setItem('ftm_nudge_c','9'); }catch(e){} });
    const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
    await p.goto(BASE+'/'+(lang==='en'?'':'?lang='+lang),{waitUntil:'load'}); await p.waitForTimeout(1000);
    await p.evaluate(()=>document.getElementById('lcx').scrollIntoView({block:'center'})); await p.waitForTimeout(600);
    // The towers grow in. A fixed wait read 190px when four browsers shared the CPU (8 Dec 2026),
    // so wait until their height stops changing instead of guessing how long the machine needs.
    await p.waitForFunction(()=>{ const L=document.getElementById('lcx'); if(!L) return false;
      const h=Math.max(...[...L.querySelectorAll('.lcx-b i')].map(i=>i.getBoundingClientRect().height));
      const w=window; if(!(h>0)) return false;
      const same=w.__lcxH!==undefined&&Math.abs(w.__lcxH-h)<0.5; w.__lcxH=h; return same; },null,{timeout:15000,polling:250}).catch(()=>{});
    await p.waitForTimeout(400);
    const lap=+name>820, n=name+' '+lang+': ';
    const s=await p.evaluate(()=>{ const L=document.getElementById('lcx'), vis=e=>!!e&&e.getBoundingClientRect().width>0&&getComputedStyle(e).display!=='none';
      const bt=[...L.querySelectorAll('.lcx-seg button')].map(x=>x.getBoundingClientRect());
      const out=[...document.querySelectorAll('#auto *, #lcx *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left<-1);}).length;
      return {w:L.getBoundingClientRect().width, inAuto:!!L.closest('#auto'), inBusy:!!L.closest('.busy-band'), col:bt.length===3&&bt[1].top>bt[0].bottom-1&&Math.abs(bt[1].left-bt[0].left)<2,
        after:getComputedStyle(L.querySelector('.lcx-seg button'),'::after').content, bars:L.querySelectorAll('.lcx-b').length, barH:Math.max(...[...L.querySelectorAll('.lcx-b i')].map(i=>i.getBoundingClientRect().height)),
        footLink:vis(document.querySelector('.ax-link')), cardLink:vis(L.querySelector('.lcx-link')), chips:[...document.querySelectorAll('#auto .auto-chips li')].filter(vis).length,
        cap:L.querySelector('.ax-cap b').textContent.trim(), h3:document.querySelector('#auto h3').textContent.trim(), hb:(function(){var b=document.querySelector('#auto h3 b'),e=document.querySelector('#auto h3 em'),ey=document.querySelector('#auto .ax-copy .eyebrow');if(!b||!e)return null;var cb=getComputedStyle(b),ce=getComputedStyle(e);return {plan:b.textContent.trim(),mood:e.textContent.trim(),gold:cb.color===getComputedStyle(ey).color,strike:/line-through/.test(ce.textDecorationLine)&&ce.textDecorationColor==='rgb(212, 175, 55)',bold:+getComputedStyle(ey).fontWeight>=800};})(), ret:document.getElementById('lcRet').getAttribute('aria-label'),
        ctaVis:vis(document.querySelector('.ax-cta')), out, wide:document.documentElement.scrollWidth>innerWidth+1};});
    if(lap){
      ok(s.inAuto&&s.w>=900,n+'the panel is wide inside Auto Trading ('+Math.round(s.w)+'px)');
      ok(s.col&&/132[.,\u202f\u00a0 ]?410/.test(s.after),n+'profiles stand in a column, each with its total ('+s.after+')');
      ok(s.footLink&&!s.cardLink,n+'the performance link sits under the panel');
      ok(s.barH>=200,n+'the towers are tall ('+Math.round(s.barH)+'px)');
    } else {
      ok(s.inBusy,n+'the panel sits under "Made for busy people"');
      ok(s.cardLink,n+'the panel carries its performance link');
    }
    ok(s.bars===7,n+'seven yearly towers');
    // owner 1 January 2027: on a phone the year bars sit behind the "Every year in profit" row and open on a tap; laptop shows them at once
    { const shown=()=>p.evaluate(()=>{ const e=document.getElementById('lcxChart'); const r=e.getBoundingClientRect(); return getComputedStyle(e).display!=='none'&&r.height>0; });
      if(lap) ok(await shown(),n+'laptop: the year bars are in view');
      else {
        ok(!(await shown()),n+'phone: the year bars wait behind the row before a tap');
        await p.evaluate(()=>document.getElementById('axCap').scrollIntoView({block:'center'})); await p.waitForTimeout(200);
        await p.click('#axCap'); await p.waitForTimeout(700);
        const o=await p.evaluate(()=>{ const e=document.getElementById('lcxChart'), r=e.getBoundingClientRect(); return {h:r.height, inside:r.left>=-1&&r.right<=innerWidth+1, bars:[...e.querySelectorAll('.lcx-b')].filter(x=>x.getBoundingClientRect().width>0).length, aria:document.getElementById('axCap').getAttribute('aria-expanded')}; });
        ok(o.h>100&&o.inside&&o.bars===7&&o.aria==='true',n+'a tap on the row opens the seven bars on the screen '+JSON.stringify(o));
        await p.click('#axCap'); await p.waitForTimeout(400);
        ok(!(await shown()),n+'a second tap closes them again');
      }
    }
    ok(s.chips===3&&s.ctaVis,n+'three promises and the Explore button are shown');
    ok(!s.out&&!s.wide,n+'nothing overflows or scrolls sideways ('+s.out+')');
    ok(s.hb&&s.hb.gold&&s.hb.strike&&s.hb.bold&&(lang!=='en'||(s.hb.plan==='plan'&&s.hb.mood==='mood')),n+'"plan" in the eyebrow gold, "mood" crossed out in gold, bolder eyebrow '+JSON.stringify(s.hb));
    if(lang==='de') ok(s.hb&&s.hb.plan==='Plan'&&s.hb.mood==='Laune',n+'German keeps gold Plan and crossed Laune');
    if(lang==='de') ok(s.cap==='Jedes Jahr im Gewinn'&&s.h3!=='FTM MACHINE trades the plan, not the mood',n+'German: '+s.cap);
    if(lang==='en'&&name==='1440'){ await p.evaluate(()=>document.querySelector('.lcx-seg [data-p="2"]').click()); await p.waitForTimeout(1200);
      ok(/9,846/.test(await p.evaluate(()=>document.getElementById('lcRet').getAttribute('aria-label'))),n+'Conservative shows +9,846%'); }
    ok(!errs.length,n+'no page errors '+errs.join(' | ').slice(0,200));
    await c.close();
  }
  await b.close(); console.log(fails?fails+' failed':'0 failed'); process.exit(fails?1:0);
})();
