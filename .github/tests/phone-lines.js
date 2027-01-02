// The phone comes first (owner 17 December 2026, repeating 1 December): "in the phones, I need to do more work on the
// phone... Most times you see numbers are written beyond their margin. Most times you see a word is broken into two and
// just one word making another line." So on a 360 px phone and a 390 px phone, nothing on the homepage or in the client
// area may run past its box, the page may never scroll sideways, and no heading, button, label or figure may end with a
// lone short word on a line of its own. Body prose is left alone: a sentence ending short is how prose reads.
// Run: node .github/tests/phone-lines.js [baseUrl]
let pw; try{ pw=require('playwright'); }catch(e){ pw=require('/opt/node-tools/node_modules/playwright'); }
const BASE=process.argv[2]||'http://localhost:8765';
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

const FX={ok:true,base:'USD',rates:{USD:1,EUR:0.92,GBP:0.79,NGN:1600}};
const ACC={ok:true,account_limit:{max:3,used:1},accounts:[{account_id:'f7a00000-0000-4000-8000-0000000000e1',account_number:'5739503',currency:'USD',balance:'7200.00',equity:'7410.50',display_status:'ACTIVE',status_reason:'OK',is_trading:true,deposits:'5000',withdrawals:'0'}]};
const VIEWS=['port','metrics','accounts','perf','charts','calendar','sessions','shares','aff','earn','prop','board','community'];

// Only the short, laid-out things: a heading, a button, a label, a tile, a figure. Never a paragraph of prose.
const TIGHT='h1,h2,h3,h4,.btn,button,label,.app-label,.app-tile>span,.app-tile b,.po-val b,.po-nm b,.po-leg>div,.po-tot b,.po-wdr b,.stf-tiles>div,.kv-row span,.kv-row b,.gs-go,.gs-buy,th,.pill,.chip';

function look(sel){
  const tight=[], over=[];
  document.querySelectorAll(sel).forEach(el=>{
    if(!el.offsetParent) return;
    const t=(el.textContent||'').trim(); if(!t||t.length<10) return;
    const cs=getComputedStyle(el);
    if(el.scrollWidth>el.clientWidth+2 && cs.overflow==='visible' && cs.overflowX==='visible')
      over.push((el.className||el.tagName).toString().slice(0,26)+' | '+t.slice(0,40));
    // Group every word by the line it sits on. A lone word is a last line that holds exactly one word.
    const words=t.split(/\s+/); if(words.length<3) return;
    const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT), lines={};
    let n, any=false;
    while((n=walk.nextNode())){
      const s2=n.textContent; const re=/\S+/g; let mm;
      while((mm=re.exec(s2))){
        const rr=document.createRange(); rr.setStart(n,mm.index); rr.setEnd(n,mm.index+mm[0].length);
        const rc=[...rr.getClientRects()].filter(x=>x.width>0.5&&x.height>0.5); if(!rc.length) continue;
        any=true; const y=Math.round(rc[0].top);
        let key=null; for(const k in lines){ if(Math.abs(+k-y)<=3){ key=k; break; } }
        (lines[key==null?y:key]=lines[key==null?y:key]||[]).push(mm[0]);
      }
    }
    if(!any) return;
    const ys=Object.keys(lines).map(Number).sort((x,y2)=>x-y2);
    if(ys.length<2) return;
    const lastLine=lines[String(ys[ys.length-1])]||lines[ys[ys.length-1]];
    if(lastLine && lastLine.length===1 && lastLine[0].replace(/[^\w]/g,'').length<=14)
      tight.push((el.className||el.tagName).toString().slice(0,26)+' | \u2026'+words.slice(-2).join(' '));
  });
  return {tight:[...new Set(tight)], over:[...new Set(over)],
    side: document.documentElement.scrollWidth>document.documentElement.clientWidth+1};
}

