// A dead price feed must never look live (9-10 Dec 2026 server outage: the engine answered every request while its own
// price-feed terminal was logged out, so equity, floating and "Updated just now" were frozen at the last tick and
// nothing on the website said so). One shared verdict, api/_lib/feed.js, is served on /api/v1/health as feed_state and
// drives the client area; balance and closed trades stay exact and are never dashed.
// Run: node .github/tests/feed-down.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const path=require('path'), fs=require('fs');

/* ---- the verdict is shared, not copied ---- */
const FEED=require('../../api/_lib/feed');
const ST=require('../../api/v1/status.js');
ok(ST._feedState===FEED.state, 'the Service status page uses the shared verdict, not its own copy');
ok(ST._FEED_MAX_AGE===FEED.MAX_AGE, 'both use the same silence limit');
ok(FEED.state({stale:true,markets:{BTCUSD:{market_closed:false,tick_age_sec:null}}}).ok===false, 'an open market with no tick at all is a dead feed');
ok(FEED.state({markets:{EURUSD:{market_closed:true,tick_age_sec:null}}}).ok===true, 'a closed market is never a fault (weekends)');
ok(FEED.state({markets:{EURUSD:{market_closed:false,tick_age_sec:2}}}).ok===true, 'prices arriving is not a fault');
ok(FEED.state(null).ok===true, 'an engine that sends no feed information is not called down');

/* ---- /api/v1/health serves it to the client area ---- */
const ECP=require.resolve('../../api/_lib/engineClient');
function health(engine){
  require.cache[ECP]={ id:ECP, filename:ECP, loaded:true, exports:{ callEngine: async()=>engine() } };
  delete require.cache[require.resolve('../../api/v1/health.js')];
  const h=require('../../api/v1/health.js');
  let out=null, code=0;
  const res={ setHeader(){}, status(c){ code=c; return this; }, json(b){ out=b; return this; } };
  return h({ method:'GET' }, res).then(()=>({ code, body: out }));
}
(async()=>{
  let r=await health(()=>({ status:200, body:{ ok:true, feed:{ stale:true, markets:{ BTCUSD:{ market_closed:false, tick_age_sec:null } } } } }));
  ok(r.code===200 && r.body.feed_state && r.body.feed_state.ok===false, 'health says feed_state.ok false while the feed is silent');
  ok(r.body.ok===true && !!r.body.feed, 'every field the engine sends is passed through untouched');
  r=await health(()=>({ status:200, body:{ ok:true, feed:{ markets:{ XAUUSD:{ market_closed:false, tick_age_sec:1 } } } } }));
  ok(r.body.feed_state.ok===true, 'health says feed_state.ok true while prices arrive');
  r=await health(()=>({ status:200, body:'plain text' }));
  ok(r.body==='plain text', 'a body that is not an object is never rewritten');
  r=await health(()=>({ status:503, body:{ ok:false, error:'ENGINE_BUSY' } }));
  ok(r.code===503 && !('feed_state' in r.body), 'a failed engine answer gets no verdict at all, rather than a reassuring one');
  r=await health(()=>{ throw new Error('tunnel down'); });
  ok(r.code===502 && r.body.error==='ENGINE_UNREACHABLE', 'an unreachable engine still answers 502, unchanged');
  delete require.cache[ECP];

  /* ---- the client area ---- */
  const b=await pw.chromium.launch();
  for(const [n,vp] of [['laptop',{width:1366,height:850}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]){
    const c=await b.newContext({viewport:vp}); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    const HOST=new URL(BASE).host; await p.route('**/*',r=>{ try{ return new URL(r.request().url()).host===HOST ? r.continue() : r.abort(); }catch(e){ return r.abort(); } }).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(600);
    ok(await p.evaluate(()=>typeof FTM.feedDown==='function' && typeof FTM.feedCheck==='function'), n+': the client area has the shared feed switch');
    ok(await p.evaluate(()=>{ const e=document.getElementById('feedBar'); return !!e && e.hidden; }), n+': the bar is there and hidden while prices arrive');
    ok(await p.evaluate(()=>{ const d=document.querySelector('.live-dot'); return !d || getComputedStyle(d).animationName!=='none'; }), n+': the live dot moves while prices arrive');
    await p.evaluate(()=>FTM.feedDown(true)); await p.waitForTimeout(150);
    ok(await p.evaluate(()=>!document.getElementById('feedBar').hidden), n+': a silent feed shows the bar');
    ok(await p.evaluate(()=>document.documentElement.classList.contains('feed-off')), n+': a silent feed is marked on the page');
    ok(await p.evaluate(()=>{ const d=document.querySelector('.live-dot'); return !d || getComputedStyle(d).animationName==='none'; }), n+': the live dot stops, so nothing pulses over a standing figure');
    ok(await p.evaluate(()=>!!document.querySelector('#feedBar .js-status')), n+': the bar offers the Service status');
    ok(await p.evaluate(()=>{ const t=document.getElementById('feedBar').innerText; return /balance/i.test(t) && !/0\.00/.test(t); }), n+': it says the balance and closed trades are still exact, and invents no figure');
    await p.evaluate(()=>FTM.feedDown(false)); await p.waitForTimeout(150);
    ok(await p.evaluate(()=>document.getElementById('feedBar').hidden && !document.documentElement.classList.contains('feed-off')), n+': when prices return the bar goes away by itself');
    ok(errs.length===0, n+': no script errors ('+errs.join(' | ')+')');
    await c.close();
  }
  await b.close();

  /* ---- the figure itself, and the stamp, stop claiming to be live ---- */
  const app=fs.readFileSync(path.join(__dirname,'../../ftm-app.js'),'utf8');
  ok((app.match(/\(F\._noLive\|\|F\._feedDown\)/g)||[]).length>=4, 'the floating figure is dashed on a silent feed as well as an unreachable engine');
  ok(!/set\('mBalance', *F\._feedDown/.test(app), 'the balance is never dashed for a silent feed: it is exact');
  const idx=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
  ok(/FTM\._noLive\|\|FTM\._feedDown/.test(idx), '"Updated just now" is not claimed while prices are not arriving');
  ok(/\.feed-off \.live-dot\{animation:none/.test(idx), 'the stopped live dot is a style rule, so it holds in every view');
  ok(!/Live prices are not arriving[^<]*<!--/.test(idx), 'no developer comment next to the new bar');

  console.log(fails? ('\n'+fails+' failed') : '\nFEED DOWN OK');
  process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
