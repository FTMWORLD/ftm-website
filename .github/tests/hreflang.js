// The 49 translated homepages exist and work (?lang=xx), so search engines must be told about them.
// Without hreflang + a self-canonical, Google reads every language version as a duplicate of the English
// root and indexes none of them, and nobody searching in French, Spanish, Yoruba or Hindi ever finds FTM.
// This test keeps the set in the head exactly equal to the language files, and the sitemap in step with it.
// Run: node .github/tests/hreflang.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const fs=require('fs'), path=require('path');
const BASE=process.argv[2]||'http://localhost:8765';
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const ROOT=path.join(__dirname,'..','..');
const SITE='https://www.ftmwealthnation.com/';

const langs=fs.readdirSync(path.join(ROOT,'i18n')).filter(f=>f.endsWith('.json')&&!f.startsWith('_')).map(f=>f.slice(0,-5)).sort();
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const sitemap=fs.readFileSync(path.join(ROOT,'sitemap.xml'),'utf8');

(async()=>{
  ok(langs.length>=49, 'the site has '+langs.length+' languages');

  const alts=[...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m=>({l:m[1],h:m[2]}));
  const codes=alts.map(a=>a.l);
  ok(codes.length===new Set(codes).size, 'no language is listed twice in the head');
  ok(codes.includes('en'), 'English is listed');
  ok(codes.includes('x-default'), 'x-default is listed');
  const missing=langs.filter(c=>!codes.includes(c));
  const extra=codes.filter(c=>c!=='en'&&c!=='x-default'&&!langs.includes(c));
  ok(!missing.length, 'every language file has an hreflang link'+(missing.length?' (missing: '+missing.join(', ')+')':''));
  ok(!extra.length, 'no hreflang points at a language we do not have'+(extra.length?' (extra: '+extra.join(', ')+')':''));
  ok(alts.every(a=>a.h.startsWith(SITE)), 'every href is an absolute https URL on our own domain');
  ok(alts.filter(a=>a.l!=='en'&&a.l!=='x-default').every(a=>a.h===SITE+'?lang='+a.l), 'each language href carries its own ?lang= code');
  ok(alts.find(a=>a.l==='en').h===SITE && alts.find(a=>a.l==='x-default').h===SITE, 'English and x-default point at the root');

  const smUrls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  ok(langs.every(c=>smUrls.includes(SITE+'?lang='+c)), 'the sitemap lists every language homepage');
  ok(smUrls.includes(SITE)&&smUrls.includes(SITE+'performance.html'), 'the sitemap still lists the homepage and the trust engine');
  ok(!smUrls.some(u=>/terms\.html|privacy\.html/.test(u)), 'the sitemap no longer submits the two noindex legal pages');

  const b=await pw.chromium.launch();
  for(const [n,vp] of [['laptop',{width:1366,height:850}],['phone',{width:390,height:844}]]){
    for(const code of ['fr','yo','zh-tw']){
      const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
      await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
      await p.goto(BASE+'/?lang='+code,{waitUntil:'load'}); await p.waitForTimeout(1800);
      const r=await p.evaluate(()=>({
        lang:document.documentElement.lang,
        can:(document.querySelector('link[rel=canonical]')||{}).href||'',
        og:(document.querySelector('meta[property="og:url"]')||{}).getAttribute?document.querySelector('meta[property="og:url"]').getAttribute('content'):'',
        n:document.querySelectorAll('link[rel=alternate][hreflang]').length,
        h1:((document.querySelector('h1')||{}).textContent||'').trim()
      }));
      ok(r.lang===code, n+' '+code+': the page declares its own language ('+r.lang+')');
      ok(r.can===SITE+'?lang='+code, n+' '+code+': the canonical points at itself, not at the English root ('+r.can+')');
      ok(r.og===SITE+'?lang='+code, n+' '+code+': og:url points at itself ('+r.og+')');
      ok(r.n===langs.length+2, n+' '+code+': all '+(langs.length+2)+' alternates are in the head ('+r.n+'), so every language links back to every other');
      ok(!errs.length, n+' '+code+': no script errors '+(errs[0]||''));
      await p.close();
    }
  }
  const p=await b.newPage({viewport:{width:390,height:844}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(1200);
  const base=await p.evaluate(()=>({can:(document.querySelector('link[rel=canonical]')||{}).href||'',
    og:document.querySelector('meta[property="og:url"]').getAttribute('content')}));
  ok(base.can===SITE, 'the English homepage still canonicalises to the root ('+base.can+')');
  ok(base.og===SITE, 'og:url on the English homepage is unchanged');
  await p.goto(BASE+'/?lang=zz9',{waitUntil:'load'}); await p.waitForTimeout(1200);
  const bad=await p.evaluate(()=>(document.querySelector('link[rel=canonical]')||{}).href||'');
  ok(bad===SITE, 'an invented language code cannot change the canonical ('+bad+')');
  ok(!errs.length, 'no script errors on the English homepage '+(errs[0]||''));
  await p.close();

  await b.close();
  console.log(fails?'FAILED: '+fails:'HREFLANG OK');
  process.exit(fails?1:0);
})();
