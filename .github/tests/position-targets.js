// Open positions show four columns (owner 8 December 2026): Market, Floating, Target profit, Estimated loss.
// Target profit and estimated loss come from the engine's own numbers for that trade (its take profit and stop loss
// levels, and the money each point of price is worth, read from the floating profit), never from a guess. A trade
// with no target or stop shows a dash. Laptop and phone, card and pop-up.
// Run: node .github/tests/position-targets.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const {chromium}=pw; const BASE=process.argv[2]||'http://localhost:8765';
const fails=[]; const ok=(c,m)=>{console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails.push(m);};
const POS=[
 {position_ref:'p0',symbol:'USTEC',side:'BUY',volume:'3',open_price:'26600.00',current_price:'26883.00',floating_profit:'1155.00',swap:'0',take_profit:'27000.00',stop_loss:'26500.00',opened_at:'2026-12-08T10:00:00Z'},
 {position_ref:'p1',symbol:'USDJPY',side:'SELL',volume:'1',open_price:'160.000',current_price:'159.500',floating_profit:'500.00',swap:'0',take_profit:'159.000',stop_loss:'161.000',opened_at:'2026-12-08T10:01:00Z'},
 {position_ref:'p2',symbol:'HK50',side:'BUY',volume:'2',open_price:'25500.0',current_price:'25640.0',floating_profit:'280.00',swap:'0',opened_at:'2026-12-08T10:02:00Z'}];
// p0: 1155/283 = 4.0813 per point -> tp 400 points = +1632.5, sl -100 points = -408.1
// p1: 500/0.5  = 1000 per point   -> tp 1.0 point = +1000, sl -1.0 point = -1000
const WANT=[{tp:1632.5,sl:-408.1},{tp:1000,sl:-1000},{tp:null,sl:null}];
const n=s=>{ const m=String(s).replace(/[^0-9.,\-−]/g,'').replace(/−/g,'-').replace(/,/g,''); const v=parseFloat(m); return isNaN(v)?null:v; };
(async()=>{
 const b=await chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{});
 for(const [dev,vp] of [['laptop',{width:1280,height:900}],['phone',{width:390,height:844}]]){
  const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{try{localStorage.setItem('ftm-sound','off');localStorage.setItem('ftm_unit','money')}catch(e){}});
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  await p.route('**/api/v1/**',r=>{const u=r.request().url();
   if(u.includes('client-log')) return r.fulfill({status:204,body:''});
   if(u.includes('/stats')) return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"history":[],"history_total":0}'});
   if(u.includes('/history')) return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"trades":[],"page":{"offset":0,"limit":200,"total":0}}'});
   if(u.includes('/positions')) return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,positions:POS})});
   if(/\/customer\/accounts(\?|$)/.test(u)) return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,account_limit:{max:3,used:1},accounts:[{account_id:'c0a00000-0000-4000-8000-000000000009',account_number:'51000009',name:'FTM',currency:'USD',balance:'100000.00',equity:'101935.00',floating_profit:'1935.00',display_status:'ACTIVE',status_reason:'OK',is_trading:true,risk_tier:'GROWTH',open_positions:3}]})});
   if(/\/api\/v1\/community/.test(u)) return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"threads":[],"members":[],"items":[],"posts":[]}'});
   return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});});
  const setup=async()=>{ await p.waitForLoadState('load'); await p.waitForTimeout(800);
   await p.evaluate(()=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});F.session={email:'targets@ftm.com',products:['auto'],name:'Target Test'};});
   await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))); };
  await p.goto(BASE+'/');
  try{ await setup(); }catch(e){ if(!/context was destroyed|navigation/i.test(e.message)) throw e; await setup(); }
  await p.waitForTimeout(1500);
  const head=await p.evaluate(()=>[...document.querySelectorAll('#mOpenRows')].map(t=>[...t.closest('table').querySelectorAll('thead th')].map(h=>h.textContent.trim()))[0]);
  ok(head&&head.length===5&&head[0]==='Market'&&head[1]==='Floating'&&head[2]==='Target profit'&&head[3]==='Estimated loss',
     dev+': the four columns are Market, Floating, Target profit, Estimated loss ('+JSON.stringify(head)+')');
  // open the pop-up so every trade is in the DOM and visible
  await p.evaluate(()=>{const a=document.getElementById('mOpenAll'); if(a&&!a.hidden) a.click();});
  await p.waitForTimeout(300);
  const rows=await p.evaluate(()=>[...document.querySelectorAll('#mOpenRows tr')].map(r=>({sym:(r.cells[0].querySelector('b')||{}).textContent||'',sub:(r.cells[0].querySelector('small')||{}).textContent||'',fl:r.cells[1].textContent.trim(),tp:r.cells[2].textContent.trim(),sl:r.cells[3].textContent.trim(),na:[r.cells[2],r.cells[3]].map(c=>!!c.querySelector('.op-na'))})));
  ok(rows.length===3, dev+': every open trade has a row ('+rows.length+')');
  POS.forEach((q,i)=>{ const r=rows[i]||{}, w=WANT[i];
   ok(r.sym===q.symbol, dev+': row '+(i+1)+' names the market '+q.symbol+' ('+r.sym+')');
   ok(new RegExp(q.side).test(r.sub), dev+': row '+(i+1)+' keeps direction and size on a small line ('+r.sub+')');
   if(w.tp==null){ ok(r.na[0]&&r.na[1], dev+': row '+(i+1)+' has no target or stop, so both show a dash ('+r.tp+' / '+r.sl+')'); }
   else {
    ok(Math.abs(n(r.tp)-w.tp)<1.5, dev+': row '+(i+1)+' target profit is '+w.tp+' ('+r.tp+')');
    ok(n(r.sl)!=null&&n(r.sl)<0&&Math.abs(n(r.sl)-w.sl)<1.5, dev+': row '+(i+1)+' estimated loss is '+w.sl+' ('+r.sl+')');
   }
  });
  ok(!errs.length, dev+': no page errors ('+errs.join(' | ')+')');
  await p.close();
 }
 await b.close(); console.log(fails.length?'FAILED: '+fails.length:'POSITION TARGETS OK'); process.exit(fails.length?1:0);
})();
