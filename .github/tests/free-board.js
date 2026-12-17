// Members without a plan see the leaderboard AND the whole FTM Community: they read, like, vote, comment and post. Private messages stay for subscribers.
// Leaderboard names open the member's community profile for everyone. Run: node .github/tests/free-board.js (site on :8765)
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const ROWS=[{rank:1,nickname:'Tanaya',return_pct:'12.33',closed_copies:9,wins:7,risk_tier:'GROWTH',is_you:false},{rank:2,nickname:'FTM MASTER',return_pct:'5.51',closed_copies:20,wins:12,is_master:true},{rank:3,nickname:'G-Marine',return_pct:'5.15',closed_copies:6,wins:4},{rank:4,nickname:'member_fff2',return_pct:'3.79',closed_copies:5,wins:3}];
const POSTS=[{id:'p1',author:{mid:'m2',nickname:'Tanaya',country:'NG',sub:true},text:'Third profit week in a row.',imgs:[],img:null,t:new Date().toISOString(),likes:2,liked:false,comments:[],tags:[],poll:null,mine:false,can_delete:false}];
(async()=>{ const b=await pw.chromium.launch();
  for(const [label,vp,products] of [['laptop no plan',{width:1280,height:900},[]],['phone no plan',{width:390,height:844},[]],['laptop paid',{width:1280,height:900},['auto']]]){
    const paid=products.length>0;
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); const finds=[];
    await p.route('**/api/v1/**',r=>{ const u=new URL(r.request().url()), pd=r.request().postData()||''; const J=(st,o)=>r.fulfill({status:st,contentType:'application/json',body:JSON.stringify(o)});
      if(u.pathname==='/api/v1/customer/leaderboard') return J(200,{ok:true,board:'MONTH',computed_at:new Date().toISOString(),rows:ROWS,you:{has_account:false},rules:{min_closed_copies:3}});
      if(u.pathname==='/api/v1/customer/leaderboard/profile') return J(200,{ok:true,profile:{opted_in:false,nickname:null}});
      if(u.pathname==='/api/v1/customer/accounts') return J(200,{ok:true,accounts:[]});
      if(u.pathname==='/api/v1/community'){ const a=(pd.match(/"action"\s*:\s*"([a-z]+)"/)||[])[1]||'';
        if(a==='find'){ finds.push(pd); return J(200,{ok:true,member:{mid:'m2',nickname:'Tanaya',country:'NG',bio:'',sub:true,followers:3,following_count:1,posts:1,since:new Date().toISOString()}}); }
        if(a==='me') return J(200,{ok:true,mid:'m1',paid,staff:false,notif_unread:0,profile:{nickname:paid?'kenny':'',bio:'',country:'',visible:paid,since:null,av:null},followers:0,following:0,blocked:[]});
        if(a==='feed') return J(200,{ok:true,staff:false,owner:false,posts:POSTS,more:false});
        if(a==='members') return J(200,{ok:true,members:[{mid:'m2',nickname:'Tanaya',country:'NG',bio:'',since:new Date().toISOString(),sub:true,followers:3,following:false,follows_you:false,following_count:1,posts:1}]});
        if(a==='threads') return J(200,{ok:true,threads:[]});
        if(a==='trending') return J(200,{ok:true,tags:[]});
        if(a==='notifs') return J(200,{ok:true,items:[],unread:0});
        if(a==='profile') return J(200,{ok:true,member:{mid:'m2',nickname:'Tanaya',country:'NG',bio:'',sub:true,followers:3,following_count:1,posts:1,since:new Date().toISOString()},posts:[]});
        return J(200,{ok:true}); }
      return J(404,{ok:false}); });
    await p.goto(BASE+'/'); await p.waitForTimeout(800);
    await p.evaluate(pr=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok')});F.session={email:'f@x.io',products:pr,name:'F'};},products);
    await p.evaluate(pr=>FTM.loadLive().then(()=>FTM.openArea('auto'))).catch(()=>{}); await p.waitForTimeout(1500);
    const free=await p.evaluate(()=>document.getElementById('appView').classList.contains('free'));
    await p.evaluate(()=>FTM.showView('board')); await p.waitForTimeout(400); await p.evaluate(()=>FTM.loadBoard&&FTM.loadBoard()); await p.waitForTimeout(1200);
    const v=await p.evaluate(()=>{ const s=document.querySelector('.app-view[data-view="board"]'); return {lock:s.querySelectorAll('.soc-lock').length, names:[...s.querySelectorAll('#lbLive .lb-table b')].map(b=>b.textContent), links:s.querySelectorAll('#lbLive [data-cm]').length}; });
    ok(free===!paid,'['+label+'] account kind recognised (free class '+free+')');
    ok(!v.lock&&v.names.join(',')==='Tanaya,FTM MASTER,G-Marine,member_fff2','['+label+'] the full leaderboard is there, with no lock card '+JSON.stringify(v));
    ok(v.links>0,'['+label+'] leaderboard names open a community profile ('+v.links+' links)');
    await p.click('#lbLive [data-cm]').catch(()=>{}); await p.waitForTimeout(700);
    ok(finds.length>0,'['+label+'] tapping a name looks that member up ('+finds.length+')');
    await p.keyboard.press('Escape'); await p.waitForTimeout(250); await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    await p.evaluate(()=>FTM.showView('community')); await p.waitForTimeout(800);
    await p.click('#cTabs button[data-tab="feed"]').catch(()=>{}); await p.waitForTimeout(1400);
    const c=await p.evaluate(()=>{ const s=document.querySelector('.app-view[data-view="community"]');
      const cards=[...s.querySelectorAll('.app-card')].filter(e=>getComputedStyle(e).display!=='none');
      const ro=document.getElementById('fdRo'), tabs=[...s.querySelectorAll('#cTabs button')].filter(e=>!e.hidden&&getComputedStyle(e).display!=='none').map(e=>e.dataset.tab);
      const cf=[...s.querySelectorAll('.fd-cform')].filter(e=>getComputedStyle(e).display!=='none').length;
      return {lock:s.querySelectorAll('.soc-lock').length, cards:cards.length, hidden:s.hidden, tabs, ro:ro?ro.textContent.trim():'', cf, posts:s.querySelectorAll('.fd-post,[data-post]').length}; });
    ok(!c.hidden&&!c.lock&&c.cards>0,'['+label+'] the Community is open, with no lock card '+JSON.stringify({lock:c.lock,cards:c.cards}));
    ok(c.tabs.indexOf('feed')!==-1&&c.tabs.indexOf('discover')!==-1&&c.tabs.indexOf('profile')!==-1,'['+label+'] the Community tabs are there ('+c.tabs.join(', ')+')');
    ok(c.posts>0,'['+label+'] the feed shows posts ('+c.posts+')');
    /* Owner 17 December 2026: Nigerian members could not comment or post. FTM Community is for every member now -
       nobody is shown a read-only line and nobody loses the comment box for having no plan. */
    ok(!c.ro,'['+label+'] nobody is told the feed is read-only');
    ok(c.cf>0,'['+label+'] the comment box is there, plan or no plan ('+c.cf+')');
    ok(!errs.length,'['+label+'] no script errors '+errs.join(' | '));
    await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'FREE BOARD OK'); process.exit(fails?1:0); })();
