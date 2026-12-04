// Engine 2 Dec 2026: the MONTH boards rank an account only after 3 closed trades in the month. Owner: "I can't see Tanaya, I can't see the master".
// Every account on the board (the Since joining list) is shown on This month / Last month too: ranked ones first, the others with
// "Ranked after 3 trades this month" and no figures. The board opens on All time (owner 4 Dec 2026). Laptop and phone. Run: node .github/tests/lb-unranked.js (site on :8765)
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const MONTH=[{rank:1,nickname:'Kenny',return_pct:'2.10',closed_copies:4,wins:3},{rank:2,nickname:'Jimaren',return_pct:'1.05',closed_copies:3,wins:2}];
const ALL=[{rank:1,nickname:'Tanaya',return_pct:'40.3',closed_copies:90,wins:60,risk_tier:'GROWTH',months_on_ftm:3},{rank:2,nickname:'FTM MASTER',return_pct:'30.1',closed_copies:300,wins:200,is_master:true,months_on_ftm:14},{rank:3,nickname:'kenny',return_pct:'12',closed_copies:40,wins:30},{rank:4,nickname:'Jimaren',return_pct:'5',closed_copies:20,wins:12}];
(async()=>{ const b=await pw.chromium.launch();
  for(const [label,vp] of [['laptop',{width:1280,height:900}],['phone',{width:390,height:844}]]){
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route('**/api/v1/**',r=>{ const u=new URL(r.request().url()); const J=(st,o)=>r.fulfill({status:st,contentType:'application/json',body:JSON.stringify(o)}); const bd=u.searchParams.get('board');
      if(u.pathname==='/api/v1/customer/leaderboard') return J(200,{ok:true,board:bd,computed_at:new Date().toISOString(),rows:bd==='SINCE_CONNECT'?ALL:MONTH,you:{has_account:false},rules:{min_closed_copies:3}});
      if(u.pathname==='/api/v1/customer/leaderboard/profile') return J(200,{ok:true,profile:{opted_in:false,nickname:null}});
      if(u.pathname==='/api/v1/customer/accounts') return J(200,{ok:true,accounts:[]});
      return J(404,{ok:false}); });
    await p.goto(BASE+'/'); await p.waitForTimeout(800);
    await p.evaluate(()=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok')});F.session={email:'f@x.io',products:['auto'],name:'F'};});
    await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))).catch(()=>{}); await p.waitForTimeout(1500);
    await p.evaluate(()=>FTM.showView('board')); await p.waitForTimeout(400); await p.evaluate(()=>FTM.loadBoard&&FTM.loadBoard()); await p.waitForTimeout(1500);
    const d=await p.evaluate(()=>({label:(document.querySelector('section[data-view="board"] .lb-pick-btn span')||{}).textContent, rows:[...document.querySelectorAll('#lbLive .lb-table tbody tr b')].map(b=>b.textContent)}));
    ok(d.label==='All time' && d.rows.join(',')==='Tanaya,FTM MASTER,kenny,Jimaren','['+label+'] the leaderboard opens on All time (owner 4 Dec 2026) '+JSON.stringify(d));
    await p.click('section[data-view="board"] .lb-pick-btn'); await p.waitForTimeout(150); await p.click('section[data-view="board"] .lb-pick-menu button:has-text("This month")'); await p.waitForTimeout(1200);
    const v=await p.evaluate(()=>[...document.querySelectorAll('#lbLive .lb-table tbody tr')].map(r=>({n:r.querySelector('b').textContent, rk:r.cells[0].textContent.trim(), note:(r.querySelector('.lb-unr')||{}).textContent||'', ret:r.cells[2].textContent.trim()})));
    ok(v.map(x=>x.n).join(',')==='Kenny,Jimaren,FTM MASTER,Tanaya','['+label+'] This month shows the ranked accounts first, then the master and every other account '+JSON.stringify(v.map(x=>x.n)));
    ok(v.slice(2).every(x=>x.rk===''&&x.ret==='—'&&/Ranked after 3 trades this month/.test(x.note)) && v.slice(0,2).every(x=>!x.note&&/%/.test(x.ret)),'['+label+'] unranked accounts say "Ranked after 3 trades this month", with no figures '+JSON.stringify(v));
    ok(!errs.length,'['+label+'] no script errors '+errs.join(' | '));
    await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'LB UNRANKED OK'); process.exit(fails?1:0); })();
