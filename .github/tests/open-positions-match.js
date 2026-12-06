// Open positions never show an old list (owner 6 Dec 2026: the master's open trades on the website were not those in MT5;
// the engine's /positions answered an old read with a closed HK50 trade while the account row, 4 positions and -1,061
// floating, matched MT5). The account row is the newest reading: when the trade list does not have the same number of
// trades, the site reads the account row again and, if it still disagrees, shows the row's count with "The trade list is
// updating." and no trades. A trade that has just opened (row behind the list) still shows. Phone and laptop, en and de.
// Run: node .github/tests/open-positions-match.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const {chromium}=pw; const BASE=process.argv[2]||'http://localhost:8765';
const fails=[]; const ok=(c,m)=>{console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails.push(m);};
const POS=[['USTEC','BUY',3,'26600.00','26883.00','1155.00'],['USDJPY','BUY',3.03,'160.200','160.688','480.00'],['USTEC','BUY',3.5,'26858.90','26883.00','44.00'],['HK50','BUY',11,'25500.0','25640.0','218.00'],['USTEC','BUY',3,'26893.00','26883.00','-98.00']]
  .map((x,i)=>({position_ref:'p'+i,symbol:x[0],side:x[1],volume:String(x[2]),open_price:x[3],current_price:x[4],floating_profit:x[5],swap:'0',opened_at:'2026-12-04T10:0'+i+':00Z'}));
(async()=>{
 const b=await chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{});
 const cases=[
  {name:'list older than the account (5 listed, account 4)', rows:[4,4], known:true, want:'stale'},
  {name:'list and account agree (5 and 5)', rows:[5,5], known:true, want:'list'},
  {name:'trade just opened (first row read 4, fresh read 5)', rows:[4,5], known:true, want:'list'},
  {name:'engine sends no open count', rows:[0,0], known:false, want:'list'}];
 for(const [dev,vp] of [['laptop',{width:1280,height:900}],['phone',{width:390,height:844}]]) for(const lang of ['en','de']) for(const c of cases){
  const p=await b.newPage({viewport:vp}); const errs=[], logs=[]; let reads=0; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{try{localStorage.setItem('ftm-sound','off')}catch(e){}});
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  await p.route('**/api/v1/**',r=>{const u=r.request().url();
   if(u.includes('client-log')){ logs.push(r.request().postData()||''); return r.fulfill({status:204,body:''}); }
   if(u.includes('/stats'))return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"history":[],"history_total":0}'});
   if(u.includes('/history'))return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"trades":[],"page":{"offset":0,"limit":200,"total":0}}'});
   if(u.includes('/positions'))return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,positions:POS})});
   if(/\/customer\/accounts(\?|$)/.test(u)){ const n=c.rows[Math.min(reads++,1)], a={account_id:'c0a00000-0000-4000-8000-000000000009',account_number:'51000009',name:'DERIV',currency:'USD',balance:'109019.98',equity:'107958.98',floating_profit:'-1061.00',display_status:'ACTIVE',status_reason:'OK',is_trading:true,risk_tier:'GROWTH'}; if(c.known) a.open_positions=n;
     return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,account_limit:{max:3,used:1},accounts:[a]})}); }
   if(/\/api\/v1\/community/.test(u)) return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"threads":[],"members":[],"items":[],"posts":[]}'});
   return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});});
  const setup=async()=>{ await p.waitForLoadState('load'); await p.waitForTimeout(800);
    await p.evaluate(()=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});F.session={email:'open-test@ftm.com',products:['auto'],name:'Open Test'};});
    await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))); };
  await p.goto(BASE+'/'+(lang==='en'?'':'?lang='+lang));
  try{ await setup(); }catch(e){ if(!/context was destroyed|navigation/i.test(e.message)) throw e; await setup(); }
  await p.waitForTimeout(1200); await p.evaluate(()=>FTM.livePositionsPoll&&FTM.livePositionsPoll()); await p.waitForTimeout(1500);
  const s=await p.evaluate(()=>{ const tb=document.getElementById('mOpenRows'), h=document.getElementById('mOpenHint'), e=document.getElementById('mOpenEmpty'), a=document.getElementById('mOpenAll');
    return {rows:tb?tb.querySelectorAll('tr').length:-1, hk:tb?/HK50/.test(tb.textContent):null, hint:h?h.textContent.trim():'', empty:e?!e.hidden:null, all:a?!a.hidden:null}; });
  const L=dev+' '+lang+', '+c.name+': ';
  if(c.want==='stale'){
   ok(s.rows===0 && !s.hk, L+'no trades from the old list are shown ('+s.rows+' rows)');
   ok(lang==='en' ? s.hint==='4 positions currently open. The trade list is updating.' : /^4 /.test(s.hint) && !/currently open|updating/.test(s.hint), L+'the account\'s own count with the updating note: '+JSON.stringify(s.hint));
   ok(!s.empty && !s.all, L+'neither "no open positions" nor "See all" is shown');
   ok(logs.some(x=>/positions_stale/.test(x)&&/list 5 acct 4/.test(x)), L+'the mismatch is logged for FTM ENGINE');
  } else {
   ok(s.rows===5 && s.hk, L+'the 5 trades are shown ('+s.rows+' rows)');
   ok(lang==='en' ? s.hint==='5 positions currently open.' : /^5 /.test(s.hint) && !/updating|aktualisiert/.test(s.hint), L+'the hint counts the list: '+JSON.stringify(s.hint));
   ok(!logs.some(x=>/positions_stale/.test(x)), L+'nothing is logged as stale');
  }
  ok(!errs.length, L+'no page errors ('+errs.join(' | ')+')');
  await p.close();
 }
 await b.close(); console.log(fails.length?'FAILED: '+fails.length:'OPEN POSITIONS MATCH OK'); process.exit(fails.length?1:0);
})();
