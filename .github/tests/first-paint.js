// The first screen must not wait for the whole stylesheet.
// index.html carries ~436 KB of CSS. While all of it sat in <head>, a cheap phone on a
// slow line painted the hero after about 6 seconds, because every byte of CSS arrived
// before the hero markup. index.html now carries the sheet twice:
//   <style id="first-screen">  in <head>        - only what the first screen needs
//   <style id="all-styles">    after the hero   - the COMPLETE sheet, original order
// The complete sheet comes last, so the finished page is styled exactly as before.
// This checks the two stay in step: the first screen must look the same with
// "all-styles" removed as it does with it. Rebuild with .github/tools/firstscreen.js.
// Run: node .github/tests/first-paint.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const FREEZE='*,*::before,*::after{animation:none!important;transition:none!important}';
const PROPS=['display','position','width','height','margin','padding','font-size','font-weight','font-family',
  'color','background-color','background-image','border','border-radius','opacity','text-align','line-height',
  'letter-spacing','z-index','white-space','justify-content','align-items','top','left','right','bottom',
  'box-shadow','visibility','max-width','min-width','flex-direction','gap','overflow'];

async function look(b, vp, strip){
  const p=await b.newPage({viewport:vp, reducedMotion:'reduce'});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  if(strip){
    await p.route(u=>{ try{ const q=new URL(u); return q.pathname==='/'||q.pathname==='/index.html'; }catch(e){ return false; } }, async r=>{
      const res=await r.fetch(); let t=await res.text();
      t=t.replace(/<style id="all-styles">[\s\S]*?<\/style>/,'');
      await r.fulfill({ response:res, body:t, headers:{...res.headers(),'content-type':'text/html; charset=utf-8'} });
    });
  }
  await p.goto(BASE+'/',{waitUntil:'load',timeout:90000});
  await p.waitForTimeout(strip?1500:2800);
  await p.addStyleTag({content:FREEZE}); await p.waitForTimeout(400);
  const r=await p.evaluate(props=>{
    const SKIP={STYLE:1,SCRIPT:1,LINK:1,TEMPLATE:1};
    const path=e=>{ const q=[]; while(e&&e.nodeType===1){ const s=[...(e.parentElement?e.parentElement.children:[])].filter(x=>!SKIP[x.tagName]); q.unshift(e.tagName+'['+s.indexOf(e)+']'); e=e.parentElement; } return q.join('>'); };
    const out={};
    for(const e of document.querySelectorAll('*')){
      if(SKIP[e.tagName]) continue;
      const b=e.getBoundingClientRect();
      if(!(b.width>0&&b.height>0&&b.top<innerHeight&&b.bottom>-1)) continue;
      const cs=getComputedStyle(e);
      // an element that runs past the first screen is as tall as the content below it,
      // which is only styled once the deferred sheet lands, so its height is not compared
      const tall=b.bottom>innerHeight+1;
      const vals=props.map(k=>(tall&&k==='height')?'':cs.getPropertyValue(k));
      out[path(e)]=vals.join('|')+'|R'+[b.x,b.y,b.width,tall?0:b.height].map(n=>Math.round(n)).join(',');
    }
    return {seen:out, wide:document.documentElement.scrollWidth>innerWidth+1};
  },PROPS);
  r.errs=errs; await p.close(); return r;
}

