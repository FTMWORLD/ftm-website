/* "Get started" is the one button the whole site is built around, and until 12 Dec 2026 it did nothing for the
   first seconds of every visit: the click handler lives in ftm-app.js (228 KB) and nothing else answered the tap,
   while href="#get-started" points at an id that does not exist anywhere in the page. Measured on an iPhone 13 on
   a slow connection: the button was on screen at 3.0 s and only worked at 7.1 s, so for 4.1 s a visitor could tap
   it as often as they liked and get nothing but "#get-started" in the address bar. The sign-up panel is plain
   HTML that is already in the page, so it is now opened by a small handler in the page itself, and closed by one
   too, so no one is shut inside a panel whose close button has not loaded yet. ftm-app.js still binds as before.
   Run: node .github/tests/start-button.js http://localhost:8765 */
let pw; try{ pw=require('playwright'); }catch(e){ pw=require('/opt/node-tools/node_modules/playwright'); }
const BASE=process.argv[2]||'http://localhost:8765';
let bad=0; const ok=(c,m)=>{ console.log((c?'OK    ':'BROKEN')+' '+m); if(!c) bad++; };
const shown=p=>p.evaluate(()=>{ const o=document.getElementById('gsOverlay'); return !!(o&&!o.hidden); });

(async()=>{
  const b=await pw.chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{args:['--no-sandbox']});
  for(const [nm,dev] of [['laptop',{viewport:{width:1440,height:900}}],['phone',pw.devices['iPhone 13']]]){

    // 1. the seconds before ftm-app.js arrives: the button must already do its job
    { const c=await b.newContext(dev), p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
      await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
      await p.route(/ftm-app\.js/,r=>r.abort());
      await p.goto(BASE+'/',{waitUntil:'load'});
      ok(!(await shown(p)), nm+': the sign-up panel starts closed');
      await p.evaluate(()=>document.querySelector('.hero-cta .js-start').click());
      ok(await shown(p), nm+': tapping Get started opens the sign-up panel with ftm-app.js still missing');
      ok(await p.evaluate(()=>getComputedStyle(document.body).overflow==='hidden'), nm+': the page behind it stops scrolling');
      await p.evaluate(()=>document.getElementById('gsClose').click());
      ok(!(await shown(p)), nm+': the close button closes it without ftm-app.js');
      ok(await p.evaluate(()=>getComputedStyle(document.body).overflow!=='hidden'), nm+': the page scrolls again after closing');
      await p.evaluate(()=>document.querySelector('.hero-cta .js-start').click());
      await p.keyboard.press('Escape');
      ok(!(await shown(p)), nm+': Escape closes it without ftm-app.js');
      ok(!errs.length, nm+': no script errors without ftm-app.js '+(errs[0]||''));
      await c.close(); }

    // 1b. one tap while the panel's own markup is still arriving: the tap is answered at once and kept
    { const c=await b.newContext(dev), p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
      await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
      await p.route(/ftm-app\.js/,r=>r.abort());
      await p.goto(BASE+'/',{waitUntil:'load'});
      const held=await p.evaluate(()=>{ const o=document.getElementById('gsOverlay'); window.__held=o; o.remove(); return !document.getElementById('gsOverlay'); });
      ok(held, nm+': the panel markup is held back for this check');
      await p.evaluate(()=>document.querySelector('.hero-cta .js-start').click());
      ok(await p.evaluate(()=>document.querySelector('.hero-cta .js-start').classList.contains('is-busy')),
         nm+': the button shows it heard the tap while the panel is still on its way');
      await p.evaluate(()=>document.body.appendChild(window.__held));
      await p.waitForFunction(()=>{ const o=document.getElementById('gsOverlay'); return o&&!o.hidden; },null,{timeout:4000}).catch(()=>{});
      ok(await shown(p), nm+': the one tap still opens the panel the moment its markup arrives');
      ok(!(await p.evaluate(()=>document.querySelector('.hero-cta .js-start').classList.contains('is-busy'))),
         nm+': the button stops waiting once the panel is open');
      ok(!errs.length, nm+': no script errors while waiting '+(errs[0]||''));
      await c.close(); }

    // 1c. arriving from the terms or privacy page, whose Get started links point at /#get-started
    { const c=await b.newContext(dev), p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
      await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
      await p.goto(BASE+'/terms.html',{waitUntil:'load'});
      await p.evaluate(()=>{ const a=[...document.querySelectorAll('a')].find(x=>(x.getAttribute('href')||'')==='/#get-started'); a.click(); });
      await p.waitForFunction(()=>{ const o=document.getElementById('gsOverlay'); return o&&!o.hidden; },null,{timeout:8000}).catch(()=>{});
      ok(await shown(p), nm+': Get started on the terms page opens the panel on the homepage');
      ok(await p.evaluate(()=>location.hash===''), nm+': the address bar is left clean, so a refresh starts at the top');
      ok(!errs.length, nm+': no script errors arriving from the terms page '+(errs[0]||''));
      await c.close(); }

    // 2. the ordinary visit, once everything has loaded: unchanged behaviour, opened once and closed cleanly
    { const c=await b.newContext(dev), p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
      await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
      await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(1200);
      await p.evaluate(()=>document.querySelector('.hero-cta .js-start').click());
      ok(await shown(p), nm+': tapping Get started opens the sign-up panel');
      ok(await p.evaluate(()=>document.querySelectorAll('#gsOverlay').length===1), nm+': there is only ever one sign-up panel');
      await p.evaluate(()=>document.getElementById('gsClose').click());
      ok(!(await shown(p)), nm+': the close button closes it');
      ok(await p.evaluate(()=>getComputedStyle(document.body).overflow!=='hidden'), nm+': the page scrolls again');
      // every other Get started on the page answers the same way
      const every=await p.evaluate(async()=>{
        const bs=[...document.querySelectorAll('.js-start')], o=document.getElementById('gsOverlay'); let n=0;
        for(const x of bs){ x.click(); if(!o.hidden){ n++; o.hidden=true; document.body.style.overflow=''; } }
        return [n,bs.length];
      });
      ok(every[0]===every[1]&&every[1]>=5, nm+': every Get started button opens it ('+every[0]+' of '+every[1]+')');
      ok(!errs.length, nm+': no script errors '+(errs[0]||''));
      await c.close(); }
  }
  await b.close();
  console.log(bad?('\n'+bad+' BROKEN'):'\nSTART BUTTON OK');
  process.exit(bad?1:0);
})();
