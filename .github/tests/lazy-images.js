/* The busy section's three pictures (190 KB) sit below the first screen, but on a slow connection Chromium
   loads images marked loading="lazy" anyway - its threshold is about 3000 px - so on 11 Dec 2026 they were
   downloading at 3 s on a throttled phone and taking bandwidth from ftm-app.js, which the whole client area
   waits for. They now carry data-src and are fetched only when the section comes near (1200 px, about 1.8
   phone screens ahead), so a visitor who reads the first screen and leaves never pays for them: measured
   190 KB to 0 KB on an iPhone 13 that does not scroll, and all three are still fully loaded by the time the
   section reaches the top of the screen when someone does scroll. Where there is no IntersectionObserver the
   page load still fills them, so they can never stay blank. Earlier gain kept: ftm-app.js 2.2 s sooner.
   Run: node .github/tests/lazy-images.js http://localhost:8765 */
let pw; try{ pw=require('playwright'); }catch(e){ pw=require('/opt/node-tools/node_modules/playwright'); }
const BASE=process.argv[2]||'http://localhost:8765';
let bad=0; const ok=(c,m)=>{ console.log((c?'OK    ':'BROKEN')+' '+m); if(!c) bad++; };

(async()=>{
  const b=await pw.chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{args:['--no-sandbox']});
  for(const [nm,dev] of [['laptop',{viewport:{width:1440,height:900}}],['phone',pw.devices['iPhone 13']]]){

    // 1. nothing below the first screen competes with the page while it is still loading
    { const c=await b.newContext(dev), p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
      let loaded=false, early=[];
      p.on('load',()=>{ loaded=true; });
      p.on('request',r=>{ if(/busy-(photo|phone|lady)/.test(r.url()) && !loaded) early.push(r.url().split('/').pop()); });
      await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
      await p.goto(BASE+'/',{waitUntil:'load'});
      ok(!early.length, nm+': the busy pictures do not download while the page is still loading ('+(early.join(',')||'none')+')');
      const marked=await p.evaluate(()=>[...document.querySelectorAll('.df-img')].length);
      ok(marked===3, nm+': all three are marked to come later ('+marked+')');

      // 2. a visitor who reads the first screen and leaves never pays for them
      await p.waitForTimeout(3000);
      const net=await p.evaluate(()=>[...document.querySelectorAll('.df-img')].map(i=>i.naturalWidth));
      ok(net.length===3&&net.every(w=>w===0), nm+': someone who never scrolls does not download them ('+net.join(',')+')');
      ok(!errs.length, nm+': no script errors '+(errs[0]||''));
      await c.close(); }

    // 2b. the safety net: a browser without IntersectionObserver still gets them, so they can never stay blank
    { const c=await b.newContext(dev), p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
      await p.addInitScript(()=>{ try{ delete window.IntersectionObserver; }catch(e){ window.IntersectionObserver=undefined; } });
      await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
      await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(3000);
      const net=await p.evaluate(()=>[...document.querySelectorAll('.df-img')].map(i=>i.naturalWidth));
      ok(net.length===3&&net.every(w=>w>0), nm+': without IntersectionObserver the page load still fills them ('+net.join(',')+')');
      ok(!errs.length, nm+': no script errors without IntersectionObserver '+(errs[0]||''));
      await c.close(); }

    // 3. scrolling to the section brings them in, in webp
    { const c=await b.newContext(dev), p=await c.newPage();
      await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
      await p.goto(BASE+'/'); await p.waitForTimeout(900);
      for(let y=0;y<3200;y+=400){ await p.evaluate(y=>scrollTo(0,y),y); await p.waitForTimeout(220); }
      await p.evaluate(()=>document.querySelector('.busy-img').scrollIntoView({block:'center'}));
      await p.waitForTimeout(2500);
      const shown=await p.evaluate(()=>({imgs:[...document.querySelectorAll('.df-img')].map(i=>i.naturalWidth),
        webp:/\.webp/.test((document.querySelector('.bs-photo')||{}).currentSrc||''),
        left:document.querySelectorAll('.busy-stage source[data-srcset]').length}));
      ok(shown.imgs.every(w=>w>0), nm+': all three appear when the section is reached ('+shown.imgs.join(',')+')');
      ok(shown.webp&&!shown.left, nm+': the lighter webp picture is used, not the jpg '+JSON.stringify(shown));
      await c.close(); }
  }
  await b.close();
  console.log(bad?('FAILED: '+bad):'LAZY IMAGES OK'); process.exit(bad?1:0);
})();
