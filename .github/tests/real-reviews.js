// Real reviews replace sample ones (owner 6 Dec 2026: "for every real review we get, we take out one fake on our site,
// until they are all real people"). The review band keeps 30 cards: every real review (data-real, with a link to the
// review itself on Trustpilot) takes the place of one sample card, and the replaced sample never comes back. Checks the
// count, the links, that each real card shows in both halves of the looping band, and that it fits on phone and laptop.
// Run: node .github/tests/real-reviews.js [baseUrl]
const fs=require('fs'), path=require('path'); let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const idx=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
const band=idx.slice(idx.indexOf('id="reviewMarquee"'), idx.indexOf('</section>', idx.indexOf('id="reviewMarquee"')));
const cards=band.split('<div class="review').slice(1), real=cards.filter(c=>/^ rv-real" data-real="/.test(c)), sample=cards.length-real.length;
const REMOVED=['Amara O.'];
ok(cards.length===60, 'the band holds 30 reviews, twice for the loop ('+cards.length+' cards)');
ok(real.length>=2 && real.length%2===0, 'every real review shows in both halves of the band ('+real.length/2+' real)');
ok(real.every(c=>/href="https:\/\/www\.trustpilot\.com\/reviews\/[0-9a-f]{24}"/.test(c)), 'every real review links to the review itself on Trustpilot');
ok(sample===60-real.length, 'one sample review leaves for each real one ('+sample/2+' samples left)');
ok(REMOVED.every(n=>!band.includes('<b>'+n+'</b>')), 'replaced sample reviews do not come back '+JSON.stringify(REMOVED));
ok(!/main broker/.test(band), 'no review calls FTM a broker');
(async()=>{ const b=await pw.chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});
  for(const [name,vp] of [['phone 360',{width:360,height:740}],['phone 390',{width:390,height:844}],['laptop',{width:1366,height:850}]]) for(const lang of ['en','de']){
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
    await p.goto(BASE+'/'+(lang==='en'?'':'?lang='+lang),{waitUntil:'load'}); await p.waitForTimeout(1200);
    const r=await p.evaluate(()=>{ const c=document.querySelector('#reviewMarquee .rv-real'); if(!c) return null; c.closest('.marquee-track').style.animation='none'; c.scrollIntoView({block:'center'});
      const cr=c.getBoundingClientRect(), a=c.querySelector('.rv-link'), ar=a.getBoundingClientRect(), st=c.querySelectorAll('.rv-stars i').length;
      const over=[...c.querySelectorAll('*')].filter(e=>{ const q=e.getBoundingClientRect(); return q.width&&(q.right>cr.right+1||q.left<cr.left-1); }).length;
      return { st, link:a.textContent.trim(), linkIn:ar.right<=cr.right+1&&ar.left>=cr.left-1, over, quote:c.querySelector('p').textContent.trim(), small:c.querySelector('.who small').textContent.trim(), label:c.querySelector('.rv-stars').getAttribute('aria-label') }; });
    const L=name+' '+lang+': ';
    ok(!!r, L+'the real review card is on the page');
    if(r){ ok(r.st===5, L+'five Trustpilot stars'); ok(r.linkIn&&!r.over, L+'everything fits inside the card ('+r.over+' overflowing)');
      ok(/^"Very good website"/.test(r.quote), L+"the person's own words stay as written");
      if(lang==='de') ok(!/Read it on Trustpilot|Trustpilot review/.test(r.link+r.small) && !/out of 5/.test(r.label), L+'labels are translated: '+JSON.stringify([r.link,r.small,r.label])); }
    ok(!errs.length, L+'no script error '+JSON.stringify(errs));
    await p.close(); }
  await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0); })();
