// Owner 1 Dec 2026: "Every number should be able to be presented in percentage or figures ... depending on what the person decides."
// Every client-area card with money figures has the money / % switch; one choice (saved as ftm_unit) drives all of them and the dashboard
// switch. In % every figure is time-weighted: each trade's result on the balance just before it closed, chained (the same base as seg).
// Laptop, phone, small phone. Run: node .github/tests/unit-switch.js (site on :8765)
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const {chromium}=(()=>{try{return require('playwright');}catch(e){return require('/opt/node-tools/node_modules/playwright');}})();const fs=require('fs');
const H=36e5, t0=Date.UTC(2026,10,4,11,7);
const tr=[[+2,'XAUUSD','BUY',1.0,850.20,-7,0],[+5,'XAUUSD','SELL',1.0,1210.55,-7,-3.2],[+20,'XAUUSD','BUY',1.0,-640.10,-7,0],[+30,'US500','BUY',2.0,980.30,-6,-1.1],[+38,'XAUUSD','SELL',1.0,190.00,-7,0],
 [+44,'XAUUSD','BUY',1.5,-2950.40,-10.5,-4.0],[+50,'US500','SELL',2.0,-3120.75,-6,0],[+60,'XAUUSD','BUY',1.0,-2105.00,-7,-2.5],[+75,'XAUUSD','SELL',1.0,1876.20,-7,0],[+90,'BTCUSD','BUY',0.5,2450.00,-5,0],[+100,'XAUUSD','BUY',1.0,920.40,-7,-1.8]];
const hist=[{type:'BALANCE',entry:'IN',time:new Date(t0).toISOString(),profit:100000,net:100000}];const copies=[];let bal=100000,peak=100000,maxdd=0,pl=0;
tr.forEach(([h,sym,side,vol,p,c,sw],i)=>{const tc=t0+h*H, to=tc-45*60e3;
 hist.push({type:side,entry:'IN',position_ref:'P'+i,time:new Date(to).toISOString(),symbol:sym,volume:vol,price:1,profit:0,commission:c/2,swap:0,fee:0,net:c/2});
 hist.push({type:side==='BUY'?'SELL':'BUY',entry:'OUT',position_ref:'P'+i,time:new Date(tc).toISOString(),symbol:sym,volume:vol,price:1,profit:p,commission:c/2,swap:sw,fee:0,net:p+c/2+sw});
 bal+=p+c+sw; pl+=p+c+sw; if(bal>peak)peak=bal; maxdd=Math.max(maxdd,(peak-bal)/peak*100);
 copies.push({execution_id:'e'+i,symbol:sym,market:sym,side,volume:String(vol),open_price:'1',close_price:'1',opened_at:new Date(to).toISOString(),closed_at:new Date(tc).toISOString(),profit:String(p),commission:String(c),swap:String(sw),net_profit:String(p+c+sw),position_ref:'P'+i});});
const wins=tr.filter(x=>x[4]+x[5]+x[6]>0).length;
const stats={ok:true,history:hist.slice().reverse(),history_total:hist.length,deposits_total:100000,withdrawals_total:0,closed_pl_total:+pl.toFixed(2),trades_closed:tr.length,wins,losses:tr.length-wins,win_rate_pct:+(wins/tr.length*100).toFixed(2),
 peak_balance:+peak.toFixed(2),peak_balance_at:new Date(t0+H*30).toISOString(),max_drawdown_pct:+(maxdd+1.2).toFixed(2),max_drawdown_basis:'EQUITY_READINGS_EXCLUDING_DEPOSITS_WITHDRAWALS',max_drawdown_closed_balance_pct:+maxdd.toFixed(2),growth_pct:+(pl/1000).toFixed(2)};
