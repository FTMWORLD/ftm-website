// Phone first (owner 1 December 2026, repeated 17 December): most members open the client area on a phone, and a
// finger covers about 10 mm. A control drawn 22 or 35 px tall is only usable if the area that ANSWERS the tap is
// about 44 px, so the test does not measure how big a control looks - it asks the browser, with elementFromPoint,
// who answers a tap at the middle of the control and at the top and bottom edge of the 44 px area around it.
// A hit on the control, on anything inside it, or on a control that CONTAINS it (the currency arrow sits inside the
// currency button, and tapping either does the same thing) counts as answered.
// Checked on a 360 px and a 390 px phone, in the top bar and in every view of the client area.
// Run: node .github/tests/tap-targets-app.js [baseUrl]
let pw; try{ pw=require('playwright'); }catch(e){ pw=require('/opt/node-tools/node_modules/playwright'); }
const BASE=process.argv[2]||'http://localhost:8765';
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

const FX={ok:true,base:'USD',rates:{USD:1,EUR:0.92,GBP:0.79,NGN:1600}};
const ACC={ok:true,account_limit:{max:3,used:1},accounts:[{account_id:'f7a00000-0000-4000-8000-0000000000e1',account_number:'5739503',currency:'USD',balance:'7200.00',equity:'7410.50',display_status:'ACTIVE',status_reason:'OK',is_trading:true,deposits:'5000',withdrawals:'0'}]};
// 'shares' is a pop-up, not a view: it would stay open over the app and hide every control behind it.
const VIEWS=['port','metrics','accounts','perf','charts','calendar','sessions','aff','earn','prop','board','community'];
const CTRL='a,button,[role="button"],summary,select,input[type=checkbox],input[type=radio],label';
const SEL=CTRL.split(',').map(s=>'#appView '+s).join(',');

