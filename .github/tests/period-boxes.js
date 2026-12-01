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
const ly=await pick('year'); ok(ly.cnt===String(tr.length),'['+label+'] This year holds the fixture trades');
await p.reload(); await p.waitForTimeout(800);
await p.evaluate(()=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});F.session={email:'a@ftm.com',products:['auto'],name:'A'};});
await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto')));await p.waitForTimeout(3000);
ok(await p.evaluate(()=>document.querySelector('select.pd-sel[data-pd="win"]').value==='year'),'['+label+'] the chosen period is remembered on this device');
const fit=await p.evaluate(()=>[...document.querySelectorAll('.rg-grid .pd-row')].every(r=>{const a=r.getBoundingClientRect(),s=r.querySelector('select').getBoundingClientRect();return s.right<=a.right+1&&s.left>=a.left-1&&r.scrollWidth<=r.clientWidth+1;}));
ok(fit,'['+label+'] the drop-down fits inside its box');
if(process.env.SHOT_DIR) await p.locator('.rg-grid').screenshot({path:process.env.SHOT_DIR+'/pd-'+label.replace(/ /g,'_')+'.png'});
ok(!errs.length,'['+label+'] no script errors '+errs.join(' | '));
await p.close();}
await b.close(); console.log(fails?fails+' BROKEN':'ALL OK'); process.exit(fails?1:0); })().catch(e=>{console.error(e);process.exit(1);});
