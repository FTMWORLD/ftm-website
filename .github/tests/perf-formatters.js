// The trust engine writes a number on screen about fifteen thousand times while it draws:
// every chart label, every month cell, every row of every table. Each of those used to call
// Number.prototype.toLocaleString, and each such call builds a fresh Intl.NumberFormat inside
// the browser - about 119 microseconds on a cheap phone against 2.6 for a formatter that is
// kept. That was 1.6 seconds of blocked main thread on the one page whose job is to convince
// someone FTM can be trusted. The formatters are now built once per language and reused.
// This test holds the saving (the page must not go back to building one per number) and the
// correctness (what a visitor reads must be identical, in every language, to what came before).
// Run: node .github/tests/perf-formatters.js (site on :8765)
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const fs=require('fs'),path=require('path');
const BASE=process.argv[2]||'http://localhost:8765';
const ROOT=path.join(__dirname,'..','..');
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

(async()=>{
  const html=fs.readFileSync(path.join(ROOT,'performance.html'),'utf8');
  ok(/const nf=\(a,b\)=>\{const l=LOC\(\)/.test(html),'the trust engine keeps its number formatters instead of rebuilding them');
  ok(/const pct=\(v,d=1\)=>\(v>0\?'\+':''\)\+nf\(d\)\.format/.test(html),'pct uses a kept formatter');
  ok(/const usd=v=>\(v<0\?'-\$':'\$'\)\+nf\(\)\.format/.test(html),'usd uses a kept formatter');
  ok(/var fmt=function\(v\)\{return '\$'\+nf\(\)\.format/.test(html),'the promo figures use a kept formatter');

  const b=await pw.chromium.launch();
  const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const p=await c.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(String(e)));
  await p.addInitScript(()=>{
    window.__n=0;
    const orig=Number.prototype.toLocaleString;
    Number.prototype.toLocaleString=function(){ window.__n++; return orig.apply(this,arguments); };
  });
  await p.goto(BASE+'/performance.html',{waitUntil:'load'});
  await p.waitForTimeout(4000);

  const n=await p.evaluate(()=>window.__n);
  ok(n<2000,'drawing the page builds few formatters ('+n+' toLocaleString calls; it was 14,901)');

  const txt=await p.evaluate(()=>document.body.innerText||'');
  ok(!/NaN|undefined|Invalid Date/.test(txt),'no NaN, undefined or Invalid Date on the page');
  ok(/\+132,410%/.test(txt),'the headline figure is still written in full');
  ok(errs.length===0,'no script errors'+(errs.length?': '+errs[0].slice(0,120):''));

  // What a visitor reads must match the old formatting exactly, in every kind of language.
  const bad=await p.evaluate(()=>{
    const langs=['en','ar','fa','he','ur','hi','bn','th','de','fr','zh','ja','ru','tr','pt','es','id','vi','pl','sw'];
    const out=[];
    for(const lang of langs){
      let l=lang+'-u-nu-latn'; try{ (1).toLocaleString(l); }catch(e){ l='en-US'; }
      for(const v of [0,1,-1,0.5,-12.345,999,1000,1234567,13250959,132410,-99.99]){
        const plain=new Intl.NumberFormat(l).format(Math.abs(Math.round(v)));
        if(plain!==Math.abs(Math.round(v)).toLocaleString(l)) out.push(lang+' plain '+v);
        for(const d of [0,1,2,3]){
          const a=new Intl.NumberFormat(l,{minimumFractionDigits:d,maximumFractionDigits:d}).format(Number(v));
          const e=Number(v).toLocaleString(l,{minimumFractionDigits:d,maximumFractionDigits:d});
          if(a!==e) out.push(lang+' d'+d+' '+v);
        }
      }
    }
    return out;
  });
  ok(bad.length===0,'a kept formatter writes exactly what toLocaleString wrote, in 20 languages'+(bad.length?': '+bad.slice(0,3).join(', '):''));

  await b.close();
  console.log(fails?'PERF FORMATTERS FAILED: '+fails:'PERF FORMATTERS OK');
  process.exit(fails?1:0);
})();
