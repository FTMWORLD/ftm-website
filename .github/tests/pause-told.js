// Owner 29 December 2026, after his wife's pause test: "When the pause finally worked, there was no pop up, okay,
// trading paused, and then what will happen. And when she resumed, there was no notification to show that it's been
// resumed. These two things will exist for awareness sake." So Pause trading, Pause and close all trades and Resume
// trading each answer on screen the moment the engine has done it, in the member's own language. The Pause and close
// button in the account menu (its handler lives in index.html, behind a browser confirm) is pressed here as well.
// Run: node .github/tests/pause-told.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const row=(active)=>({ ok:true, account_limit:{max:3,used:1}, accounts:[{ account_id:'a1', account_number:'2022', currency:'USD',
  is_trading:active, balance:'1000', equity:'1000', display_status:active?'ACTIVE':'PAUSED', deposits:'1000', withdrawals:'0', risk_tier:'GROWTH' }] });
(async()=>{ const b=await pw.chromium.launch({args:['--no-sandbox']});
  for(const [lang,want] of [['en',{p:/^Trading paused\. No new trades/,c:/^Trading paused and every open trade closed/,r:/^Trading resumed\. FTM MACHINE/}],
                            ['de',{p:/^Trading pausiert\. Es werden keine neuen Trades/,c:/^Trading pausiert und alle offenen Trades/,r:/^Trading fortgesetzt\. FTM MACHINE/}]]){
    const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
    let active=true; const calls=[];
    await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
    await p.route('**/api/v1/**',r=>{ const u=r.request().url(); const m=r.request().method();
      if(/\/accounts\/a1\/pause$/.test(u)&&m==='POST'){ calls.push(r.request().postData()||''); active=false; return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}); }
      if(/\/accounts\/a1\/resume$/.test(u)&&m==='POST'){ calls.push('resume'); active=true; return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}); }
      if(/\/customer\/accounts(\?|$)/.test(u)) return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(row(active))});
      if(u.includes('/billing')) return r.fulfill({status:200,contentType:'application/json',body:'{"status":"ACTIVE"}'});
      return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}); });
    const sess=()=>{ const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});
      F.session={email:'a@ftm.com',products:['auto'],name:'A'}; };
    await p.goto(BASE+'/?lang='+lang); await p.waitForTimeout(500); await p.evaluate(sess);
    await p.goto(BASE+'/?lang='+lang); await p.waitForTimeout(500); await p.evaluate(sess);
    await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))); await p.waitForTimeout(2500);
    const L=lang+': ';
    const told=()=>p.evaluate(()=>{ const t=document.querySelector('.ftm-toast.ftm-told'); if(!t) return null; const r=t.getBoundingClientRect(); return {t:t.textContent,on:r.height>0&&r.top>=0&&r.bottom<=innerHeight}; });
    const go=async()=>{ await p.waitForTimeout(400); const m=await p.evaluate(()=>{ const w=document.getElementById('wnModal'); return w&&!w.hidden; }); if(m){ await p.evaluate(()=>document.getElementById('wnGo').click()); } await p.waitForTimeout(900); };
    const press=async sel=>{ const hit=await p.evaluate(s=>{ const b=document.querySelector(s); if(!b) return false; b.click(); return true; },sel); return hit; };
    ok(await press('#pauseTradingBtn'),L+'the account page carries the Pause trading button');
    await go(); let t=await told();
    ok(t&&want.p.test(t.t)&&t.on,L+'Pause trading answers on screen: '+JSON.stringify(t&&t.t));
    ok(calls.length===1&&!/close_open/.test(calls[0]),L+'and the engine was asked to pause, open trades kept');
    await p.waitForTimeout(1200);
    ok(await press('#pauseTradingBtn'),L+'the same button now reads Resume');
    await go(); t=await told();
    ok(t&&want.r.test(t.t)&&t.on,L+'Resume trading answers on screen: '+JSON.stringify(t&&t.t));
    ok(calls[1]==='resume',L+'and the engine was asked to resume');
    await p.waitForTimeout(1200);
    const menu=await p.evaluate(()=>{ const m=document.querySelector('#acctRows [data-menu-toggle]'); if(!m) return false; m.click(); return true; });
    ok(menu,L+'the account menu opens');
    await p.waitForTimeout(300);
    ok(await press('#acctRows [data-pauseclose]'),L+'the menu carries Pause and close all trades');
    await go(); t=await told();
    ok(t&&want.c.test(t.t)&&t.on,L+'Pause and close answers on screen: '+JSON.stringify(t&&t.t));
    ok(calls.length===3&&/close_open/.test(calls[2]),L+'and the engine was asked to pause AND close every open trade');
    ok(errs.length===0,L+'no script error '+JSON.stringify(errs));
    await p.close();
  }
  await b.close(); console.log(fails?'FAILED: '+fails:'PAUSE TOLD OK'); process.exit(fails?1:0); })();
