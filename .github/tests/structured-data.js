// Our only traffic is social: a person sees a video, remembers the name and searches for it later. Without
// structured data Google has no way to tie ftmwealthnation.com, the TikTok account, the Instagram account and
// the YouTube channel to one company, so the brand search can land anywhere but on us, and the result carries
// no logo. This test keeps the JSON-LD honest: the social profiles in it are exactly the ones the footer links
// to, the languages are exactly the ones we ship, and a ?lang= page describes itself and not the English root.
// Run: node .github/tests/structured-data.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const fs=require('fs'), path=require('path');
const BASE=process.argv[2]||'http://localhost:8765';
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const ROOT=path.join(__dirname,'..','..');
const SITE='https://www.ftmwealthnation.com/';
const read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const langs=fs.readdirSync(path.join(ROOT,'i18n')).filter(f=>f.endsWith('.json')&&!f.startsWith('_')).map(f=>f.slice(0,-5)).sort();
const blocks=t=>[...t.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const node=(g,t)=>g['@graph'].find(n=>n['@type']===t);

(async()=>{
  const home=read('index.html'), perf=read('performance.html');

  for(const [f,t] of [['index.html',home],['performance.html',perf]]){
    const b=blocks(t);
    ok(b.length===1, f+': carries exactly one JSON-LD block (found '+b.length+')');
    let g=null; try{ g=JSON.parse(b[0]); }catch(e){}
    ok(!!g, f+': the JSON-LD parses');
    if(!g) continue;
    ok(g['@context']==='https://schema.org', f+': it declares the schema.org context');
    ok(Array.isArray(g['@graph'])&&g['@graph'].length>=2, f+': it is a graph of several nodes');
    ok(g['@graph'].every(n=>n['@type']&&n['@id']), f+': every node has a type and an id');
  }
  for(const f of ['terms.html','privacy.html'])
    ok(!blocks(read(f)).length, f+': carries none, because the page is noindex');

  const G=JSON.parse(blocks(home)[0]), org=node(G,'Organization'), site=node(G,'WebSite'), page=node(G,'WebPage');
  ok(!!org&&!!site&&!!page, 'the homepage describes the company, the site and the page');

  ok(org.name==='Follow The Market Ltd', 'the company is named as it is in the footer');
  ok(/Company No\. 7309997/.test(home), 'the footer still states the company number');
  ok(org.identifier&&org.identifier.value==='7309997', 'the company number in the data matches the footer');
  ok(org.url===SITE, 'the company points at our own site');
  ok(org.logo&&/^https:\/\/www\.ftmwealthnation\.com\//.test(org.logo.url), 'the logo is an absolute URL on our domain');
  ok(org.logo&&org.logo.width>=112&&org.logo.height>=112, 'the logo is big enough for a search result ('+(org.logo?org.logo.width+'x'+org.logo.height:'none')+')');
  ok(fs.existsSync(path.join(ROOT,org.logo.url.replace(SITE,''))), 'the logo file exists in the site');
  ok(!/\d{2,}%|\+?[\d,]{5,}%/.test(JSON.stringify(G)), 'no performance figure is claimed in the structured data');

  const footer=[...home.matchAll(/https:\/\/(?:www\.)?(?:instagram|tiktok|youtube|facebook|linkedin|x)\.com\/[^"' <]+|https:\/\/t\.me\/[^"' <]+/g)].map(m=>m[0]);
  const social=[...new Set(footer)];
  const missing=social.filter(u=>!org.sameAs.includes(u));
  ok(!missing.length, 'every social profile the page links to is in sameAs'+(missing.length?' (missing: '+missing.join(', ')+')':''));
  ok(org.sameAs.every(u=>social.includes(u)), 'sameAs claims no profile the page does not link to');
  ok(org.sameAs.length===new Set(org.sameAs).size, 'no profile is listed twice');

  const want=['en'].concat(langs);
  ok(JSON.stringify(site.inLanguage)===JSON.stringify(want), 'the site lists exactly the '+want.length+' languages we ship');
  ok(site.publisher&&site.publisher['@id']===org['@id'], 'the site names the company as its publisher');
  ok(page.isPartOf&&page.isPartOf['@id']===site['@id'], 'the page belongs to the site');
  ok(page.url===SITE&&page.inLanguage==='en', 'the English page describes the English root');

  const P=JSON.parse(blocks(perf)[0]);
  ok(node(P,'Organization')['@id']===org['@id'], 'the trust engine points at the same company record');
  ok(node(P,'WebPage').url===SITE+'performance.html', 'the trust engine page describes its own URL');

  const b=await pw.chromium.launch(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{args:['--no-sandbox']});
  for(const [nm,dev] of [['laptop',{viewport:{width:1440,height:900}}],['phone',pw.devices['iPhone 13']]]){
    for(const q of ['', '?lang=fr', '?lang=yo', '?lang=zz9']){
      const c=await b.newContext(dev), p=await c.newPage(); const errs=[];
      p.on('pageerror',e=>errs.push(e.message));
      await p.route(u=>!u.hostname.includes('localhost')&&!u.hostname.includes('127.0.0.1'),r=>r.abort());
      await p.goto(BASE+'/'+q,{waitUntil:'load'});
      const r=await p.evaluate(()=>{
        const s=document.querySelectorAll('script[type="application/ld+json"]');
        let g=null; try{ g=JSON.parse(s[0].textContent); }catch(e){}
        const pg=g&&g['@graph'].find(n=>n['@type']==='WebPage');
        return { n:s.length, ok:!!g, url:pg&&pg.url, lang:pg&&pg.inLanguage, id:pg&&pg['@id'],
                 canon:(document.querySelector('link[rel="canonical"]')||{}).href };
      });
      const what=nm+' '+(q||'English root');
      ok(r.n===1&&r.ok, what+': the browser finds one JSON-LD block and it parses');
      ok(!errs.length, what+': no script errors'+(errs.length?' ('+errs[0].slice(0,70)+')':''));
      if(q==='?lang=fr'||q==='?lang=yo'){
        const code=q.slice(6);
        ok(r.url===SITE+'?lang='+code, what+': the page describes its own translated URL ('+r.url+')');
        ok(r.lang===code, what+': it declares the language of the page it is ('+r.lang+')');
        ok(r.id===r.url+'#webpage', what+': its id follows its URL');
        ok(r.canon===r.url, what+': the structured data and the canonical agree');
      } else {
        ok(r.url===SITE&&r.lang==='en', what+': stays the English root ('+r.url+', '+r.lang+')');
      }
      await c.close();
    }
  }
  await b.close();
  console.log(fails?'FAILED: '+fails:'STRUCTURED DATA OK'); process.exit(fails?1:0);
})();
