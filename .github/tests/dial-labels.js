// The 24/7 dial carries its market names inside the watch (owner 8 Dec 2026): Gold, Forex, Crypto, Stocks and Indices sit on the
// ring between the dotted inner ring and the market-session arcs, written in gold with no box, pill or border around them.
// Run: node .github/tests/dial-labels.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const [name,w] of [['laptop',1440],['small laptop',1100],['phone',390],['small phone',360]]){
    const p=await b.newPage({viewport:{width:w,height:900}});
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(500);
    await p.evaluate(()=>document.getElementById('tdDial').scrollIntoView({block:'center'})); await p.waitForTimeout(900);
    const r=await p.evaluate(()=>{ const f=document.querySelector('.td-face').getBoundingClientRect();
      const cx=f.left+f.width/2, cy=f.top+f.height/2, R=f.width/2;
      return [...document.querySelectorAll('.td-mk li')].map(li=>{ const q=li.getBoundingClientRect(), c=getComputedStyle(li);
        const far=Math.max(...[[q.left,q.top],[q.right,q.top],[q.left,q.bottom],[q.right,q.bottom]].map(([x,y])=>Math.hypot(x-cx,y-cy)));
        return {t:li.textContent.trim(), mid:Math.hypot((q.left+q.right)/2-cx,(q.top+q.bottom)/2-cy)/R, far:far/R,
          col:c.color, bg:c.backgroundColor, bd:c.borderTopWidth, sh:c.boxShadow}; }); });
    ok(r.length===5, name+': all five market names are on the dial ('+r.map(x=>x.t).join(', ')+')');
    const out=r.filter(x=>x.far>0.985);
    ok(!out.length, name+': every name is written inside the watch '+JSON.stringify(out.map(x=>x.t+' '+x.far.toFixed(2))));
    const band=r.filter(x=>x.mid<0.62||x.mid>0.88);
    ok(!band.length, name+': every name sits on the ring between the dotted ring and the session arcs '+JSON.stringify(r.map(x=>x.t+' '+x.mid.toFixed(2))));
    const gold=r.filter(x=>{ const c=(x.col.match(/\d+/g)||[]).map(Number); return !(c[0]>170&&c[1]>120&&c[2]<110); });
    ok(!gold.length, name+': every name is written in gold '+JSON.stringify(gold.map(x=>x.t+' '+x.col)));
    const boxed=r.filter(x=>!/rgba\(0, 0, 0, 0\)|transparent/.test(x.bg)||parseFloat(x.bd)>0||x.sh!=='none');
    ok(!boxed.length, name+': no box, border or shadow around any name '+JSON.stringify(boxed.map(x=>x.t+' '+x.bg+' '+x.bd+' '+x.sh)));
    await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'DIAL LABELS OK'); process.exit(fails?1:0); })();
