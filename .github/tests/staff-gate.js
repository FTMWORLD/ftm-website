// The staff console (128 KB, 37 KB gzipped of internal tooling) is downloaded only by staff.
// Visitors and ordinary members never fetch it; a signed-in staff account still gets it.
// Run: node .github/tests/staff-gate.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const {chromium}=pw; const BASE=process.argv[2]||'http://localhost:8765';
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

async function run(b,label,staff,expect){
  const c=await b.newContext({viewport:{width:1280,height:900}});
  await c.addInitScript(()=>{ try{ localStorage.setItem('ftm_nudge','1'); localStorage.setItem('ftm_nudge_c','9'); }catch(e){} });
  const p=await c.newPage(); const errs=[]; const hits=[];
  p.on('pageerror',e=>errs.push(e.message));
  p.on('request',r=>{ if(/\/ftm-staff\.js/.test(r.url())) hits.push(r.url()); });
  await c.route('**/api/v1/community', r=>{
    let body={ok:true};
    try{ const d=JSON.parse(r.request().postData()||'{}'); if(d.action==='staff'&&d.op==='check') body=staff?{ok:true,staff:true,role:'owner',perms:[]}:{ok:true,staff:false}; }catch(e){}
    r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  });
  await p.goto(BASE+'/',{waitUntil:'load'});
  // a session the page can see, with a token the loader can send
  await p.evaluate(()=>{ window.FTM=window.FTM||{}; FTM.session={email:'someone@example.com'};
    FTM.auth=Object.assign({},FTM.auth,{getAccessToken:function(){ return Promise.resolve('test-token'); }}); });
  await p.waitForTimeout(5000);
  ok(hits.length===expect, label+': staff console requested '+hits.length+' time(s), expected '+expect);
  ok(!errs.length, label+': no script errors '+(errs[0]||''));
  await c.close();
}
(async()=>{ const b=await chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{});
  await run(b,'signed-in member (not staff)',false,0);
  await run(b,'signed-in staff',true,1);
  await b.close(); console.log(fails?'FAILED: '+fails:'STAFF GATE OK'); process.exit(fails?1:0); })();