(async()=>{
  const b=await pw.chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{});
  for(const W of [360,390]){
    const c=await b.newContext({viewport:{width:W,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const p=await c.newPage();
    const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/**',r=>{ const u=r.request().url(), J=o=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(o)});
      if(/\/fx(\?|$)/.test(u)) return J(FX);
      if(/\/customer\/accounts(\?|$)/.test(u)) return J(ACC);
      if(/\/shares/.test(u)) return J({ok:true,holder:{share:1.5,since:'2026-03-04'},income:{byCur:{EUR:240000},groupPct:10,slicePct:5,payments:12},payouts:[{amount:200,cur:'EUR'}],prices:[{year:2026,price:52000,cur:'EUR'}]});
      if(/\/affiliate/.test(u)) return J({ok:true,stats:{payable:310,pending:40,paid:150,total:500,currency:'EUR'}});
      if(/\/customer\/payout(\?|$)/.test(u)) return J({ok:true,ready:1086.96,earned:1086.96,open:0,parts:{},requests:[],networks:{TRC20:{name:'USDT \u00b7 TRON (TRC-20)',coin:'USDT'},BTC:{name:'Bitcoin',coin:'BTC'}}});
      if(/\/customer\/prop-order/.test(u)) return J({ok:true,orders:[{size:100,style:'GROWTH',fee:1000,paid:'confirmed',stage:'VERIFICATION'}]});
      if(/\/billing/.test(u)) return J({status:'ACTIVE',plan:'ANNUAL'});
      if(/\/history/.test(u)) return J({ok:true,trades:[],page:{offset:0,limit:200,total:0}});
      return J({ok:true,positions:[]}); });

    await p.goto(BASE+'/',{waitUntil:'load'});
    await p.waitForTimeout(1800);
    const coarse=await p.evaluate(()=>matchMedia('(pointer:coarse)').matches);
    ok(coarse, W+'px: the client area is read as a touch screen');

    await p.evaluate(()=>{ const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('t'),signOut:()=>Promise.resolve()}); F.session={email:'t@ftm.com',products:['auto','invest'],name:'A Member'}; });
    await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))).catch(()=>{});
    await p.waitForTimeout(2200);
    await p.evaluate(()=>{ const a=document.getElementById('appView'); if(a){ a.hidden=false; a.style.display=''; } });

    const bad=[]; let seen=0, measured=0, gone=0;
    for(const v of VIEWS){
      const went=await p.evaluate(x=>{ try{ FTM.showView(x); window.scrollTo(0,0); return true; }catch(e){ return false; } },v);
      if(!went) continue;
      await p.waitForTimeout(900);
      await p.keyboard.press('Escape').catch(()=>{});
      await p.waitForTimeout(250);
      const n=await p.evaluate(s=>document.querySelectorAll(s).length,SEL);
      for(let k=0;k<n;k++){
        // The page lays out more of itself as it is scrolled, so one scrollIntoView is not enough:
        // keep scrolling until the control is really on screen and clear of the sticky bar.
        /* The What if invitation is meant to come forward on a free account (owner 20 December 2026), so after
           10 s it covers the view. It is expected, not an overlay fault: close it before the control is looked
           for, so finding it and measuring it both happen on the same page. */
        await p.evaluate(function(){ var w=document.getElementById('wiPop');
          if(w && !w.hidden){ var b=document.getElementById('wiLater'); if(b) b.click(); else w.hidden=true; } }).catch(()=>{});
        /* The control is taken ONCE and held, never looked up again by its place in the list. The client area
           lays out more of itself as it is scrolled, so a control added or dropped anywhere above shifts every
           later position: looking position k up a second time can land on a different element, or on one not
           laid out yet. That is what made this test report a control it had just measured as unmeasurable
           (26 December 2026, 144 of 145 at 390 px, on a page byte for byte identical to a green run). */
        const hv=await p.evaluateHandle(function(a){ return document.querySelectorAll(a.sel)[a.k]||null; },{sel:SEL,k:k});
        const el=hv.asElement();
        if(!el){ await hv.dispose(); continue; }
        let ready=false, nm='';
        for(let t=0;t<12;t++){
          const st=await p.evaluate(function(z){ const e=z[0], a=z[1];
            if(!e||!e.offsetParent) return null;
            const b=e.getBoundingClientRect();
            if(b.width<2||b.height<2||b.height>=44) return null;
            if(e.querySelector(a.ctrl)) return null;           // a wrapper, not the control itself
            const bar=document.querySelector('.app-bar');
            const bb=bar?bar.getBoundingClientRect().bottom:0;
            if((bar&&bar.contains(e))||(b.top>=bb+4&&b.top>=2&&b.bottom<=innerHeight-56))
              return (e.textContent||e.getAttribute('aria-label')||e.tagName).trim().replace(/\s+/g,' ').slice(0,22)||'control';
            if(b.bottom>innerHeight-56||b.top<bb+4) e.scrollIntoView({block:'center'});
            return 'again';
          },[el,{ctrl:CTRL}]).catch(()=>null);
          if(st===null) break;
          if(st!=='again'){ ready=true; nm=st; break; }
          await p.waitForTimeout(110);
        }
        if(!ready){ await hv.dispose(); continue; }
        seen++;
        const m=await p.evaluate(function(z){ const e=z[0], a=z[1];
          if(!e||!e.isConnected||!e.offsetParent) return 'gone';
          const b=e.getBoundingClientRect();
          const cx=b.left+b.width/2, cy=b.top+b.height/2;
          const mine=function(py){
            const n=document.elementFromPoint(cx,py);
            if(!n) return false;
            if(n===e||e.contains(n)) return true;
            let q=n;
            while(q){ if(q===e) return true; if(q.matches&&q.matches(a.ctrl)) return q.contains(e); q=q.parentElement; }
            return false;
          };
          const d=21;
          return {h:Math.round(b.height),w:Math.round(b.width),mid:mine(cy),up:mine(cy-d),dn:mine(cy+d),cl:(e.className||'').toString().slice(0,24)};
        },[el,{ctrl:CTRL}]).catch(()=>'gone');
        await hv.dispose();
        if(m==='gone'){ gone++; continue; }
        if(!m) continue;
        measured++;
        if(!m.mid||!m.up||!m.dn) bad.push(v+' '+m.w+'x'+m.h+' '+(m.mid?1:0)+(m.up?1:0)+(m.dn?1:0)+' '+nm+' ['+m.cl+']');
      }
    }
    const list=[...new Set(bad)];
    ok(seen>=60, W+'px: the small controls in the client area were found ('+seen+')');
    ok(measured+gone===seen, W+'px: every one of them was accounted for ('+measured+' measured, '+gone+' replaced by a refresh, of '+seen+')');
    ok(gone<=3, W+'px: the client area held still long enough to measure its controls ('+gone+' replaced mid-measure)');
    ok(!list.length, W+'px: each one answers a tap in the middle and at both edges of its 44 px area '+(list.slice(0,40).join('\n       ')||''));
    ok(!errs.length, W+'px: no script error '+(errs.slice(0,2).join(' | ')||''));
    await c.close();
  }
  await b.close();
  console.log(fails?('TAP TARGETS APP FAILED: '+fails):'TAP TARGETS APP OK');
  process.exit(fails?1:0);
})();
