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
    // owner 3 Dec 2026: a shareholder (email on the staff Shares list) sees their own page instead of the buy pop-up
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    await p.route('**/api/v1/shares',rt=>rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,holder:{name:'Ada Obi',group:'public',share:2,since:'2026-11',serial:'P-12'},investments:[{date:'2026-11-05',amount:5000,cur:'EUR',note:'1% · Stripe cs_1'},{date:'2026-12-01',amount:5000,cur:'EUR',note:'1% · Stripe cs_2'}],payouts:[{date:'2026-12-02',amount:120,cur:'EUR',kind:'dividend'}],prices:[{year:'2026',price:5000,cur:'EUR'}],rules:['Dividends are paid every December.'],events:[{title:'End of year meeting',rule:'last-saturday-december',status:'planned'}]})}));
    await p.evaluate(()=>{ window.FTM.auth=Object.assign(window.FTM.auth||{},{getAccessToken:()=>Promise.resolve('t')}); window.FTM.session={email:'ada@example.com',products:[]}; FTM.openShares(); }); await p.waitForTimeout(600);
    r=await p.evaluate(()=>{ const m=document.getElementById('shpModal'), c=m.querySelector('.ss-card').getBoundingClientRect(), t=m.innerText.replace(/\s+/g,' '); return {t, fits:c.right<=innerWidth&&c.left>=0, buy:!!m.querySelector('.shp-buy'), tiles:[...m.querySelectorAll('.shp-tiles b')].every(b=>b.scrollWidth<=b.clientWidth+1), rows:m.querySelectorAll('.shp-row').length}; });
    ok(/Your FTM shares/.test(r.t)&&/Ada Obi/.test(r.t)&&/Public shareholder/.test(r.t)&&/2%/.test(r.t)&&/€10,000/.test(r.t)&&/€120/.test(r.t)&&!/1% of FTM public shares/.test(r.t)&&r.buy&&r.fits&&r.tiles&&r.rows>=3,n+': a shareholder sees their page (share 2%, value €10,000, invested, paid out, rows) and can buy more: '+JSON.stringify({fits:r.fits,tiles:r.tiles,rows:r.rows,t:r.t.slice(0,160)}));
    await p.keyboard.press('Escape'); await p.unroute('**/api/v1/shares'); await p.route('**/api/v1/shares',rt=>rt.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"holder":null}'}));
    await p.evaluate(()=>{ window.FTM.session={email:'bob@example.com',products:[]}; FTM.openShares(); }); await p.waitForTimeout(600);
    r=await p.evaluate(()=>document.getElementById('shpModal').innerText.replace(/\s+/g,' '));
    ok(/1% of FTM public shares/.test(r)&&!/Your FTM shares/.test(r),n+': someone without shares still gets the buy pop-up');
    /* Owner 17 December 2026, with a screenshot: he filled in "Were you with FTM in the early years?" and Send
       answered "That did not work. Please try again." The month box was a type=month input, which Safari serves as
       a plain text field, so what he typed was never a month and the server refused it. It is two drop-downs now,
       and every refusal says what is wrong. */
    let sent=null;
    await p.route('**/api/v1/customer/claim',rt=>{ const q=rt.request();
      if(q.method()!=='POST') return rt.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"claim":null,"holder":false}'});
      sent=JSON.parse(q.postData()||'{}');
      return rt.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"claim":{"status":"pending"}}'}); });
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    await p.evaluate(()=>{ window.FTM.session={email:'bob@example.com',products:[]}; FTM.openShares(); }); await p.waitForTimeout(600);
    await p.evaluate(()=>{ const d=document.querySelector('#shpModal .shp-claim'); if(d) d.open=true; }); await p.waitForTimeout(150);
    let cf=await p.evaluate(()=>{ const m=document.getElementById('shpModal');
      return { mon:!!m.querySelector('#clMon'), yr:!!m.querySelector('#clYr'), old:!!m.querySelector('#clWhen'),
        mons:m.querySelectorAll('#clMon option').length, yrs:[...m.querySelectorAll('#clYr option')].map(o=>o.value).filter(Boolean) }; });
    ok(cf.mon&&cf.yr&&!cf.old&&cf.mons===13&&cf.yrs[0]===String(new Date().getFullYear()),
      n+': the month is chosen from drop-downs that work in every browser ('+cf.mons+' months, newest year '+cf.yrs[0]+')');
    await p.click('#shpModal .shp-cs'); await p.waitForTimeout(200);
    ok(await p.evaluate(()=>document.querySelector('#shpModal .shp-cm').textContent.trim())==='Tell us how much you put in.'&&sent===null,
      n+': with nothing filled in it says what is missing instead of failing');
    await p.fill('#shpModal #clAmt','28000'); await p.click('#shpModal .shp-cs'); await p.waitForTimeout(200);
    ok(await p.evaluate(()=>document.querySelector('#shpModal .shp-cm').textContent.trim())==='Choose the month and the year.'&&sent===null,
      n+': and asks for the month and the year');
    await p.selectOption('#shpModal #clMon','04'); await p.selectOption('#shpModal #clYr','2023');
    await p.click('#shpModal .shp-cs'); await p.waitForTimeout(400);
    ok(sent&&sent.when==='2023-04'&&String(sent.lost)==='28000'&&sent.cur==='EUR',
      n+': a filled note reaches FTM with a real month '+JSON.stringify(sent));
    ok(/FTM is checking your note/.test(await p.evaluate(()=>document.querySelector('#shpModal .shp-claim').innerText)),
      n+': and the member is told it is being checked');
    await p.unroute('**/api/v1/customer/claim');
    await p.route('**/api/v1/customer/claim',rt=>rt.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"claim":null,"holder":true}'}));
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    await p.evaluate(()=>FTM.openShares()); await p.waitForTimeout(600);
    ok(/You already hold FTM shares/.test(await p.evaluate(()=>document.getElementById('shpModal').innerText))&&
       await p.evaluate(()=>!document.querySelector('#shpModal #clAmt')),
      n+': a shareholder is not asked to claim at all');
    await p.unroute('**/api/v1/customer/claim');

    ok(!errs.length,n+': no script errors '+(errs[0]||'')); await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'SHARES POPUP OK'); process.exit(fails?1:0); })();
