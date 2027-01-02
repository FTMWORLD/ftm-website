// Owner 2 January 2027: "I was on the feed watching a video and I tried to download it ... on the community it just
// took me away. It just took me to my profile ... it should still keep me on the feed, except I change it."
// Cause: saving a video opens the phone's share sheet, the page goes to the background, and when it comes back the
// client area redraws every view; the community view's redraw always opened the Overview tab. Now a redraw keeps the
// tab the member is on; only the menu item (a choice of their own) opens Overview.
// Run: node .github/tests/community-stay.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const row=()=>({ ok:true, account_limit:{max:3,used:1}, accounts:[{ account_id:'a1', account_number:'2022', currency:'USD',
  is_trading:true, balance:'1000', equity:'1000', display_status:'ACTIVE', deposits:'1000', withdrawals:'0', risk_tier:'GROWTH' }] });
(async()=>{ const b=await pw.chromium.launch({args:['--no-sandbox']});
  const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
  await p.route('**/api/v1/**',r=>{ const u=r.request().url();
    if(/\/customer\/accounts(\?|$)/.test(u)) return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(row())});
    if(u.includes('/billing')) return r.fulfill({status:200,contentType:'application/json',body:'{"status":"ACTIVE"}'});
    if(u.includes('/community')) return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"posts":[],"members":[],"threads":[],"me":{"id":"m1","name":"A"}}'});
    return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}); });
  const sess=()=>{ const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});
    F.session={email:'a@ftm.com',products:['auto'],name:'A'}; };
  await p.goto(BASE+'/?lang=en'); await p.waitForTimeout(500); await p.evaluate(sess);
  await p.goto(BASE+'/?lang=en'); await p.waitForTimeout(500); await p.evaluate(sess);
  await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))); await p.waitForTimeout(2000);
  await p.evaluate(()=>document.querySelector('#appView .app-nav-item[data-view="community"]').click()); await p.waitForTimeout(800);
  const tab=()=>p.evaluate(()=>{ const on=document.querySelector('#cTabs button.is-on'); const shown=[...document.querySelectorAll('.ctab')].filter(t=>!t.hidden).map(t=>t.dataset.tab); return {on:on&&on.dataset.tab, shown}; });
  let t=await tab(); ok(t.on==='overview',L('the menu item opens Overview first: ')+JSON.stringify(t));
  await p.evaluate(()=>document.querySelector('#cTabs button[data-tab="feed"]').click()); await p.waitForTimeout(600);
  t=await tab(); ok(t.on==='feed'&&t.shown.join()==='feed','the Feed tab opens: '+JSON.stringify(t));
  // The page goes to the background (the share sheet) and comes back with data older than two minutes: the client
  // area redraws every view. The feed must still be the tab on screen.
  await p.evaluate(()=>{ FTM._dataAt=Date.now()-300000; Object.defineProperty(document,'hidden',{configurable:true,get:()=>false}); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(1500);
  t=await tab(); ok(t.on==='feed'&&t.shown.join()==='feed','after the page comes back from the share sheet the Feed is still on screen: '+JSON.stringify(t));
  await p.evaluate(()=>{ if(FTM.redrawAllViews) FTM.redrawAllViews(); }); await p.waitForTimeout(600);
  t=await tab(); ok(t.on==='feed','a plain redraw of every view keeps the Feed too: '+JSON.stringify(t));
  await p.evaluate(()=>document.querySelector('#appView .app-nav-item[data-view="community"]').click()); await p.waitForTimeout(500);
  t=await tab(); ok(t.on==='overview','the member\'s own tap on the menu item still opens Overview');
  ok(errs.length===0,'no script error '+JSON.stringify(errs));
  await p.close(); await b.close(); console.log(fails?'FAILED: '+fails:'COMMUNITY STAY OK'); process.exit(fails?1:0);
  function L(s){ return s; } })();
