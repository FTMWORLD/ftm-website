// Owner 1 Dec 2026: every client-area box has a period drop-down (all time, today, this week, last week, this month, last month, this year,
// last year). The fixture's 11 trades close 4-8 Nov 2026: last month / last year / all time show them, other periods show none.
// Laptop, phone, small phone. Run: node .github/tests/period-boxes.js (site on :8765)
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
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
await p.goto('http://localhost:8765/');await p.waitForTimeout(800);
await p.evaluate(()=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});F.session={email:'a@ftm.com',products:['auto'],name:'A'};});
await p.goto('http://localhost:8765/');await p.waitForTimeout(800);
await p.evaluate(()=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});F.session={email:'a@ftm.com',products:['auto'],name:'A'};try{Object.keys(localStorage).filter(k=>/^ftm-pd-/.test(k)).forEach(k=>localStorage.removeItem(k));}catch(e){}});
await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto')));await p.waitForTimeout(3000);
const boxes=['win','mkt','cnt','stk'];
const sels=await p.evaluate(b=>b.map(k=>{const s=document.querySelector('select.pd-sel[data-pd="'+k+'"]');return s?[...s.options].map(o=>o.value).join(','):'';}),boxes);
ok(sels.every(x=>x==='all,today,week,lweek,month,lmonth,year,lyear'),'['+label+'] Win rate, By market, Trade count and Best win streak each have the period drop-down '+JSON.stringify(sels));
const read=()=>p.evaluate(()=>({win:document.getElementById('rgWinV').textContent,cnt:document.getElementById('mCount').textContent,pf:document.getElementById('rgPF').textContent,mkt:document.getElementById('rgMktV').textContent,stk:document.getElementById('mStreakTrades').textContent}));
const all=await read();
const pick=async v=>{ for(const k of boxes){ await p.selectOption('select.pd-sel[data-pd="'+k+'"]',v); } await p.waitForTimeout(300); return read(); };
const lm=await pick('lmonth'); ok(lm.cnt===String(tr.length)&&lm.win===(wins/tr.length*100).toFixed(2)+'%'&&lm.mkt===all.mkt&&lm.pf===all.pf,'['+label+'] Last month (the fixture month) = the all-time figures: '+JSON.stringify(lm));
const tm=await pick('month'); ok(tm.cnt==='0'&&tm.win==='—'&&tm.pf==='—','['+label+'] This month (no trades yet) shows no figures instead of old ones: '+JSON.stringify(tm));
{ const hp=async v=>{ await p.selectOption('select.pd-sel[data-pd="hprof"]',v); await p.waitForTimeout(250); return p.evaluate(()=>{ const c=document.getElementById('hpCard'), r=c.getBoundingClientRect(), g=id=>document.getElementById(id).textContent; return {day:g('hpDay'),mon:g('hpMon'),tr:g('hpTr'),trS:g('hpTrS'),gold:getComputedStyle(document.getElementById('hpDay')).color,fit:r.left>=0&&r.right<=document.documentElement.clientWidth+1,over:[...c.querySelectorAll('b,small')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.id+':'+e.scrollWidth+'/'+e.clientWidth).join(',')}; }); };
  const A=await hp('all'); ok(/^\+/.test(A.day)&&(A.mon==='—')&&/^\+/.test(A.tr)&&/BTCUSD/.test(A.trS)&&A.gold==='rgb(227, 182, 47)'&&A.fit&&!A.over,'['+label+'] Highest profits (customer review 2 Dec): best day and best trade in gold (the fixture month is a loss month, so no best month), best trade BTCUSD, fits: '+JSON.stringify(A));
  const T=await hp('month'); ok(T.day==='—'&&T.tr==='—','['+label+'] Highest profits follows its period: this month shows none: '+JSON.stringify(T)); await p.selectOption('select.pd-sel[data-pd="hprof"]','all'); }
