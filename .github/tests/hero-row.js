// Owner 29 December 2026, from the iPad: "that deposit figure, that initial deposit, try to bring it down so it stays on
// the same parallel line with the other one that says updated 2 minutes ago". And on the iPad in landscape (1024 px)
// the My accounts card was cut off at its right edge: the two-column dashboard was kept down to 1000 px, where the
// second column was narrower than what it holds. So: the Initial deposit box and the Updated line sit on ONE line in
// the account-value card at every width (laptop, iPad both ways, phone), and under 1180 px the dashboard is one column
// so no card is wider than its track, and the Open positions table (whose figures ran into each other and the Close
// button at 1024 px, "every information there was glitching around") has a full-width card between 901 and 1199 px.
// 30 December: on the calendar, with no closed trades yet, the note took the first row of the two cards' 4-row subgrid and
// the win-rate legend was laid over the gauge's 0% and 100%; and in every card the note now goes under the title row (Sessions and Metrics titles sat up to 80 px apart); the empty Account activity line stood one word under the other on the iPad (it took the 38 px icon column). Run: node .github/tests/hero-row.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const POS={ ok:true, positions:[{position_ref:'1',market:'XAUUSD',side:'BUY',volume:0.12,open_price:4312.5,current_price:4320.1,floating_profit:91.2,opened_at:'2026-12-29T14:12:00Z',target_profit:570,estimated_loss:-270},{position_ref:'2',market:'BTCUSD',side:'SELL',volume:0.05,open_price:97215,current_price:97102,floating_profit:5.65,opened_at:'2026-12-29T15:40:00Z',target_profit:120.5,estimated_loss:-60.25}] };
const ACC={ ok:true, account_limit:{max:3,used:1}, accounts:[{ account_id:'a1', account_number:'2022', currency:'USD', is_trading:true, balance:'12345.67', equity:'12411.20', display_status:'ACTIVE', deposits:'10000', withdrawals:'0', risk_tier:'GROWTH', created_at:'2026-11-02T10:00:00Z' }] };
(async()=>{ const b=await pw.chromium.launch({args:['--no-sandbox']});
  for(const [nm,W,H] of [['laptop',1366,900],['iPad landscape',1024,768],['iPad',820,1180],['iPad mini',768,1024],['phone',390,844],['small phone',360,740]]){
    const p=await b.newPage({viewport:{width:W,height:H},isMobile:W<1000,hasTouch:W<1000}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
    await p.route('**/api/v1/**',r=>{ const u=r.request().url();
      if(/\/customer\/accounts(\?|$)/.test(u)) return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(ACC)});
      if(/\/positions/.test(u)) return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(POS)});
      if(u.includes('/billing')) return r.fulfill({status:200,contentType:'application/json',body:'{"status":"ACTIVE"}'});
      return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}); });
    const sess=()=>{ const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()}); F.session={email:'a@ftm.com',products:['auto'],name:'A'}; };
    await p.goto(BASE+'/'); await p.waitForTimeout(500); await p.evaluate(sess); await p.goto(BASE+'/'); await p.waitForTimeout(500); await p.evaluate(sess);
    await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))); await p.waitForTimeout(2500);
    await p.evaluate(()=>{ const d=document.getElementById('dxInit'); d.hidden=false; document.getElementById('dxInitV').textContent='$10,000.00'; document.getElementById('dxInitD').textContent='2 Nov 2026'; });
    await p.waitForTimeout(300);
    const m=await p.evaluate(()=>{ const g=s=>{ const e=document.querySelector(s); const r=e.getBoundingClientRect(); return {l:r.left,t:r.top,r:r.right,b:r.bottom,c:(r.top+r.bottom)/2}; };
      const init=g('#dxInit'), upd=g('.hx .dx-upd'), hero=g('.dx-hero'); const top=document.querySelector('.dx-top'); const cols=getComputedStyle(top).gridTemplateColumns.split(' ').length;
      const cards=[...top.children].map(e=>{ const r=e.getBoundingClientRect(); return {w:Math.round(r.width),sw:e.scrollWidth,right:Math.round(r.right)}; }); return {init,upd,hero,cols,cards,iw:innerWidth}; });
    const L=nm+' ('+W+'px): ';
    ok(Math.abs(m.init.c-m.upd.c)<6,L+'Initial deposit and Updated sit on one line (centres '+Math.round(m.init.c)+' and '+Math.round(m.upd.c)+')');
    ok(m.init.l<m.upd.l&&m.init.r<=m.upd.l,L+'the deposit on the left, Updated on the right');
    ok(m.upd.r<=m.hero.r&&m.init.l>=m.hero.l,L+'both inside the card');
    ok(W<=1180?m.cols===1:m.cols===2,L+'the dashboard top is '+(W<=1180?'one column':'two columns')+' ('+m.cols+')');
    ok(m.cards.every(c=>c.sw<=c.w+1&&c.right<=m.iw+1),L+'no card wider than its track or past the screen '+JSON.stringify(m.cards));
    const op=await p.evaluate(()=>{ const c=document.querySelector('.op-card'); if(!c) return null; const cr=c.getBoundingClientRect(); let touch=0,over=0,out=0,n=0;
      c.querySelectorAll('tbody tr').forEach(tr=>{ const tds=[...tr.querySelectorAll('td')].filter(td=>td.textContent.trim()).map(td=>({td,r:td.getBoundingClientRect()})); n+=tds.length;
        tds.forEach(a=>{ if(a.td.scrollWidth>a.td.clientWidth+1) over++; if(a.r.right>cr.right+1||a.r.left<cr.left-1) out++; });
        for(let i=0;i<tds.length;i++) for(let j=i+1;j<tds.length;j++){ const a=tds[i].r,b=tds[j].r; const sameLine=a.top<b.bottom-2&&b.top<a.bottom-2; if(sameLine&&a.left<b.right-1&&b.left<a.right-1) touch++; } });
      return {w:Math.round(cr.width),n,touch,over,out}; });
    if(op&&op.n) ok(op.touch===0&&op.over===0&&op.out===0,L+'the open positions figures never run into each other, out of their cell or out of the card '+JSON.stringify(op));
    await p.evaluate(()=>FTM.showView('accounts')); await p.waitForTimeout(900);
    const em=await p.evaluate(()=>{ const e=document.querySelector('#alList li.al-empty'); if(!e) return null; const r=e.getBoundingClientRect(); const lh=parseFloat(getComputedStyle(e).lineHeight)||parseFloat(getComputedStyle(e).fontSize)*1.4;
      const t=document.createRange(); t.selectNodeContents(e); const lines=new Set([...t.getClientRects()].map(x=>Math.round(x.top))).size; return {lines,w:Math.round(r.width),text:e.textContent.trim()}; });
    if(em) ok(em.lines===1,L+'an empty Account activity says so on one line, never one word under the other '+JSON.stringify(em));
    await p.evaluate(()=>FTM.showView('calendar')); await p.waitForTimeout(3200);
    const cal=await p.evaluate(()=>{ const cs=[...document.querySelectorAll('.cal-two>.app-card')]; if(cs.length<2) return null;
      const R=e=>e.getBoundingClientRect(); const g=cs[0].querySelector('.gauge'), l=cs[0].querySelector('.gauge-leg');
      const labs=[...g.querySelectorAll('text')].filter(t=>/%/.test(t.textContent)).map(t=>R(t).bottom);
      return { side:Math.abs(R(cs[0]).top-R(cs[1]).top)<2, titles:cs.map(c=>Math.round(R(c.querySelector('.app-label')).top)), figs:cs.map(c=>Math.round(R(c.querySelector('.app-big')).top)),
        clip:cs.map(c=>c.scrollHeight-c.clientHeight), legTop:Math.round(R(l).top), labBottom:Math.round(Math.max(...labs)), empty:cs[0].classList.contains('hist-empty') }; });
    if(cal){ if(cal.side) ok(cal.titles[0]===cal.titles[1]&&Math.abs(cal.figs[0]-cal.figs[1])<3,L+'the two calendar cards side by side keep their titles and figures on one line '+JSON.stringify(cal));
      ok(cal.clip.every(x=>x<=1),L+'no calendar card cuts off what it holds '+JSON.stringify(cal.clip));
      ok(cal.legTop>=cal.labBottom,L+'the win-rate legend sits under the gauge, never over its 0% and 100% '+JSON.stringify({leg:cal.legTop,labels:cal.labBottom,empty:cal.empty})); }
    for(const v of ['sessions','metrics']){ await p.evaluate(v=>FTM.showView(v),v); await p.waitForTimeout(2600);
      const nb=await p.evaluate(()=>[...document.querySelectorAll('#appView .app-view:not([hidden]) .hist-note')].filter(n=>n.offsetParent&&!n.previousElementSibling).map(n=>n.parentElement.className));
      ok(nb.length===0,L+v+': the no-trades note sits under its card title, never above it, so side-by-side titles stay on one line '+JSON.stringify(nb)); }
    ok(errs.length===0,L+'no script error '+JSON.stringify(errs));
    await p.close();
  }
  await b.close(); console.log(fails?'FAILED: '+fails:'HERO ROW OK'); process.exit(fails?1:0); })();
