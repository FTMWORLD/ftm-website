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
  // preview (the 6 p.m. post needs the last minutes): fresh at most every 3 minutes
  await S.write(DC.LOCKF,{at:0}); const base=T0+7400e3; let before=loads; await DC.get(S,master,day,{now:base,preview:true}); await DC.get(S,master,day,{now:base+60e3,preview:true}); await DC.get(S,master,day,{now:base+120e3,preview:true});
  ok(loads===before+1,'three preview reads within 3 minutes: one load ('+(loads-before)+')');
  await DC.get(S,master,day,{now:base+200e3,preview:true}); ok(loads===before+2,'a preview read after 3 minutes loads again ('+(loads-before)+')');
  // the engine down and nothing cached: the error reaches the caller (the API answers UNAVAILABLE), no loop
  const S2={ async read(){ return null; }, async write(){} }; let threw=false; try{ await DC.get(S2,async()=>{ throw new Error('ENGINE_DOWN'); },day,{now:T0}); }catch(e){ threw=true; } ok(threw,'engine down with an empty cache: the error is reported, nothing invented');
  // the file holds the window: 45 days plus the requested day
  const W=JSON.parse(bucket[DC.FILE]); ok(Object.keys(W.days).length>=46,'the shared file holds the last 45 days ('+Object.keys(W.days).length+')');
  console.log(fails?'FAILED: '+fails:'DAY CACHE OK'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