const kt=await p.evaluate(()=>({g:document.querySelector('select[data-pd="kgain"]').value,d:document.querySelector('select[data-pd="kdd"]').value}));
ok(kt.g==='year'&&kt.d==='all','['+label+'] the Profit tile starts on this year, Max drawdown on all time '+JSON.stringify(kt));
await p.selectOption('select[data-pd="kgain"]','month'); await p.selectOption('select[data-pd="kdd"]','month'); await p.waitForTimeout(300);
const km=await p.evaluate(()=>({y:document.getElementById('mYear').textContent,dd:document.getElementById('mDDtile').textContent}));
ok(km.y==='0.00%'&&km.dd==='0.00%','['+label+'] Profit and Max drawdown for this month (no trades yet) '+JSON.stringify(km));
await p.selectOption('select[data-pd="kgain"]','lmonth'); await p.selectOption('select[data-pd="kdd"]','lmonth'); await p.waitForTimeout(300);
const kl=await p.evaluate(()=>({y:document.getElementById('mYear').textContent,dd:document.getElementById('mDDtile').textContent}));
ok(kl.y===(pl/1000>=0?'+':'-')+Math.abs(pl/1000).toFixed(2)+'%'&&kl.dd==='-'+maxdd.toFixed(2)+'%','['+label+'] Profit and Max drawdown for last month (the fixture month) = the fixture figures '+JSON.stringify(kl)+' expected '+(pl/1000).toFixed(2)+'% / -'+maxdd.toFixed(2)+'%');
await p.selectOption('select[data-pd="kgain"]','year'); await p.selectOption('select[data-pd="kdd"]','all');
if(process.env.SHOT_DIR) await p.locator('.kp-grid').screenshot({path:process.env.SHOT_DIR+'/kp-'+label.replace(/ /g,'_')+'.png',timeout:3000}).catch(()=>{});
ok(await p.evaluate(()=>[...document.querySelectorAll('.kp-grid .app-tile')].every(t=>t.scrollWidth<=t.clientWidth+1)),'['+label+'] the tiles keep their shape with the drop-down');
const ly=await pick('year'); ok(ly.cnt===String(tr.length),'['+label+'] This year holds the fixture trades');
await p.reload(); await p.waitForTimeout(800);
await p.evaluate(()=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});F.session={email:'a@ftm.com',products:['auto'],name:'A'};});
await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto')));await p.waitForTimeout(3000);
ok(await p.evaluate(()=>document.querySelector('select.pd-sel[data-pd="win"]').value==='year'),'['+label+'] the chosen period is remembered on this device');
const fit=await p.evaluate(()=>[...document.querySelectorAll('.rg-grid .pd-row')].every(r=>{const a=r.getBoundingClientRect(),s=r.querySelector('select').getBoundingClientRect();return s.right<=a.right+1&&s.left>=a.left-1&&r.scrollWidth<=r.clientWidth+1;}));
ok(fit,'['+label+'] the drop-down fits inside its box'+(fit?'':' '+JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('.rg-grid .pd-row')].map(r=>{const a=r.getBoundingClientRect(),s=r.querySelector('select').getBoundingClientRect();return [Math.round(a.left),Math.round(a.right),Math.round(s.left),Math.round(s.right),r.scrollWidth,r.clientWidth];})))));
const rk0=await p.evaluate(()=>document.getElementById('rkScore').textContent);
await p.selectOption('select[data-pd="risk"]','month'); await p.waitForTimeout(400); const rkm=await p.evaluate(()=>document.getElementById('rkScore').textContent);
await p.selectOption('select[data-pd="risk"]','lmonth'); await p.waitForTimeout(400); const rkl=await p.evaluate(()=>document.getElementById('rkScore').textContent);
ok(rkm==='0.00%'&&rkl===maxdd.toFixed(2)+'%','['+label+'] Risk level: this month 0.00%, last month the fixture drawdown '+JSON.stringify([rk0,rkm,rkl]));
if(process.env.SHOT_DIR) await p.locator('#rkCard').screenshot({path:process.env.SHOT_DIR+'/rk-'+label.replace(/ /g,'_')+'.png',timeout:3000}).catch(()=>{});
await p.selectOption('select[data-pd="risk"]','all');
await p.evaluate(()=>FTM.showView('calendar')); await p.waitForTimeout(900);
await p.selectOption('select[data-pd="hours"]','month'); await p.waitForTimeout(400); const hm=await p.evaluate(()=>[...document.querySelectorAll('#distHours span.on')].length);
await p.selectOption('select[data-pd="hours"]','lmonth'); await p.waitForTimeout(400); const hl=await p.evaluate(()=>[...document.querySelectorAll('#distHours span.on')].length);
ok(hm===0&&hl>0,'['+label+'] Trade distribution by hour follows its period (this month: no hours, last month: '+hl+' hours)');
if(process.env.SHOT_DIR) await p.locator('.cal-dist').screenshot({path:process.env.SHOT_DIR+'/hours-'+label.replace(/ /g,'_')+'.png',timeout:3000}).catch(()=>{});
await p.selectOption('select[data-pd="hours"]','all');
// owner 1 Dec 2026 (evening): the Calendar's Daily win rate, Avg day win / loss and Net daily P&L cards have their own period too
for(const k of ['cwr','cavg','cnet']) ok(await p.evaluate(k=>{const s=document.querySelector('select.pd-sel[data-pd="'+k+'"]');return !!s&&s.options.length===8&&s.offsetParent!==null;},k),'['+label+'] Calendar card "'+k+'" has a visible period drop-down');
const cr=()=>p.evaluate(()=>({wr:document.getElementById('calWR').textContent,net:document.getElementById('dailyNet').textContent,bars:document.querySelectorAll('#dailyChart rect[fill]').length,ratio:document.getElementById('calRatio').textContent}));
for(const k of ['cwr','cavg','cnet']) await p.selectOption('select.pd-sel[data-pd="'+k+'"]','month'); await p.waitForTimeout(400); const cm=await cr();
for(const k of ['cwr','cavg','cnet']) await p.selectOption('select.pd-sel[data-pd="'+k+'"]','lmonth'); await p.waitForTimeout(400); const cl=await cr();
ok(cm.wr==='0.00%'&&cm.bars===0&&cl.wr!=='0.00%'&&cl.bars>0&&cl.ratio!=='-','['+label+'] Calendar cards follow their period (this month '+JSON.stringify(cm)+', last month '+JSON.stringify(cl)+')');
for(const k of ['cwr','cavg','cnet']) await p.selectOption('select.pd-sel[data-pd="'+k+'"]','all');
if(process.env.SHOT_DIR) await p.locator('.cal-side').screenshot({path:process.env.SHOT_DIR+'/calside-'+label.replace(/ /g,'_')+'.png',timeout:3000}).catch(()=>{});
await p.evaluate(()=>FTM.showView('metrics')); await p.waitForTimeout(700);
const ms=()=>p.evaluate(()=>({win:document.getElementById('mWin').textContent,exp:document.getElementById('mExp').textContent,pf:document.getElementById('mPF').textContent,runs:document.getElementById('mRuns').textContent}));
await p.evaluate(()=>{ const b=document.querySelector('#appView .metrics'); if(b) b.classList.add('mt-open'); }); await p.waitForTimeout(300);
for(const id of ['mExp','mWin']){ await p.evaluate(id=>document.getElementById(id).closest('.app-card').scrollIntoView({block:'center'}),id); await p.waitForTimeout(400); }
await p.evaluate(()=>document.getElementById('mExp').closest('.app-card').scrollIntoView({block:'start'})); await p.waitForTimeout(400);
for(const k of ['mstat','mtrade']) ok(await p.evaluate(k=>{const s=document.querySelector('select.pd-sel[data-pd="'+k+'"]'); s.closest('.app-card').scrollIntoView({block:'center'}); return !!s&&s.options.length===8;},k)&&await p.locator('select.pd-sel[data-pd="'+k+'"]').isVisible(),'['+label+'] Metrics card "'+k+'" has a visible period drop-down');
const mAll=await ms();
for(const k of ['mstat','mtrade']){ await p.locator('select.pd-sel[data-pd="'+k+'"]').scrollIntoViewIfNeeded(); await p.selectOption('select.pd-sel[data-pd="'+k+'"]','month'); } await p.waitForTimeout(500); const mM=await ms();
for(const k of ['mstat','mtrade']){ await p.locator('select.pd-sel[data-pd="'+k+'"]').scrollIntoViewIfNeeded(); await p.selectOption('select.pd-sel[data-pd="'+k+'"]','lmonth'); } await p.waitForTimeout(500); const mL=await ms();
ok(mM.win==='—'&&mM.exp==='—'&&mL.win===mAll.win&&mL.pf===mAll.pf&&/%$/.test(mL.win),'['+label+'] Statistics and Trade stats follow their period (all '+JSON.stringify(mAll)+', this month '+JSON.stringify(mM)+', last month '+JSON.stringify(mL)+')');
for(const k of ['mstat','mtrade']){ await p.locator('select.pd-sel[data-pd="'+k+'"]').scrollIntoViewIfNeeded(); await p.selectOption('select.pd-sel[data-pd="'+k+'"]','all'); } await p.waitForTimeout(300);
await p.evaluate(()=>FTM.showView('sessions')); await p.waitForTimeout(900);
const sc=()=>p.evaluate(()=>[...document.querySelectorAll('#sessTable tbody tr')].reduce((a,r)=>a+(+((r.children[3]||{}).textContent||0)||0),0));
if(process.env.SHOT_DIR){ const h=await p.evaluate(()=>{ const a=document.getElementById('sessClock').closest('.app-card').getBoundingClientRect(), b=document.getElementById('sessBars').closest('.app-card').getBoundingClientRect(); return [Math.round(a.height),Math.round(b.height),Math.round(a.top),Math.round(b.top)]; }); console.log('SESS-H',label,JSON.stringify(h)); await p.locator('#sessBars').evaluate(e=>e.closest('.app-card').scrollIntoView({block:'center'})); await p.screenshot({path:process.env.SHOT_DIR+'/sess-'+label.replace(/ /g,'_')+'.png'}).catch(()=>{}); }
const s0=await sc(); await p.selectOption('select.pd-sel[data-pd="sess"] >> nth=0','month'); await p.waitForTimeout(400); const sm=await sc(); const syn=await p.evaluate(()=>[...document.querySelectorAll('select[data-pd="sess"]')].map(x=>x.value).join(','));
await p.selectOption('select.pd-sel[data-pd="sess"] >> nth=0','all'); await p.waitForTimeout(300);
ok(s0===tr.length&&sm===0&&syn==='month,month','['+label+'] Sessions: both boxes follow one period (all time '+s0+' trades, this month '+sm+', drop-downs '+syn+')');
await p.evaluate(()=>FTM.showView('perf')); await p.waitForTimeout(1200);
const pboxes=['psym','pwh','pwk','pdist','phold','pworst','pbest','pts'];
ok(await p.evaluate(b=>b.every(k=>{const s=document.querySelector('select.pd-sel[data-pd="'+k+'"]');return s&&s.options.length===8;}),pboxes),'['+label+'] the Performance boxes (By market, weeks, trade results, time in trade, best and worst periods, trade statistics) have the drop-down');
const readP=()=>p.evaluate(()=>({sym:document.querySelectorAll('#perfSymbols tbody tr').length,sym0:(document.querySelector('#perfSymbols tbody td:nth-child(2)')||{}).textContent,dist:[...document.querySelectorAll('#pxDist b')].reduce((a,b)=>a+(+b.textContent||0),0),hold:[...document.querySelectorAll('#pxHold b')].reduce((a,b)=>a+(+b.textContent||0),0),tot:((document.querySelector('#pxTrades dd')||{}).textContent||'').trim(),best:((document.querySelector('#pxBest dd')||{}).textContent||'').trim()}));
const pa=await readP(); const pickP=async v=>{ await p.evaluate(b=>b.forEach(k=>{ const c=document.querySelector('select.pd-sel[data-pd="'+k+'"]').closest('.m-fold'); if(c&&!c.classList.contains('m-open')) c.querySelector('.m-head').click(); }),pboxes); for(const k of pboxes) await p.selectOption('select.pd-sel[data-pd="'+k+'"]',v); await p.waitForTimeout(400); return readP(); };
const pm=await pickP('month'); ok(pm.dist===0&&pm.hold===0&&pm.tot==='0'&&pm.best==='—'&&pm.sym0==='0','['+label+'] This month (no trades): trade results, time in trade, trade statistics, best periods and By market show nothing '+JSON.stringify(pm));
const plm=await pickP('lmonth'); ok(plm.dist===tr.length&&plm.hold===tr.length&&plm.tot===String(tr.length)&&plm.best===pa.best&&plm.sym===pa.sym,'['+label+'] Last month (the fixture month) = all time '+JSON.stringify(plm));
const pfit=await p.evaluate(()=>[...document.querySelectorAll('.app-view[data-view="perf"] .pd-row')].every(r=>r.scrollWidth<=r.clientWidth+1&&r.getBoundingClientRect().right<=document.documentElement.clientWidth+1));
ok(pfit,'['+label+'] the Performance drop-downs fit');
if(process.env.SHOT_DIR){ await p.evaluate(()=>document.querySelector('.ts-card').scrollIntoView({block:'start'})); await p.waitForTimeout(300); await p.screenshot({path:process.env.SHOT_DIR+'/pdts-'+label.replace(/ /g,'_')+'.png'}).catch(()=>{}); }
if(process.env.SHOT_DIR) await p.locator('.rg-grid').screenshot({path:process.env.SHOT_DIR+'/pd-'+label.replace(/ /g,'_')+'.png',timeout:3000}).catch(()=>{});
// owner 2 Dec 2026: Risk, Capital flows, Recently closed trades, Yearly performance, Year by year, Month by month and Largest drawdowns have the period too
for(const k of ['mrisk','mflow','rct','pyp','pyr','pmon','pldd']) ok(await p.evaluate(k=>{const s=document.querySelector('select.pd-sel[data-pd="'+k+'"]');return !!s&&s.options.length===8;},k),'['+label+'] "'+k+'" has the period drop-down');
const setPd=async(k,v)=>{ await p.evaluate(([k,v])=>{ const s=document.querySelector('select.pd-sel[data-pd="'+k+'"]'); s.value=v; s.dispatchEvent(new Event('change',{bubbles:true})); },[k,v]); await p.waitForTimeout(350); };
await p.evaluate(()=>FTM.showView('metrics')); await p.waitForTimeout(600);
await setPd('mflow','month'); const fm=await p.evaluate(()=>({d:document.getElementById('mDep').textContent,l:document.getElementById('mLots').textContent}));
await setPd('mflow','lmonth'); const fl=await p.evaluate(()=>({d:document.getElementById('mDep').textContent,l:document.getElementById('mLots').textContent}));
ok(/^\D*0[.,]00/.test(fm.d)&&fm.l==='0.00'&&/100[,.]?000/.test(fl.d)&&fl.l===tr.reduce((a,x)=>a+x[3],0).toFixed(2),'['+label+'] Capital flows follow the period (this month '+JSON.stringify(fm)+', last month '+JSON.stringify(fl)+')');
await setPd('mrisk','month'); const rm=await p.evaluate(()=>({h:document.getElementById('mHigh').textContent}));
await setPd('mrisk','lmonth'); const rl=await p.evaluate(()=>({h:document.getElementById('mHigh').textContent,dd:document.getElementById('mDDbal').textContent}));
ok(rm.h==='\u2014'&&rl.h!=='\u2014'&&new RegExp(maxdd.toFixed(2).replace('.','[.,]')).test(rl.dd),'['+label+'] Risk follows the period (this month '+JSON.stringify(rm)+', last month '+JSON.stringify(rl)+')');
await setPd('mflow','all'); await setPd('mrisk','all');
await setPd('rct','month'); const cm0=await p.evaluate(()=>document.querySelectorAll('#mClosedRows tr').length);
await setPd('rct','lmonth'); const cl0=await p.evaluate(()=>document.querySelectorAll('#mClosedRows tr').length);
if(process.env.SHOT_DIR) await p.locator('#mClosedRows').locator('xpath=ancestor::div[contains(@class,"app-card")][1]').screenshot({path:process.env.SHOT_DIR+'/rct-'+label.replace(/ /g,'_')+'.png',timeout:3000}).catch(()=>{});
ok(await p.evaluate(()=>{ const h=document.querySelector('.cl-head'); return h.scrollWidth<=h.clientWidth+1&&[...h.children].filter(x=>x.offsetParent).every(x=>x.getBoundingClientRect().right<=h.getBoundingClientRect().right+1); }),'['+label+'] Recently closed trades: title and drop-downs fit');
ok(cm0===0&&cl0>0,'['+label+'] Recently closed trades follow the period (this month '+cm0+', last month '+cl0+')'); await setPd('rct','all');
await p.evaluate(()=>FTM.showView('perf')); await p.waitForTimeout(900);
for(const k of ['pyp','pyr','pmon','pldd']) await setPd(k,'lyear');
const ly2=await p.evaluate(()=>({yp:document.querySelectorAll('#perfYears .perf-row .yr').length,yr:document.querySelectorAll('#pxYears tbody tr td b').length,hm:document.querySelectorAll('#pxHeat .y').length,dd:(document.querySelector('#pxDD tbody td')||{}).textContent}));
for(const k of ['pyp','pyr','pmon','pldd']) await setPd(k,'year');
const ty2=await p.evaluate(()=>({yp:document.querySelectorAll('#perfYears .perf-row .yr').length,dd:(document.querySelector('#pxDD tbody td')||{}).textContent,out:document.querySelectorAll('#pxHeat .pd-out').length}));
ok(ly2.yp===0&&ly2.dd==='\u2014'&&ty2.yp===1,'['+label+'] Yearly performance, Month by month and Largest drawdowns follow the period (last year '+JSON.stringify(ly2)+', this year '+JSON.stringify(ty2)+')');
for(const k of ['pyp','pyr','pmon','pldd']) await setPd(k,'all');
const pfit2=await p.evaluate(()=>[...document.querySelectorAll('.pd-row')].filter(r=>r.offsetParent).every(r=>r.scrollWidth<=r.clientWidth+1&&r.getBoundingClientRect().right<=document.documentElement.clientWidth+1));
ok(pfit2,'['+label+'] every visible drop-down fits');
ok(!errs.length,'['+label+'] no script errors '+errs.join(' | '));
await p.close();}
await b.close(); console.log(fails?fails+' BROKEN':'ALL OK'); process.exit(fails?1:0); })().catch(e=>{console.error(e);process.exit(1);});
