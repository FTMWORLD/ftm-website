// The first screen must never be able to go blank: no text that is only visible if a gradient paints,
// and no single-layer mask left on a composite mode that intersects it away (Safari then shows nothing).
// Run: node .github/tests/hero-paint.js (site on :8765)
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const SIZES=[[360,640],[390,844],[768,1024],[1280,900],[1600,1000]];
(async()=>{
  const b=await pw.chromium.launch();
  for(const page of ['/','/performance.html']){
    for(const [w,h] of SIZES){
      const p=await b.newPage({viewport:{width:w,height:h}});
      await p.goto(BASE+page); await p.waitForTimeout(1200);
      const tag=page+' '+w+'px';
      const bad=await p.evaluate(()=>{
        function layers(v){ let d=0,n=1; for(const ch of v){ if(ch==='(')d++; else if(ch===')')d--; else if(ch===','&&!d)n++; } return n; }
        const out=[];
        const all=[...document.querySelectorAll('*')];
        for(const el of all){
          for(const ps of [null,'::before','::after']){
            let c; try{ c=getComputedStyle(el,ps); }catch(e){ continue; }
            const mi=c.maskImage&&c.maskImage!=='none'?c.maskImage:(c.webkitMaskImage&&c.webkitMaskImage!=='none'?c.webkitMaskImage:'');
            if(!mi) continue;
            if(layers(mi)!==1) continue;
            const comp=String(c.maskComposite||'')+' '+String(c.webkitMaskComposite||'');
            if(/intersect|subtract|exclude|source-in|source-out|destination-in|destination-out|xor/.test(comp))
              out.push((el.tagName+'.'+String(el.className||'').split(' ')[0]+(ps||''))+' -> '+comp.trim());
          }
        }
        return out;
      });
      ok(!bad.length, tag+': no element masks itself away (one mask layer with an intersecting composite) '+bad.slice(0,4).join(' | '));
      const txt=await p.evaluate(()=>{
        const out=[];
        for(const el of document.querySelectorAll('h1,h1 span,h2,.sub,.hero-cta a')){
          const c=getComputedStyle(el);
          const fill=c.webkitTextFillColor||c.color;
          const clear=/rgba\(\s*\d+,\s*\d+,\s*\d+,\s*0\s*\)|transparent/.test(fill);
          const hasOwnText=[...el.childNodes].some(n=>n.nodeType===3&&n.nodeValue.trim());
          if(clear && hasOwnText && el.offsetParent!==null) out.push((el.tagName+'.'+String(el.className||'').split(' ')[0])+' fill '+fill);
        }
        return out;
      });
      ok(!txt.length, tag+': no headline or lead text is painted only by a gradient '+txt.slice(0,3).join(' | '));
      await p.close();
    }
  }
  // the hero photo really arrives and fills its box
  const p=await b.newPage({viewport:{width:390,height:844}});
  await p.goto(BASE+'/'); await p.waitForTimeout(2000);
  const ph=await p.evaluate(()=>{ const i=document.querySelector('.hero-photo img'), r=i?i.getBoundingClientRect():null;
    return {nw:i?i.naturalWidth:0, w:r?Math.round(r.width):0, h:r?Math.round(r.height):0}; });
  ok(ph.nw>0 && ph.w>200 && ph.h>150, 'the hero photo loads and fills its box on a phone '+JSON.stringify(ph));
  await p.close();
  await b.close();
  console.log(fails?'FAILED: '+fails:'HERO PAINT OK'); process.exit(fails?1:0);
})();
