// Owner 6 Dec 2026: on the trust engine, every section (account growth, year by year, month by month, week by week,
// trades, risk, any 12 months) has its own risk profile drop-down at the right of its title line; choosing a profile
// there redraws only that section. The market's Risk profile switch at the top still sets every section at once.
// Laptop, phone, small phone; All in one and Gold. Run: node .github/tests/perf-section-profile.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});
  for(const [n,vp] of [['laptop',{width:1366,height:900}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]){
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    const press=async sel=>{ if(vp.width<=600){ await p.evaluate(s=>{ const b=document.querySelector(s); const h=b&&b.closest('.mh-left'); const t=h&&h.querySelector('.pick-sum'); if(t&&!h.classList.contains('pick-open')) t.click(); },sel); await p.waitForTimeout(250); } await p.click(sel); };
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/performance.html',{waitUntil:'load'}); await p.waitForTimeout(1500);
    for(const [mk,suf,want] of [['all','-a',7],['gold','',6]]){
      if(mk==='gold'){ await p.evaluate(()=>{ location.hash='#mk-gold'; }); await p.waitForTimeout(800); }
      const L=n+' '+mk+': ';
      const info=await p.evaluate(mk=>[...document.querySelectorAll('.mblock[data-mk="'+mk+'"] select.sec-prof')].map(s=>{ const e=s.closest('.sec-top').querySelector('.eyebrow').getBoundingClientRect(), r=s.getBoundingClientRect(), sec=s.closest('section').getBoundingClientRect();
        return {sec:s.dataset.sec, v:s.value, opts:[...s.options].map(o=>o.textContent).join('/'), line:Math.abs((e.top+e.height/2)-(r.top+r.height/2))<6, under:r.top>=e.top-6, right:r.right<=sec.right+1&&(innerWidth<760||r.right>sec.right-40)}; }),mk);
      ok(info.length===want,L+want+' sections have their own drop-down '+JSON.stringify(info.map(x=>x.sec)));
      ok(info.every(x=>x.opts==='Conservative/Balanced/Growth'),L+'each offers Conservative, Balanced, Growth');
      const fit=x=>(vp.width>=760?x.line:x.under)&&x.right;
      ok(info.every(fit),L+(vp.width>=760?'each sits on its section title line, at the right ':'each sits under its section title, inside the section ')+JSON.stringify(info.filter(x=>!fit(x)).map(x=>x.sec)));
      const h=id=>p.evaluate(i=>document.getElementById(i).textContent,id+suf);
      const b0={m:await h('h-months'),y:await h('h-years'),g:await h('h-growth'),k:await p.evaluate(i=>document.getElementById(i).textContent,'kpis'+suf)};
      await p.selectOption('.mblock[data-mk="'+mk+'"] select.sec-prof[data-sec="years"]','conservative'); await p.waitForTimeout(300);
      const b1={m:await h('h-months'),y:await h('h-years'),g:await h('h-growth'),k:await p.evaluate(i=>document.getElementById(i).textContent,'kpis'+suf)};
      const yt=await p.evaluate(i=>document.getElementById(i).textContent,'t-years'+suf);
      await p.selectOption('.mblock[data-mk="'+mk+'"] select.sec-prof[data-sec="years"]','g2'); await p.waitForTimeout(300);
      ok(yt!==await p.evaluate(i=>document.getElementById(i).textContent,'t-years'+suf),L+'choosing a profile in Year by year changes its figures');
      ok(b0.m===b1.m&&b0.g===b1.g&&b0.k===b1.k,L+'the other sections stay on their own profile');
      await p.selectOption('.mblock[data-mk="'+mk+'"] select.sec-prof[data-sec="growth"]','conservative'); await p.waitForTimeout(300);
      ok(await h('h-growth')!==b0.g,L+'Account growth switches to Conservative: '+await h('h-growth'));
      await press('#p-balanced'+suf); await p.waitForTimeout(400);
      const vals=await p.evaluate(mk=>[...document.querySelectorAll('.mblock[data-mk="'+mk+'"] select.sec-prof')].map(s=>s.value),mk);
      ok(vals.every(v=>v==='balanced'),L+'the top Risk profile switch sets every section at once '+JSON.stringify(vals));
      await p.selectOption('.mblock[data-mk="'+mk+'"] select.sec-prof[data-sec="months"]','conservative'); await p.waitForTimeout(300);
      await p.click('#heat'+suf+' [data-m]'); await p.waitForTimeout(500);
      ok(/Conservative$/.test(await p.evaluate(()=>document.getElementById('m-title').textContent)),L+'a month opened from Month by month shows the profile chosen there');
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await press('#p-g2'+suf); await p.waitForTimeout(300);
    }
    ok(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0,n+': nothing runs off the screen');
    ok(!errs.length,n+': no script error '+JSON.stringify(errs));
    await p.close(); }
  await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0); })();
