// Checkout opens in the language the visitor chose on the site (Stripe Payment Links take ?locale=), not only the browser's.
// Languages Stripe has no checkout page for (e.g. Hausa) send no locale, so Stripe falls back to the browser language.
// Run: node .github/tests/stripe-locale.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const {chromium}=pw; const BASE=process.argv[2]||'http://localhost:8765';
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{});
for(const [lang,want] of [['de','de'],['zh-tw','zh-TW'],['en','en'],['ha',null],['fr','fr']]){
  const c=await b.newContext({viewport:{width:390,height:844},locale:'en-US'}), p=await c.newPage();
  await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
  await p.addInitScript(l=>{ try{ localStorage.setItem('ftm-lang',l); localStorage.setItem('ftm-lang-manual','1'); }catch(e){} },lang);
  await p.goto(BASE+'/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(l=>document.documentElement.lang===l,lang,{timeout:8000}).catch(()=>{});
  const href=await p.evaluate(()=>{ const a=document.createElement('a'); a.href='https://buy.stripe.com/test_abc'; a.textContent='x'; document.body.appendChild(a);
    a.addEventListener('click',e=>e.preventDefault()); a.click(); return a.href; });
  const loc=new URL(href).searchParams.get('locale');
  ok(loc===want, lang+': checkout link locale = '+loc+' (want '+want+')');
  await c.close();
}
await b.close(); console.log(fails?fails+' BROKEN':'all OK'); process.exit(fails?1:0); })();
