// Owner 10 Oct 2026: "Every customer-facing text must be live in all 50 languages at the same moment it is live in
// English." The trust engine (performance.html) is plain HTML, so it is translated at the visitor's end by the same
// engine as the legal pages, from i18n/perf/<code>.json. This checks the dictionaries themselves (one per language,
// every English key, tags and {} slots kept) and the page in a real browser: the picker sits in the top bar, a chosen
// language translates the headings and the method notes, the figures stay exactly as they were, Arabic turns the page
// right to left, English comes back, and on a phone nothing runs off the screen.
// Run: node .github/tests/perf-i18n.js [baseUrl]
const fs=require('fs'), path=require('path');
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const ROOT=path.join(__dirname,'..','..'), BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const tags=s=>(String(s).match(/<[^>]+>/g)||[]).join('');
const slots=s=>(String(s).match(/\{[a-z0-9_]*\}/gi)||[]).sort().join('');

const langs=fs.readdirSync(path.join(ROOT,'i18n')).filter(f=>/\.json$/.test(f)&&f[0]!=='_').map(f=>f.replace(/\.json$/,''));
const keys=fs.readFileSync(path.join(ROOT,'i18n','_tools','numbered_perf.txt'),'utf8').trim().split('\n')
  .map(l=>l.slice(l.indexOf('|')+1));

