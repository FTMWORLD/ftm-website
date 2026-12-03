// Customer review 2 Dec 2026: language switch inside the client area (R2), language search by code / own name / English name (R3),
// show-password eye on every password field (R5), the KYC page fully in the chosen language (R1). Laptop, phone, small phone.
// Run: node .github/tests/review-dec2.js (site on :8765)
const {chromium}=(()=>{try{return require('playwright');}catch(e){return require('/opt/node-tools/node_modules/playwright');}})();
const fs=require('fs'), path=require('path'), BASE=process.argv[2]||'http://localhost:8765';
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const DE=JSON.parse(fs.readFileSync(path.join(__dirname,'../../i18n/de.json'),'utf8'));
(async()=>{ const b=await chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});
  for(const [label,vp] of [['laptop',{width:1440,height:900}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]){
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
    await p.route('**/api/v1/**',r=>{ const u=r.request().url();
      if(/\/customer\/kyc-profile/.test(u)) return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,profile:{full_name:'Tanaya Rao',full_name_saved:false,country:null,goal:null,experience:null,drawdown_comfort:null,kyc_completed:false}})});
      if(/\/customer\/accounts(\?|$)/.test(u)) return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,account_limit:{max:3,used:1},accounts:[{account_id:'f7a00000-0000-4000-8000-0000000000a1',account_number:'1001',currency:'USD',risk_tier:'GROWTH',is_trading:true}]})});
      if(u.includes('/billing')) return r.fulfill({status:200,contentType:'application/json',body:'{"status":"ACTIVE","plan":"ANNUAL"}'});
      return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"trades":[],"positions":[],"history":[],"members":[],"threads":[]}'}); });
    await p.goto(BASE+'/'); await p.waitForTimeout(700);
    // R5: every password field gets the eye, and it shows / hides the text
    const pw=await p.evaluate(()=>{ const all=[...document.querySelectorAll('input[type=password]')]; return {n:all.length,eyes:all.filter(i=>i.parentElement&&i.parentElement.querySelector('.pw-eye')).length}; });
    ok(pw.n>0&&pw.eyes===pw.n,'['+label+'] every password field has a show-password eye ('+pw.eyes+'/'+pw.n+')');
    { const r=await p.evaluate(()=>{ const i=document.getElementById('authPass'); const e=i&&i.parentElement.querySelector('.pw-eye'); if(!e) return null; e.click(); const t1=i.type; e.click(); return [t1,i.type]; }); ok(r&&r[0]==='text'&&r[1]==='password','['+label+'] the eye shows the password and hides it again '+JSON.stringify(r)); }
    await p.evaluate(()=>{ const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()}); F.session={email:'t@x.com',products:['auto'],name:'Tanaya Rao'}; F.kycOn=true; });
    await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))); await p.waitForTimeout(3000);
    // R2: language button inside the client area
    const btn=await p.evaluate(()=>{ FTM.mountAppLang&&FTM.mountAppLang(); const v=[...document.querySelectorAll('.app-lang')].find(x=>x.offsetParent); if(!v) return null; const r=v.getBoundingClientRect(); return {txt:v.textContent.trim(),fit:r.left>=0&&r.right<=innerWidth+1&&r.top>=0}; });
    ok(btn&&/EN/.test(btn.txt)&&btn.fit,'['+label+'] the client area shows a language button with the current language '+JSON.stringify(btn));
    await p.evaluate(()=>[...document.querySelectorAll('.app-lang')].find(x=>x.offsetParent).click()); await p.waitForTimeout(200);
    const pop=await p.evaluate(()=>{ const m=document.getElementById('appLangPop'), c=m&&m.querySelector('.alp-card'); if(!m||m.hidden) return null; const r=c.getBoundingClientRect(); return {n:m.querySelectorAll('.alp-list button').length,fit:r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1}; });
    ok(pop&&pop.n>=49&&pop.fit,'['+label+'] it opens every language in a pop-up that fits the screen '+JSON.stringify(pop));
    // R3: search by code, own name, English name, country
    for(const q of ['DE','de','Deutsch','Deutschland','German','germ']){
      const first=await p.evaluate(q=>{ const m=document.getElementById('appLangPop'), i=m.querySelector('input'); i.value=q; i.dispatchEvent(new Event('input')); const f=m.querySelector('.alp-list button:not([hidden])'); return f&&f.dataset.code; },q);
      ok(first==='de','['+label+'] typing "'+q+'" puts German first ('+first+')'); }
    { const first=await p.evaluate(()=>{ const m=document.getElementById('appLangPop'), i=m.querySelector('input'); i.value='FR'; i.dispatchEvent(new Event('input')); const f=m.querySelector('.alp-list button:not([hidden])'); return f&&f.dataset.code; }); ok(first==='fr','['+label+'] typing "FR" puts French first ('+first+')'); }
    await p.evaluate(()=>{ const m=document.getElementById('appLangPop'), i=m.querySelector('input'); i.value='Deutschland'; i.dispatchEvent(new Event('input')); m.querySelector('.alp-list button:not([hidden])').click(); }); await p.waitForTimeout(1500);
    const now=await p.evaluate(()=>({lang:document.documentElement.lang,pop:!document.getElementById('appLangPop')||document.getElementById('appLangPop').hidden,code:([...document.querySelectorAll('.app-lang')].find(x=>x.offsetParent)||{}).textContent}));
    ok(now.lang==='de'&&now.pop&&/DE/.test(now.code||''),'['+label+'] choosing German switches the client area to German and closes the pop-up '+JSON.stringify(now));
    // R1: the KYC page in German: no visible text left in English when a German translation exists
    await p.evaluate(()=>FTM.showView&&FTM.showView('kyc')); await p.waitForTimeout(1200);
    const left=await p.evaluate(DE=>{ const v=document.querySelector('section.app-view[data-view="kyc"]'); if(!v||v.hidden) return null; const out=[]; const w=document.createTreeWalker(v,NodeFilter.SHOW_TEXT); let n; while((n=w.nextNode())){ const t=n.nodeValue.trim(); if(!t||!n.parentElement.offsetParent) continue; if(DE[t]&&DE[t]!==t) out.push(t); }
      v.querySelectorAll('input[placeholder],button[aria-label]').forEach(e=>{ const t=e.getAttribute('placeholder')||e.getAttribute('aria-label'); if(e.offsetParent&&DE[t]&&DE[t]!==t) out.push(t); }); return out; },DE);
    ok(left&&left.length===0,'['+label+'] the KYC page is fully in German'+(left&&left.length?': still English: '+JSON.stringify(left.slice(0,8)):''));
    ok(errs.length===0,'['+label+'] no script errors '+JSON.stringify(errs.slice(0,3)));
    await p.close(); }
  await b.close(); console.log(fails?fails+' BROKEN':'ALL OK'); process.exit(fails?1:0); })();
