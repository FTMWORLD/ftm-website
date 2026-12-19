// "Get started" is behind seven buttons, and the panel it opens is the one place a visitor chooses how to join.
// On a short phone that panel is 2.4 screens tall, and until 14 Dec 2026 the first screen ended exactly at the
// bottom edge of the first card: nothing hinted that two more ways in and "Create your account" existed below,
// so on a 360x640 phone the panel looked finished when it was not (measured: 0 px of the second card visible,
// 4 px on a 320x568 iPhone SE). The panel now drops the lead paragraph, and on very short screens tightens its
// spacing, only where the height cannot afford them: the main card and its button stay whole and the next card
// shows. This test holds that true on real phone sizes without letting the panel shrink on phones that fit.
// Run: node .github/tests/start-panel-fit.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765';
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const SIZES=[
  {w:320,h:568,n:'iPhone SE 320x568',short:true},
  {w:360,h:640,n:'small phone 360x640',short:true},
  {w:375,h:667,n:'iPhone SE3 375x667',short:true},
  {w:390,h:844,n:'iPhone 13 390x844',short:false},
  {w:412,h:915,n:'Pixel 412x915',short:false},
  {w:1440,h:900,n:'laptop',short:false}];

(async()=>{
  const b=await pw.chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{args:['--no-sandbox']});
  for(const s of SIZES){
    const c=await b.newContext({viewport:{width:s.w,height:s.h},deviceScaleFactor:1}), p=await c.newPage();
    const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
    await p.goto(BASE+'/',{waitUntil:'load'});
    await p.evaluate(()=>document.querySelector('.nav-right .js-start').click());
    await p.waitForTimeout(400);
    const m=await p.evaluate(()=>{
      const o=document.getElementById('gsOverlay');
      const R=e=>{const r=e.getBoundingClientRect();return {t:Math.round(r.top),b:Math.round(r.bottom),l:Math.round(r.left),r:Math.round(r.right)};};
      const cards=[...o.querySelectorAll('.gs-card')];
      const lead=o.querySelector('.gs-lead');
      return { open:!o.hidden, vh:innerHeight, vw:innerWidth, cards:cards.length,
        c1:R(cards[0]), buy:R(cards[0].querySelector('.gs-buy')), c2:R(cards[1]),
        leadInDom:!!lead, leadShown:!!lead&&getComputedStyle(lead).display!=='none',
        total:o.scrollHeight, canScroll:o.scrollHeight>o.clientHeight+1,
        sideScroll:o.scrollWidth>o.clientWidth+1,
        title:R(o.querySelector('#gsTitle')) };
    });
    const at=s.n+': ';
    ok(m.open&&m.cards===3, at+'the panel opens with all three ways in');
    ok(!errs.length, at+'no script errors'+(errs.length?' ('+errs[0].slice(0,60)+')':''));
    ok(m.title.t>=0, at+'the title starts on screen, not above it ('+m.title.t+')');
    ok(m.c1.b<=m.vh, at+'the main card ends on the first screen ('+m.c1.b+' of '+m.vh+')');
    ok(m.buy.b<=m.vh&&m.buy.t>=0, at+'its Activate button is fully visible without scrolling');
    ok(!m.sideScroll, at+'the panel never scrolls sideways');
    ok(m.leadInDom, at+'the lead sentence stays in the page, so its translation is never lost');

    if(s.w<=700){
      const peek=m.vh-m.c2.t;
      ok(peek>=30, at+'the next card shows below the first, so a visitor can see there is more ('+peek+' px)');
      ok(m.canScroll, at+'the panel scrolls to reach the other ways in');
      const reached=await p.evaluate(()=>{
        const o=document.getElementById('gsOverlay'); o.scrollTop=o.scrollHeight;
        const f=o.querySelector('.gs-foot.gs-free'), r=f.getBoundingClientRect();
        return { top:Math.round(r.top), vh:innerHeight, txt:f.textContent.trim().slice(0,40) };
      });
      ok(reached.top<reached.vh&&reached.top>0, at+'scrolling down reaches "Create your account" ('+reached.txt+')');
    } else {
      ok(m.c2.t===m.c1.t, at+'the three cards sit side by side, as before');
      ok(m.leadShown, at+'the lead sentence is still shown where there is room for it');
    }
    if(!s.short&&s.w<=700) ok(m.leadShown, at+'a phone tall enough still shows the lead sentence');
    if(s.short) ok(!m.leadShown, at+'a screen too short for it drops the lead sentence rather than the cards');
    await c.close();
  }
  await b.close();
  console.log(fails?'FAILED: '+fails:'START PANEL FIT OK'); process.exit(fails?1:0);
})();
