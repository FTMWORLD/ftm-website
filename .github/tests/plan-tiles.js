// Plan chooser shows every plan at once (sales loop 6 Dec 2026): the four plans were inside a drop-down, so a phone
// visitor saw only "Annual · 499€" and never the 99€ start unless they opened the list. Each plan is now a tile
// (name + price) under "Choose your plan"; tapping one fills the card and points Continue at that plan's Stripe link.
// Checks: 4 tiles that match the drop-down's plans, Annual chosen first, every tile switches price and link, arrow keys
// move the choice, each tile shows a short value line (about X€ a month: Annual /12, 5 Years /60; sales loop 7 Dec), Continue stays on the first screen of a 360x640 phone, no sideways scroll, laptop and phone, EN + DE.
// Run: node .github/tests/plan-tiles.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const [name,opt] of [['360x640',{viewport:{width:360,height:640},isMobile:true,hasTouch:true}],['laptop',{viewport:{width:1366,height:800}}]]) for(const lang of ['en','de']){
    const c=await b.newContext(opt);
    await c.addInitScript(()=>{ try{ localStorage.setItem('ftm-sound','off'); localStorage.setItem('ftm_nudge','1'); localStorage.setItem('ftm_nudge_c','9'); }catch(e){} });
    const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
    await p.goto(BASE+'/'+(lang==='en'?'':'?lang='+lang),{waitUntil:'load'}); await p.waitForTimeout(1200);
    await p.evaluate(()=>document.querySelector('.js-activate').click()); await p.waitForTimeout(500);
    const n=name+' '+lang+': ';
    const st=await p.evaluate(()=>({tiles:[...document.querySelectorAll('#ppPills .pp-pill')].map(t=>({k:t.dataset.k,txt:(t.querySelector('span').textContent+t.querySelector('b').textContent).trim(),sm:(t.querySelector('small')||{}).textContent||'',smVis:!!(t.querySelector('small')&&t.querySelector('small').offsetHeight),on:t.getAttribute('aria-checked'),vis:!!t.offsetParent})),
      opts:[...document.querySelectorAll('#ppPlan option')].map(o=>({k:o.value,txt:o.textContent})), sel:document.getElementById('ppPlan').value,
      selBox:document.querySelector('.pp-sel').getBoundingClientRect().width, focus:document.activeElement&&document.activeElement.className}));
    ok(st.tiles.length===4&&st.tiles.every(t=>t.vis),n+'4 plan tiles are shown');
    ok(st.tiles.length===st.opts.length&&st.tiles.every((t,k)=>t.k===st.opts[k].k&&t.txt.endsWith((st.opts[k].txt.split('·')[1]||'').trim())&&t.txt.length>(st.opts[k].txt.split('·')[1]||'').trim().length),n+'tiles match the plans and prices of the drop-down '+JSON.stringify(st.tiles.map(t=>t.txt)));
    { const eur=v=>parseFloat(String(v).replace(/[^0-9.]/g,'')); const T=k=>st.tiles.find(t=>t.k===k)||{}; const pr=k=>eur((T(k).txt.match(/[\d,]+€/)||[''])[0].replace(/,/g,''));
      ok(st.tiles.every(t=>t.sm&&t.smVis),n+'every tile has its short value line '+JSON.stringify(st.tiles.map(t=>t.sm)));
      ok(T('annual').sm.includes(Math.round(pr('annual')/12)+'€')&&T('5y').sm.includes(Math.round(pr('5y')/60)+'€'),n+'per-month figures match the prices (Annual /12, 5 Years /60)');
      if(lang==='en') ok(T('annual').sm==='About 42€ a month'&&T('monthly').sm==='+1 extra month'&&T('life').sm==='Never pay again',n+'English value lines'); else ok(!/About|month free|Never pay/.test(st.tiles.map(t=>t.sm).join()),n+'value lines are translated'); }
    ok(st.sel==='annual'&&st.tiles.filter(t=>t.on==='true').map(t=>t.k).join()==='annual',n+'Annual is chosen first');
    ok(st.selBox<=1,n+'the drop-down itself is hidden (the tiles replace it)');
    for(const t of st.tiles){
      if(name==='laptop') await p.click('#ppPills .pp-pill[data-k="'+t.k+'"]'); else await p.tap('#ppPills .pp-pill[data-k="'+t.k+'"]');
      await p.waitForTimeout(120);
      const r=await p.evaluate(k=>{ const opt=[...document.querySelectorAll('#ppPlan option')].find(o=>o.value===k); return {sel:document.getElementById('ppPlan').value, now:document.getElementById('ppNow').textContent, price:(opt.textContent.split('·')[1]||'').trim(), href:document.getElementById('ppGo').getAttribute('href'), on:[...document.querySelectorAll('#ppPills .pp-pill')].filter(b=>b.getAttribute('aria-checked')==='true').map(b=>b.dataset.k)}; },t.k);
      ok(r.sel===t.k&&r.now===r.price&&/^https:\/\/buy\.stripe\.com\//.test(r.href)&&r.on.join()===t.k,n+'tile '+t.k+' shows '+r.now+' and links to its Stripe page');
    }
    const hrefs=new Set(); for(const t of st.tiles){ await p.evaluate(k=>document.querySelector('#ppPills .pp-pill[data-k="'+k+'"]').click(),t.k); hrefs.add(await p.getAttribute('#ppGo','href')); }
    ok(hrefs.size===st.tiles.length,n+'every plan has its own payment link');
    await p.evaluate(()=>document.querySelector('#ppPills .pp-pill[data-k="monthly"]').click()); await p.focus('#ppPills .pp-pill[data-k="monthly"]');
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(100);
    ok(await p.evaluate(()=>document.getElementById('ppPlan').value==='annual'&&document.activeElement.dataset.k==='annual'),n+'arrow keys move the choice');
    await p.evaluate(()=>document.querySelector('#ppPills .pp-pill[data-k="annual"]').click());
    const lay=await p.evaluate(()=>{ const g=document.getElementById('ppGo').getBoundingClientRect(); const tiles=[...document.querySelectorAll('#ppPills .pp-pill')].map(t=>{ const q=t.getBoundingClientRect(); return [q.left,q.right,t.scrollWidth>t.clientWidth+1]; });
      return {goB:g.bottom, ih:innerHeight, iw:innerWidth, sw:document.documentElement.scrollWidth, tiles}; });
    if(name==='360x640') ok(lay.goB<=lay.ih,n+'Continue is on the first screen ('+Math.round(lay.goB)+' of '+lay.ih+')');
    ok(lay.tiles.every(t=>t[0]>=0&&t[1]<=lay.iw&&!t[2]),n+'tiles fit the screen, nothing cut off');
    ok(lay.sw<=lay.iw,n+'no sideways scroll');
    ok(!errs.length,n+'no script error '+JSON.stringify(errs));
    await c.close(); }
  await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0); })();
