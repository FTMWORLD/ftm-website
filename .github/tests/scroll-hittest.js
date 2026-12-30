// A scroll must not ask the browser to lay the page out over and over. The floating search circle
// hides itself when it sits on a control the page is offering, and it answers that question with a
// grid of hit tests (document.elementsFromPoint), each of which forces a full layout. Those ran on
// every animation frame, so a phone spent most of a scroll laying the page out instead of drawing
// it: 1801 ms of blocking work over two scrolls, measured on a 4x slower processor.
// The question only matters when a finger is about to land, and a finger lands when the page is
// still, so the hit test is throttled and run again once the page settles. This counts the hit
// tests a scroll actually costs, which is the thing that hurt - not how the throttle is written.
// Run: node .github/tests/scroll-hittest.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const {chromium,devices}=pw; const BASE=process.argv[2]||'http://localhost:8765';
const fails=[]; const ok=(c,m)=>{console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails.push(m);};
(async()=>{
  const b=await chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{});
  for(const dev of ['iPhone 13', null]){
    const ctx=await b.newContext(dev?Object.assign({},devices[dev]):{viewport:{width:1366,height:800}});
    const p=await ctx.newPage(); const where=dev||'laptop 1366';
    await p.addInitScript(()=>{
      window.__hits=0;
      const real=Document.prototype.elementsFromPoint;
      Document.prototype.elementsFromPoint=function(){ window.__hits++; return real.apply(this,arguments); };
    });
    await p.goto(BASE+'/'); await p.waitForLoadState('load'); await p.waitForTimeout(1500);

    // A scroll of about a second and a half. Measured on this scroll: a grid a frame cost 156 hit
    // tests on the phone and 198 on the laptop; throttled it costs 15 and 27. The limit sits between
    // the two, so it catches a return to per-frame work however the throttle is written.
    await p.evaluate(()=>{ window.__hits=0; });
    await p.evaluate(async()=>{ for(let y=0;y<=2400;y+=60){ window.scrollTo(0,y); await new Promise(r=>requestAnimationFrame(r)); } });
    await p.waitForTimeout(500);
    const during=await p.evaluate(()=>window.__hits);
    ok(during<=120, where+': a scroll costs '+during+' hit tests, not one grid a frame (limit 120)');

    // Correctness is the other half: whatever the throttle does, the state a finger meets must be
    // the true one. Once the page is still, the circle is clear exactly when a control is under it.
    // The page scrolls smoothly, so it is still gliding when the loop above returns, and on a busy machine for longer
    // than any fixed wait: wait until it has really stopped, then give the settle check its moment.
    await p.waitForFunction(()=>{ const y=Math.round(scrollY); const ok=window.__lastY===y; window.__lastY=y; return ok; },null,{polling:300,timeout:15000}).catch(()=>{});
    await p.waitForTimeout(400);
    const truth=await p.evaluate(()=>{
      const box=document.querySelector('.srch-corner'); if(!box) return {no:true};
      const b=box.getBoundingClientRect(); let on=false;
      for(let i=1;i<=3;i++) for(let j=1;j<=3;j++){
        const st=document.elementsFromPoint(b.left+b.width*i/4, b.top+b.height*j/4);
        for(const e of st){ if(e===box||box.contains(e)) continue;
          const c=e.closest&&e.closest('a[href],button,input,select,textarea,[role="button"]');
          if(c&&c.getBoundingClientRect().width>8) on=true; break; }
      }
      return {clear:box.classList.contains('clear'), on:on};
    });
    ok(!truth.no, where+': the floating corner is on the page');
    if(!truth.no) ok(truth.clear===truth.on, where+': at rest the circle is out of the way exactly when a control is under it (clear='+truth.clear+', control underneath='+truth.on+')');
    await ctx.close();
  }

  // The top bar decides whether it is still over the hero by comparing the scroll against the hero's
  // height. That height was read from the page on every single scroll event, which forces a layout;
  // it is now measured once and measured again when the hero's box changes. A remembered measurement
  // can go stale, which is the whole risk of remembering one.
  // The hero is sized to the viewport HEIGHT (390x1000 -> 937 px, 390x600 -> 607 px), and a phone
  // changes its viewport height every time the address bar slides away, so that is the real case.
  // Width barely moves it (658 -> 657), so a width change proves nothing here.
  // To catch a stale measurement the scroll has to sit BETWEEN the old hero's edge and the new one,
  // where a fresh answer and a stale one disagree. Anywhere else both give the same verdict.
  {
    const ctx=await b.newContext({viewport:{width:390,height:1000}});
    const p=await ctx.newPage();
    await p.goto(BASE+'/'); await p.waitForLoadState('load'); await p.waitForTimeout(1200);
    const hero=()=>p.evaluate(()=>{const h=document.querySelector('.hero');return h?h.offsetHeight:0;});
    const onHero=()=>p.evaluate(()=>{const n=document.getElementById('nav');return n?n.classList.contains('on-hero'):null;});

    const tall=await hero();
    await p.setViewportSize({width:390,height:600}); await p.waitForTimeout(900);
    const short=await hero();
    ok(tall-short>=120, 'the hero follows the viewport height ('+tall+' -> '+short+'), so a stale measurement shows here');

    const y=Math.round(((tall-80)+(short-80))/2);
    await p.evaluate(t=>window.scrollTo(0,t),y); await p.waitForTimeout(500);
    const got=await onHero(), truth=y<short-80;
    ok(got===truth, 'the bar measured the hero again: at y '+y+', past the new hero edge '+(short-80)+' but inside the old one '+(tall-80)+', it says '+got+' and the truth is '+truth);

    await p.evaluate(()=>window.scrollTo(0,0)); await p.waitForTimeout(400);
    ok(await onHero()===true, 'back at the top the bar is over the hero again');
    await ctx.close();
  }

  await b.close();
  console.log(fails.length?'FAILED: '+fails.length:'SCROLL HITTEST OK');
  process.exit(fails.length?1:0);
})();
