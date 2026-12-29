// Owner 29 December 2026, standing order: "The area of the phone is really small ... especially in the trust
// engine ... you have to scroll 4 times" before a figure. "Account size, to choose account size, blah blah blah.
// All those can be in a drop down button. You can only show that this person is seen for 100,000 account; then if
// the person wants to change, there will be a drop down there to change."
// So on a phone (360 and 390 px) every market head and the hero's market picker show ONE line with the current
// choice ("$10k · Growth", "All in one · $100k") and an arrow; the rows of buttons open under it on a tap and close
// again the moment a choice is made, with the figures redrawn for that choice. On a laptop nothing changed: the rows
// stay in view and the line is not shown. Run: node .github/tests/phone-words.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});
  for(const [n,vp] of [['phone',{width:390,height:844}],['small phone',{width:360,height:740}],['laptop',{width:1366,height:900}]]){
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/performance.html',{waitUntil:'load'}); await p.waitForTimeout(1500);
    const L=n+': ';
    const vis=s=>p.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>{ const r=e.getBoundingClientRect(); return getComputedStyle(e).display!=='none'&&r.width>0&&r.height>0; }).length,s);
    const phone=vp.width<=600;
    const sums=await p.evaluate(()=>[...document.querySelectorAll('.pick-sum')].map(e=>e.firstChild.textContent));
    ok(sums.length===8,L+'every market head and the hero picker carry a one-line summary (8) '+JSON.stringify(sums));
    ok(/^\$[\d.]+[kM]? · (Growth|Balanced|Conservative)$/.test(sums[1]||''),L+'the All in one line reads size · profile: '+JSON.stringify(sums[1]));
    ok(/^All in one · \$/.test(sums[0]||''),L+'the hero line reads market · size: '+JSON.stringify(sums[0]));
    if(phone){
      ok(await vis('.mh-left .switch')===0&&await vis('.hb-pick .jump')===0,L+'no row of choices is shown before a tap');
      ok(await vis('#mk-all .pick-sum')===1&&await vis('.hb-pick .pick-sum')===1,L+'the two summary lines of the open market are shown');
      const d=await p.evaluate(()=>{ const h=document.getElementById('mk-all').getBoundingClientRect().top; const f=[...document.querySelectorAll('.mblock[data-mk="all"] .promo, #compare-a .panel')].filter(e=>e.getBoundingClientRect().height>40)[0].getBoundingClientRect().top; return (f-h)/innerHeight; });
      ok(d<0.8,L+'the first figure of All in one (the results card) starts within the same screen as its head ('+d.toFixed(2)+' screens)');
      await p.evaluate(()=>document.getElementById('mk-all').scrollIntoView({block:'start',behavior:'instant'})); await p.waitForTimeout(200);
      const k0=await p.evaluate(()=>document.getElementById('kpis-a').textContent);
      await p.click('#mk-all .pick-sum'); await p.waitForTimeout(300);
      ok(await vis('#mk-all .switch')===2,L+'a tap on the line opens both rows of choices');
      await p.click('#mk-all .switch button[data-msz="100000"]'); await p.waitForTimeout(600);
      const a1=await p.evaluate(()=>[document.querySelector('#mk-all .pick-sum').firstChild.textContent,document.getElementById('kpis-a').textContent]);
      ok(/^\$100k · /.test(a1[0]),L+'choosing $100k rewrites the line: '+JSON.stringify(a1[0]));
      ok(await vis('#mk-all .switch')===0,L+'and closes the rows again');
      ok(a1[1]!==k0,L+'and the figures below are redrawn for $100k');
      await p.click('#mk-all .pick-sum'); await p.waitForTimeout(200); await p.click('#mk-all .switch button[data-p="conservative"]'); await p.waitForTimeout(600);
      ok(/ · Conservative$/.test(await p.evaluate(()=>document.querySelector('#mk-all .pick-sum').firstChild.textContent)),L+'choosing Conservative rewrites the line');
      await p.evaluate(()=>scrollTo({top:0,behavior:'instant'})); await p.click('.hb-pick .pick-sum'); await p.waitForTimeout(300);
      ok(await vis('.hb-pick .jump')===1,L+'the hero line opens the market picker');
      await p.click('.hb-pick .jump a[href="#mk-gold"]:not([data-jz])'); await p.waitForTimeout(700);
      const h1=await p.evaluate(()=>[document.querySelector('.hb-pick .pick-sum').firstChild.textContent,document.querySelector('.hb-pick').classList.contains('pick-open')]);
      ok(/^Gold · /.test(h1[0])&&!h1[1],L+'choosing Gold rewrites the hero line and closes the picker: '+JSON.stringify(h1[0]));
      const over=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
      ok(!over,L+'no sideways scroll');
    } else {
      ok(await vis('.pick-sum')===0,L+'no summary line on a laptop');
      ok(await vis('.mh-left .switch')===2&&await vis('.hb-pick .jump')===1,L+'the rows of choices stay in view on a laptop');
    }
    ok(errs.length===0,L+'no script error '+JSON.stringify(errs));
    await p.close();
  }
  await b.close(); console.log(fails?'FAILED: '+fails:'PHONE WORDS OK'); process.exit(fails?1:0); })();
