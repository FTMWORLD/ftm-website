// The master account's statistics are loaded at most once an hour for the day results, whatever the number of
// website instances or visitors (1 Dec 2026: 158 loads in one night logged throw-away terminals into the master
// account and the broker refused its logins). Run: node .github/tests/day-cache.js
const path=require('path'); process.env.FTM_TZ='Europe/Berlin';
// the engine client and the mail/PDF helpers are not needed here (and their packages are not installed for the tests)
for(const m of ['engineClient','mail','statementPdf']){ try{ const f=require.resolve(path.join(__dirname,'../../api/_lib/'+m+'.js')); require.cache[f]={id:f,filename:f,loaded:true,exports:{callEngine:async()=>({ok:false,status:0,body:null}),sendMail:async()=>'none',build:()=>'',Renderer:()=>null}}; }catch(e){} }
const DC=require(path.join(__dirname,'../../api/_lib/dayCache.js'));
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
// a shared bucket, as Supabase storage is shared by every instance
const bucket={}; const S={ async read(p,d){ return bucket[p]===undefined?d:JSON.parse(bucket[p]); }, async write(p,o){ bucket[p]=JSON.stringify(o); } };
let loads=0; const T0=Date.UTC(2026,11,1,9,0,0);
const h={ closed:[{closeTime:T0-3600e3*20, pl:12.5, symbol:'XAUUSD', dir:'BUY', lots:0.1, openTime:T0-3600e3*22}], M:{ seg:(a,z)=>({pl:12.5,pct:0.42}), balAt:()=>3000 } };
const master=async()=>{ loads++; return { h, reader:{id:'r'} }; };
(async()=>{
  const day='2026-12-01';
  // 40 reads from "different instances" in 50 minutes: one load
  for(let i=0;i<40;i++){ const r=await DC.get(S,master,day,{now:T0+i*75e3}); if(i===0) ok(r.from==='fresh'&&r.data&&r.data.cal&&r.data.cal.length===1,'first read builds the day from one master load ('+JSON.stringify(r.data&&{mtd:r.data.mtd,pct:r.data.c&&r.data.c.pct})+')'); }
  ok(loads===1,'40 reads in 50 minutes: the master statistics were loaded once ('+loads+')');
  // other days of the window come from the same file, no load
  const r2=await DC.get(S,master,'2026-11-20',{now:T0+40*75e3}); ok(r2.from==='cache'&&loads===1,'another day of the last 45 days is served from the shared file ('+r2.from+')');
  // after an hour: one more load
  const r3=await DC.get(S,master,day,{now:T0+3601e3}); ok(r3.from==='fresh'&&loads===2,'after an hour the next read loads once more ('+loads+')');
  // a rebuild in progress elsewhere: serve the previous result instead of loading again
  await S.write(DC.LOCKF,{at:T0+7300e3}); const r4=await DC.get(S,master,day,{now:T0+7301e3}); ok(r4.from==='stale'&&loads===2,'while another instance rebuilds, the previous result is served ('+r4.from+')');
  // preview reads use the cache like everyone else...
  await S.write(DC.LOCKF,{at:0}); let before=loads; const base=T0+7400e3; await DC.get(S,master,day,{now:base,preview:true}); await DC.get(S,master,day,{now:base+60e3,preview:true});
  ok(loads===before+1,'preview reads outside the 6 p.m. hour load like normal reads: once an hour ('+(loads-before)+')');
  // ...except once right after 18:00 Berlin (17:00 UTC on 1 Dec): the cache built before 18:00 is refreshed for the 6 p.m. post
  const six=Date.UTC(2026,11,1,17,0,0); await DC.get(S,master,day,{now:six-1500e3}); before=loads;
  const r5=await DC.get(S,master,day,{now:six+150e3,preview:true}); ok(r5.from==='fresh'&&loads===before+1,'the first preview read after 18:00 Berlin refreshes once ('+r5.from+')');
  const r6=await DC.get(S,master,day,{now:six+400e3,preview:true}); ok(r6.from==='cache'&&loads===before+1,'the next preview read in that hour is served from the cache ('+r6.from+')');
  const r7=await DC.get(S,master,day,{now:six+2000e3}); ok(r7.from==='cache'&&loads===before+1,'a normal read after it is served from the cache ('+r7.from+')');
  // the engine down and nothing cached: the error reaches the caller (the API answers UNAVAILABLE), no loop
  const S2={ async read(){ return null; }, async write(){} }; let threw=false; try{ await DC.get(S2,async()=>{ throw new Error('ENGINE_DOWN'); },day,{now:T0}); }catch(e){ threw=true; } ok(threw,'engine down with an empty cache: the error is reported, nothing invented');
  // the engine down with the day in the cache (10 Dec 2026): the homepage's live results and the social day reads keep
  // the figures we already hold, instead of going blank, for as long as the outage lasts
  const down=async()=>{ throw new Error('ENGINE_DOWN'); }; await S.write(DC.LOCKF,{at:0}); const far=T0+40*864e5;
  const r8=await DC.get(S,down,day,{now:far});
  ok(r8.from==='offline'&&r8.data&&r8.data.cal&&r8.data.cal.length===1,'engine down, day in the cache: the dated figures we hold are served, not nothing ('+r8.from+')');
  // the instance right behind it is held off by the lock, and must know the refresh failed too, or it would hand out the
  // month-to-date and balance from before the outage as if they were current
  const r8b=await DC.get(S,down,day,{now:far+1000}); ok(r8b.from==='offline','an instance held off by the lock after a failed refresh also reports the outage ('+r8b.from+')');
  await S.write(DC.LOCKF,{at:0});
  const r9=await DC.get(S,down,'2026-11-20',{now:far}); ok(r9.data&&r9.from==='offline','every day of the window keeps its figures through the outage ('+r9.from+')');
  // but a preview read (the 6 p.m. and Saturday posts) still fails, so no post goes out with figures from before the outage
  await S.write(DC.LOCKF,{at:0});
  let pThrew=false; try{ await DC.get(S,down,day,{now:far,preview:true}); }catch(e){ pThrew=true; } ok(pThrew,'engine down: a preview read still fails, so no post publishes figures from before the outage');
  // the file holds the window: 45 days plus the requested day
  const W=JSON.parse(bucket[DC.FILE]); ok(Object.keys(W.days).length>=46,'the shared file holds the last 45 days ('+Object.keys(W.days).length+')');
  console.log(fails?'FAILED: '+fails:'DAY CACHE OK'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
