// Plan chooser. On a laptop the four plans are tiles (sales loop 6 Dec 2026), so nobody has to open a list.
// On a PHONE the owner wants it back as it was (9 Dec 2026): one drop-down showing the chosen plan (Annual), no tiles,
// so the whole box — price, promise, Continue, the three lines and USDT — fits on one screen.
// Checks: laptop = 4 tiles matching the drop-down, Annual first, each tile switches price and Stripe link, arrow keys,
// each tile's short value line. Phone = the drop-down is visible, the tiles are gone, changing the drop-down switches
// price and link, Continue on the first screen, no sideways scroll. EN + DE.
// Run: node .github/tests/plan-tiles.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const [name,opt] of [['360x640',{viewport:{width:360,height:640},isMobile:true,hasTouch:true}],['laptop',{viewport:{width:1366,height:800}}]]) for(const lang of ['en','de']){
    const phone=name!=='laptop';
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
      selBox:document.querySelector('.pp-sel').getBoundingClientRect().width, pillsShown:!!document.getElementById('ppPills').offsetParent}));
    ok(st.sel==='annual',n+'Annual is chosen first');
    if(phone){
      // owner 9 Dec 2026: "the price selector ... put it how it was before, just on the mobile ... remove the 4 boxes"
      ok(!st.pillsShown&&st.tiles.every(t=>!t.vis),n+'no plan boxes on the phone');
      ok(st.selBox>=120,n+'the drop-down is shown instead ('+Math.round(st.selBox)+'px wide)');
      ok(st.opts.length===4&&st.opts.every(o=>/\d/.test(o.txt)),n+'it lists every plan with its price '+JSON.stringify(st.opts.map(o=>o.txt)));
      // 9 Dec 2026: with the drop-down visible again its plan names must be translated too (they are one
      // string with the price, so they need the 'Monthly \u00b7 {}' pattern keys, not the bare plan name).
      if(lang==='de') ok(st.opts.every(o=>!/^(Monthly|Annual|5 Years|Lifetime) /.test(o.txt)),n+'the plan names in the drop-down are translated '+JSON.stringify(st.opts.map(o=>o.txt)));
      const hrefs=new Set();
      for(const o of st.opts){
        await p.selectOption('#ppPlan',o.k); await p.waitForTimeout(150);
        const r=await p.evaluate(k=>{ const opt=[...document.querySelectorAll('#ppPlan option')].find(x=>x.value===k); return {now:document.getElementById('ppNow').textContent, price:(opt.textContent.split('·')[1]||'').trim(), href:document.getElementById('ppGo').getAttribute('href')}; },o.k);
        hrefs.add(r.href);
        ok(r.now===r.price&&/^https:\/\/buy\.stripe\.com\//.test(r.href),n+o.k+' shows '+r.now+' and links to its Stripe page');
      }
      ok(hrefs.size===st.opts.length,n+'every plan has its own payment link');
      // 9 Dec 2026: with the boxes gone the phone lost Annual's per-month figure, the one line that makes 499 euro readable.
      const pm={};
      for(const o of st.opts){
        await p.selectOption('#ppPlan',o.k); await p.waitForTimeout(150);
        pm[o.k]=await p.evaluate(()=>{ const e=document.getElementById('ppPm');
          return (e&&!e.hidden&&getComputedStyle(e).display!=='none'&&e.offsetHeight)?e.textContent.trim():''; });
      }
      ok(/42/.test(pm.annual)&&pm.annual.length>4,n+'Annual still shows its per-month figure: '+JSON.stringify(pm.annual));
      if(lang==='de') ok(!/a month/.test(pm.annual),n+'and it is translated: '+JSON.stringify(pm.annual));
      ok(!pm['5y'],n+'5 Years does not repeat it (its own line already says about 33 euro a month)');
      ok(!pm.monthly&&!pm.life,n+'Monthly and Lifetime show no per-month line');
      await p.selectOption('#ppPlan','annual'); await p.waitForTimeout(150);
    } else {
      ok(st.tiles.length===4&&st.tiles.every(t=>t.vis),n+'4 plan tiles are shown');
      ok(st.tiles.length===st.opts.length&&st.tiles.every((t,k)=>t.k===st.opts[k].k&&t.txt.endsWith((st.opts[k].txt.split('·')[1]||'').trim())&&t.txt.length>(st.opts[k].txt.split('·')[1]||'').trim().length),n+'tiles match the plans and prices of the drop-down '+JSON.stringify(st.tiles.map(t=>t.txt)));
      { const eur=v=>parseFloat(String(v).replace(/[^0-9.]/g,'')); const T=k=>st.tiles.find(t=>t.k===k)||{}; const pr=k=>{ /* a price is grouped the way the language groups it (25 Dec 2026): 1,999 / 1.999 / 1 999 */
          const m=(T(k).txt.match(/\d[\d.,\u202f\u00a0 ]*\d€|\d+€/)||[''])[0];
          return parseInt(m.replace(/\D/g,''),10)||0; };
        ok(st.tiles.every(t=>t.sm&&t.smVis),n+'every tile has its short value line '+JSON.stringify(st.tiles.map(t=>t.sm)));
        ok(T('annual').sm.includes(Math.round(pr('annual')/12)+'€')&&T('5y').sm.includes(Math.round(pr('5y')/60)+'€'),n+'per-month figures match the prices (Annual /12, 5 Years /60)');
        if(lang==='en') ok(T('annual').sm==='About 42€ a month'&&T('monthly').sm==='+1 extra month'&&T('life').sm==='Never pay again',n+'English value lines'); else ok(!/About|month free|Never pay/.test(st.tiles.map(t=>t.sm).join()),n+'value lines are translated'); }
      ok(st.tiles.filter(t=>t.on==='true').map(t=>t.k).join()==='annual',n+'Annual tile is the chosen one');
      ok(st.selBox<=1,n+'the drop-down itself is hidden (the tiles replace it)');
      ok(await p.evaluate(()=>{ const e=document.getElementById('ppPm'); return !e||getComputedStyle(e).display==='none'; }),n+'the card repeats no per-month line (the tiles carry it)');
      for(const t of st.tiles){
        await p.click('#ppPills .pp-pill[data-k="'+t.k+'"]'); await p.waitForTimeout(120);
        const r=await p.evaluate(k=>{ const opt=[...document.querySelectorAll('#ppPlan option')].find(o=>o.value===k); return {sel:document.getElementById('ppPlan').value, now:document.getElementById('ppNow').textContent, price:(opt.textContent.split('·')[1]||'').trim(), href:document.getElementById('ppGo').getAttribute('href'), on:[...document.querySelectorAll('#ppPills .pp-pill')].filter(x=>x.getAttribute('aria-checked')==='true').map(x=>x.dataset.k)}; },t.k);
        ok(r.sel===t.k&&r.now===r.price&&/^https:\/\/buy\.stripe\.com\//.test(r.href)&&r.on.join()===t.k,n+'tile '+t.k+' shows '+r.now+' and links to its Stripe page');
      }
      const hrefs=new Set(); for(const t of st.tiles){ await p.evaluate(k=>document.querySelector('#ppPills .pp-pill[data-k="'+k+'"]').click(),t.k); hrefs.add(await p.getAttribute('#ppGo','href')); }
      ok(hrefs.size===st.tiles.length,n+'every plan has its own payment link');
      await p.evaluate(()=>document.querySelector('#ppPills .pp-pill[data-k="monthly"]').click()); await p.focus('#ppPills .pp-pill[data-k="monthly"]');
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(100);
      ok(await p.evaluate(()=>document.getElementById('ppPlan').value==='annual'&&document.activeElement.dataset.k==='annual'),n+'arrow keys move the choice');
      await p.evaluate(()=>document.querySelector('#ppPills .pp-pill[data-k="annual"]').click());
    }
    const lay=await p.evaluate(()=>{ const g=document.getElementById('ppGo').getBoundingClientRect(); const box=document.querySelector('#planPick .pp-box').getBoundingClientRect();
      return {goB:g.bottom, ih:innerHeight, iw:innerWidth, sw:document.documentElement.scrollWidth, boxR:box.right, boxL:box.left}; });
    if(phone) ok(lay.goB<=lay.ih,n+'Continue is on the first screen ('+Math.round(lay.goB)+' of '+lay.ih+')');
    ok(lay.boxL>=0&&lay.boxR<=lay.iw+1,n+'the chooser fits the screen, nothing cut off');
    ok(lay.sw<=lay.iw,n+'no sideways scroll');
    ok(!errs.length,n+'no script error '+JSON.stringify(errs));
    await c.close(); }
  await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0); })();