(async()=>{const b=await chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});for(const [label,vp] of [['laptop',{width:1440,height:900}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]){ const p=await b.newPage({viewport:vp});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
await p.route('**/i18n/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{}'}));
await p.route('**/api/v1/**',r=>{const u=r.request().url();
 if(u.includes('/stats'))return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(stats)});
 if(u.includes('/history')){const q=new URL(u).searchParams;const o=+q.get('offset')||0,l=+q.get('limit')||200;const rv=copies.slice().reverse();return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,trades:rv.slice(o,o+l),page:{offset:o,limit:l,total:copies.length}})});}
 if(u.includes('/positions'))return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"positions":[]}'});
 if(u.includes('/billing'))return r.fulfill({status:200,contentType:'application/json',body:'{"status":"NONE"}'});
 if(/\/customer\/accounts(\?|$)/.test(u))return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,account_limit:{max:3,used:0},accounts:[{account_id:'f7a00000-0000-4000-8000-0000000000a5',account_number:'2022',risk_tier:(global.TIER||'GROWTH'),currency:'USD',is_trading:true,balance:bal.toFixed(2),equity:bal.toFixed(2),display_status:'ACTIVE',deposits:'100000',withdrawals:'0'}]})});
 return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});});
await p.goto(BASE+'/');await p.waitForTimeout(800);
await p.evaluate(()=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});F.session={email:'a@ftm.com',products:['auto'],name:'A'};});
await p.goto(BASE+'/');await p.waitForTimeout(800);
await p.evaluate(()=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});F.session={email:'a@ftm.com',products:['auto'],name:'A'};try{Object.keys(localStorage).filter(k=>/^ftm-pd-/.test(k)).forEach(k=>localStorage.removeItem(k));}catch(e){}});
await p.evaluate(()=>{ try{ localStorage.removeItem('ftm_unit'); }catch(e){} });
await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto')));await p.waitForTimeout(3000);
const IDS=['perfYears','perfSymbols','pxYears','pxLP','mExp','mBestT','calRatio','dailyNet','sessBars'];
const has=await p.evaluate(ids=>ids.map(id=>{ const c=document.getElementById(id)?.closest('.app-card'); return !!(c&&c.querySelectorAll('.u-tf button[data-u]').length===2); }),IDS);
ok(has.every(Boolean),'['+label+'] every money card has the money / % switch '+JSON.stringify(IDS.filter((x,i)=>!has[i])));
const pc=v=>(v>0.00499?'+':(v<-0.00499?'-':''))+Math.abs(v).toFixed(2)+'%';
// the expected time-weighted figures from the fixture: each trade on the balance just before it closed
let B=100000; const T=tr.map(x=>{ const net=x[4]+x[5]+x[6], r={sym:x[1],net,p:net/B*100}; B+=net; return r; });
const best=Math.max(...T.map(x=>x.p)), worst=Math.min(...T.map(x=>x.p)), gx=T.filter(x=>x.sym==='XAUUSD').reduce((f,x)=>f*(1+x.p/100),1);
await p.evaluate(()=>document.querySelector('#pxYears').closest('.app-card').querySelector('.u-tf [data-u="percent"]').click()); await p.waitForTimeout(500);
const P=await p.evaluate(()=>{ const t=id=>(document.getElementById(id)||{}).textContent||''; const col=(id,i)=>[...document.querySelectorAll('#'+id+' tbody tr')].map(r=>(r.cells[i]||{}).textContent||'');
  return {ls:localStorage.getItem('ftm_unit'), on:[...document.querySelectorAll('.u-tf')].map(x=>(x.querySelector('.is-on')||{}).getAttribute?.('data-u')), sw:(document.querySelector('#unitSw [data-unit="percent"]')||{getAttribute:()=>null}).getAttribute('aria-pressed'),
    sym:[...document.querySelectorAll('#perfSymbols tbody tr')].map(r=>[r.cells[0].textContent,r.cells[r.cells.length-1].textContent]), yrHead:t('pxYears'), lp:col('pxLP',1), mExp:t('mExp'), mSD:t('mSD'), mAvg:t('mAvg'), best:t('mBestT'), worst:t('mWorstT'),
    win:t('ratioWinV'), net:t('dailyNet'), sess:col('sessTable',1), py:t('perfYears'), pp:[...document.querySelectorAll('#dxPnl .pp-v')].map(b=>b.textContent), dist:t('distInfo'), al:[...document.querySelectorAll('#alList .al-amt')].map(b=>b.textContent), alTf:!!document.querySelector('.al-head .u-tf'), per:t('pxBest')+t('pxWorst')+t('pxWeeks'), wd:col('wdTable',1), wdN:col('wdTable',2).reduce((a,x)=>a+(+x||0),0), dd:[...document.querySelectorAll('#pxDD thead th')].map(x=>x.textContent).join('|')+' '+col('pxDD',4).join(',') }; });
