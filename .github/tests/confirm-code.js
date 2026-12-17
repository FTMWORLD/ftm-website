// Owner 16 December 2026: a new device is confirmed before it can do anything that moves money, and the code box
// that asks for the six digits is the same everywhere. Laptop, phone and small phone.
// Run: node .github/tests/confirm-code.js (site on :8765)
const {chromium}=(()=>{try{return require('playwright');}catch(e){return require('/opt/node-tools/node_modules/playwright');}})();
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const BASE=process.argv[2]||'http://localhost:8765';
(async()=>{
  const b=await chromium.launch();
  for(const [label,vp] of [['laptop',{width:1440,height:900}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]){
    const p=await b.newPage({viewport:vp}); const errs=[], ops=[]; p.on('pageerror',e=>errs.push(e.message));
    let devs=[{name:'Chrome on Windows',where:'Lagos, Nigeria',first:'2026-12-17T10:00:00Z',last:new Date().toISOString(),current:true,confirmed:false},{name:'Safari on iPhone',where:'Lagos, Nigeria',first:'2026-11-01T10:00:00Z',last:'2026-12-16T21:00:00Z',current:false,confirmed:true}];
    let tries=0;
    await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
    await p.route('**/api/v1/**',r=>{ const u=r.request().url(), J=(o,s)=>r.fulfill({status:s||200,contentType:'application/json',body:JSON.stringify(o)});
      if(u.includes('/login-alert')){ const o=JSON.parse(r.request().postData()||'{}'); ops.push(o);
        if(o.op==='list') return J({ok:true,devices:devs});
        if(o.op==='confirm'){ if(!o.code) return J({ok:false,error:'CODE_SENT'},403); tries++; if(o.code!=='424242') return J({ok:false,error:'CODE_WRONG',left:5-tries},403); devs[0].confirmed=true; return J({ok:true}); }
        return J({ok:true,known:true,confirm:true}); }
      if(/\/customer\/accounts(\?|$)/.test(u)) return J({ok:true,accounts:[]}); return J({ok:true}); });
    await p.goto(BASE+'/'); await p.waitForTimeout(600);
    await p.evaluate(()=>{ const F=FTM; F.auth.getAccessToken=()=>Promise.resolve('tok'); F.session={email:'a@x.com',products:['auto'],name:'A'}; });
    await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))).catch(()=>{}); await p.waitForTimeout(1200);
    ok(await p.evaluate(()=>typeof FTM.withCode==='function'&&typeof FTM.codeAsk==='function'),'['+label+'] the client area has the shared code box');
    await p.evaluate(()=>FTM.openDevices()); await p.waitForTimeout(500);
    let v=await p.evaluate(()=>{ const m=document.getElementById('dvModal'), rows=[...m.querySelectorAll('.dv-row')]; return {n:rows.length, nc:rows.filter(r=>r.classList.contains('nc')).length, cf:!!m.querySelector('[data-dv-cf]'), label:(m.querySelector('[data-dv-cf]')||{}).textContent||''}; });
    ok(v.n===2&&v.nc===1&&v.cf,'['+label+'] the device that is not confirmed is marked and can be confirmed');
    ok(/\S/.test(v.label),'['+label+'] the button says what it does ("'+v.label.trim()+'")');
    await p.click('#dvModal [data-dv-cf]'); await p.waitForTimeout(600);
    let c=await p.evaluate(()=>{ const m=document.querySelector('.cd-modal'); if(!m) return null; const card=m.querySelector('.cd-card').getBoundingClientRect(), inp=m.querySelector('.cd-in').getBoundingClientRect(), bs=[...m.querySelectorAll('.cd-b .btn')].map(x=>x.getBoundingClientRect());
      return {open:true, msg:(m.querySelector('.ss-sub')||{}).textContent||'', title:(m.querySelector('h3')||{}).textContent||'', onscreen:card.left>=0&&card.right<=innerWidth+0.5&&card.top>=-1&&card.bottom<=innerHeight+1,
        inside:inp.left>=card.left&&inp.right<=card.right+0.5&&bs.every(x=>x.left>=card.left-0.5&&x.right<=card.right+0.5),
        line:bs.length===2&&Math.abs(bs[0].top-bs[1].top)<0.5&&Math.abs(bs[0].bottom-bs[1].bottom)<0.5&&Math.abs(bs[0].width-bs[1].width)<0.5,
        focus:document.activeElement===m.querySelector('.cd-in'), mode:m.querySelector('.cd-in').getAttribute('inputmode'), max:m.querySelector('.cd-in').getAttribute('maxlength'), otp:m.querySelector('.cd-in').getAttribute('autocomplete')}; });
    ok(c&&c.open,'['+label+'] the code box opens');
    ok(c&&/\S/.test(c.title)&&/\S/.test(c.msg),'['+label+'] it says whose code it is and what to do');
    ok(c&&c.onscreen&&c.inside,'['+label+'] it fits the screen and nothing leaves its card '+JSON.stringify(c&&{onscreen:c.onscreen,inside:c.inside}));
    ok(c&&c.line,'['+label+'] the two buttons sit on one line, the same width');
    ok(c&&c.focus,'['+label+'] the cursor is already in the box');
    ok(c&&c.mode==='numeric'&&c.max==='6'&&c.otp==='one-time-code','['+label+'] a phone shows the number pad and can fill the code from the email');
    if(process.env.SHOT_DIR) await p.screenshot({path:require('path').join(process.env.SHOT_DIR,'code-'+label.replace(/ /g,'_')+'.png')});
    await p.fill('.cd-modal .cd-in','111111'); await p.click('.cd-modal [data-cd-go]'); await p.waitForTimeout(700);
    ok(ops.some(o=>o.op==='confirm'&&o.code==='111111'),'['+label+'] the code is sent with the request');
    ok(await p.evaluate(()=>!!document.querySelector('.cd-modal')),'['+label+'] a wrong code asks again instead of giving up');
    await p.fill('.cd-modal .cd-in','424242'); await p.click('.cd-modal [data-cd-go]'); await p.waitForTimeout(900);
    v=await p.evaluate(()=>({box:!!document.querySelector('.cd-modal'), nc:document.querySelectorAll('#dvModal .dv-row.nc').length, cf:!!document.querySelector('#dvModal [data-dv-cf]'), lock:document.body.classList.contains('ss-lock')}));
    ok(!v.box&&v.nc===0&&!v.cf,'['+label+'] the right code confirms the device and the list says so');
    ok(v.lock,'['+label+'] the page is still held by the device window, not left half open');
    await p.evaluate(()=>FTM.openDevices()); await p.waitForTimeout(300);
    await p.evaluate(()=>{ FTM.codeAsk({code:'CODE_SENT'}); }); await p.waitForTimeout(400);
    await p.evaluate(()=>{ const x=document.querySelector('.cd-modal [data-cd-no]'); if(x) x.click(); }); await p.waitForTimeout(300);
    ok(await p.evaluate(()=>!document.querySelector('.cd-modal')),'['+label+'] Cancel closes it and changes nothing');
    ok(!errs.length,'['+label+'] no script errors '+errs.join(' | ')); await p.close();
  }
  await b.close(); console.log(fails?fails+' BROKEN':'ALL OK'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
