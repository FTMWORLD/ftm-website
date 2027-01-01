// Figures test: highest balance, drawdown and gain must come only from the FTM engine, for every account
// type (customer, master preview), and deposits/withdrawals must never count as profit.
// Run: node .github/tests/figures.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const {chromium}=pw; const BASE=process.argv[2]||'http://localhost:8765';
const D=864e5, now=Date.now();
// The fixtures close 2 to 8 days ago. In the first days of a year those days belong to LAST year, and "profit this year" is then
// honestly 0.00% (it broke on 1 January 2027): yrWant(daysAgo, figure) says what the page must show for this year.
const yrWant=(days,fig)=>new Date(now-days*D).getFullYear()===new Date(now).getFullYear()?fig:'0.00%';
const hist=[
 {type:'BALANCE',time:new Date(now-9*D).toISOString(),profit:500,net:500},
 {type:'BUY',entry:'IN',position_ref:'A',time:new Date(now-8*D).toISOString(),profit:0,net:-1,symbol:'XAUUSD',volume:0.01},
 {type:'SELL',entry:'OUT',position_ref:'A',time:new Date(now-8*D+36e5).toISOString(),profit:12,net:12,symbol:'XAUUSD',volume:0.01},
 {type:'BALANCE',time:new Date(now-7*D).toISOString(),profit:-310,net:-310},
 {type:'BUY',entry:'IN',position_ref:'B',time:new Date(now-5*D).toISOString(),profit:0,net:-1,symbol:'XAUUSD',volume:0.01},
 {type:'SELL',entry:'OUT',position_ref:'B',time:new Date(now-5*D+36e5).toISOString(),profit:12.53,net:12.53,symbol:'XAUUSD',volume:0.01},
 {type:'BALANCE',time:new Date(now-1*D).toISOString(),profit:289.83,net:289.83}
];
const balance=500+11-310+11.53+289.83; // 502.36
const base={ok:true,history:hist.slice().reverse(),history_total:hist.length,deposits_total:789.83,withdrawals_total:310,closed_pl_total:22.53,trades_closed:2,wins:2,losses:0,win_rate_pct:100};
const full=Object.assign({},base,{peak_balance:504.94,peak_balance_at:new Date(now-2*D).toISOString(),peak_balance_trading:522.53,peak_balance_trading_at:new Date(now-5*D).toISOString(),
 max_drawdown_pct:1.71,max_drawdown_basis:'EQUITY_READINGS_EXCLUDING_DEPOSITS_WITHDRAWALS',max_drawdown_closed_balance_pct:1.03,risk_score_parts:{current_drawdown_pct:'0.60'}});
