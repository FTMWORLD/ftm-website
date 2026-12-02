// Speed on a first phone visit (sales loop 2 Dec 2026): only what the first screen shows is downloaded at once. The hero slides load one
// slide ahead of the show, only while the hero is on screen; the desktop hero photo is not fetched on a phone; the two homepage video posters
// load with their videos (the photo underneath is shown until then). Run: node .github/tests/first-load.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch(); const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}); const p=await c.newPage();
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{}); const got=[]; p.on('request',r=>got.push(new URL(r.url()).pathname));
  await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(2500);
  const has=re=>got.some(u=>re.test(u));
  ok(has(/hero-bg-1-m\.webp/) && !has(/hero-bg-1\.webp/),'phone loads its own hero photo and not the desktop one');
  ok(!has(/hero-bg-[3-5]/),'hero slides 3 to 5 are not downloaded on arrival');
  ok(!has(/-poster\.jpg/),'the two video posters are not downloaded on arrival');
  await p.waitForTimeout(7000);
  ok(has(/hero-bg-2-m\.webp/) && await p.evaluate(()=>!!document.querySelector('.hero-photo .hp-alt.on')),'the hero slideshow still changes picture after a few seconds');
  await p.evaluate(()=>document.querySelector('.busy-vid').scrollIntoView({block:'center'})); await p.waitForTimeout(1500);
  const v=await p.evaluate(()=>{ const x=document.querySelector('.busy-vid'); return {src:x.getAttribute('src'),poster:x.getAttribute('poster')}; });
  ok(/busy-people\.(mp4|webm)/.test(v.src||'') && /busy-people-poster/.test(v.poster||''),'near the busy-people section its video and poster load '+JSON.stringify(v));
  await b.close(); console.log(fails?'FAILED: '+fails:'FIRST LOAD OK'); process.exit(fails?1:0); })();
