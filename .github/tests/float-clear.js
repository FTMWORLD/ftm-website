// The home page floats two little clusters over itself: the search and back-to-top circles bottom left,
// the support and sound circles bottom right. They are pinned to the viewport, so they know nothing about
// what is underneath them. On a 360x640 phone the search circle was sitting on the left fifth of the hero's
// Create your account button - a finger there opened search instead of opening an account, on the one
// button the whole business depends on, on the first screen a visitor ever sees.
// What this guards:
//   - nothing floating ever sits on a control the page itself is offering, at any scroll position;
//   - the hero's button can be hit at its left edge, its middle and its right edge;
//   - search is never actually lost: the fixed top bar carries it on the first screen, and the corner
//     circle comes back past the hero and still opens the search box;
//   - back to the top still works, and a laptop is unchanged.
// Run: node .github/tests/float-clear.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const PHONES=[[360,640],[360,740],[390,844]];

// Rectangles touching is not the fault; losing the tap is. So the question asked here is the one the
// finger asks: at this point on this control, who answers? What is being judged is the little circles
// the site floats over itself for convenience - search, back to the top, support, sound. The page's own
// furniture is not: a fixed top bar and a sticky call-to-action bar are deliberate, every app has them,
// and the visitor scrolls a line to clear them. A convenience that takes a tap is simply a bug.
const SWEEP=`(async (step) => {
  const CTRL='a[href],button,input,select,textarea,[role=button],summary';
  const PRIMARY='.js-signup,.m-cta,#mCta';
  const FURNITURE='.nav-wrap,.m-cta,#mCta,#mCtaBar,.m-cta-bar';
  const shown=e=>{ const s=getComputedStyle(e);
    return s.display!=='none' && s.visibility!=='hidden' && +s.opacity>0.05; };
  function floatOver(e,x,y){
    const stack=document.elementsFromPoint(x,y);
    for(const n of stack){
      if(n===e||e.contains(n)||n.contains(e)) return null;
      if(n.closest&&n.closest(FURNITURE)) return null;
      let f=n;
      while(f&&f!==document.body){ if(getComputedStyle(f).position==='fixed') return f; f=f.parentElement; }
      return null;
    }
    return null;
  }
  const hits=[]; const H=document.body.scrollHeight;
  for(let y=0; y<Math.max(1,H-innerHeight); y+=step){
    scrollTo(0,y); await new Promise(r=>setTimeout(r,420));
    const ctrls=[...document.querySelectorAll(CTRL)].filter(e=>{
      if(!shown(e)) return false;
      for(let n=e;n&&n!==document.body;n=n.parentElement) if(getComputedStyle(n).position==='fixed') return false;
      const r=e.getBoundingClientRect();
      return r.width>8&&r.height>8&&r.top>=0&&r.bottom<=innerHeight; });
    ctrls.forEach(e=>{
      const r=e.getBoundingClientRect(), prime=e.matches(PRIMARY)||!!e.closest(PRIMARY);
      // a primary call to action must be whole; anything else must at least answer in the middle
      const pts = prime
        ? [[r.left+6,r.top+r.height/2],[r.left+r.width/2,r.top+r.height/2],[r.right-6,r.top+r.height/2],
           [r.left+r.width/4,r.top+4],[r.left+r.width*3/4,r.bottom-4]]
        : [[r.left+r.width/2,r.top+r.height/2]];
      for(const [x,yy] of pts){
        const f=floatOver(e,x,yy);
        if(f){ hits.push(Math.round(y)+' '+(f.id||f.className||f.tagName)+' takes the tap on '+
          (prime?'the call to action ':'')+'"'+(e.textContent||e.getAttribute('aria-label')||e.tagName).trim().replace(/\\s+/g,' ').slice(0,28)+'"'); break; }
      }
    });
  }
  scrollTo(0,0);
  return [...new Set(hits)];
})`;

