// Dashboard cards on laptop and phone: a card footer (label + figure, e.g. "Current streak  2 trades · 2 days") never breaks
// inside the figure. When the line is too narrow the whole figure moves under the label (4 Dec 2026: at 1280 px the
// Best win streak card showed "2 trades · 2" / "days"). Run: node .github/tests/rg-foot-wrap.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const J=b=>({status:200,contentType:'application/json',body:JSON.stringify(b)});
(async()=>{ const b=await pw.chromium.launch();
  for(const [w,h,mob] of [[1024,768,0],[1280,800,0],[1366,768,0],[1440,900,0],[1920,1080,0],[390,844,1],[360,740,1]]){
    const c=await b.newContext(mob?{viewport:{width:w,height:h},isMobile:true,hasTouch:true}:{viewport:{width:w,height:h}});
    await c.addInitScript(()=>{ try{ localStorage.setItem('ftm_nudge','1'); localStorage.setItem('ftm_nudge_c','9'); localStorage.setItem('ftm-sound','off'); }catch(e){} });
    const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/**',r=>{ const u=r.request().url();
      if(/\/customer\/accounts(\?|$)/.test(u)) return r.fulfill(J({ok:true,account_limit:{max:3,used:1},accounts:[{account_id:'f7a00000-0000-4000-8000-0000000000e1',account_number:'5739503',currency:'USD',balance:'10000',equity:'10000',display_status:'ACTIVE',status_reason:'OK',is_trading:true,deposits:'10000',withdrawals:'0'}]}));
      if(u.includes('/billing')) return r.fulfill(J({status:'ACTIVE',plan:'ANNUAL'}));
      if(u.includes('/history')) return r.fulfill(J({ok:true,trades:[],page:{offset:0,limit:200,total:0}}));
      return r.fulfill(J({ok:true,positions:[]})); });
    await p.goto(BASE+'/?preview=split',{waitUntil:'load'}); await p.waitForTimeout(800);
    await p.evaluate(()=>{ const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('t'),signOut:()=>Promise.resolve()}); F.session={email:'t@ftm.com',products:['auto'],name:'T'}; });
    await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))); await p.waitForTimeout(1800);
    await p.evaluate(()=>FTM.showView('metrics')); await p.waitForTimeout(600);
    await p.evaluate(()=>{ const s=(id,t)=>{ const e=document.getElementById(id); if(e) e.textContent=t; }; s('mStreakNowT','12 trades'); s('mStreakNowD','12 days'); s('rgPF','12.34'); });
    await p.waitForTimeout(100);
    const r=await p.evaluate(()=>[...document.querySelectorAll('.rg-foot')].filter(f=>f.offsetParent).map(f=>{ const b=f.querySelector('b'), card=f.closest('.app-card'), q=b.getBoundingClientRect(), k=card.getBoundingClientRect(), lh=parseFloat(getComputedStyle(b).lineHeight)||parseFloat(getComputedStyle(b).fontSize)*1.3;
      return {txt:b.textContent.trim(), lines:Math.round(q.height/lh), inCard:q.right<=k.right+1&&q.left>=k.left-1}; }));
    const n=w+' px';
    ok(r.length>=2, n+': dashboard card footers are shown ('+r.length+')');
    ok(r.every(x=>x.lines<=1), n+': each footer figure stays on one line '+JSON.stringify(r));
    ok(r.every(x=>x.inCard), n+': footer figures stay inside their card');
    ok(!errs.length, n+': no script errors '+(errs[0]||''));
    await c.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'RG FOOT OK'); process.exit(fails?1:0); })();
