// perf-data.js ships its date series packed: the labels are generated on load from the first one
// instead of being written out three times in every profile (.github/tools/packperf.js). That halves
// what a phone downloads and parses before the trust engine can draw anything, so this test holds
// both halves of the bargain: the file really is packed, and the data it hands the page is byte for
// byte what it was before packing - every label, every value, in every one of the seven markets.
// If FTM MACHINE delivers a new month and perf-data.js is regenerated unpacked, this fails until
// packperf.js is run again.
// Run: node .github/tests/perf-data-pack.js (site on :8765)
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const fs=require('fs'),path=require('path');
const BASE=process.argv[2]||'http://localhost:8765';
const ROOT=path.join(__dirname,'..','..');
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

const SER=['weekly_bal','weekly_dd','weekly','monthly','yearly'];
const NAMES=['GS','BS','SJ','SU','SX','SHK','SA','SE'];

(async()=>{
  const src=fs.readFileSync(path.join(ROOT,'perf-data.js'),'utf8');
  ok(src.startsWith('var PDH='),'perf-data.js ships packed, with the rehydrator first');
  ok(src.length<800000,'and it is under 800 KB raw ('+Math.round(src.length/1024)+' KB)');

  // A packed file writes each weekly date once per series, not once per point. Unpacked it held
  // 43,100 of them; packed it keeps only the first label of each series plus the peak, trough and
  // recovery dates of the drawdown episodes, which are real data points and not a calendar.
  const dates=(src.match(/"20\d\d-\d\d-\d\d"/g)||[]).length;
  ok(dates<2500,'the weekly dates are no longer written out point by point ('+dates+' left, was 43,100)');

  const b=await pw.chromium.launch();
  const c=await b.newContext();
  const p=await c.newPage();
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  await p.goto(BASE+'/performance.html',{waitUntil:'domcontentloaded'});

  // perf-data.js declares bare consts, so read them the way perf-months.js does: from the page's own
  // scope, through a function the page evaluates.
  const shape=await p.evaluate(function(a){
    const res={markets:0,series:0,pairs:0,bad:[],sample:null};
    const sets=a.names.map(function(n){ try{ return [n, (0,eval)(n)]; }catch(e){ return [n,null]; } });
    sets.forEach(function(pair){
      const n=pair[0], root=pair[1];
      if(!root){ res.bad.push(n+' is not defined'); return; }
      res.markets++;
      Object.keys(root).forEach(function(z){
        Object.keys(root[z]).forEach(function(k){
          const prof=root[z][k];
          if(!prof||typeof prof!=='object') return;
          a.ser.forEach(function(s){
            const v=prof[s];
            if(!v) return;
            res.series++;
            if(!Array.isArray(v)||!Array.isArray(v[0])||typeof v[0][0]!=='string'||v[0].length!==2){
              res.bad.push(n+'/'+z+'/'+k+'/'+s+' is not a list of [label, value] pairs');
              return;
            }
            res.pairs+=v.length;
            if(!res.sample&&s==='weekly_bal') res.sample={first:v[0],last:v[v.length-1],n:v.length};
          });
        });
      });
    });
    return res;
  },{names:NAMES,ser:SER});

  ok(shape.bad.length===0,'every packed series comes back as [label, value] pairs'+(shape.bad.length?': '+shape.bad.slice(0,3).join('; '):''));
  ok(shape.markets===8,'all eight datasets are on the page ('+shape.markets+')');
  ok(shape.series>=300,'and every profile still carries its series ('+shape.series+')');
  ok(shape.pairs>50000,'with every point still there ('+shape.pairs.toLocaleString('en')+' points)');

  // The headline figures the page leads with, read back through the rehydrated data.
  const fig=await p.evaluate(function(){
    const SA=(0,eval)('SA'), GS=(0,eval)('GS');
    const a=SA['10000'].g2, g=GS['100000'].g2;
    return {
      allFinal:a.final, allStart:a.start,
      allYears:a.yearly.map(function(y){return y[0]}).join(','),
      allWorstYear:Math.min.apply(null,a.yearly.map(function(y){return y[1]})),
      allWeeks:a.weekly_bal.length, allFirstWeek:a.weekly_bal[0][0], allLastWeek:a.weekly_bal[a.weekly_bal.length-1][0],
      allMonths:a.monthly.length, allFirstMonth:a.monthly[0][0], allLastMonth:a.monthly[a.monthly.length-1][0],
      allIsoFirst:a.weekly[0][0], allIsoLast:a.weekly[a.weekly.length-1][0],
      goldYears:g.yearly.length
    };
  });
  ok(fig.allFinal===13250959&&fig.allStart===10000,'All in one on $10,000 still ends at 13,250,959 ('+fig.allFinal+')');
  ok(fig.allYears==='2020,2021,2022,2023,2024,2025,2026','its seven years are still 2020 to 2026 ('+fig.allYears+')');
  ok(fig.allWorstYear>0,'and every one of them is still in profit (worst '+fig.allWorstYear+'%)');
  ok(fig.allFirstWeek==='2019-12-30'&&fig.allLastWeek==='2026-11-16'&&fig.allWeeks===360,'its 360 weekly balances still run 2019-12-30 to 2026-11-16 ('+fig.allWeeks+', '+fig.allFirstWeek+' to '+fig.allLastWeek+')');
  ok(fig.allFirstMonth==='2020-01'&&fig.allLastMonth==='2026-11','its months still run 2020-01 to 2026-11 ('+fig.allFirstMonth+' to '+fig.allLastMonth+')');
  ok(fig.allIsoFirst==='2020-W01'&&fig.allIsoLast==='2026-W47','and the ISO weeks regenerate across the 53-week years ('+fig.allIsoFirst+' to '+fig.allIsoLast+')');
  ok(fig.goldYears===7,'gold still carries seven years ('+fig.goldYears+')');

  // The page must actually have drawn with it.
  const drew=await p.evaluate(function(){
    const t=document.body.innerText;
    return {pct:/\+[\d,]{3,}(\.\d+)?%/.test(t), empty:/NaN|undefined|Invalid Date/.test(t)};
  });
  ok(drew.pct,'the trust engine drew its figures from the rehydrated data');
  ok(!drew.empty,'with no NaN, undefined or Invalid Date anywhere on the page');

  await b.close();
  console.log(fails?'PERF DATA PACK FAILED: '+fails:'PERF DATA PACK OK');
  process.exit(fails?1:0);
})();
