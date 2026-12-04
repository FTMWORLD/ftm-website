// Client area on phones: the top bar (logo, Auto Trading / Investment switch, language, menu) stays on ONE row on every
// common phone width (360-479 px), so the person's figures start higher on the first screen (4 Dec 2026: on 375-479 px
// phones the FTM word pushed the menu to a second row, 163 px instead of 119 px). The logo mark stays visible.
// Run: node .github/tests/app-bar-phone.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const J=b=>({status:200,contentType:'application/json',body:JSON.stringify(b)});
(async()=>{ const b=await pw.chromium.launch();
  for(const w of [360,375,390,412,430,479]){
    const c=await b.newContext({viewport:{width:w,height:800},isMobile:true,hasTouch:true});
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
    const r=await p.evaluate(()=>{ const bar=[...document.querySelectorAll('.app-bar.has-title')].find(e=>e.offsetParent); if(!bar) return null;
      const box=e=>{ const q=e.getBoundingClientRect(); return {top:q.top,bottom:q.bottom,left:q.left,right:q.right,w:q.width}; };
      const kids=[...bar.children].filter(e=>e.offsetParent&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0&&!e.matches('.app-title,.app-strip,[class*=title]'));
      const mark=bar.querySelector('.logo .mark');
      return {h:bar.getBoundingClientRect().height, rows:new Set(kids.map(e=>Math.round(box(e).top/10))).size, kids:kids.map(e=>e.className||e.tagName),
        mark:mark?box(mark):null, vw:innerWidth, sw:document.documentElement.scrollWidth, over:kids.some(e=>box(e).right>innerWidth+1||box(e).left<-1)}; });
    const n=w+' px';
    if(!r){ ok(false,n+': client area top bar is shown'); await c.close(); continue; }
    ok(r.h<=125, n+': top bar is one compact row ('+Math.round(r.h)+' px tall)');
    ok(r.rows===1, n+': logo, switch, language and menu sit on one line ('+r.rows+' rows: '+r.kids.join(' | ')+')');
    ok(r.mark && r.mark.w>=24, n+': FTM logo mark stays visible');
    ok(!r.over && r.sw<=r.vw, n+': nothing leaves the screen, no sideways scroll');
    ok(!errs.length, n+': no script errors '+(errs[0]||''));
    await c.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'APP BAR PHONE OK'); process.exit(fails?1:0); })();
