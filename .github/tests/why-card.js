// Dashboard card "What moved your result" (daily review 1 Dec 2026): the result, the market that added and the one that took away the most
// (time-weighted), profit days / loss days and the largest closed trade, for the chosen period, checked against an independent count of the
// fixture's trades (the same 11 trades as period-boxes.js, the 4th to the 8th of last month). Laptop, phone, small phone. Run: node .github/tests/why-card.js (site on :8765)
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const {chromium}=(()=>{try{return require('playwright');}catch(e){return require('/opt/node-tools/node_modules/playwright');}})();const fs=require('fs');
const H=36e5, NOW=new Date(), t0=Date.UTC(NOW.getUTCFullYear(),NOW.getUTCMonth()-1,4,11,7); // the 4th of last month, so the test survives every month and year turn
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
(async()=>{const b=await chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});for(const [label,vp] of [['laptop',{width:1440,height:900}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]){ const p=await b.newPage({viewport:vp});await p.clock.setFixedTime(NOW);const errs=[];p.on('pageerror',e=>errs.push(e.message));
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

const card=await p.evaluate(()=>{const c=document.getElementById('whyCard');return c&&!c.hidden?{sel:(c.querySelector('select.pd-sel')||{}).value,txt:c.innerText}:null;});
ok(card&&card.sel==='month'&&/No closed trades in this period/.test(card.txt),'['+label+'] the card opens on This month and says there are no closed trades yet (fixture trades are in last month) '+JSON.stringify(card&&card.sel));
await p.selectOption('select.pd-sel[data-pd="why"]','lmonth'); await p.waitForTimeout(400);
// independent count from the fixture: days in the browser's own time zone, markets chained on the balance before each trade
const exp=await p.evaluate(([tr,t0,H])=>{let bal=100000;const f={},pl={},days={};let big=null;
  tr.slice().sort((a,b)=>a[0]-b[0]).forEach(([h,sym,side,vol,pr,c,sw])=>{const n=pr+c+sw,tc=t0+h*H;f[sym]=(f[sym]||1)*(1+n/bal);pl[sym]=(pl[sym]||0)+n;bal+=n;const d=new Date(tc),k=d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate();days[k]=(days[k]||0)+n;if(!big||n>big.n)big={n,sym,tc};});
  const ks=Object.keys(f).sort((a,b)=>f[b]-f[a]);return {up:ks.filter(k=>f[k]>1)[0],dn:ks.filter(k=>f[k]<1).reverse()[0],pdays:Object.values(days).filter(v=>v>0).length,ldays:Object.values(days).filter(v=>v<0).length,big:big.n.toFixed(2),bigSym:big.sym};},[tr,t0,H]);
const got=await p.evaluate(()=>[...document.querySelectorAll('#whyList .why-it')].map(e=>({l:e.querySelector('small').textContent,v:e.querySelector('b').textContent,s:(e.querySelector('em')||{}).textContent||'',cls:e.querySelector('b').className})));
ok(got.length===5,'['+label+'] five items: result, added the most, took away the most, profit/loss days, largest trade ('+got.length+')');
const tot=tr.reduce((a,x)=>a+x[4]+x[5]+x[6],0);
ok(got[0]&&got[0].s.replace(/[^0-9.]/g,'')===Math.abs(tot).toFixed(2)&&got[0].s.startsWith(tot>=0?'+':'-'),'['+label+'] result money = the sum of the closed trades ('+(got[0]&&got[0].s)+' vs '+tot.toFixed(2)+')');
ok(got[1]&&got[1].v===exp.up&&got[1].cls==='up','['+label+'] added the most = '+exp.up+' ('+(got[1]&&got[1].v)+')');
ok(got[2]&&got[2].v===exp.dn&&got[2].cls==='dn','['+label+'] took away the most = '+exp.dn+' ('+(got[2]&&got[2].v)+')');
ok(got[3]&&got[3].v===exp.pdays+' / '+exp.ldays,'['+label+'] profit days / loss days = '+exp.pdays+' / '+exp.ldays+' ('+(got[3]&&got[3].v)+')');
ok(got[4]&&got[4].v.replace(/[^0-9.]/g,'')===exp.big&&got[4].s.startsWith(exp.bigSym),'['+label+'] largest closed trade = +'+exp.big+' on '+exp.bigSym+' ('+(got[4]&&got[4].v+' '+got[4].s)+')');
const fit=await p.evaluate(()=>{const c=document.getElementById('whyCard').getBoundingClientRect();return [...document.querySelectorAll('#whyList .why-it, #whyCard .pd-sel')].every(e=>{const r=e.getBoundingClientRect();return r.left>=c.left-1&&r.right<=c.right+1&&r.right<=innerWidth+1;})&&document.documentElement.scrollWidth<=innerWidth+1;});
ok(fit,'['+label+'] everything in the card fits inside it and the page does not scroll sideways');
if(process.env.SHOT_DIR){ await p.evaluate(()=>document.getElementById('whyCard').scrollIntoView({block:'center'})); await p.waitForTimeout(300); await p.locator('#whyCard').screenshot({path:process.env.SHOT_DIR+'/why-'+label.replace(/ /g,'_')+'.png'}).catch(()=>{}); }
await p.selectOption('select.pd-sel[data-pd="why"]','month'); await p.waitForTimeout(200);
ok(!errs.length,'['+label+'] no script errors '+errs.join(' | '));
await p.close();}
await b.close(); console.log(fails?fails+' BROKEN':'ALL OK'); process.exit(fails?1:0); })().catch(e=>{console.error(e);process.exit(1);});
