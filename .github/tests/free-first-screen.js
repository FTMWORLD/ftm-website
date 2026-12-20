// The first screen a member without a subscription sees (sales loop 12 Dec 2026).
// Before: a red bar with a padlock saying "Not subscribed" was the first thing in the client area, and the one card
// that makes the case - "If you had joined FTM MACHINE…", with a real figure from the master's own closed trades -
// sat below the fold on a phone. A brand-new member met an alarm, not the proof.
// Now the bar is the FTM navy-and-gold invitation, and the proof card no longer stands on every page at all
// (owner 20 December 2026: "instead of just keeping it static there ... when you switch from different page to
// different page, because it is stuck there, that what if stuff, you don't even know if you're changing ... after
// 10 seconds this what if page will just pop up ... and it can happen again after every 2 minutes"). So the card
// comes forward by itself, in front of whatever page they are on, and closes on one tap.
// Nothing changes for a subscriber: neither the bar nor the card ever appears, exactly as before.
// Run: node .github/tests/free-first-screen.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const {chromium,devices}=pw; const BASE=process.argv[2]||'http://localhost:8765';
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const now=Date.now(), D=864e5;
// the shape the repo's own fixtures use for the FTM master preview (audit-master.js, year-table.js)
const master={account_id:'f7a00000-0000-4000-8000-0000000000a5',account_number:null,preview:true,view_only:true,currency:'USD',
  balance:'24318.44',equity:'24502.10',display_status:'ACTIVE',deposits:'10000',withdrawals:'0'};
const own={account_id:'f7a00000-0000-4000-8000-0000000000e1',account_number:'5739503',name:'DERIV',server:'Deriv-Demo',
  currency:'USD',balance:'1200',equity:'1200',deposits:'1000',display_status:'ACTIVE',status_reason:'OK',is_trading:true};
const trades=[...Array(140)].map((_,i)=>({symbol:['XAUUSD','US100','EURUSD','BTCUSD'][i%4],market:['XAUUSD','US100','EURUSD','BTCUSD'][i%4],
  side:i%3?'BUY':'SELL',volume:'0.10',net_profit:String((i%4?1:-1)*(18+i*2)),open_price:'1900',close_price:'1920',
  closed_at:new Date(now-(140-i)*8*36e5).toISOString(),opened_at:new Date(now-(140-i)*8*36e5-36e5).toISOString()}));

