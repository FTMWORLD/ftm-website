// The client area must stay quick on a phone (owner 18 December 2026: "I'm still experiencing some hiccup and
// lagging on the website, especially on the mobile"). What made it slow: every render of the equity chart added
// another ResizeObserver, another 2-second interval and ten more pointer listeners, so a long visit got heavier
// and heavier; and the whole home page kept animating behind the client area. Run: node .github/tests/app-speed.js (site on :8765)
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const {chromium}=(()=>{try{return require('playwright');}catch(e){return require('/opt/node-tools/node_modules/playwright');}})();
const H=36e5, t0=Date.UTC(2026,10,4,11,7);
const hist=[{type:'BALANCE',entry:'IN',time:new Date(t0).toISOString(),profit:10000,net:10000}];
const copies=[]; let bal=10000, pl=0;
for(let i=0;i<24;i++){ const p=(i%4?1:-1)*(40+i*7), tc=t0+(i+1)*6*H, to=tc-45*60e3;
  hist.push({type:'BUY',entry:'IN',position_ref:'P'+i,time:new Date(to).toISOString(),symbol:'XAUUSD',volume:1,price:1,profit:0,net:0});
  hist.push({type:'SELL',entry:'OUT',position_ref:'P'+i,time:new Date(tc).toISOString(),symbol:'XAUUSD',volume:1,price:1,profit:p,net:p});
  bal+=p; pl+=p;
  copies.push({execution_id:'e'+i,symbol:'XAUUSD',market:'XAUUSD',side:'BUY',volume:'1',open_price:'1',close_price:'1',opened_at:new Date(to).toISOString(),closed_at:new Date(tc).toISOString(),profit:String(p),net_profit:String(p),position_ref:'P'+i}); }
const stats={ok:true,history:hist.slice().reverse(),history_total:hist.length,deposits_total:10000,withdrawals_total:0,closed_pl_total:+pl.toFixed(2),trades_closed:24,wins:18,losses:6,win_rate_pct:75,
  peak_balance:+bal.toFixed(2),peak_balance_at:new Date(t0+H*30).toISOString(),max_drawdown_pct:4.2,max_drawdown_basis:'EQUITY_READINGS_EXCLUDING_DEPOSITS_WITHDRAWALS',max_drawdown_closed_balance_pct:3.1,growth_pct:+(pl/100).toFixed(2)};
