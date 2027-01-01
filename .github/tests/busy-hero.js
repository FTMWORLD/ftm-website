// "Made for busy people" (owner approved design 1, 8 Dec 2026): the FTM client area phone stands right beside the lady, partly behind
// her body, never over her hand or her own phone; the photo, the phone and the cut-out of the lady sit on one stage so they stay
// lined up on every screen. Also: the Vision 2030 figures move plain on the page, without a white box (owner 8 Dec), and How it works
// has small blue numbers with short one-line titles (owner 8 Dec, layout A). Run: node .github/tests/busy-hero.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const w of [1440,1100,821,390,360]){ const p=await b.newPage({viewport:{width:w,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(800);
    await p.evaluate(()=>document.querySelector('.busy-band').scrollIntoView({block:'center'})); await p.waitForTimeout(1500);
    const r=await p.evaluate(()=>{ const q=s=>document.querySelector(s), R=e=>e.getBoundingClientRect();
      const st=R(q('.busy-stage')), ph=R(q('.bs-photo')), la=R(q('.bs-lady')), pn=R(q('.bs-phone')), band=R(q('.busy-band')), img=R(q('.busy-img'));
      const frameL=pn.left+pn.width*80/406, frameR=pn.left+pn.width*326/406, frameT=pn.top+pn.height*40/702, frameB=pn.top+pn.height*572/702;
      const txt=[...document.querySelectorAll('.busy-txt h2,.busy-txt p,.busy-cta')].map(e=>{ const g=document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); });
      const vis={l:Math.max(frameL,img.left),r:Math.min(frameR,img.right,la.left+la.width*0.08)};
      const loaded=[...document.querySelectorAll('.busy-stage img')].every(i=>i.complete&&i.naturalWidth>0);
      const pW=R(q('.busy-txt p')).width, tW=R(q('.busy-txt')).width;
      const strip=[...document.querySelectorAll('.busy-strip li')].map(li=>li.textContent.trim());
      const stripShown=getComputedStyle(q('.busy-strip')).display!=='none';
      const stats=getComputedStyle(q('.stats-marquee'));
      const nums=[...document.querySelectorAll('#how .how-steps li')].map(li=>{ const c=getComputedStyle(li,'::before'); return {fs:parseFloat(c.fontSize), color:c.color}; });
      const titles=[...document.querySelectorAll('#how .how-steps li > b')].map(t=>({t:t.textContent.trim(), lines:Math.round(R(t).height/parseFloat(getComputedStyle(t).lineHeight)), fw:getComputedStyle(t).fontWeight}));
      const go=[...document.querySelectorAll('#how .how-steps li > .hw-go')].map(a=>Math.round(R(a).top)), cols=getComputedStyle(q('#how .how-steps')).gridTemplateColumns.split(' ').length;
      const rows=[]; for(let i=0;i<go.length;i+=cols) rows.push(go.slice(i,i+cols));
      const intro=q('#how .hw-intro .perf-sub'), il=Math.round(R(intro).height/parseFloat(getComputedStyle(intro).lineHeight));
      return {go, cols, goLine:cols===1||rows.every(r=>Math.max(...r)-Math.min(...r)<=1), il, loaded, video:!!q('.busy-band video'), photoMatch:Math.abs(ph.width-st.width)<1.5&&Math.abs(ph.left-st.left)<1.5,
        ladyOnPhoto:Math.abs(la.left-(st.left+st.width*926/1600))<2&&Math.abs(la.width-st.width*674/1600)<2&&Math.abs(la.top-(st.top+st.height*17/885))<2,
        phoneShown:vis.r-vis.l>Math.min(60,img.width*0.12)&&frameT>=img.top-1&&frameB<=img.bottom+1,
        clearOfText:innerWidth<=820||txt.every(t=>t.right<=frameL+2), tr:Math.round(Math.max(...txt.map(t=>t.right))), fl:Math.round(frameL), strip, stripShown, pFull:innerWidth>820||pW>tW*0.8, wide:document.documentElement.scrollWidth>innerWidth+1,
        stats:{bg:stats.backgroundColor, sh:stats.boxShadow}, nums, titles, w:innerWidth};
    });
    const L=w+'px: ';
    ok(r.loaded && !r.video, L+'the photo, the FTM phone and the lady load, with no video (a moving video would pull her away from the phone)');
    ok(r.photoMatch && r.ladyOnPhoto, L+'the lady sits exactly on her place in the photo, in front of the phone');
    ok(r.phoneShown, L+'the FTM phone is on screen beside her');
    ok(r.clearOfText, L+'the heading, line and button stay clear of the phone (text ends '+r.tr+', phone starts '+r.fl+')');
    ok(r.strip.length===3 && /Every trade/.test(r.strip[0]), L+'the navy strip keeps its three facts ('+r.strip.join(' · ')+')');
    ok(r.stripShown===(w>820), L+(w>820?'the navy strip is shown on a laptop':'the navy strip is hidden on a phone (owner 1 Jan 2027)'));
    ok((r.stats.bg==='rgba(0, 0, 0, 0)'||r.stats.bg==='transparent') && r.stats.sh==='none', L+'Vision 2030 figures have no white box ('+JSON.stringify(r.stats)+')');
    ok(r.nums.length===3 && r.nums.every(n=>n.fs<=60 && /rgb\(21, 42, 122\)/.test(n.color)), L+'How it works numbers are small and blue ('+JSON.stringify(r.nums[0])+')');
    ok(r.titles.map(t=>t.t).join('|')==='Subscribe|Link trading account|FTM starts trading' && r.titles.every(t=>t.lines===1 && +t.fw>=800), L+'How it works titles are short, bold and on one line ('+JSON.stringify(r.titles.map(t=>t.lines))+')');
    ok(r.pFull, L+'on phones the line under the heading uses the full width');
    ok(r.goLine, L+'the gold links of the steps sit on one line ('+r.go.join(',')+')');
    ok(r.w<1001||r.il===1, L+'"No software. Runs in the cloud." fits on one line ('+r.il+' lines)');
    ok(!r.wide, L+'no sideways scroll');
    ok(!errs.length, L+'no script errors '+(errs[0]||'')); await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'BUSY HERO OK'); process.exit(fails?1:0); })();
