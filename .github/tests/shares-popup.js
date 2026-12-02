// FTM shares (owner 2 Dec 2026): the investment section's "FTM shares" button and the client-area menu item open the share pop-up:
// the projection, 1 share = 1% = 5,000€, buy (only with an FTM account; Stripe link, or an email to FTM until the link is set), See performance.
// Run: node .github/tests/shares-popup.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const [n,vp] of [['laptop',{width:1366,height:850}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]){
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(700);
    ok(await p.evaluate(()=>!/Investor log in/.test(document.querySelector('.inv-cta').textContent)&&!!document.querySelector('.inv-cta .js-shares')),n+': the investment section has "FTM shares" instead of "Investor log in"');
    await p.evaluate(()=>document.querySelector('.inv-cta .js-shares').scrollIntoView({block:'center'})); await p.waitForTimeout(300); await p.click('.inv-cta .js-shares'); await p.waitForTimeout(400);
    let r=await p.evaluate(()=>{ const m=document.getElementById('shpModal'), c=m.querySelector('.ss-card').getBoundingClientRect(); return {open:!m.hidden, t:m.innerText.replace(/\s+/g,' '), join:!!m.querySelector('.shp-join'), buy:!!m.querySelector('.shp-buy'), perf:(m.querySelector('.shp-perf')||{}).getAttribute&&m.querySelector('.shp-perf').getAttribute('href'), fits:c.left>=0&&c.right<=innerWidth}; });
    ok(r.open&&/\$1 trillion company by 2030/.test(r.t)&&/5,000€/.test(r.t)&&/1% of FTM public shares/.test(r.t)&&r.join&&!r.buy&&r.perf==='/performance.html'&&r.fits,n+': logged out, the pop-up shows the projection, the price and asks to create an account first '+JSON.stringify({join:r.join,fits:r.fits}));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    await p.evaluate(()=>{ window.FTM.session={email:'ada@example.com',products:[]}; FTM.openShares(); }); await p.waitForTimeout(300);
    r=await p.evaluate(()=>{ const a=document.querySelector('#shpModal .shp-buy'); return a?{href:a.getAttribute('href'),t:a.textContent}:null; });
    ok(r&&/Buy 1 share/.test(r.t)&&/(buy\.stripe\.com|mailto:ftmwebnation@gmail\.com)/.test(r.href)&&/ada%40example\.com|ada@example\.com/.test(decodeURIComponent(r.href)),n+': with an account, the pop-up shows "Buy 1 share · 5,000€" '+JSON.stringify(r));
    ok(await p.evaluate(()=>!!document.querySelector('#appView .app-nav-item.nav-shares')),n+': the client area menu has "FTM shares"');
    ok(!errs.length,n+': no script errors '+(errs[0]||'')); await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'SHARES POPUP OK'); process.exit(fails?1:0); })();