(async()=>{
  const b=await chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});
  const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ try{ localStorage.setItem('ftm-sound','off'); }catch(e){}
    window.__n={int:0,ro:0,ev:0};
    const si=window.setInterval; window.setInterval=function(){ window.__n.int++; return si.apply(this,arguments); };
    const RO=window.ResizeObserver; if(RO) window.ResizeObserver=function(f){ window.__n.ro++; return new RO(f); };
    const ael=EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener=function(){ window.__n.ev++; return ael.apply(this,arguments); };
  });
  await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
  await p.route('**/i18n/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{}'}));
  await p.route('**/api/v1/**',r=>{ const u=r.request().url();
    if(u.includes('/stats')) return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(stats)});
    if(u.includes('/history')){ const q=new URL(u).searchParams, o=+q.get('offset')||0, l=+q.get('limit')||200, rv=copies.slice().reverse();
      return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,trades:rv.slice(o,o+l),page:{offset:o,limit:l,total:copies.length}})}); }
    if(u.includes('/positions')) return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"positions":[]}'});
    if(u.includes('/billing')) return r.fulfill({status:200,contentType:'application/json',body:'{"status":"ACTIVE"}'});
    if(/\/customer\/accounts(\?|$)/.test(u)) return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,account_limit:{max:3,used:1},accounts:[{account_id:'f7a00000-0000-4000-8000-0000000000a5',account_number:'2022',risk_tier:'GROWTH',currency:'USD',is_trading:true,balance:bal.toFixed(2),equity:bal.toFixed(2),display_status:'ACTIVE',deposits:'10000',withdrawals:'0'}]})});
    return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}); });
  await p.goto(BASE+'/'); await p.waitForTimeout(900);
  await p.evaluate(()=>{ const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()}); F.session={email:'a@ftm.com',products:['auto'],name:'A'}; });
  await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto')));
  await p.waitForTimeout(3000);

  const before=await p.evaluate(()=>({...window.__n}));
  await p.evaluate(()=>{ for(let i=0;i<10;i++) FTM.render(); });
  await p.waitForTimeout(600);
  const after=await p.evaluate(()=>({...window.__n}));
  const add=k=>after[k]-before[k];
  ok(add('ro')===0,'drawing the equity chart again adds no second ResizeObserver ('+add('ro')+' added by 10 renders)');
  ok(add('int')===0,'drawing it again starts no second repeating timer ('+add('int')+' added by 10 renders)');
  ok(add('ev')===0,'drawing it again adds no further pointer listeners ('+add('ev')+' added by 10 renders)');

  const paused=await p.evaluate(()=>{
    const app=document.getElementById('appView');
    const out=[].slice.call(document.querySelectorAll('main#top *')).filter(e=>{ const s=getComputedStyle(e); return s.animationName&&s.animationName!=='none'; });
    const running=out.filter(e=>getComputedStyle(e).animationPlayState!=='paused');
    const vids=[].slice.call(document.querySelectorAll('video')).filter(v=>!(app&&app.contains(v)));
    /* A pop-up or overlay opens OVER the client area, so the pause must never reach it: freezing its
       entry animation left the photo editor and the trade pop-up 14 px off the screen (18 December 2026). */
    const over=[].slice.call(document.querySelectorAll('.pk-sheet,.mdl,.auth-overlay,.faq-ov,.pk-toast,.cel,#gsOverlay'));
    const frozen=over.filter(e=>getComputedStyle(e).animationPlayState==='paused'||[].slice.call(e.querySelectorAll('*')).some(k=>getComputedStyle(k).animationPlayState==='paused'));
    return { flag:document.documentElement.classList.contains('ftm-in-app'), found:out.length, running:running.length,
      firstRunning:running.length?(running[0].id||running[0].className||running[0].tagName):'', playingVideos:vids.filter(v=>!v.paused).length,
      overlays:over.length, frozen:frozen.length, firstFrozen:frozen.length?(frozen[0].id||frozen[0].className):'' };
  });
  ok(paused.flag,'the page is marked as being in the client area');
  ok(paused.found>20&&paused.running===0,'every home-page animation stops while the client area is open ('+paused.found+' found, '+paused.running+' still running'+(paused.firstRunning?': '+paused.firstRunning:'')+')');
  ok(paused.playingVideos===0,'no video keeps playing behind the client area');
  ok(paused.overlays>5&&paused.frozen===0,'a pop-up over the client area is never frozen by the pause ('+paused.overlays+' overlays, '+paused.frozen+' frozen'+(paused.firstFrozen?': '+paused.firstFrozen:'')+')');

  const lock=await p.evaluate(()=>{
    const cs=getComputedStyle(document.documentElement), bs=getComputedStyle(document.body);
    const a=document.getElementById('appView');
    const before=window.scrollY; window.dispatchEvent(new Event('scroll'));
    return { html:cs.overflowY, body:bs.overflowY, chain:a?getComputedStyle(a).overscrollBehaviorY:'', fixed:a?getComputedStyle(a).position:'', at:before };
  });
  ok(lock.html==='hidden'&&lock.body==='hidden','the home page behind the client area cannot be scrolled by hand (html '+lock.html+', body '+lock.body+')');
  ok(lock.chain==='contain','scrolling the client area never drags the page behind it (overscroll '+lock.chain+')');

  const drawn=await p.evaluate(()=>{
    const v=n=>document.querySelector('.app-view[data-view="'+n+'"]');
    const full=n=>{ const x=v(n); return !!(x && x.textContent.replace(/\s+/g,'').length>60); };
    return ['metrics','accounts','perf','calendar','sessions','community','charts'].filter(n=>v(n)&&!full(n));
  });
  ok(drawn.length===0,'the dashboard still shows every section after it is drawn in steps ('+(drawn.join(', ')||'all drawn')+')');

  await p.evaluate(()=>{ const a=document.getElementById('appView'); if(a) a.hidden=true; });
  await p.waitForTimeout(300);
  const back=await p.evaluate(()=>document.documentElement.classList.contains('ftm-in-app'));
  ok(!back,'leaving the client area starts the home page moving again');

  ok(errs.length===0,'no script errors '+JSON.stringify(errs.slice(0,2)));
  await b.close();
  console.log(fails?('APP SPEED: '+fails+' broken'):'APP SPEED OK');
  process.exit(fails?1:0);
})().catch(e=>{ console.log('BROKEN '+e.stack); process.exit(1); });
