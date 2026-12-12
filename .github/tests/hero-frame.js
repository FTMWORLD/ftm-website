// Homepage hero as a framed card. The frame is FTM's own, not Deriv's white (owner 8 Dec 2026: "since Deriv uses white, why
// don't we do something different"): a navy fence around the hero carrying the FTM MACHINE code along the top and the market
// names down both sides, with the hero card rounded on top and the rating strip closing it below. The rating strip is centred
// with a link to our Trustpilot reviews, and on laptops the people photo ends as far from the right edge as the headline starts
// from the left, so the hero sits in the centre. Run: node .github/tests/hero-frame.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const innerW=r=>r.cw; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const w of [1920,1440,1100,821,390,360]){ const p=await b.newPage({viewport:{width:w,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(800);
    const r=await p.evaluate(()=>{ const R=e=>e.getBoundingClientRect(), h=document.querySelector('.hero'), s=document.querySelector('.hero-score'), hs=getComputedStyle(h), ss=getComputedStyle(s);
      const kids=[...document.querySelector('.hero-score-in').children].map(R).filter(k=>k.width>0&&k.height>0), L=Math.min(...kids.map(k=>k.left)), Rt=Math.max(...kids.map(k=>k.right));
      const H=R(h), S=R(s), ph=R(document.querySelector('.hero-photo')), t=R(document.querySelector('.hero h1')), a=document.querySelector('.hero-score a.hs-tp');
      return {hl:H.left, hr:innerWidth-H.right, ht:H.top+scrollY, sl:S.left, sr:innerWidth-S.right, gap:S.top-H.bottom, rTop:parseFloat(hs.borderTopLeftRadius), rBot:parseFloat(ss.borderBottomRightRadius),
        mid:Math.abs((L+Rt)/2-(S.left+S.right)/2), tp:a?a.href:'', shell:(()=>{const e=document.querySelector('.hero-shell'); if(!e) return null; const c=getComputedStyle(e); const code=document.querySelector('.shell-code'), tl=document.querySelector('.shell-tape.st-l'), tr=document.querySelector('.shell-tape.st-r');
        const vis=x=>{ if(!x) return false; const g=getComputedStyle(x); return g.display!=='none' && x.getBoundingClientRect().width>0; };
        return {bg:c.backgroundColor, code:vis(code), codeText:(code&&code.textContent||'').length, tl:vis(tl), tr:vis(tr)};})(), logo:(()=>{const e=document.querySelector('.nav .logo'); if(!e) return null; const q=R(e); return [q.left,q.right];})(), btn:(()=>{const e=[...document.querySelectorAll('.nav-right .js-start,.nav-right .btn-red')].find(x=>x.offsetParent); if(!e) return null; const q=R(e); return [q.left,q.right];})(), photoGap:H.right-ph.right, photoW:ph.width, heroW:H.width, textGap:t.left-H.left, sw:document.documentElement.scrollWidth, cw:innerWidth}; });
    const m=w<=820?0:Math.min(56,Math.max(16,w*0.0285)), top=w<=820?0:m*0.9, near=(a,b)=>Math.abs(a-b)<=1;
    ok(near(r.hl,m) && near(r.hr,m) && near(r.ht,top), w+'px: the frame sits the same distance on both sides ('+r.hl.toFixed(1)+'/'+r.hr.toFixed(1)+', top '+r.ht.toFixed(1)+', wanted '+m.toFixed(1)+')');
    const dark=(()=>{ const c=(r.shell&&r.shell.bg||'').match(/\d+/g); return c && +c[0]<40 && +c[1]<40 && +c[2]<80; })();
    ok(dark, w+'px: the frame around the hero is FTM navy, not white ('+(r.shell&&r.shell.bg)+')');
    if(w>=821) ok(r.shell.code && r.shell.codeText>200 && r.shell.tl && r.shell.tr, w+'px: the frame carries the code along the top and the market names down both sides ('+JSON.stringify(r.shell)+')');
    if(w>=821){ ok(r.logo && r.logo[0]<r.hl-4 && r.logo[1]>r.hl+4, w+'px: the FTM logo sits across the white/blue edge on the left ('+(r.logo||[]).map(x=>x.toFixed(0)).join('-')+' vs '+r.hl.toFixed(0)+')');
      ok(r.btn && r.btn[0]<innerW(r)-r.hr-4 && r.btn[1]>innerW(r)-r.hr+4, w+'px: Get started sits across the edge on the right ('+(r.btn||[]).map(x=>x.toFixed(0)).join('-')+' vs '+(innerW(r)-r.hr).toFixed(0)+')'); }
    ok(r.sl===r.hl && r.sr===r.hr && Math.abs(r.gap)<1, w+'px: the rating strip closes the same card');
    ok((w<=820?(r.rTop===0&&r.rBot===0):(r.rTop>=18&&r.rBot>=24)), w+'px: the hero card is rounded top and bottom inside the frame on laptops, square on phones (top '+r.rTop+', bottom '+r.rBot+')');
    ok(r.mid<=2, w+'px: rating strip centred (off by '+r.mid.toFixed(1)+'px)');
    ok(/trustpilot\.com\/review\/ftmwealthnation\.com/.test(r.tp), w+'px: link to our Trustpilot reviews');
    if(w>=1280){ ok(r.photoGap<=2, w+'px: the people photo reaches the right edge of the frame (gap '+r.photoGap+')');
      ok(r.photoW>=r.heroW*0.55, w+'px: the people photo fills at least 55% of the hero width ('+Math.round(r.photoW/r.heroW*100)+'%)'); }
    if(w<=820){ await p.evaluate(()=>scrollTo(0,160)); await p.waitForTimeout(600);
      const q=await p.evaluate(()=>{ const h=document.querySelector('.hero').getBoundingClientRect(), s=document.querySelector('.hero-score'); return {l:h.left, r:innerWidth-h.right, rb:parseFloat(getComputedStyle(s).borderBottomRightRadius)}; });
      ok(Math.abs(q.l-w*0.022)<=1 && Math.abs(q.r-w*0.022)<=1 && q.rb>=40, w+'px: after scrolling the frame appears on a phone ('+q.l.toFixed(1)+'/'+q.r.toFixed(1)+', radius '+q.rb+')');
      await p.evaluate(()=>scrollTo(0,0)); await p.waitForTimeout(500); }
    if(w>=1241){ const nv=await p.evaluate(()=>{ const l=document.querySelector('.nav-links').getBoundingClientRect(), h=document.querySelector('.hero').getBoundingClientRect(), lg=document.querySelector('.nav-links .lang-wrap'); return {top:l.top, heroTop:h.top, mid:Math.abs((l.left+l.right)/2-innerWidth/2), lang:!!(lg&&lg.offsetParent), bg:getComputedStyle(document.querySelector('.nav-links')).backgroundColor}; });
      ok(nv.top<nv.heroTop && nv.top>nv.heroTop-12 && nv.mid<=24 && nv.lang && /rgba\(255, 255, 255, 0\.1/.test(nv.bg), w+'px: menu pill starts just above the hero, centred, grey-white, language inside ('+JSON.stringify(nv)+')'); }
    ok(r.sw<=r.cw, w+'px: no sideways scroll');
    ok(!errs.length, w+'px: no script errors '+(errs[0]||'')); await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'HERO FRAME OK'); process.exit(fails?1:0); })();
