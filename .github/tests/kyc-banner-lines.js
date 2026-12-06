// The "Complete your KYC · 1 minute" banner on the dashboard: on phones it wrapped as "Complete your KYC ·" with
// "1 minute" alone on the next line (a dot left hanging at the line end). Phones now show two clean lines (the title,
// then "1 minute"), laptops keep one line with the dot; the same in German. 360 and 390 px phones and laptop.
// Run: node .github/tests/kyc-banner-lines.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});
  for(const [name,vp] of [['phone 360',{width:360,height:740}],['phone 390',{width:390,height:844}],['laptop',{width:1366,height:800}]]) for(const lang of ['en','de']){
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
    await p.route('**/api/v1/**',r=>{ const u=r.request().url();
      if(/\/customer\/kyc-profile/.test(u)) return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,profile:{full_name:'Tanaya Rao',kyc_completed:false}})});
      if(/\/customer\/accounts(\?|$)/.test(u)) return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,account_limit:{max:3,used:1},accounts:[{account_id:'f7a00000-0000-4000-8000-0000000000a1',account_number:'1001',currency:'USD',risk_tier:'GROWTH'}]})});
      if(u.includes('/billing')) return r.fulfill({status:200,contentType:'application/json',body:'{"status":"ACTIVE","plan":"ANNUAL"}'});
      return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"trades":[],"positions":[],"history":[]}'}); });
    await p.goto(BASE+'/'+(lang==='en'?'':'?lang='+lang)); await p.waitForTimeout(900);
    await p.evaluate(()=>{ try{ localStorage.removeItem('ftm_kyc_ban'); localStorage.setItem('ftm-sound','off'); }catch(e){} const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()}); F.session={email:'t@x.com',products:['auto'],name:'Tanaya'}; });
    await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))); await p.waitForTimeout(3000);
    await p.evaluate(()=>FTM.showView('metrics')); await p.waitForTimeout(500);
    const L=name+' '+lang+': ';
    const r=await p.evaluate(()=>{ const ban=document.getElementById('kycBan'), s=ban&&ban.querySelector('span'); if(!s||ban.hidden) return null;
      const bE=s.querySelector('b'), sm=s.querySelector('small'), last=[...s.childNodes].pop();
      const rg=document.createRange(); rg.selectNodeContents(last); const lr=[...rg.getClientRects()];
      const lines=new Set(); const walk=n=>{ if(n.nodeType===3){ const q=document.createRange(); q.selectNodeContents(n); [...q.getClientRects()].forEach(x=>{ if(x.width>0) lines.add(Math.round(x.top)); }); } else if(getComputedStyle(n).display!=='none') n.childNodes.forEach(walk); }; walk(s);
      const bb=bE.getBoundingClientRect(), br=ban.getBoundingClientRect();
      return { title:bE.textContent.trim(), rest:last.textContent.trim(), dot:!!sm&&getComputedStyle(sm).display!=='none', lines:lines.size,
        restBelow:lr.length?Math.round(lr[0].top)>Math.round(bb.top):false, inside:br.left>=0&&br.right<=innerWidth+0.5, txt:s.innerText.replace(/\s+/g,' ').trim() }; });
    ok(!!r,L+'the KYC banner shows on the dashboard');
    if(r){
      ok(r.title&&r.rest&&!/^·/.test(r.rest),L+'title and time are both there '+JSON.stringify([r.title,r.rest]));
      if(name==='laptop'){ ok(r.dot&&r.lines===1,L+'one line with the dot: '+r.txt); }
      else { ok(!r.dot&&r.lines===2&&r.restBelow,L+'two clean lines, title then time, no dot left hanging: '+r.txt); }
      ok(r.inside,L+'the banner stays inside the screen');
      if(lang==='de') ok(!/Complete your KYC/.test(r.txt),L+'the banner is translated');
    }
    ok(!errs.length,L+'no script error '+JSON.stringify(errs));
    await p.close(); }
  await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0); })();
