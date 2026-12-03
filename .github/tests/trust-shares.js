// Trust engine, All in one: every market and strategy bar shows its trades, win rate and average trade as visible text (phones have no hover).
const {chromium}=require('playwright');
const BASE=process.argv[2]||'http://localhost:8765';
(async()=>{const b=await chromium.launch();let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
for(const w of [1280,390,360]){const p=await b.newPage({viewport:{width:w,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(BASE+'/performance.html',{waitUntil:'networkidle'});await p.waitForTimeout(1200);
  for(const id of ['s-mkt-a','s-str-a']){
    const r=await p.$$eval('#'+id+' .sh',rows=>rows.map(x=>{const s=x.querySelector('small');return s?{t:s.textContent,cut:s.scrollWidth>s.clientWidth+1,vis:s.getBoundingClientRect().height>0}:null}));
    ok(r.length>=3,`${w}px ${id}: ${r.length} bars`);
    ok(r.every(x=>x&&/^[\d,]+ trades · [\d.]+% won · average [+\-−]?[\d.]+%$/.test(x.t)),`${w}px ${id}: every bar has its trades line`);
    ok(r.every(x=>x&&x.vis&&!x.cut),`${w}px ${id}: lines visible and not cut off`);}
  ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)),`${w}px: no sideways scroll`);
  ok(errs.length===0,`${w}px: no script errors ${errs.join(' | ')}`);await p.close();}
await b.close();console.log(fail?fail+' failed':'all passed');process.exit(fail?1:0)})();
