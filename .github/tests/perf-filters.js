// Owner 14 Dec 2026: "on the trust engine ... the person can drop it down and then can choose risk profile, can also
// choose account size, 10K, you can also choose period ... anywhere there is statistics, there should be a selector of
// periods, time frames, different categories of things concerning that chart that the person can choose in case they
// want to filter, analyze, and study." Every statistics section carries its own Account size, Period and Risk profile
// drop-down; each one filters only its own section, and the figures it shows are the real ones for that choice.
// Laptop, phone, small phone; All in one and Gold. Run: node .github/tests/perf-filters.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const WANT={growth:3,years:3,months:3,weeks:3,trades:2,risk:3,proof:1};
(async()=>{ const b=await pw.chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});
  for(const [n,vp] of [['laptop',{width:1366,height:900}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]){
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/performance.html',{waitUntil:'load'}); await p.waitForTimeout(1500);
    for(const [mk,suf,nsec] of [['all','-a',7],['gold','',6]]){
      if(mk==='gold'){ await p.evaluate(()=>{ location.hash='#mk-gold'; }); await p.waitForTimeout(800); }
      const L=n+' '+mk+': ', sel=(c,s)=>'.mblock[data-mk="'+mk+'"] select.'+c+'[data-sec="'+s+'"]';
      const h=id=>p.evaluate(i=>document.getElementById(i).textContent,id+suf);
      const bars=await p.evaluate(mk=>[...document.querySelectorAll('.mblock[data-mk="'+mk+'"] .sec-fil')].map(f=>{
        const s=[...f.querySelectorAll('select')], sec=f.closest('section').getBoundingClientRect(), r=f.getBoundingClientRect();
        return {sec:s[0].dataset.sec, cls:s.map(x=>x.className).join(','), inside:r.right<=sec.right+1&&r.left>=sec.left-1}; }),mk);
      ok(bars.length===nsec,L+'every statistics section carries a filter bar '+JSON.stringify(bars.map(x=>x.sec)));
      ok(bars.every(x=>x.cls.split(',').length===WANT[x.sec]),L+'each section carries the drop-downs it can honestly offer '+JSON.stringify(bars.map(x=>x.sec+'='+x.cls)));
      ok(bars.every(x=>x.inside),L+'every filter bar stays inside its section');
      ok(bars.filter(x=>x.cls.indexOf('sec-span')>=0).length===5,L+'the five time sections offer a period');
      const opts=await p.evaluate(s=>[...document.querySelector(s).options].map(o=>o.value),sel('sec-span','years'));
      ok(opts[0]==='all'&&opts.indexOf('y12')>0&&opts.indexOf('2024')>0,L+'the period list runs All time, Last 12 months, then the years '+JSON.stringify(opts));
      const zOpts=await p.evaluate(s=>[...document.querySelector(s).options].map(o=>o.textContent),sel('sec-size','years'));
      ok(zOpts.length>=2&&zOpts[0][0]==='$',L+'the account sizes are offered largest first '+JSON.stringify(zOpts));
      const b0={y:await h('h-years'),m:await h('h-months'),g:await h('h-growth')};
      await p.selectOption(sel('sec-span','years'),'2024'); await p.waitForTimeout(400);
      const row=(await h('t-years')).replace(/\s+/g,' ');
      const real=await p.evaluate(mk=>{ const T=DSZ(mk),p=T[curZ(mk)].g2,y=p.yearly.find(x=>x[0]==='2024'); return y?y[1]:null; },mk);
      ok(real!==null&&row.indexOf('2024')>=0&&row.indexOf((real>0?'+':'')+real.toFixed(1)+'%')>=0,L+'Year by year for 2024 alone shows the real 2024 figure '+row.slice(0,120));
      ok((await h('h-years')).indexOf('2024')===0,L+'its headline is about that period: '+await h('h-years'));
      ok(b0.m===await h('h-months')&&b0.g===await h('h-growth'),L+'choosing a period changes only that section');
      await p.selectOption(sel('sec-size','years'),await p.evaluate(s=>document.querySelector(s).options[0].value,sel('sec-size','years'))); await p.waitForTimeout(400);
      const big=await p.evaluate(mk=>{ const T=DSZ(mk),z=Object.keys(T).sort((a,b)=>b-a)[0],y=T[z].g2.yearly.find(x=>x[0]==='2024'); return y?y[1]:null; },mk);
      ok(big!==null&&(await h('t-years')).replace(/\s+/g,' ').indexOf((big>0?'+':'')+big.toFixed(1)+'%')>=0,L+'the largest account size shows its own 2024 figure ('+big+'%)');
      ok(b0.g===await h('h-growth'),L+'choosing an account size changes only that section');
      await p.selectOption(sel('sec-span','years'),'all'); await p.selectOption(sel('sec-size','years'),await p.evaluate(mk=>curZ(mk),mk)); await p.waitForTimeout(400);
      ok(b0.y===await h('h-years'),L+'back to All time the section shows what it showed before');
      await p.selectOption(sel('sec-span','risk'),'2025'); await p.waitForTimeout(400);
      ok(/drawdown was \d/.test(await h('h-risk')),L+'Risk for one year still reads as a sentence: '+await h('h-risk'));
      await p.selectOption(sel('sec-span','risk'),'all'); await p.waitForTimeout(300);
      const zs=await p.evaluate(s=>[...document.querySelector(s).options].map(o=>o.value),sel('sec-size','months'));
      const now=await p.evaluate(mk=>curZ(mk),mk); const other=zs.find(z=>z!==now);
      if(other){ await p.selectOption(sel('sec-size','months'),other); await p.waitForTimeout(400);
        const req=[]; p.on('request',r=>{ if(/\/data\/trades\//.test(r.url())) req.push(r.url()); });
        await p.click('#heat'+suf+' [data-m]'); await p.waitForTimeout(900);
        ok(req.some(u=>u.indexOf('/'+other+'/')>=0),L+'a month opened from Month by month loads that section\'s account size '+JSON.stringify(req.slice(-1)));
        await p.keyboard.press('Escape'); await p.waitForTimeout(300);
        await p.selectOption(sel('sec-size','months'),await p.evaluate(mk=>curZ(mk),mk)); await p.waitForTimeout(300); }
    }
    ok(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0,n+': nothing runs off the screen');
    ok(!errs.length,n+': no script error '+JSON.stringify(errs));
    await p.close(); }
  await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0); })();
