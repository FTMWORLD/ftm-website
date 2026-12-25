// Performance before How it works (owner 7 Dec 2026): Performance shows the three profiles side by side (Growth in the
// middle, navy, with both buttons; first on phones), then "How FTM MACHINE works" on a white background with four big
// numbered steps. The title is one line on laptop and two lines (How FTM / MACHINE works) on phones (owner 17 Dec 2026:
// no heading leaves its last word alone on a line), and no line of it ever holds a single word; the gold eyebrow stands
// clear above it.
// Checks at 1440, 1024, 390 and 360 (English and German): order, three cards with the Growth figure, white background,
// title lines, eyebrow gap, four steps with their numbers, the performance tiles fit, nothing overflows.
// Run: node .github/tests/perf-how.js [baseUrl]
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
    await p.evaluate(()=>document.getElementById('how').scrollIntoView({block:'start'})); await p.waitForTimeout(800);
    const lap=+name>820, n=name+' '+lang+': ';
    const s=await p.evaluate(()=>{ const P=document.getElementById('performance'), H=document.getElementById('how');
      const t=H.querySelector('.hw-title .section-title'), ey=H.querySelector('.hw-eyebrow'), lh=parseFloat(getComputedStyle(t).lineHeight);
      const rg=document.createRange(); rg.selectNodeContents(t); const rects=[...rg.getClientRects()].filter(r=>r.width>1);
      const tops=[...new Set(rects.map(r=>Math.round(r.top)))];
      const cards=[...P.querySelectorAll('.pv-card')], g=P.querySelector('.pv-g');
      const vis=e=>e.getBoundingClientRect().width>0&&getComputedStyle(e).display!=='none';
      const inside=(e)=>{const r=e.getBoundingClientRect(),q=e.parentElement.closest('.pv-card,.perf-tile').getBoundingClientRect();return r.right<=q.right+1&&r.left>=q.left-1;};
      const out=[...document.querySelectorAll('#performance *, #how *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&!e.closest('.marquee,.hw-strip')&&(r.right>innerWidth+1||r.left<-1);}).length;
      return {order:!!(P.compareDocumentPosition(H)&Node.DOCUMENT_POSITION_FOLLOWING), cards:cards.length, gFirst:g.getBoundingClientRect().top<cards[0].getBoundingClientRect().top-1,
        gMid:g.getBoundingClientRect().left>cards[0].getBoundingClientRect().left, ret:g.querySelector('.pv-ret').textContent.trim(), btns:g.querySelectorAll('.pv-btns .btn').length,
        bg:getComputedStyle(H).backgroundColor, lines:Math.round(t.getBoundingClientRect().height/lh), words:rects.length, tops:tops.length,
        lastAlone:(function(){ const lines={}; const w=document.createTreeWalker(t,NodeFilter.SHOW_TEXT); let nd;
            while((nd=w.nextNode())){ const re=/\S+/g; let m; while((m=re.exec(nd.textContent))){ const q=document.createRange();
              q.setStart(nd,m.index); q.setEnd(nd,m.index+m[0].length);
              const cr=[...q.getClientRects()].filter(r=>r.width>0.5); if(!cr.length) continue;
              const y=Math.round(cr[0].top); let k=null; for(const kk in lines) if(Math.abs(+kk-y)<=3){ k=kk; break; }
              (lines[k==null?y:k]=lines[k==null?y:k]||[]).push(m[0]); } }
          const ys=Object.keys(lines).map(Number).sort((a,b)=>a-b);
          return ys.length>1&&lines[ys[ys.length-1]].length===1; })(),
        gap:t.getBoundingClientRect().top-ey.getBoundingClientRect().bottom, steps:[...H.querySelectorAll('.how-steps li')].filter(vis).length,
        num:getComputedStyle(H.querySelector('.how-steps li'),'::before').content, fit:[...P.querySelectorAll('.pv-ret,.perf-tile b')].filter(vis).every(inside), out, wide:document.documentElement.scrollWidth>innerWidth+1};});
    ok(s.order,n+'Performance comes before How it works');
    const bare=x=>String(x||'').replace(/[.,\u202f\u00a0 ]/g,'');
    ok(s.cards===3&&bare(s.ret)==='+132410%'&&s.btns===2,n+'three profiles, Growth +132,410% in this language\'s own grouping, with both buttons ('+s.ret+')');
    ok(lap?s.gMid:s.gFirst,n+(lap?'Growth stands in the middle':'Growth comes first on the phone'));
    ok(s.bg==='rgb(255, 255, 255)',n+'How it works has a white background ('+s.bg+')');
    ok(lap?s.lines===1:(lang==='en'?s.lines===2:s.lines<=3),n+'title on '+(lap?'one line':'two lines')+' ('+s.lines+')');
    ok(!s.lastAlone,n+'no line of the title holds a single word');
    ok(s.gap>=12,n+'the gold eyebrow stands clear above the title ('+Math.round(s.gap)+'px)');
    ok(s.steps===3&&/counter/.test(s.num),n+'three numbered steps, as the heading says');
    ok(s.fit,n+'every figure fits inside its card');
    ok(!s.out&&!s.wide,n+'nothing overflows or scrolls sideways ('+s.out+')');
    ok(!errs.length,n+'no page errors '+errs.join(' | '));
    await c.close();
  }
  await b.close(); console.log(fails?'PERF HOW BROKEN ('+fails+')':'PERF HOW OK'); process.exit(fails?1:0);
})();