ok(P.ls==='percent' && P.on.every(x=>x==='percent') && P.sw!=='false','['+label+'] one tap on % switches every card and the dashboard switch, and is remembered '+JSON.stringify({ls:P.ls,on:P.on,sw:P.sw}));
ok(P.sym.length && P.sym.every(r=>/%$/.test(r[1].trim()) && !/\$/.test(r[1])),'['+label+'] By market shows % '+JSON.stringify(P.sym));
const xg=P.sym.find(r=>r[0]==='XAUUSD'); ok(xg && xg[1].trim()===pc((gx-1)*100),'['+label+'] By market XAUUSD % = its trades chained on the balance at each close ('+(xg&&xg[1])+' vs '+pc((gx-1)*100)+')');
ok(/Best month/.test(P.yrHead) && /%/.test(P.yrHead) && !/\$/.test(P.yrHead),'['+label+'] Year by year shows returns, best and worst month in % ');
ok(P.lp.length && P.lp.every(x=>/%$/.test(x.trim())||x.trim()==='—'),'['+label+'] Largest profits shows % '+JSON.stringify(P.lp));
ok([P.mExp,P.mSD,P.mAvg,P.best,P.worst].every(x=>/%/.test(x)&&!/\$/.test(x)),'['+label+'] Statistics and Trade stats show % '+JSON.stringify([P.mExp,P.mSD,P.mAvg,P.best,P.worst]));
ok(P.best.trim()===pc(best) && P.worst.trim()===pc(worst),'['+label+'] best / worst trade % = result on the balance just before the close ('+P.best+' '+P.worst+' vs '+pc(best)+' '+pc(worst)+')');
ok(/%/.test(P.win) && /%$/.test(P.net.trim()) && !/\$/.test(P.win+P.net),'['+label+'] Calendar avg day win / loss and Net daily P&L show % '+JSON.stringify([P.win,P.net]));
ok(P.sess.every(x=>/%$/.test(x.trim())),'['+label+'] Session performance shows % '+JSON.stringify(P.sess));
ok(/%/.test(P.py) && !/\$/.test(P.py),'['+label+'] Yearly performance shows % ');
ok(/%/.test(P.dist)&&!/\$/.test(P.dist),'['+label+'] Trade distribution by hour shows % '+JSON.stringify(P.dist));
ok(P.alTf && P.al.length && P.al.every(x=>/%$/.test(x.trim())),'['+label+'] Account activity has the switch and its trades show % '+JSON.stringify(P.al));
ok(/%/.test(P.per)&&!/\$/.test(P.per),'['+label+'] Best / worst periods and weekly figures show % ');
ok(P.wd.length===7 && P.wdN===tr.length && P.wd.every(x=>x.trim()==='—'||/%$/.test(x.trim())),'['+label+'] By weekday: 7 days, every trade counted once, results in % '+JSON.stringify(P.wd));
ok(/Days to recover/.test(P.dd) && /\d/.test(P.dd.split(' ').pop()),'['+label+'] Largest drawdowns shows how many days each fall took to recover '+P.dd);
ok(P.pp.length===4 && P.pp.every(x=>/%$/.test(x.trim())),'['+label+'] Profit by period leads with % '+JSON.stringify(P.pp));
await p.evaluate(()=>{ FTM.lpMode='trades'; FTM.renderPerfX(); }); await p.waitForTimeout(200);
const lpT=await p.evaluate(()=>[...document.querySelectorAll('#pxLP tbody tr')].map(r=>r.cells[r.cells.length-1].textContent.trim()));
ok(lpT[0]===pc(best),'['+label+'] Largest profits, trades: the top trade is the best trade % ('+lpT[0]+' vs '+pc(best)+')');
await p.evaluate(()=>{ FTM.lpMode='days'; document.querySelector('#perfSymbols').closest('.app-card').querySelector('.u-tf [data-u="amount"]').click(); }); await p.waitForTimeout(400);
const A=await p.evaluate(()=>({per:document.getElementById('pxBest').textContent, ls:localStorage.getItem('ftm_unit'), sym:[...document.querySelectorAll('#perfSymbols tbody tr')].map(r=>r.cells[r.cells.length-1].textContent), yr:document.getElementById('pxYears').textContent}));
ok(/\$/.test(A.per),'['+label+'] Best periods show money when money is chosen '+A.per.slice(0,80));
ok(A.ls==='amount' && A.sym.every(x=>/\$/.test(x)) && /Start/.test(A.yr),'['+label+'] back to money: every card shows money again '+JSON.stringify(A.sym));
if(vp.width<700){ await p.evaluate(()=>FTM.showView('perf')); await p.waitForTimeout(400);
  const h=p.locator('#pxYears').locator('xpath=ancestor::div[contains(@class,"app-card")]').locator('.m-head'); await h.click({position:{x:20,y:12}}); await p.waitForTimeout(300);
  await p.locator('#pxYears').locator('xpath=ancestor::div[contains(@class,"app-card")]').locator('.u-tf [data-u="percent"]').click(); await p.waitForTimeout(400);
  const st=await p.evaluate(()=>{ const c=document.querySelector('#pxYears').closest('.app-card'), t=c.querySelector('.u-tf').getBoundingClientRect(); return {open:c.classList.contains('m-open'), ls:localStorage.getItem('ftm_unit'), r:t.right, w:innerWidth}; });
  ok(st.open && st.ls==='percent' && st.r<=st.w,'['+label+'] phone: tapping the switch changes the unit without folding the card, inside the screen '+JSON.stringify(st));
  if(process.env.SHOT_DIR) await p.locator('#pxYears').locator('xpath=ancestor::div[contains(@class,"app-card")]').screenshot({path:process.env.SHOT_DIR+'/unit-'+label.replace(/ /g,'_')+'.png'}).catch(()=>{});
  await p.evaluate(()=>FTM.setUnit('amount')); }
if(process.env.SHOT_DIR){ await p.evaluate(()=>FTM.setUnit('percent')); for(const [v,id] of [['perf','perfSymbols'],['perf','pxLP'],['calendar','dailyNet'],['metrics','mExp']]){ await p.evaluate(v=>FTM.showView(v),v); await p.waitForTimeout(400);
  await p.evaluate(id=>{ const m=document.querySelector('.metrics'); if(m) m.classList.add('mt-open'); const c=document.getElementById(id).closest('.app-card'); if(c.classList.contains('m-fold')) c.classList.add('m-open'); c.scrollIntoView({block:'center'}); },id); await p.waitForTimeout(300);
  await p.locator('#'+id).locator('xpath=ancestor::div[contains(@class,"app-card")][1]').screenshot({path:process.env.SHOT_DIR+'/u-'+id+'-'+label.replace(/ /g,'_')+'.png'}).catch(e=>console.log('shot',id,e.message)); } await p.evaluate(()=>FTM.setUnit('amount')); }
ok(!errs.length,'['+label+'] no script errors '+errs.join(' | '));
await p.close();}
await b.close(); console.log(fails?fails+' BROKEN':'ALL OK'); process.exit(fails?1:0); })().catch(e=>{console.error(e);process.exit(1);});
