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
  await b.close();
  console.log(fails.length?'FAILED: '+fails.length:'SCROLL HITTEST OK');
  process.exit(fails.length?1:0);
})();
