// The Portfolio is the first screen a member lands on, and drawing it called
// Number.prototype.toLocaleString 972 times: 149 ms of blocked main thread on a cheap phone,
// because every such call builds a fresh Intl.NumberFormat inside the browser. F.moneyIn was
// the worst of them - on top of the number it built a whole currency formatter on every call
// just to read one symbol. Both are now built once and kept (F.nfmt, F.csym), which took the
// Portfolio to 2 calls and 5 ms. This test holds the saving, and holds the thing that matters
// more: FTM is a financial company, so every figure a member reads must be character for
// character what it was before, in every language and every currency.
// Run: node .github/tests/app-formatters.js (site on :8765)
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const fs=require('fs'),path=require('path');
const BASE=process.argv[2]||'http://localhost:8765';
const ROOT=path.join(__dirname,'..','..');
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

(async()=>{
  const app=fs.readFileSync(path.join(ROOT,'ftm-app.js'),'utf8');
  ok(/window\.FTM\.nfmt\s*=\s*\(function\(\)\{\s*var C=\{\}/.test(app),'the client area keeps its number formatters instead of rebuilding them');
  ok(/window\.FTM\.csym\s*=\s*\(function\(\)\{\s*var C=\{\}/.test(app),'and keeps the currency symbol it used to rebuild on every figure');
  ok(/var v = F\.nfmt\(loc,dp\)\.format\(Math\.abs\(n\)\)/.test(app),'moneyIn, the busiest of them, uses a kept formatter');
  ok(/var sym = F\.csym\(currency\)/.test(app),'moneyIn reads the symbol from the kept one');
  ok(!/toLocaleString\(loc,\{minimumFractionDigits/.test(app),'no figure in the client area builds a formatter per number any more');

  const locales=fs.readdirSync(path.join(ROOT,'i18n')).filter(f=>/^[a-z-]+\.json$/.test(f)).map(f=>f.replace('.json',''));
  ok(locales.length>=49,'every language FTM translates into is checked ('+locales.length+')');

  const b=await pw.chromium.launch();
  const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const p=await c.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push(e.message.slice(0,90)));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  const cdp=await c.newCDPSession(p);
  await p.addInitScript(()=>{ const r=Number.prototype.toLocaleString; window.__n=0;
    Number.prototype.toLocaleString=function(){ window.__n++; return r.apply(this,arguments); }; });
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await p.goto(BASE+'/',{waitUntil:'load'});
  await p.waitForTimeout(1500);

  const same=await p.evaluate(ls=>{
    const F=window.FTM, vals=[0,1,7.5,-7.5,0.005,999.994,1000,-1000,12345.678,-12345.678,1e6,-1e6,1234567.891,0.1+0.2];
    const curs=['USD','EUR','GBP','NGN','JPY','INR'];
    let n=0, bad=[];
    for(const loc of ls){
      for(const v of vals){
        for(const dp of [undefined,0,1,2,3]){
          const was = dp===undefined ? v.toLocaleString(loc) : v.toLocaleString(loc,{minimumFractionDigits:dp,maximumFractionDigits:dp});
          const now = F.nfmt(loc,dp).format(v);
          n++; if(was!==now && bad.length<5) bad.push(loc+' '+v+' dp'+dp+': '+was+' -> '+now);
        }
      }
    }
    for(const cu of curs){
      let was=null;
      try{ was=new Intl.NumberFormat('de-DE',{style:'currency',currency:cu,currencyDisplay:'narrowSymbol'})
              .formatToParts(0).filter(x=>x.type==='currency')[0].value; }catch(e){ was=null; }
      const now=F.csym(cu);
      n++; if(was!==now && bad.length<5) bad.push('symbol '+cu+': '+was+' -> '+now);
    }
    return {n,bad};
  },locales);
  ok(same.bad.length===0,'every figure reads exactly as before ('+same.n+' comparisons) '+same.bad.join(' | '));

  await p.evaluate(()=>{ const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('t'),signOut:()=>Promise.resolve()}); F.session={email:'t@ftm.com',products:['auto','invest'],name:'A Member'}; });
  await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))).catch(()=>{});
  await p.waitForTimeout(2200);
  await p.evaluate(()=>{ const a=document.getElementById('appView'); if(a){ a.hidden=false; a.style.display=''; } });
  await p.evaluate(()=>window.__n=0);
  await p.evaluate(()=>FTM.showView&&FTM.showView('port')).catch(()=>{});
  await p.waitForTimeout(1600);
  const calls=await p.evaluate(()=>window.__n);
  ok(calls<120,'drawing the Portfolio no longer builds a formatter per figure ('+calls+' calls, was 972)');

  const txt=await p.evaluate(()=>{const e=document.getElementById('appView');return (e&&e.innerText)||'';});
  ok(!/NaN|undefined|Invalid Date|\[object/.test(txt),'no figure on the Portfolio reads as nothing');
  ok(!errs.length,'no script error '+(errs.slice(0,2).join(' | ')||''));
  await b.close();
  console.log(fails?('APP FORMATTERS FAILED: '+fails):'APP FORMATTERS OK');
  process.exit(fails?1:0);
})();