(async()=>{
  const b=await pw.chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{});
  for(const W of [360,390]){
    const c=await b.newContext({viewport:{width:W,height:820},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const p=await c.newPage();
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
    await p.waitForTimeout(2200);
    await p.evaluate(async()=>{ for(let y=0;y<document.body.scrollHeight;y+=600){ window.scrollTo(0,y); await new Promise(r=>setTimeout(r,50)); } window.scrollTo(0,0); });
    await p.waitForTimeout(1200);
    const home=await p.evaluate(look,TIGHT);
    ok(!home.side, W+'px home: the page never scrolls sideways');
    ok(!home.over.length, W+'px home: no figure or word runs past its box '+(home.over.slice(0,3).join(' \u00b7 ')||''));
    ok(!home.tight.length, W+'px home: nothing ends with one lone word on its own line '+(home.tight.slice(0,3).join(' \u00b7 ')||''));

    /* Owner 17 December 2026: no heading, button, label or figure may break badly on a phone. The company's own
       name is the worst case: on 18 December the price screen read "One plan for every market FTM" / "MACHINE
       trades." Bind a brand with a non-breaking space (or shorten the line) so it is never cut in two. */
    const split=await p.evaluate(()=>{
      const bad=[], NAMES=['FTM MACHINE','FTM Wealth Nation','FTM ENGINE'];
      const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      let n;
      while((n=w.nextNode())){
        const t=n.nodeValue; if(!t) continue;
        const el=n.parentElement;
        if(!el||el.closest('#appView,[hidden],script,style')||el.offsetParent===null) continue;
        for(const name of NAMES){
          for(let i=t.indexOf(name); i!==-1; i=t.indexOf(name,i+1)){
            const r=document.createRange(); r.setStart(n,i); r.setEnd(n,i+name.length);
            if([...r.getClientRects()].filter(x=>x.height>4&&x.width>0).length>1)
              bad.push(name+' in "'+t.slice(Math.max(0,i-18),i+name.length+12).replace(/\s+/g,' ').trim()+'"');
          }
        }
      }
      return [...new Set(bad)];
    });
    ok(!split.length, W+'px home: the FTM name is never cut across two lines '+(split.slice(0,3).join(' \u00b7 ')||''));

    // the create-your-account panel: the owner's own example
    await p.evaluate(()=>{ const o=document.getElementById('gsOverlay'); if(o){ o.hidden=false; } });
    await p.waitForTimeout(600);
    const gs=await p.evaluate(()=>{
      const o=document.getElementById('gsOverlay'); if(!o||o.hidden) return null;
      const txt=o.innerText;
      return { explain:/explains it|See Auto Trading|See Investment|See Affiliate/.test(txt), open:/Open Auto Trading/.test(txt) };
    });
    if(gs) ok(!gs.explain&&gs.open, W+'px: Create your account leads the person in, it does not promise an explanation '+JSON.stringify(gs));
    await p.evaluate(()=>{ const o=document.getElementById('gsOverlay'); if(o) o.hidden=true; });

    // the sign-up panel itself (2 January 2027: at 360 px its heading read "Create your / account")
    const su=await p.evaluate(async()=>{ if(typeof window.FTM_openSignup!=='function') return null; try{ window.FTM_openSignup(); }catch(e){ return null; } await new Promise(r=>setTimeout(r,700)); const o=document.getElementById('authOverlay'); return o&&!o.hidden; });
    if(su){
      const pane=await p.evaluate(look,TIGHT);
      ok(!pane.tight.length, W+'px sign-up panel: no heading or button ends with one lone word '+(pane.tight.slice(0,3).join(' \u00b7 ')||''));
      ok(!pane.over.length, W+'px sign-up panel: nothing runs past its box '+(pane.over.slice(0,3).join(' \u00b7 ')||''));
      await p.evaluate(()=>{ const o=document.getElementById('authOverlay'); if(o) o.hidden=true; document.body.classList.remove('auth-open'); });
    }

    await p.evaluate(()=>{ const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('t'),signOut:()=>Promise.resolve()}); F.session={email:'t@ftm.com',products:['auto','invest'],name:'Tunde Adeyemi'}; });
    await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))).catch(()=>{});
    await p.waitForTimeout(2500);
    await p.evaluate(()=>{ const a=document.getElementById('appView'); if(a){ a.hidden=false; a.style.display=''; } });

    const bad=[];
    for(const v of VIEWS){
      const went=await p.evaluate(x=>{ try{ FTM.showView(x); return true; }catch(e){ return false; } },v);
      if(!went) continue;
      await p.waitForTimeout(1100);
      const r=await p.evaluate(look,TIGHT);
      if(r.side) bad.push(v+': scrolls sideways');
      r.over.slice(0,2).forEach(x=>bad.push(v+' over: '+x));
      r.tight.slice(0,2).forEach(x=>bad.push(v+' lone word: '+x));
    }
    ok(!bad.length, W+'px client area: every view fits and reads cleanly '+(bad.slice(0,4).join(' \u00b7 ')||'('+VIEWS.length+' views)'));

    /* The trust engine is the page that proves FTM, and 27 links on the homepage lead to it, so it is held to the
       same phone standard as the homepage and the client area (19 December 2026: it had never been checked here). */
    await p.goto(BASE+'/performance.html',{waitUntil:'load'});
    await p.waitForTimeout(2500);
    await p.evaluate(async()=>{ for(let y=0;y<document.body.scrollHeight;y+=700){ window.scrollTo(0,y); await new Promise(r=>setTimeout(r,45)); } window.scrollTo(0,0); });
    await p.waitForTimeout(1500);
    const perf=await p.evaluate(look,TIGHT);
    ok(!perf.side, W+'px trust engine: the page never scrolls sideways');
    ok(!perf.over.length, W+'px trust engine: no figure or word runs past its box '+(perf.over.slice(0,3).join(' \u00b7 ')||''));
    ok(!perf.tight.length, W+'px trust engine: nothing ends with one lone word on its own line '+(perf.tight.slice(0,3).join(' \u00b7 ')||''));
    await c.close();
  }
  await b.close();
  console.log(fails?('FAILED: '+fails):'PHONE LINES OK');
  process.exit(fails?1:0);
})();
