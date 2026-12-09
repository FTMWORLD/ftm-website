// Engine outage, honestly shown (9 Dec 2026). The engine answered 530 for hours that morning. The client area
// said nothing but a small "Refreshing…" and, on a device with no saved snapshot, showed zeros -- the worst
// possible answer for a financial company, because a figure we cannot confirm must never read as zero.
// From the second failed attempt the client area now says so plainly, in the visitor's language, with a
// Service status button, and the bar disappears the moment live data arrives.
// Run: node .github/tests/engine-outage.js (site on :8765)
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const ACCT={accountId:'a1',number:'7001',active:true,currency:'USD',balance:10500,equity:10500,deposits:10000,withdrawals:0};

(async()=>{ const b=await pw.chromium.launch();
  for(const [label,vp,lang] of [['laptop',{width:1280,height:900},'en'],['phone',{width:390,height:844},'en'],['phone de',{width:390,height:844},'de']]){
    const n='['+label+'] '; const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    let down=true;
    await p.route('**/api/v1/**',r=>{ const u=new URL(r.request().url()); const J=(st,o)=>r.fulfill({status:st,contentType:'application/json',body:JSON.stringify(o)});
      if(u.pathname.indexOf('/api/v1/customer/')===0){
        if(down) return J(530,{ok:false,error:'INTERNAL_SERVER_ERROR'});
        if(u.pathname==='/api/v1/customer/accounts') return J(200,{ok:true,accounts:[ACCT]});
        return J(200,{ok:true});
      }
      return J(200,{ok:true}); });
    await p.goto(BASE+'/'+(lang==='en'?'':'?lang='+lang),{waitUntil:'load'}); await p.waitForTimeout(lang==='en'?900:1600);
    await p.evaluate(()=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok')});F.session={email:'o@x.io',products:['auto'],name:'O'};});

    const bar=()=>p.evaluate(()=>{ const e=document.getElementById('liveBar');
      if(!e) return {there:false};
      const vis=!e.hidden&&getComputedStyle(e).display!=='none'&&e.offsetHeight>0;
      const btn=e.querySelector('.js-status');
      return {there:true,vis:vis,txt:(e.querySelector('p')||{}).textContent||'',btn:btn?btn.textContent.trim():'',h:e.offsetHeight,
        sw:document.documentElement.scrollWidth-document.documentElement.clientWidth}; });

    await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))).catch(()=>{});
    let v=await bar();
    ok(v.there,n+'the client area carries the outage bar');
    ok(!v.vis,n+'one failed attempt alone shows nothing (the retry may well succeed)');

    // the automatic retry (2 s) is the second attempt
    await p.waitForTimeout(4500); v=await bar();
    ok(v.vis,n+'the engine still down: the bar is shown '+JSON.stringify(v.txt.slice(0,70)));
    ok(/FTM/.test(v.txt)&&v.txt.length>30,n+'it says plainly what is happening');
    ok(!!v.btn,n+'it offers Service status: '+JSON.stringify(v.btn));
    ok(v.sw<=1,n+'the bar does not make the page scroll sideways ('+v.sw+'px)');
    if(lang==='de'){
      ok(!/cannot be loaded|Nothing is lost/.test(v.txt),n+'it is translated: '+JSON.stringify(v.txt.slice(0,70)));
      ok(/Service/.test(v.btn)||v.btn!=='Service status',n+'the button is translated or kept: '+JSON.stringify(v.btn));
    }
    // engine back
    down=false;
    await p.evaluate(()=>{ clearTimeout(FTM._liveRetryT); FTM._liveRetryT=null; return FTM.loadLive(); }).catch(()=>{});
    await p.waitForTimeout(1200); v=await bar();
    ok(!v.vis,n+'the engine answers again: the bar is gone');
    ok(!errs.length,n+'no script errors '+errs.join(' | '));
    await p.close();
  }
  await b.close(); console.log(fails?'\nFAILED: '+fails+' problem(s)':'\nENGINE OUTAGE BAR OK'); process.exit(fails?1:0); })();