const fails=[]; const ok=(c,m)=>{console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails.push(m);};
(async()=>{
 const b=await chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{});
 for(const [label,stats,preview] of [['customer, engine figures',full,false],['customer, engine figures missing',base,false],['master preview, engine figures',full,true]]){
  const p=await b.newPage({viewport:{width:1280,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route('**/api/v1/**',r=>{const u=r.request().url();
   if(u.includes('/stats'))return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(stats)});
   if(u.includes('/history'))return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"trades":[],"page":{"offset":0,"limit":200,"total":0}}'});
   if(u.includes('/positions'))return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"positions":[]}'});
   if(u.includes('/billing'))return r.fulfill({status:200,contentType:'application/json',body:'{"status":"ACTIVE"}'});
   if(/\/customer\/accounts(\?|$)/.test(u))return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,account_limit:{max:3,used:1},accounts:[Object.assign({account_id:'f7a00000-0000-4000-8000-000000000002',account_number:preview?null:'41734917',name:'DERIV',currency:'USD',balance:String(balance),equity:String(balance),display_status:preview?'PAUSED':'ACTIVE',status_reason:'OK',is_trading:!preview,risk_tier:'BALANCED',deposits:'789.83',withdrawals:'310'},preview?{preview:true,view_only:true,floating_profit:'12.34'}:{})]})});
   return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});});
  const setup=async()=>{ await p.waitForLoadState('load'); await p.waitForTimeout(800);
    await p.evaluate(pv=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});F.session={email:'fig@ftm.com',products:pv?[]:['auto'],name:'Fig'};},preview);
    await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))); };
  await p.goto(BASE+'/');
  try{ await setup(); }catch(e){ if(!/context was destroyed|navigation/i.test(e.message)) throw e; console.log('note: the page reloaded once during setup; set up again'); await setup(); }
  await p.waitForTimeout(2500);
  const v=await p.evaluate(()=>{const g=i=>(document.getElementById(i)||{}).textContent||'';return {high:g('mHigh'),kp:g('kpHigh'),dd:g('mDDtile'),ddb:g('mDDbal'),gain:g('mGain'),pnl:g('dxPnl')};});
  if(stats===full){
   ok(/504\.94/.test(v.high)&&/504\.94/.test(v.kp), label+': highest balance is the highest balance the account really reached, from the engine (got '+v.high+')');
   ok(/1\.03%/.test(v.dd), label+': drawdown tile is the engine closed-balance drawdown (got '+v.dd+')');
   ok(/1\.03%/.test(v.ddb), label+': balance drawdown from the engine (got '+v.ddb+')');
  } else {
   ok(v.high.trim()==='—', label+': no website-made highest balance (got '+v.high+')');
   ok(v.dd.trim()==='—', label+': no website-made drawdown (got '+v.dd+')');
  }
  ok(/\+8\.06%/.test(v.gain), label+': gain is time-weighted: each trade on the balance at that moment, chained = +8.06% (got '+v.gain+')');
  const same=await p.evaluate(()=>{const g=i=>(document.getElementById(i)||{}).textContent||'';const F=window.FTM;F.unit='percent';
    const nav=v=>document.querySelector('#appView .app-nav-item[data-view="'+v+'"]').click();
    const yr=g('mYear'); const all=[...document.querySelectorAll('#dxPnl .pp-t')].map(x=>x.textContent);
    F.redrawAllViews&&F.redrawAllViews(); F.renderPerf&&0;
    return {yr, allTime:all[3]||'', perfTotal:(document.querySelector('#perfYears .perf-cell.ytd b')||{}).textContent||'', pxYear:(()=>{const h=[...document.querySelectorAll('#pxYears thead th')].map(x=>x.textContent.trim()).indexOf('Return');const td=document.querySelectorAll('#pxYears tbody tr:first-child td')[h];return td?td.textContent:'';})()};});
  ok(same.yr.indexOf(yrWant(8,'8.06%'))>=0, label+': profit this year matches the gain, '+yrWant(8,'8.06%')+' (got '+same.yr+')');
  ok(/8\.06%/.test(same.allTime)&&/\+\$23|\+\$22/.test(same.allTime), label+': profit by period, all time = +22.53 and +8.06% (got '+same.allTime+')');
  for(let k=0;k<30&&!/8\.06%/.test(same.pxYear);k++){ await p.waitForTimeout(100); same.pxYear=await p.evaluate(()=>{const h=[...document.querySelectorAll('#pxYears thead th')].map(x=>x.textContent.trim()).indexOf('Return');const td=document.querySelectorAll('#pxYears tbody tr:first-child td')[h];return td?td.textContent:'';}); }
  ok(/8\.06%/.test(same.pxYear), label+': year-by-year return matches (got '+same.pxYear+')');
  const pt=await p.evaluate(()=>{FTM.unit='percent';document.querySelector('#appView .app-nav-item[data-view="perf"]').click();return new Promise(r=>setTimeout(()=>{FTM.unit='percent';if(FTM.redrawAllViews)FTM.redrawAllViews();setTimeout(()=>r((document.querySelector('#perfYears .perf-cell.ytd b')||{}).textContent||''),600);},600));});
  ok(/8\.06%/.test(pt), label+': yearly performance total (in %) matches (got '+pt+')');
  const cvh=await p.evaluate(()=>{document.querySelector('#appView .app-nav-item[data-view="metrics"]').click();return new Promise(r=>setTimeout(()=>r((document.getElementById('cvChg')||{}).textContent||''),500));});
  ok(/22\.53/.test(cvh)&&/8\.06%/.test(cvh), label+': balance chart header (All) = all-time profit +22.53 / +8.06% (got '+cvh+')');
  const fsAll=await p.evaluate(()=>{const c=[...document.querySelectorAll('#fsGrid .fs-c')].find(x=>/all time/i.test(x.textContent));return c?c.textContent:'';});
  ok(/8\.06%/.test(fsAll), label+': performance summary, all time matches (got '+fsAll+')');
  const fsW=await p.evaluate(()=>{const C=[...document.querySelectorAll('#fsGrid .fs-c')];const w=C.find(x=>/this week/i.test(x.textContent));if(!w)return 'missing';const n=new Date(),s=new Date(n.getFullYear(),n.getMonth(),n.getDate()-((n.getDay()+6)%7)).getTime(),g=FTM.metrics().seg(s,null);return (C.indexOf(w)===0&&C.length%2===0&&w.querySelector('b').textContent===(g.pct>0?'+':'')+g.pct.toFixed(2)+'%')?'ok':'bad '+C.length+' '+w.textContent;});
  ok(fsW==='ok', label+': performance summary starts with This week (shared time-weighted %, even grid) (got '+fsW+')');
  { const wi=await p.evaluate(pv=>{ const c=document.getElementById('wiCard'); if(!pv) return c.hidden?'ok':'shown to a subscriber';
      if(c.hidden) return 'hidden for a free member';
      document.getElementById('wiAmt').value='2500'; document.getElementById('wiAmt').dispatchEvent(new Event('input'));
      const C=FTM.data.closed.map(t=>+new Date(t.closeTime)).filter(Boolean), g=FTM.metrics().seg(Math.min(...C),null), want=2500*(1+g.pct/100);
      const got=parseFloat(document.getElementById('wiVal').textContent.replace(/[^0-9.\-]/g,'')); return Math.abs(got-want)<0.011?'ok':'got '+got+' want '+want.toFixed(2); },preview);
    ok(wi==='ok', label+': "What if you had joined" shows only to free members and uses the shared time-weighted % (got '+wi+')'); }
  { const cv=await p.evaluate(()=>{ const h=document.querySelector('.cv-card .cv-title h3'), va=FTM.viewedAccount&&FTM.viewedAccount();
      if(!h||h.textContent.trim()!=='Account progress') return 'title '+(h&&h.textContent);
      if(!va||va.equity==null) return 'ok';
      if(document.getElementById('cvEq')||document.querySelector('#mCurve .cv-eqpill')) return 'a fixed floating amount is still written on the chart';
      const ln=document.querySelector('#mCurve .cv-eqline'), E=FTM._cvEq; if(!ln||!E) return 'no equity line';
      const want=va.floating!=null?+va.floating:(+va.equity-+va.balance), tone=want>0.004?'up':(want<-0.004?'dn':'flat');
      if(!ln.classList.contains(tone)) return 'equity colour '+ln.getAttribute('class')+' want '+tone;
      if(Math.abs(E.fl-want)>0.005) return 'floating '+E.fl+' want '+want;
      const svg=document.getElementById('mCurve'), r=svg.getBoundingClientRect(), wrap=svg.parentElement;
      wrap.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:r.left+r.width*(E.x-2)/FTM._cv.W,clientY:r.top+r.height/2}));
      const t=document.getElementById('cvTip'); if(t.hidden||!/Equity/.test(t.textContent)||!/Floating/.test(t.textContent)) return 'hovering the equity end shows no equity pop-up ('+t.textContent+')';
      wrap.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:r.left+r.width*0.3,clientY:r.top+r.height/2}));
      if(/Floating/.test(t.textContent)) return 'balance hover shows equity'; wrap.dispatchEvent(new PointerEvent('pointerleave',{bubbles:true}));
      return 'ok'; });
    ok(cv==='ok', label+': Account progress: green/red equity line from the engine floating, amounts only on hover (got '+cv+')'); }
  { const cb=await p.evaluate(()=>new Promise(res=>{ const va=FTM.viewedAccount&&FTM.viewedAccount(); if(!va||va.equity==null) return res('ok');
      const cmp=document.getElementById('cvCmp'), t=Date.now(); FTM._bench=FTM._bench||{}; FTM._benchAt=FTM._benchAt||{}; FTM._bench.XAUUSD=[{t:t-400*864e5,o:2000,c:2000},{t:t-864e5,o:2100,c:2100}]; FTM._benchAt.XAUUSD=t;
      const u0=FTM.curveUnit; window.__u0=u0+'|'+FTM._unitBeforeCmp; cmp.hidden=false; cmp.value='XAUUSD'; cmp.dispatchEvent(new Event('change'));
      setTimeout(()=>{ const inPct=FTM.curveUnit==='percent', eqPct=!!document.querySelector('#mCurve .cv-eqline');
        cmp.value=''; cmp.dispatchEvent(new Event('change'));
        setTimeout(()=>{ res(!inPct?'compare did not switch to %':(!eqPct?'equity missing while comparing':((FTM.curveUnit||'amount')!=='amount'?'unit stayed '+FTM.curveUnit+' after clearing Compare (before '+window.__u0+')':(!document.querySelector('#mCurve .cv-eqline')?'equity missing after clearing Compare':'ok')))); },300); },300); }));
    ok(cb==='ok', label+': choosing Compare with Gold and back keeps the equity (floating) part and returns to the money view (got '+cb+')'); }
  if(preview){ const fl=await p.evaluate(()=>{const e=document.getElementById('dxFloat');return e&&!e.hidden?e.textContent:'hidden';}); ok(/floating/.test(fl), label+': a free account viewing the FTM Master statistics sees the floating figure on the dashboard (got '+fl+')'); }
  const fsP=await p.evaluate(()=>{const b=[...document.querySelectorAll('#fsGrid button.fs-c')].find(x=>/all time/i.test(x.textContent));if(!b)return 'no button';b.click();const sh=document.getElementById('fsPop');if(!sh||sh.hidden)return 'no pop-up';const dd=[...sh.querySelectorAll('.fsp-grid div')].find(d=>/^trades$/i.test(d.querySelector('dt').textContent));const n=FTM.data.closed.filter(t=>t.closeTime).length,pc=sh.querySelector('.fsp-big b').textContent,want=b.querySelector('b').textContent,tips=sh.querySelectorAll('.fsp-bars i[data-tip]').length;sh.click();return (dd&&+dd.querySelector('dd').textContent===n&&pc===want&&tips>0&&sh.hidden)?'ok':'bad '+(dd&&dd.textContent)+' n='+n+' '+pc+'/'+want+' tips='+tips;});
  ok(fsP==='ok', label+': tapping a period opens its statistics pop-up (same %, every closed trade, daily bars with details) (got '+fsP+')');
  const fsA=await p.evaluate(()=>{const b=[...document.querySelectorAll('#fsGrid button.fs-c')].find(x=>/all time/i.test(x.textContent));b.click();const sh=document.getElementById('fsPop'),c=FTM._fsCells.find(x=>x.l==='All time'),cl=FTM.data.closed.map(t=>+new Date(t.closeTime)).filter(Boolean),a0=Math.min(...cl),yrs=(Date.now()-a0)/(365.25*864e5),d=[...sh.querySelectorAll('.fsp-grid div')].find(x=>/per year/i.test(x.textContent));const how=!!sh.querySelector('.fsp-how')&&/Updated/i.test((sh.querySelector('.fsp-upd')||{}).textContent||'');sh.click();if(yrs<1)return d?'shown under a year':'ok';if(!d)return 'missing';const want=(Math.pow(1+c.g.pct/100,1/yrs)-1)*100,got=parseFloat(d.querySelector('dd').textContent.replace(/[^0-9.\-]/g,''));return (Math.abs(got-want)<0.02&&how)?'ok':'bad '+got+' vs '+want.toFixed(2)+' how='+how;});
  ok(fsA==='ok', label+': all-time pop-up shows the average yearly return (compounded, same shared %) and how it is calculated (got '+fsA+')');
  const fsM=await p.evaluate(()=>{const b=[...document.querySelectorAll('#fsGrid button.fs-c')].find(x=>/all time/i.test(x.textContent));b.click();const sh=document.getElementById('fsPop'),c=FTM._fsCells.find(x=>x.l==='All time'),R=[...sh.querySelectorAll('.fsp-mr[data-tip]')],syms=new Set(FTM.data.closed.filter(t=>t.closeTime).map(t=>t.symbol));const f=R.reduce((a,r)=>a*(1+parseFloat(r.querySelector('em').textContent.replace(/[^0-9.\-]/g,''))/100),1);sh.click();if(R.length!==syms.size)return 'rows '+R.length+' markets '+syms.size;return Math.abs((f-1)*100-c.g.pct)<0.02*R.length+0.005?'ok':'markets chain to '+((f-1)*100).toFixed(3)+' vs '+c.g.pct.toFixed(3);});
  ok(fsM==='ok', label+': period pop-up shows every market, and the markets chain to the period % (got '+fsM+')');
  if(stats===full && !preview){ const rk=await p.evaluate(()=>[document.getElementById('rkScore').textContent,document.getElementById('rkVs').textContent,document.getElementById('rkRange').textContent]);
   ok(/1\.03%/.test(rk[0]) && rk[1]==='Very healthy' && /20\D{1,4}40%/.test(rk[2]), label+': risk level = engine drawdown against the Balanced band 20-40% (got '+rk.join(' | ')+')');
   const lv=await p.evaluate(()=>{ const es=FTM.data.engineStats, d0=es.ddClosedPct, out=[]; for(const v of [5,30,55]){ es.ddClosedPct=v; FTM.render(); const e=document.getElementById('rkVs'); out.push(e.textContent+':'+getComputedStyle(e).backgroundColor); } es.ddClosedPct=d0; FTM.render(); return out; });
   ok(/^Very healthy:rgb\(22, 163, 74\)/.test(lv[0]) && /^Healthy:/.test(lv[1]) && /^Risky:/.test(lv[2]), label+': risk level says Very healthy (green) below, Healthy within and Risky above the normal range (got '+lv.join(' | ')+')');
   const now=await p.evaluate(()=>{ const t=()=>{ const n=document.getElementById('rkNow'); return n.hidden?'hidden':n.textContent; }; const a=t(); const es=FTM.data.engineStats; es.riskParts={current_drawdown_pct:'45.5'}; FTM.render(); const b=t(); es.riskParts={current_drawdown_pct:'0'}; FTM.render(); const c=t(); es.riskParts=null; FTM.render(); const d=t(); es.riskParts={current_drawdown_pct:'0.60'}; FTM.render(); return [a,b,c,d]; });
   ok(now[0]==='Now 0.60% below its highest balance · smaller than usual for this profile' && /45\.50% below its highest balance · deeper than usual/.test(now[1]) && now[2]==='Now at its highest balance' && now[3]==='hidden', label+': Risk level shows where the account is now, from the engine current drawdown (got '+now.join(' | ')+')'); }
  { const z=await p.evaluate(()=>{ const out=[]; for(const f of [FTM.fmtSigned,FTM.fmtSgn]){ if(!f) { out.push('missing'); continue; } out.push([f(-0.3,0),f(0.2,0),f(0,0),f(-0.001,2),f(-12.6,0),f(12.6,0)].join('|')); } return out; });
    const bad=z.filter(x=>/(^|\|)[-+][^0-9]*0(\.00)?(\||$)/.test(x) || x==='missing');
    ok(!bad.length && z.every(x=>/-.*0\.30/.test(x.split('|')[0]) && /\+.*0\.20/.test(x.split('|')[1]) && !/[-+]/.test(x.split('|')[2]) && !/[-+]/.test(x.split('|')[3]) && /-.*13/.test(x.split('|')[4]) && /\+.*13/.test(x.split('|')[5])), label+': never "-0" or "+0": tiny results show cents, zero shows no sign ('+z.join(' / ')+')'); }
  ok(!errs.length, label+': no script errors '+(errs[0]||''));
  await p.close();
 }
 // Switching accounts: a customer viewing the master preview must see only the master's own engine figures.
 {
  const p=await b.newPage({viewport:{width:1280,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  const DEMO='f7a00000-0000-4000-8000-0000000000d1', MAS='f7a00000-0000-4000-8000-0000000000a5';
  const demoStats=Object.assign({},full,{peak_balance:20028.06,peak_balance_at:new Date(now-30*D).toISOString(),max_drawdown_closed_balance_pct:49.34});
  const mh=[{type:'BALANCE',time:new Date(now-6*D).toISOString(),profit:100000,net:100000},{type:'SELL',entry:'OUT',position_ref:'M1',time:new Date(now-4*D).toISOString(),profit:2528.95,net:2528.95,symbol:'XAUUSD',volume:1},{type:'BUY',entry:'OUT',position_ref:'M2',time:new Date(now-2*D).toISOString(),profit:-8795.31,net:-8795.31,symbol:'XAUUSD',volume:1}];
  const masStats={ok:true,history:mh.slice().reverse(),history_total:mh.length,deposits_total:100000,withdrawals_total:0,closed_pl_total:-6266.36,trades_closed:2,wins:1,losses:1,win_rate_pct:50,
   peak_balance:102528.95,peak_balance_at:new Date(now-4*D).toISOString(),max_drawdown_pct:10.48,max_drawdown_basis:'EQUITY_READINGS_EXCLUDING_DEPOSITS_WITHDRAWALS',max_drawdown_closed_balance_pct:8.58};
  await p.route('**/api/v1/**',async r=>{const u=r.request().url();
   if(u.includes('/stats')){ await new Promise(z=>setTimeout(z,u.includes(MAS)?900:0)); return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(u.includes(MAS)?masStats:demoStats)}); }
   if(u.includes('/history'))return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"trades":[],"page":{"offset":0,"limit":200,"total":0}}'});
   if(u.includes('/positions'))return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"positions":[]}'});
   if(u.includes('/billing'))return r.fulfill({status:200,contentType:'application/json',body:'{"status":"ACTIVE"}'});
   if(/\/customer\/accounts(\?|$)/.test(u))return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,account_limit:{max:3,used:1},accounts:[
     {account_id:DEMO,account_number:'184',name:'DERIV',currency:'USD',balance:'12000',equity:'12000',display_status:'ACTIVE',status_reason:'OK',is_trading:true,deposits:'20000',withdrawals:'0'},
     {account_id:MAS,account_number:null,preview:true,view_only:true,currency:'USD',balance:'93733.64',equity:'93733.64',display_status:'PAUSED',deposits:'100000',withdrawals:'0'}]})});
   return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});});
  await p.goto(BASE+'/');await p.waitForTimeout(800);
  await p.evaluate(()=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});F.session={email:'sw@ftm.com',products:['auto'],name:'Sw'};});
  await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto')));await p.waitForTimeout(2000);
  const g=()=>p.evaluate(()=>{const g=i=>(document.getElementById(i)||{}).textContent||'';return {high:g('mHigh'),dd:g('mDDtile'),gain:g('mGain')};});
  const before=await g(); ok(/20,028\.06/.test(before.high), 'switch: demo shows its own highest balance (got '+before.high+')');
  await p.evaluate(()=>FTM.viewAccount('MASTER')); await p.waitForTimeout(300);
  const mid=await g(); ok(!/20,028/.test(mid.high) && !/49\.34/.test(mid.dd), 'switch: while the master loads, no demo figures are shown (got '+mid.high+' / '+mid.dd+')');
  await p.waitForTimeout(2500);
  const after=await g(); ok(/102,528\.95/.test(after.high) && /8\.58%/.test(after.dd), 'switch: master shows its own engine figures (got '+after.high+' / '+after.dd+')');
  const yr=await p.evaluate(()=>[document.getElementById('mYear').textContent,document.getElementById('mGain').textContent]);
  ok(yr[0].indexOf(yrWant(4,'-6.27%'))>=0 && /-6\.27%/.test(yr[1]), 'switch: master profit this year ('+yrWant(4,'-6.27%')+') and gain = (93,733.64 - 100,000) / 100,000 = -6.27% (got '+yr.join(' / ')+')');
  ok(!errs.length, 'switch: no script errors '+(errs[0]||''));
  await p.close();
 }
 // Engine balance that disagrees with the history (the master on 9 Nov: history -5,154.34 was right, the reported balance 99,606.31 was not):
 // profit and % must come from the closed-trade history, never from balance minus deposits.
 {
  const p=await b.newPage({viewport:{width:1280,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  const gh=[{type:'BALANCE',time:new Date(now-6*D).toISOString(),profit:100000,net:100000},{type:'SELL',entry:'OUT',position_ref:'G1',time:new Date(now-4*D).toISOString(),profit:2528.95,net:2528.95,symbol:'USTEC',volume:1},{type:'BUY',entry:'OUT',position_ref:'G2',time:new Date(now-2*D).toISOString(),profit:-7683.29,net:-7683.29,symbol:'USTEC',volume:1}];
  const gs={ok:true,history:gh.slice().reverse(),history_total:gh.length,deposits_total:100000,withdrawals_total:0,closed_pl_total:-5154.34,trades_closed:2,wins:1,losses:1,win_rate_pct:50,peak_balance:102528.95,peak_balance_at:new Date(now-4*D).toISOString(),max_drawdown_pct:9.5,max_drawdown_basis:'EQUITY_READINGS_EXCLUDING_DEPOSITS_WITHDRAWALS',max_drawdown_closed_balance_pct:9.02};
  await p.route('**/api/v1/**',r=>{const u=r.request().url();
   if(u.includes('/stats'))return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(gs)});
   if(u.includes('/history'))return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"trades":[],"page":{"offset":0,"limit":200,"total":0}}'});
   if(u.includes('/positions'))return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"positions":[]}'});
   if(u.includes('/billing'))return r.fulfill({status:200,contentType:'application/json',body:'{"status":"ACTIVE"}'});
   if(/\/customer\/accounts(\?|$)/.test(u))return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,account_limit:{max:3,used:1},accounts:[{account_id:'f7a00000-0000-4000-8000-0000000000b7',account_number:null,preview:true,view_only:true,currency:'USD',balance:'99606.31',equity:'99644.10',display_status:'PAUSED',deposits:'100000',withdrawals:'0'}]})});
   return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});});
  await p.goto(BASE+'/');await p.waitForTimeout(800);
  await p.evaluate(()=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});F.session={email:'gap@ftm.com',products:[],name:'Gap'};});
  await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto')));await p.waitForTimeout(2500);
  const v=await p.evaluate(()=>{const g=i=>(document.getElementById(i)||{}).textContent||'';return {gain:g('mGain'),year:g('mYear'),net:g('mNet')};});
  ok(/-5\.15%/.test(v.gain)&&v.year.indexOf(yrWant(4,'-5.15%'))>=0, 'balance disagrees: gain and profit this year ('+yrWant(4,'-5.15%')+') come from the trade history = -5.15% (got '+v.gain+' / '+v.year+')');
  ok(/-\$5,154\.34/.test(v.net), 'balance disagrees: net P/L is the engine closed P/L -5,154.34 (got '+v.net+')');
  const iv=await p.evaluate(()=>{const g=i=>(document.getElementById(i)||{}).textContent||'';return {row:g('mInitL')+' '+g('mInit')+' · '+g('mInitD'),hero:g('dxInitL')+' '+g('dxInitV')+' · '+g('dxInitD'),shown:!document.getElementById('dxInit').hidden};});
  ok(/^Initial deposit \$100,000\.00 · /.test(iv.row)&&iv.shown&&iv.hero===iv.row, 'initial deposit: first deposit 100,000.00 with its date, in Capital flows and under the account value (got '+iv.row+' / '+iv.hero+')');
  ok(!errs.length, 'balance disagrees: no script errors '+(errs[0]||''));
  await p.close();
 }
 // History that starts after the account opened (like demo #184 from 5 Oct): the engine sends start_balance.
 // Identity: balance = start_balance + deposits - withdrawals + closed P/L + fees_and_adjustments + credit. A wrong reported balance must not move the start.
 {
  const p=await b.newPage({viewport:{width:1280,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  const sh=[{type:'BUY',entry:'OUT',position_ref:'S1',time:new Date(now-4*D).toISOString(),profit:500,net:500,symbol:'XAUUSD',volume:0.1},{type:'SELL',entry:'OUT',position_ref:'S2',time:new Date(now-2*D).toISOString(),profit:-200,net:-200,symbol:'XAUUSD',volume:0.1}];
  const ss={ok:true,history:sh.slice().reverse(),history_total:sh.length,start_balance:10000,fees_and_adjustments:0,credit_total:0,deposits_total:0,withdrawals_total:0,closed_pl_total:300,trades_closed:2,wins:1,losses:1,win_rate_pct:50,peak_balance:10500,peak_balance_at:new Date(now-4*D).toISOString(),max_drawdown_closed_balance_pct:1.9};
  await p.route('**/api/v1/**',r=>{const u=r.request().url();
   if(u.includes('/stats'))return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(ss)});
   if(u.includes('/history'))return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"trades":[],"page":{"offset":0,"limit":200,"total":0}}'});
   if(u.includes('/positions'))return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"positions":[]}'});
   if(u.includes('/billing'))return r.fulfill({status:200,contentType:'application/json',body:'{"status":"ACTIVE"}'});
   if(/\/customer\/accounts(\?|$)/.test(u))return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,account_limit:{max:3,used:1},accounts:[{account_id:'f7a00000-0000-4000-8000-0000000000c4',account_number:null,preview:true,view_only:true,currency:'USD',balance:'99999',equity:'99999',display_status:'PAUSED',deposits:'0',withdrawals:'0'}]})});
   return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});});
  await p.goto(BASE+'/');await p.waitForTimeout(800);
  await p.evaluate(()=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});F.session={email:'start@ftm.com',products:[],name:'Start'};});
  await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto')));await p.waitForTimeout(2500);
  const v=await p.evaluate(()=>{const g=i=>(document.getElementById(i)||{}).textContent||'';return {gain:g('mGain'),net:g('mNet')};});
  ok(/\+3\.00%/.test(v.gain), 'start balance: gain chained from start_balance 10,000: +5.00% then -1.90% = +3.00% (got '+v.gain+')');
  ok(/\$300\.00/.test(v.net), 'start balance: net P/L = closed P/L +300.00 (got '+v.net+')');
  const iv=await p.evaluate(()=>{const g=i=>(document.getElementById(i)||{}).textContent||'';return g('mInitL')+' '+g('mInit');});
  ok(/^Starting balance \$10,000\.00/.test(iv), 'start balance: history starts after opening, so it shows the starting balance, not a later deposit (got '+iv+')');
  ok(!errs.length, 'start balance: no script errors '+(errs[0]||''));
  await p.close();
 }
 console.log(fails.length?('FAILED: '+fails.length):'ALL FIGURES OK'); process.exit(fails.length?1:0);
})();
