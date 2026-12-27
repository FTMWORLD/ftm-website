// The trust engine must not download a font for text nobody can see. Its language picker lists all 50
// languages in their own scripts, and Inter is self-hosted in seven subsets, so a page that measures those
// names pulls the Cyrillic, Greek, Vietnamese and Latin-ext files on every first visit: 133 KB on a phone,
// competing with the figures the visitor actually came for. The picker is drawn in the device's own UI font,
// which costs nothing to download and is one word wide.
// Both ways matter. A visitor reading the page IN Russian must still get real Cyrillic Inter, and the picker
// must still offer all 50 languages from the moment the page loads: emptying it would also stop the
// downloads and would be the wrong fix.
// Run: node .github/tests/perf-fonts.js (site on :8765)
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765';
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

async function fonts(b,url,ms){
  const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const p=await c.newPage();
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  const got=[];
  p.on('request',r=>{ const m=/inter-v20-([a-z-]+)\.woff2/.exec(r.url()); if(m) got.push(m[1]); });
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(ms||3500);
  return {p,c,got:[...new Set(got)].sort()};
}

(async()=>{
  const b=await pw.chromium.launch();
  const EXTRA=['cyrillic','cyrillic-ext','greek','greek-ext','vietnamese','latin-ext'];

  { const {p,c,got}=await fonts(b,BASE+'/performance.html');
    const extra=got.filter(f=>EXTRA.indexOf(f)>=0);
    ok(extra.length===0,'the trust engine downloads no font for a script the visitor is not reading ('+(extra.join(', ')||'none')+')');
    ok(got.indexOf('latin')>=0,'it does download the one it is reading in');

    const pick=await p.evaluate(()=>{ const s=document.getElementById('lgSel'); if(!s) return null;
      const names=[...s.options].map(o=>o.textContent);
      return {n:s.options.length, shows:s.options[s.selectedIndex].textContent,
              ru:names.indexOf('Русский')>=0, el:names.indexOf('Ελληνικά')>=0, vi:names.indexOf('Tiếng Việt')>=0,
              font:getComputedStyle(s).fontFamily.toLowerCase()}; });
    ok(!!pick && pick.n===50,'and it still offers all 50 languages the moment the page loads ('+(pick?pick.n:0)+')');
    ok(!!pick && pick.ru && pick.el && pick.vi,'each one still written in its own script, not transliterated');
    ok(!!pick && pick.shows==='English','the picker shows the language the visitor is in');
    ok(!!pick && pick.font.indexOf('inter')<0,'the picker asks for no downloaded font ('+(pick?pick.font.split(',')[0]:'')+')');

    await p.selectOption('#lgSel','fr'); await p.waitForTimeout(2200);
    const fr=await p.evaluate(()=>({lang:document.documentElement.lang,h:((document.querySelector('h1')||{}).textContent||'').slice(0,30)}));
    ok(fr.lang==='fr' && !/^Seven years/.test(fr.h),'and choosing a language still translates the page ('+fr.h+')');
    await c.close(); }

  { const {c,got}=await fonts(b,BASE+'/performance.html?lang=ru');
    ok(got.indexOf('cyrillic')>=0,'a visitor reading it in Russian still gets real Cyrillic Inter, not a fallback');
    const waste=got.filter(f=>['greek','greek-ext','vietnamese','latin-ext'].indexOf(f)>=0);
    ok(waste.length===0,'and still nothing for the scripts they are not reading ('+(waste.join(', ')||'none')+')');
    await c.close(); }

  { const {c,got}=await fonts(b,BASE+'/',4500);
    const extra=got.filter(f=>EXTRA.indexOf(f)>=0);
    ok(extra.length===0,'the home page downloads none of them either ('+(extra.join(', ')||'none')+')');
    await c.close(); }

  await b.close();
  console.log(fails?'PERF FONTS FAILED: '+fails:'PERF FONTS OK');
  process.exit(fails?1:0);
})();
