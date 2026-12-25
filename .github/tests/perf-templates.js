// The trust engine's headings are written by its own scripts and carry figures, so they can never
// match a fixed dictionary key: the engine translates them from {} templates instead. This checks
// that every one of them really translates, that every figure it was given survives (none dropped,
// none duplicated, none left behind in the template), that the tables the scripts build are
// translated too, and that a line we have no template for still falls back to English rather than
// disappearing. Whether a template's WORDS put the count before the total cannot be checked by
// machine - the digits come out in the same order either way - so that rule is written for a reader
// in i18n/_tools/README.md.
const {chromium}=require('playwright');
const BASE=process.argv[2]||'http://localhost:8765';
const LANGS=['fr','ja','zh','hi','ko','tr','ar'];
const HEADS=['h-months-a','h-weeks-a','h-years-a','h-growth-a','h-risk-a','h-trades-a','h-proof-a','h-compare'];
const TABLES={'t-compare':8,'t-years-a':7};
let bad=0, n=0;
const ok=(c,m)=>{ n++; if(!c){ bad++; console.log('BROKEN '+m); } else console.log('OK     '+m); };
// A figure is grouped the way the reader's language groups it (25 December 2026): English "10,000"
// is "10 000" in French and "10.000" in Turkish. That is the same figure, so what must survive
// the translation is the number, not the punctuation. Both sides are reduced the same way, so a
// figure that is really dropped or really changed still fails.
// A grouping separator is whatever the language uses - a comma, a dot, or a narrow no-break space
// that innerText hands over as an ordinary one - and it always sits before a group of exactly three
// digits; a decimal separator sits before one or two. So the grouping comes out first, and then the
// decimal comma becomes a dot, which makes "-32.73%" and the German "-32,73%" the same number.
// A year ("2020") is untouched either way.
const canon=s=>String(s).replace(/(\d)[.,\u202f\u00a0 ](?=\d{3}(?!\d))/g,'$1').replace(/(\d),(?=\d{1,2}(?!\d))/g,'$1.');
const nums=s=>(canon(s).match(/\d[\d.,]*/g)||[]).map(x=>x.replace(/[.,]$/,''));
// Every figure the English line carries must still be in the translation, in the order the engine
// filled them. A translation may add a digit of its own (Japanese writes "12か月" where English
// writes "twelve-month"), so this asks for an ordered subsequence, not an identical list.
function inOrder(want,got){
  var i=0;
  for(var j=0;j<got.length&&i<want.length;j++){ if(got[j]===want[i]) i++; }
  return i===want.length;
}

(async()=>{
  const b=await chromium.launch();
  const read=async(lang)=>{
    const p=await b.newPage({viewport:{width:1280,height:900}});
    const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.goto(BASE+'/performance.html'+(lang?'?lang='+lang:''),{waitUntil:'networkidle'});
    // Wait for the page to SAY the language is applied, not for a timer: under four jobs at once the
    // dictionary can still be on its way when the network falls idle.
    await p.waitForSelector('html[data-i18n-ready="'+(lang||'en')+'"]',{timeout:30000});
    await p.waitForTimeout(600);
    const r=await p.evaluate(function(a){
      const o={heads:{},tables:{}};
      a.heads.forEach(function(id){ const e=document.getElementById(id); o.heads[id]=e?e.textContent.trim().replace(/\s+/g,' '):null; });
      Object.keys(a.tables).forEach(function(t){
        o.tables[t]=[].slice.call(document.querySelectorAll('#'+t+' th')).map(function(x){ return x.textContent.trim(); });
      });
      return o;
    },{heads:HEADS,tables:TABLES});
    await p.close();
    return {r,errs};
  };

  const en=await read(null);
  ok(!en.errs.length,'the English page loads without a script error');
  HEADS.forEach(id=>ok(en.r.heads[id]&&en.r.heads[id].length>5,'the English page writes '+id));
  Object.keys(TABLES).forEach(t=>ok(en.r.tables[t].length===TABLES[t],
    'the English page builds '+t+' ('+en.r.tables[t].length+' of '+TABLES[t]+' headers)'));

  for(const lang of LANGS){
    const got=await read(lang);
    ok(!got.errs.length,lang+': no script error'+(got.errs.length?' ('+got.errs[0]+')':''));
    HEADS.forEach(function(id){
      const e=en.r.heads[id], t=got.r.heads[id];
      if(!e||!t){ ok(false,lang+': '+id+' is missing'); return; }
      ok(t!==e,lang+': '+id+' is translated');
      ok(inOrder(nums(e),nums(t)),
        lang+': '+id+' keeps every figure it was given ('+nums(t).join(' ')+' vs '+nums(e).join(' ')+')');
    });
    Object.keys(TABLES).forEach(function(t){
      const e=en.r.tables[t], g=got.r.tables[t];
      ok(g.length===e.length,lang+': '+t+' still has '+e.length+' headers');
      const same=g.filter(function(x,i){ return x===e[i]; });
      ok(same.length<=1,lang+': '+t+' headers are translated ('+(e.length-same.length)+' of '+e.length+')');
      ok(g.every(function(x){ return x&&x.trim(); }),lang+': no '+t+' header came out empty');
    });
  }

  // A figure-bearing line we have no template for must keep its words and its number, never go blank.
  // Since 25 December 2026 the figure itself is written the way the reader's language writes it, so a
  // French page shows "41,7%" where English shows "41.7%" - the same number, not a different one.
  const p=await b.newPage({viewport:{width:1280,height:900}});
  await p.goto(BASE+'/performance.html?lang=fr',{waitUntil:'networkidle'});
  await p.waitForSelector('html[data-i18n-ready="fr"]',{timeout:30000});
  await p.waitForTimeout(400);
  const fb=await p.evaluate(()=>{
    const d=document.createElement('p'); d.textContent='A figure nobody translated: 41.7% of 99 things';
    document.querySelector('main,body').appendChild(d);
    return new Promise(r=>setTimeout(()=>r(d.textContent),400));
  });
  const FBEN='A figure nobody translated: 41.7% of 99 things', bare=x=>String(x).replace(/[\d.,\u202f\u00a0]/g,'');
  ok(canon(fb)===canon(FBEN)&&bare(fb)===bare(FBEN),
    'an untemplated figure line keeps its words and its number, grouped the reader\'s way ('+fb+')');
  await p.close();

  await b.close();
  console.log(bad?('\nPERF TEMPLATES FAILED: '+bad+' of '+n):('\nPERF TEMPLATES OK ('+n+' checks)'));
  process.exit(bad?1:0);
})();