(async()=>{ const b=await chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{});
for(const [n,opt] of [['laptop',{viewport:{width:1366,height:900}}],['phone',devices['iPhone 13']],['small phone',{viewport:{width:360,height:640},isMobile:true,hasTouch:true}]])
for(const who of ['no subscription','subscriber']){
  const paid=who==='subscriber';
  const c=await b.newContext(opt), p=await c.newPage(), errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  await p.route('**/api/v1/**',r=>{ const u=r.request().url(), J=o=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(o)});
    if(u.includes('/stats')) return J({ok:true,history:trades,history_total:trades.length,trades_closed:trades.length,
      peak_balance:'24800',peak_balance_at:new Date(now-3*D).toISOString(),max_drawdown_closed_balance_pct:'41.2'});
    if(u.includes('/history')) return J({ok:true,trades:trades,page:{offset:0,limit:200,total:trades.length}});
    if(u.includes('/positions')) return J({ok:true,positions:[]});
    if(/\/customer\/accounts(\?|$)/.test(u)) return J({ok:true,account_limit:{max:3,used:paid?1:0},accounts:paid?[own]:[master]});
    if(u.includes('/billing')) return J(paid?{status:'ACTIVE',plan:'ANNUAL',period_end:new Date(now+300*D).toISOString()}:{status:'NONE'});
    return J({ok:true}); });
  await p.goto(BASE+'/'); await p.waitForTimeout(900);
  await p.evaluate(paid=>{ const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('t'),signOut:()=>Promise.resolve()});
    F.session={email:'new.person@example.com',products:paid?['auto']:[],name:''}; },paid);
  await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))); await p.waitForTimeout(3000);

  const r=await p.evaluate(()=>{ const V=e=>!!(e&&e.offsetParent), q=id=>document.getElementById(id);
    const bar=q('freeBar'), wi=q('wiCard');
    const bg=bar?getComputedStyle(bar).backgroundImage||'':'';
    const wiTop=(wi&&V(wi))?wi.getBoundingClientRect().top+scrollY:null;
    const bp=bar?bar.querySelector('p'):null;
    return { bar:V(bar), wi:V(wi), bg, barText:bar?(bar.innerText||'').replace(/\s+/g,' ').trim():'',
      barWords:bp?(bp.textContent||'').trim().split(/\s+/).filter(Boolean).length:99,
      cta:bar?!!bar.querySelector('.js-free-plans'):false,
      wiTop, vh:innerHeight, inFlow:!!document.querySelector('#appView .app-content > .wi-card'),
      pct:(q('wiPct')||{}).textContent||'', since:(q('wiSince')||{}).textContent||'',
      hero:V(document.querySelector('.dx-hero')), wide:document.documentElement.scrollWidth>innerWidth }; });

  if(!paid){
    ok(r.bar && r.cta, n+' no subscription: the invitation bar is there with its way in');
    ok(!/rgb\(229, 50, 62\)/.test(r.bg) && /rgb\(11, 20, 64\)/.test(r.bg), n+' no subscription: it is FTM navy, not a red alarm');
    ok(!/not subscribed/i.test(r.barText) && /real/i.test(r.barText), n+' no subscription: it says what they are watching, not that something is missing ('+r.barText.slice(0,60)+')');
    ok(r.barWords<=16, n+' no subscription: it still says it in one short line ('+r.barWords+' words, the owner\'s budget is 16)');
    ok(!r.wi && !r.inFlow, n+' no subscription: "If you had joined FTM MACHINE…" is not stuck on the page');
    const pop=await p.evaluate(async()=>{ const box=document.getElementById('wiPop'), c=document.getElementById('wiCard');
      const t0=Date.now(); while(box.hidden && Date.now()-t0<14000) await new Promise(r=>setTimeout(r,250));
      if(box.hidden) return { came:false, secs:Math.round((Date.now()-t0)/1000) };
      await new Promise(r=>setTimeout(r,500));
      const b=c.getBoundingClientRect();
      const e=document.elementFromPoint(Math.round(b.left+b.width/2),Math.round(b.top+30));
      const front=!!e&&c.contains(e), onScreen=b.top>=0&&b.bottom<=innerHeight+1&&b.width>240;
      document.getElementById('wiLater').click(); await new Promise(r=>setTimeout(r,250));
      return { came:true, front, onScreen, closed:box.hidden, w:Math.round(b.width), h:Math.round(b.height),
        box:Math.round(b.top)+'-'+Math.round(b.bottom)+' of '+innerHeight,
        pct:(document.getElementById('wiPct')||{}).textContent||'', since:(document.getElementById('wiSince')||{}).textContent||'' }; });
    ok(pop.came, n+' no subscription: it comes forward by itself after about ten seconds');
    ok(pop.front && pop.onScreen, n+' no subscription: it stands in front of the page, whole ('+pop.w+'x'+pop.h+', '+pop.box+')');
    ok(pop.closed, n+' no subscription: one tap on Not now puts it away');
    ok(/%/.test(pop.pct) && !/invalid/i.test(pop.since) && String(pop.since).length>4, n+' no subscription: it shows a real figure from a real date ('+pop.since+' '+pop.pct+')');
  } else {
    ok(!r.bar && !r.wi, n+' subscriber: neither the invitation bar nor the what-if card appears');
    ok(r.hero, n+' subscriber: their own figures are the first thing, as before');
  }
  ok(!r.wide && !errs.length, n+' '+who+': fits the screen, no script errors '+(errs[0]||''));
  await c.close();
}
await b.close(); console.log(fails?'FAILED: '+fails:'FREE FIRST SCREEN OK'); process.exit(fails?1:0); })();