(async()=>{
  ok(keys.length>=120,'the English key list carries the trust engine ('+keys.length+' strings)');
  const bad=[], thin=[], short=[];
  for(const c of langs){
    const f=path.join(ROOT,'i18n','perf',c+'.json');
    if(!fs.existsSync(f)){ bad.push(c+': no dictionary'); continue; }
    const d=JSON.parse(fs.readFileSync(f,'utf8'));
    const miss=keys.filter(k=>!d[k]||!String(d[k]).trim());
    if(miss.length) bad.push(c+': '+miss.length+' missing');
    for(const k of keys){ const v=d[k]; if(!v) continue;
      if(tags(v)!==tags(k)) thin.push(c+' tags: '+k.slice(0,40));
      if(slots(v)!==slots(k)) thin.push(c+' slots: '+k.slice(0,40));
      var plain=k.replace(/<[^>]+>/g,'').trim();
      if(plain.length>60 && v===k) short.push(c+': '+plain.slice(0,40)); }
  }
  ok(!bad.length,'every language has the whole trust engine '+JSON.stringify(bad.slice(0,6)));
  ok(!thin.length,'every translation keeps the same tags and slots '+JSON.stringify(thin.slice(0,6)));
  const page=fs.readFileSync(path.join(ROOT,'performance.html'),'utf8');
  const hre=[...page.matchAll(/<link rel="alternate" hreflang="([a-zA-Z-]+)" href="([^"]+)">/g)].map(m=>[m[1],m[2]]);
  ok(hre.length===langs.length+2,'the trust engine points search engines at every language ('+hre.length+' hreflang links)');
  ok(hre.length>0&&hre.every(([,h])=>/\/performance\.html/.test(h)),'every hreflang link points at the trust engine, not the home page');
  ok(hre.some(([c])=>c==='x-default')&&langs.every(c=>hre.some(([x])=>x===c)),'no language is left out of the hreflang list');
  const map=fs.readFileSync(path.join(ROOT,'sitemap.xml'),'utf8');
  const inMap=langs.filter(c=>map.indexOf('performance.html?lang='+c+'<')>=0);
  ok(inMap.length===langs.length,'the sitemap lists the trust engine in every language ('+inMap.length+' of '+langs.length+')');
  const srcHead=JSON.parse(fs.readFileSync(path.join(ROOT,'i18n','_tools','source_strings_perf.json'),'utf8'));
  ok(srcHead.length>=2&&langs.every(c=>srcHead.every(k=>JSON.parse(fs.readFileSync(path.join(ROOT,'i18n','perf',c+'.json'),'utf8'))[k])),'the title and the description are translated in every language');
  ok(!short.length,'the long sentences are really translated, not copied '+JSON.stringify(short.slice(0,6)));

  const b=await pw.chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});
  for(const [n,vp] of [['laptop',{width:1366,height:900}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]){
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/performance.html',{waitUntil:'load'}); await p.waitForTimeout(2200);
    const where=await p.evaluate(()=>{ const s=document.getElementById('lgSel'); if(!s) return null;
      const bar=document.querySelector('.topbar'), r=s.getBoundingClientRect(), br=bar.getBoundingClientRect();
      return {count:s.options.length, inBar:s.closest('.topbar')===bar,
        fits:r.left>=br.left-1&&r.right<=br.right+1&&r.width>40,
        back:(()=>{ const k=document.querySelector('.topbar .back').getBoundingClientRect(); return {r:Math.round(k.right),w:Math.round(k.width)}; })(),
        backOn:(()=>{ const k=document.querySelector('.topbar .back').getBoundingClientRect(); return k.right<=br.right+1&&k.width>40; })()}; });
    ok(where&&where.count===50,n+': the trust engine carries all 50 languages in its top bar '+JSON.stringify(where&&where.count));
    ok(where&&where.inBar&&where.fits,n+': the picker sits inside the top bar '+JSON.stringify(where));
    ok(where&&where.backOn,n+': the Back button stays inside the bar beside it '+JSON.stringify(where&&where.back));
    const figs=()=>p.evaluate(()=>[...document.querySelectorAll('.mblock[data-mk="all"] .kpi .v, #ovGain')].map(e=>e.textContent.trim()).filter(t=>/^[-+]?[$\u20ac]?[\d.,]+%?$/.test(t)).slice(0,8));
    const before=await figs();
    await p.selectOption('#lgSel','zu'); await p.waitForTimeout(1400);
    const zu=await p.evaluate(()=>{ const li=[...document.querySelectorAll('li')].find(x=>/All in one/.test((x.querySelector('b')||{}).textContent||''));
      return { lang:document.documentElement.lang, dir:document.documentElement.dir,
      lead:(document.querySelector('h2')||{}).textContent||'',
      secs:[...document.querySelectorAll('.mblock[data-mk="all"] .sec-head .eyebrow')].slice(1,4).map(e=>e.textContent.trim()),
      method:(document.getElementById('t-method-a')||{}).textContent||'',
      bold:li?li.innerHTML.slice(0,60):'' }; });
    ok(zu.lang==='zu',n+': the page says it is in that language '+zu.lang);
    ok(/Bona ukuthi imali/.test(zu.lead),n+': the page it opens on is translated '+JSON.stringify(zu.lead.slice(0,40)));
    ok(/Ukukhula/.test(zu.secs[0])&&/Unyaka/.test(zu.secs[1])&&/Inyanga/.test(zu.secs[2]),n+': every numbered section heading is translated '+JSON.stringify(zu.secs));
    ok(/ukuhlolwa|akhawunti/i.test(zu.method),n+': the method note is translated '+JSON.stringify(zu.method.slice(0,40)));
    ok(/^<b>All in one<\/b>/.test(zu.bold),n+': a translated note keeps its bold market name '+JSON.stringify(zu.bold.slice(0,40)));
    ok(JSON.stringify(await figs())===JSON.stringify(before),n+': every figure stays exactly as it was '+JSON.stringify(before.slice(0,3)));
    const head=await p.evaluate(()=>({t:document.title,d:(document.querySelector('meta[name="description"]')||{}).content||'',
      og:(document.querySelector('meta[property="og:description"]')||{}).content||''}));
    ok(!/results$/.test(head.t)&&/FTM Trust engine/.test(head.t),n+': the page title is translated and keeps the engine name '+JSON.stringify(head.t));
    ok(!/Every year, month/.test(head.d)&&head.d.length>20,n+': what a search engine reads is translated '+JSON.stringify(head.d.slice(0,40)));
    ok(!/Every year, month/.test(head.og),n+': the share text is translated too '+JSON.stringify(head.og.slice(0,40)));
    await p.selectOption('#lgSel','ar'); await p.waitForTimeout(1400);
    ok(await p.evaluate(()=>document.documentElement.dir)==='rtl',n+': Arabic turns the page right to left');
    ok(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0,n+': Arabic does not run off the screen');
    await p.selectOption('#lgSel','en'); await p.waitForTimeout(1200);
    const back=await p.evaluate(()=>({dir:document.documentElement.dir,
      t:document.title, d:(document.querySelector('meta[name="description"]')||{}).content||'',
      lead:(document.querySelector('h2')||{}).textContent||'',
      secs:[...document.querySelectorAll('.mblock[data-mk="all"] .sec-head .eyebrow')].slice(1,3).map(e=>e.textContent.trim())}));
    ok(back.dir==='ltr'&&/See what your money/.test(back.lead)&&/Account growth/.test(back.secs[0]),n+': English comes back whole '+JSON.stringify(back.secs));
    ok(/results$/.test(back.t)&&/Every year, month/.test(back.d),n+': the head comes back to English as well '+JSON.stringify(back.t));
    ok(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0,n+': nothing runs off the screen');
    ok(!errs.length,n+': no script error '+JSON.stringify(errs));
    await p.close(); }
  await b.close();
  console.log(fails?fails+' failed':'PERF I18N OK'); process.exit(fails?1:0); })();
