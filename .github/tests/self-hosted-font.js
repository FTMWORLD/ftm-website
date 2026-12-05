// Speed and privacy (sales loop 5 Dec 2026): the Inter font is served from our own site (/fonts), not from Google Fonts.
// The Google stylesheet blocked the first paint until two extra servers answered (slow on phone networks), and sent every
// visitor's address to Google. Now the font rules sit in the page, the Latin file is preloaded, and the files are cached for a year.
// Run: node .github/tests/self-hosted-font.js [baseUrl]
const fs=require('fs'), path=require('path'); const R=path.join(__dirname,'../..');
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const pages=['index.html','performance.html','terms.html','privacy.html'];
for(const f of pages){ const s=fs.readFileSync(path.join(R,f),'utf8');
  ok(!/fonts\.(googleapis|gstatic)\.com/.test(s), f+': no Google Fonts address'); }
for(const f of ['index.html','performance.html']){ const s=fs.readFileSync(path.join(R,f),'utf8');
  const faces=[...s.matchAll(/@font-face\{font-family:'Inter';[^}]*src:url\((\/fonts\/[\w.-]+\.woff2)\)[^}]*\}/g)];
  ok(faces.length>=7 && faces.every(m=>/font-display:swap/.test(m[0])), f+': '+faces.length+' Inter font rules from /fonts with font-display:swap');
  ok(s.includes('<link rel="preload" href="/fonts/inter-v20-latin.woff2" as="font" type="font/woff2" crossorigin>'), f+': the Latin font file is preloaded');
  for(const m of faces){ const p=path.join(R,m[1]); ok(fs.existsSync(p) && fs.readFileSync(p).slice(0,4).toString()==='wOF2', f+': '+m[1]+' exists and is a woff2 font'); } }
const vc=JSON.parse(fs.readFileSync(path.join(R,'vercel.json'),'utf8')), rule=(vc.headers||[]).find(h=>h.source==='/fonts/(.*)');
const lastCC=(vc.headers||[]).filter(h=>new RegExp('^'+h.source.replace(/\(\.\*\)/g,'.*')+'$').test('/fonts/inter-v20-latin.woff2')&&h.headers.some(x=>/cache-control/i.test(x.key))).pop();
ok(rule && lastCC===rule && /immutable/.test(JSON.stringify(rule.headers)), 'font files are cached for a year (the last matching cache rule wins on Vercel)');
ok(fs.existsSync(path.join(R,'fonts/OFL.txt')), 'the font licence (SIL OFL) is kept with the files');
(async()=>{ const b=await pw.chromium.launch();
  for(const [name,vp] of [['phone',{width:390,height:844}],['laptop',{width:1366,height:850}]]) for(const pg of ['/','/performance.html']){
    const c=await b.newContext({viewport:vp}); const p=await c.newPage(); const ext=[], errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>{ ext.push(r.request().url()); r.abort(); }).catch(()=>{});
    await p.goto(BASE+pg,{waitUntil:'load'}); await p.waitForTimeout(800);
    const s=await p.evaluate(async()=>{ await document.fonts.ready; const h=document.querySelector('h1,h2');
      return {loaded:document.fonts.check("700 16px Inter"), fam:h?getComputedStyle(h).fontFamily:''}; });
    ok(s.loaded && /Inter/.test(s.fam) && !ext.some(u=>/fonts\.g/.test(u)) && !errs.length, name+' '+pg+': Inter loads from our own site '+JSON.stringify(s)+' '+(errs[0]||''));
    await c.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'SELF-HOSTED FONT OK'); process.exit(fails?1:0); })();