(async()=>{
  const b=await pw.chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});

  for(const [w,h] of PHONES){
    const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'});
    await p.waitForTimeout(2500);
    // lay the whole page out once, the way a visitor scrolling through it would
    await p.evaluate(async()=>{ for(let y=0;y<document.body.scrollHeight;y+=800){ scrollTo(0,y); await new Promise(r=>setTimeout(r,30)); } scrollTo(0,0); });
    await p.waitForTimeout(1200);

    // the one button the business depends on, on the first screen
    const hero=await p.evaluate(()=>{
      const btn=document.querySelector('.hero .js-signup'); if(!btn) return null;
      const r=btn.getBoundingClientRect();
      const at=(x,y)=>{ const e=document.elementFromPoint(x,y);
        return !!(e&&(e===btn||btn.contains(e)||(e.closest&&e.closest('.js-signup')===btn))); };
      return { l:at(r.left+8,r.top+r.height/2), m:at(r.left+r.width/2,r.top+r.height/2), r:at(r.right-8,r.top+r.height/2) };
    });
    ok(hero && hero.l && hero.m && hero.r, w+'x'+h+': the hero button takes a tap at its left edge, middle and right edge '+JSON.stringify(hero));

    const hits=await p.evaluate(SWEEP+'(Math.round(innerHeight*0.75))');
    ok(hits.length===0, w+'x'+h+': no floating circle takes a tap from one of the page\'s buttons'+(hits.length?' -> '+hits.slice(0,4).join(' | '):''));

    // search is never lost
    ok(await p.evaluate(()=>!!document.querySelector('.nav .js-search')), w+'x'+h+': the fixed top bar carries search on the first screen');
    await p.locator('.nav .js-search').click({timeout:15000}).catch(()=>{});
    await p.waitForTimeout(2200);
    ok(await p.evaluate(()=>{ const i=document.getElementById('srchInput'); return !!(i&&i.getBoundingClientRect().width>40); }),
       w+'x'+h+': and it opens the search box');
    await p.evaluate(()=>{ const x=document.getElementById('srchClose'); if(x) x.click(); });
    await p.waitForTimeout(600);

    await p.evaluate(()=>scrollTo(0,1800)); await p.waitForTimeout(1400);
    ok(await p.evaluate(()=>+getComputedStyle(document.querySelector('.srch-corner .js-search')).opacity>0.9),
       w+'x'+h+': past the hero the corner circle is back');
    await p.locator('.srch-corner .js-search').click({timeout:15000}).catch(()=>{});
    await p.waitForTimeout(2200);
    ok(await p.evaluate(()=>{ const i=document.getElementById('srchInput'); return !!(i&&i.getBoundingClientRect().width>40); }),
       w+'x'+h+': and it opens the search box too');
    await p.evaluate(()=>{ const x=document.getElementById('srchClose'); if(x) x.click(); });
    await p.waitForTimeout(600);

    await p.evaluate(()=>scrollTo(0,4000)); await p.waitForTimeout(900);
    await p.evaluate(()=>{ const t=document.getElementById('srchTop'); if(t) t.click(); });
    await p.waitForTimeout(1400);
    ok(await p.evaluate(()=>scrollY)<40, w+'x'+h+': back to the top still goes to the top');

    ok(errs.length===0, w+'x'+h+': no script error '+JSON.stringify(errs.slice(0,2)));
    await ctx.close();
  }

  // a laptop has room for the corner and must be exactly as it was
  const d=await b.newContext({viewport:{width:1366,height:900}});
  const q=await d.newPage();
  await q.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  await q.goto(BASE+'/',{waitUntil:'load'});
  await q.waitForTimeout(2500);
  ok(await q.evaluate(()=>+getComputedStyle(document.querySelector('.srch-corner .js-search')).opacity>0.9),
     'laptop: the corner search is there from the first screen, as before');
  const dhits=await q.evaluate(SWEEP+'(Math.round(innerHeight*0.75))');
  ok(dhits.length===0, 'laptop: no floating circle takes a tap from one of the page\'s buttons'+(dhits.length?' -> '+dhits.slice(0,4).join(' | '):''));
  await d.close();

  await b.close();
  console.log(fails? fails+' broken' : 'all passed');
  process.exit(fails?1:0);
})();
