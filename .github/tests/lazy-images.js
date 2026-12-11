/* The busy section's three pictures (190 KB) sit below the first screen, but on a slow connection Chromium
   loads images marked loading="lazy" anyway - its threshold is about 3000 px - so on 11 Dec 2026 they were
   downloading at 3 s on a throttled phone and taking bandwidth from ftm-app.js, which the whole client area
   waits for. They now carry data-src and are fetched when the section comes near, with the load event as a
   safety net so they can never stay blank. Measured on a throttled iPhone: ftm-app.js 2.2 s sooner, the page
   ready 2.1 s sooner, first paint unchanged.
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

      // 2. the safety net: they arrive even for someone who never scrolls
      await p.waitForTimeout(2500);
      const net=await p.evaluate(()=>[...document.querySelectorAll('.df-img')].map(i=>i.naturalWidth));
      ok(net.length===3&&net.every(w=>w>0), nm+': they still arrive for a person who never scrolls there ('+net.join(',')+')');
      ok(!errs.length, nm+': no script errors '+(errs[0]||''));
      await c.close(); }

    // 3. scrolling to the section brings them in, in webp
    { const c=await b.newContext(dev), p=await c.newPage();
      await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
      await p.goto(BASE+'/'); await p.waitForTimeout(900);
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
