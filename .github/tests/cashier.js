// Owner 2 January 2027, on the phone dashboard's Deposit · Withdraw · Pause trading row: "For mobile, put all these
// under cashier that can be found on the menu bar, remove it from the dashboard." So on a phone the client-area
// menu carries Cashier, which opens a page with the three buttons, full width and on screen; the dashboard and its
// top bar carry none of them. On a laptop nothing changes: the row stays in the top bar and there is no Cashier item.
// The buttons are the SAME elements moved, never copies, so every handler and the Pause state keep working.
// Run: node .github/tests/cashier.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const row=()=>({ ok:true, account_limit:{max:3,used:1}, accounts:[{ account_id:'a1', account_number:'2022', currency:'USD',
  is_trading:true, balance:'1000', equity:'1000', display_status:'ACTIVE', deposits:'1000', withdrawals:'0', risk_tier:'GROWTH', server:'Deriv-Demo' }] });
(async()=>{ const b=await pw.chromium.launch({args:['--no-sandbox']});
  for(const [w,h,phone] of [[360,740,true],[390,844,true],[768,1024,true],[1366,800,false]]){
    const p=await b.newPage({viewport:{width:w,height:h},isMobile:phone,hasTouch:phone}); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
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
    await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))); await p.waitForTimeout(2500);
    const L=w+'x'+h+': ';
    const seen=sel=>p.evaluate((s)=>{ const e=document.querySelector(s); if(!e) return null; const r=e.getBoundingClientRect(); return {w:r.width,h:r.height,top:r.top,bottom:r.bottom,left:r.left,right:r.right,on:r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth}; },sel);
    const nav=await seen('#appView .app-nav-item.nav-cash');
    const inBar=await p.evaluate(()=>{ const d=document.getElementById('dxDeposit'); return !!(d&&d.closest('.bar-title')&&d.getBoundingClientRect().width>0); });
    if(phone){
      ok(nav&&nav.w>0,L+'the client-area menu carries Cashier');
      ok(!inBar,L+'the dashboard top bar carries no Deposit button');
      const deskDep=await p.evaluate(()=>{ const d=document.getElementById('dxDeposit'); const v=d&&d.closest('.app-view'); return !!(d&&d.getBoundingClientRect().width>0&&!(v&&v.dataset.view==='cashier')); });
      ok(!deskDep,L+'nothing of the row is visible on the dashboard');
      await p.evaluate(()=>document.querySelector('#appView .app-nav-item.nav-cash').click()); await p.waitForTimeout(600);
      const view=await p.evaluate(()=>{ const v=document.querySelector('#appView .app-view[data-view="cashier"]'); return !!(v&&!v.hidden); });
      ok(view,L+'Cashier opens its own page');
      for(const [id,name] of [['dxDeposit','Deposit'],['dxWithdraw','Withdraw'],['dxPause','Pause trading']]){
        const r=await seen('#'+id);
        ok(r&&r.on&&r.h>=44,L+name+' is on screen and at least 44 px tall '+JSON.stringify(r&&{h:Math.round(r.h),top:Math.round(r.top),bottom:Math.round(r.bottom)}));
        ok(r&&r.w>=w*0.6,L+name+' runs across the screen');
      }
      const same=await p.evaluate(()=>document.querySelectorAll('#dxDeposit').length===1&&document.querySelectorAll('#dxWithdraw').length===1);
      ok(same,L+'the buttons are moved, not copied (one element of each name)');
      const title=await p.evaluate(()=>(document.getElementById('pageTitle')||{}).textContent||'');
      ok(/Cashier/.test(title),L+'the page is titled Cashier: '+JSON.stringify(title));
      await p.evaluate(()=>document.querySelector('#appView .app-nav-item[data-view="metrics"]').click()); await p.waitForTimeout(500);
      const back=await p.evaluate(()=>{ const d=document.getElementById('dxDeposit'); const v=d&&d.closest('.app-view'); return !!(v&&v.dataset.view==='cashier'&&v.hidden); });
      ok(back,L+'back on the dashboard the row stays in Cashier, out of sight');
    } else {
      ok(!nav||nav.w===0,L+'a laptop has no Cashier item in the menu');
      ok(inBar,L+'a laptop keeps Deposit in the top bar');
    }
    ok(errs.length===0,L+'no script error '+JSON.stringify(errs));
    await p.close();
  }
  await b.close(); console.log(fails?'FAILED: '+fails:'CASHIER OK'); process.exit(fails?1:0); })();