(async()=>{
  // what the head is allowed to carry, read from the file itself
  {
    const fs=require('fs');
    const s=fs.readFileSync(__dirname+'/../../index.html','utf8');
    const head=s.slice(0,s.indexOf('</head>'));
    const imgPreloads=(head.match(/<link[^>]+rel="preload"[^>]*>/g)||[]).filter(t=>/as="image"/.test(t));
    ok(imgPreloads.length===0,'the head preloads no image: on a 400 kbps phone every 47 KB in front of the page costs about a second of first paint'+(imgPreloads.length?' - found '+imgPreloads.join(' '):''));
    ok(/<img src="\/hero-bg-1\.webp[^"]*"[^>]*fetchpriority="high"/.test(s),'the hero photo is still fetched as soon as its markup arrives (fetchpriority="high" on the img)');
    ok(head.includes('<link rel="preload" href="/fonts/inter-v20-latin.woff2" as="font" type="font/woff2" crossorigin>'),'the Latin font is still preloaded, so the headline is in Inter at the first paint and never swaps');
    const headBytes=Buffer.byteLength(head,'utf8');
    ok(headBytes<160000,'the head is '+Math.round(headBytes/1024)+' KB (under 160 KB; it is downloaded before anything can be painted)');
  }
  const b=await pw.chromium.launch();
  // the two sheets, and the order they appear in the document
  {
    const p=await b.newPage({viewport:{width:390,height:844}});
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    const res=await p.goto(BASE+'/',{waitUntil:'domcontentloaded',timeout:90000});
    const html=await res.text();
    const iHead=html.indexOf('</head>');
    const iFirst=html.indexOf('<style id="first-screen">');
    const iAll=html.indexOf('<style id="all-styles">');
    const iHero=html.indexOf('hero-shell');
    ok(iFirst>-1&&iFirst<iHead,'the first-screen sheet is in the head');
    ok(iAll>-1&&iAll>iHead,'the complete sheet is in the body, not the head');
    ok(iHero>-1&&iAll>iHero,'the hero markup comes before the complete sheet, so it can paint first');
    const first=(/<style id="first-screen">([\s\S]*?)<\/style>/.exec(html)||[])[1]||'';
    const all=(/<style id="all-styles">([\s\S]*?)<\/style>/.exec(html)||[])[1]||'';
    ok(first.length>0&&first.length<140000,'the first-screen sheet stays small ('+first.length.toLocaleString()+' bytes)');
    ok(all.length>first.length,'the complete sheet is the bigger of the two ('+all.length.toLocaleString()+' bytes)');
    ok(iHero<120000,'the hero markup arrives early in the page ('+iHero.toLocaleString()+' bytes in)');
    ok(!/<style id="all-styles">[\s\S]*<style id="all-styles">/.test(html),'the complete sheet appears once');

    /* 20 December 2026: supabase, ftm-calc and ftm-app are blocking scripts 72% of the way down a 1.18 MB page,
       so on a cheap phone on a slow line nothing could even start downloading them until almost the whole
       document had arrived: FTM.auth was ready at 10.8 s and the Create your account button was wired at 11.0 s.
       The head now preloads all three, so they travel beside the HTML and are in cache when the parser gets
       there: 9.9 s and 10.1 s. They cannot be MOVED earlier as well, because ftm-app.js wires the client area
       (#calPrev and others) at parse time without a readyState check, and that markup only begins at 60% of
       the page - moving the scripts up throws on every load.
       21 December 2026: at the head's default priority those 723 KB of script race the 1.1 MB document for a
       narrow line, so the first paint was NOT unchanged - it cost 1,452 ms instead of 864 ms on slow 4G and
       5,756 ms instead of 3,036 ms at 400 kbps, i.e. seconds of blank screen on the cheapest phones. With
       fetchpriority="low" the document wins the line and the scripts still arrive beside it: the paint comes
       back to 1,092 ms and 4,120 ms while FTM.auth is ready at the same 8.73 s as before. So the priority is
       part of the mechanism, not decoration - never drop it, and never raise these three to the default. */
    const headEnd=html.indexOf('</head>');
    ['/vendor/supabase-2.119.0.min.js','/ftm-calc.js','/ftm-app.js'].forEach(function(f){
      const re=new RegExp('<link rel="preload" href="'+f.replace(/[.?*+^$[\]\\(){}|-]/g,'\\$&')+'(\\?v=[0-9a-f]+)?" as="script"([^>]*)>');
      const m=re.exec(html);
      ok(!!m&&m.index<headEnd,'the head starts downloading '+f+' before the parser reaches it');
      ok(!!m&&/fetchpriority="low"/.test(m[2]||''),'the preload of '+f+' is low priority, so it never takes the line away from the document and the first paint');
    });
    ['/vendor/supabase-2.119.0.min.js','/ftm-calc.js'].forEach(function(f){
      ok(html.indexOf('<script src="'+f+'"')>-1,'the page still loads '+f+' itself, so the preload is used and not wasted');
    });
    ok(/<script src="\/ftm-app\.js\?v=([0-9a-f]+)"><\/script>/.test(html) &&
       html.indexOf('<link rel="preload" href="/ftm-app.js?v='+(/<script src="\/ftm-app\.js\?v=([0-9a-f]+)"><\/script>/.exec(html)[1])+'" as="script"')>-1,
      'the preloaded ftm-app.js carries the same version as the script tag, so it is fetched once, not twice');
    await p.close();
  }
  // 21 December 2026: the visitor taps "Create your account" long before the deferred sheet
  // lands. On a 400 kbps phone a tap at 3.2 s opened the panel at 9.6 s, and for those 6.4
  // seconds the button did not move, because .btn.is-busy - the spinner the head's early-tap
  // guard switches on - was only in the deferred sheet. The head must carry it.
  {
    const p=await b.newPage({viewport:{width:390,height:844}});
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route(u=>{ try{ const q=new URL(u); return q.pathname==='/'||q.pathname==='/index.html'; }catch(e){ return false; } }, async r=>{
      const res=await r.fetch(); let t=await res.text();
      t=t.replace(/<style id="all-styles">[\s\S]*?<\/style>/,'');
      await r.fulfill({ response:res, body:t, headers:{...res.headers(),'content-type':'text/html; charset=utf-8'} });
    });
    await p.goto(BASE+'/',{waitUntil:'commit',timeout:90000});
    await p.waitForTimeout(1200);
    const r=await p.evaluate(()=>{
      const b=[...document.querySelectorAll('.js-signup')].filter(e=>e.offsetParent)[0];
      if(!b) return null;
      const plain=getComputedStyle(b).color;
      b.classList.add('is-busy');
      const cs=getComputedStyle(b), af=getComputedStyle(b,'::after');
      return {plain, color:cs.color, taps:cs.pointerEvents, mark:af.content, w:af.width, anim:af.animationName};
    });
    ok(!!r,'the main red button is on the first screen');
    ok(!!r&&r.color!==r.plain&&/rgba\(0, 0, 0, 0\)|transparent/.test(r.color),
      'the head alone can hide the label of a button that is working'+(r?' (got '+r.color+')':''));
    ok(!!r&&r.mark==='""'&&parseFloat(r.w)>8&&/suSpin/.test(r.anim||''),
      'the head alone draws the spinner, so a tap on a slow line is answered at once'+(r?' (mark '+r.mark+', '+r.w+', '+r.anim+')':''));
    ok(!!r&&r.taps==='none','a button that is already working does not take a second tap');
    await p.close();
  }
  for(const [n,vp] of [['small phone',{width:360,height:740}],['phone',{width:390,height:844}],['laptop',{width:1366,height:850}]]){
    const full=await look(b,vp,false), bare=await look(b,vp,true);
    const keys=Object.keys(full.seen);
    const missing=keys.filter(k=>!(k in bare.seen));
    const diff=keys.filter(k=>k in bare.seen && bare.seen[k]!==full.seen[k]);
    ok(!missing.length,n+': every element of the first screen is there without the deferred sheet'+(missing.length?' (missing '+missing.length+', e.g. '+missing[0].split('>').slice(-2).join('>')+')':''));
    ok(!diff.length,n+': the first screen looks the same without the deferred sheet'+(diff.length?' ('+diff.length+' differ, e.g. '+diff[0].split('>').slice(-2).join('>')+')':''));
    ok(!full.wide,n+': no sideways scroll');
    ok(!full.errs.length,n+': no script errors '+(full.errs[0]||''));
  }
  await b.close();
  console.log(fails?'FAILED: '+fails:'FIRST PAINT OK'); process.exit(fails?1:0);
})();
