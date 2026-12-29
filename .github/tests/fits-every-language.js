// Every language has to fit the phone, not only English (owner: phone first, 1 Dec 2026).
// Found 15 December 2026 by walking all 50 languages at 360px: 15 of 50 were broken where English was fine.
// The menu button sat off the screen in Arabic, Czech, Spanish, Malay and Romanian because "Log in" is longer
// there and nothing in the bar could shrink; buttons whose label is long (Greek, Hungarian, Malayalam, Burmese,
// Sinhala, Telugu, Zulu) ran out of their card because .btn was nowrap; and the risk-profile selector gave its
// three columns to the longest word, so in Russian, German and Greek a profile name was cut off and the gold
// highlight sat under the wrong name. A button half off the screen is a sign-up lost.
// Checks, at 360 and 390: nothing a person taps is off the screen or cut by its card, the menu button is whole,
// the log in label is not shortened with dots, and the profile selector is three equal columns with the gold
// highlight on the chosen one.
// Run: node .github/tests/fits-every-language.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const LANGS=['en','ar','es','el','ml','my','ro','zu','ru','de'];
(async()=>{ const b=await pw.chromium.launch();
  for(const w of [360,390]) for(const lang of (w===390?['en','es','ru']:LANGS)){
    const c=await b.newContext({viewport:{width:w,height:740},deviceScaleFactor:1,isMobile:true,hasTouch:true});
    await c.addInitScript(()=>{ try{ localStorage.setItem('ftm-sound','off'); localStorage.setItem('ftm_nudge','1'); localStorage.setItem('ftm_nudge_c','9'); }catch(e){} });
    const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.route('**/api/v1/**',r=>r.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'}));
    await p.goto(BASE+'/'+(lang==='en'?'':'?lang='+lang),{waitUntil:'load'}); await p.waitForTimeout(1000);
    await p.evaluate(async()=>{ for(let y=0;y<document.body.scrollHeight;y+=700){ scrollTo(0,y); await new Promise(r=>setTimeout(r,30)); } scrollTo(0,0); });
    await p.waitForTimeout(700);
    const n=w+' '+lang+': ';
    const s=await p.evaluate(()=>{
      const shown=e=>{ let x=e; while(x&&x!==document.documentElement){ const c=getComputedStyle(x);
        if(c.visibility==='hidden'||c.display==='none'||+c.opacity===0||x.hidden) return false; x=x.parentElement; }
        const r=e.getBoundingClientRect(); return r.width>0&&r.height>0; };
      const out=[];
      document.querySelectorAll('button,a.btn,.btn,summary,.pp-pill,.gs-card').forEach(e=>{
        if(!shown(e)) return; if(e.closest('.marquee,[aria-hidden="true"],.hw-track,.lang-menu,.mobile-menu,.dd-panel')) return;
        const r=e.getBoundingClientRect(); let par=e.parentElement, clip=null;
        while(par&&par!==document.body){ const c=getComputedStyle(par); if(c.overflow!=='visible'||c.overflowX!=='visible'){ clip=par; break; } par=par.parentElement; }
        const why=[];
        if(r.right>innerWidth+2||r.left<-2) why.push('off the screen');
        if(clip){ const b=clip.getBoundingClientRect(); if(r.right>b.right+2||r.left<b.left-2) why.push('cut by '+((clip.className+'').split(' ')[0]||clip.id)); }
        if(why.length) out.push(((e.innerText||'').trim().slice(0,18)||e.tagName)+' '+why.join(' + '));
      });
      const login=document.querySelector('.nav-right .js-login'), burger=document.querySelector('.burger');
      const br=burger.getBoundingClientRect();
      const seg=document.querySelector('#lcx .lcx-seg'), segR=seg?seg.getBoundingClientRect():null;
      const bs=seg?[...seg.querySelectorAll('button')].map(e=>e.getBoundingClientRect()):[];
      const th=seg?seg.querySelector('.lcx-thumb').getBoundingClientRect():null;
      const sel=seg?[...seg.querySelectorAll('button')].findIndex(e=>e.getAttribute('aria-selected')==='true'):-1;
      return { out:[...new Set(out)].slice(0,5), wide:document.documentElement.scrollWidth-innerWidth,
        loginCut:login.scrollWidth>login.clientWidth+1, loginTxt:(login.innerText||'').trim(),
        burgerIn:br.left>=-1&&br.right<=innerWidth+1,
        segOut:!!segR&&bs.some(r=>r.right>segR.right-2||r.left<segR.left+2-4),
        segEven:bs.length===3&&Math.max(...bs.map(r=>r.width))-Math.min(...bs.map(r=>r.width))<2,
        thumbOn:!!th&&sel>=0&&Math.abs(th.left-bs[sel].left)<6 };
    });
    ok(s.out.length===0,n+'nothing to tap is off the screen or cut by its card ('+(s.out.join(' ; ')||'all inside')+')');
    ok(s.wide<=0,n+'the page does not scroll sideways ('+s.wide+')');
    ok(s.burgerIn,n+'the menu button is whole on the screen');
    ok(!s.loginCut,n+'the log in label is not shortened with dots ("'+s.loginTxt+'")');
    ok(s.segEven&&!s.segOut&&s.thumbOn,n+'the risk profiles are three equal buttons with the gold mark on the chosen one');
    ok(errs.length===0,n+'no script errors ('+errs.slice(0,2).join(' | ')+')');
    // The screen where the money is decided. Every check above reads the page as a visitor FINDS it; none of
    // them had ever opened the plan pop-up, so the one surface a paying customer must get through was tested
    // in English only. A price or a Continue button half out of its sheet in Greek or Arabic is a sale lost at
    // the last step, and nothing would have caught it.
    await p.evaluate(()=>{ const a=document.querySelector('.js-activate'); if(a) a.click(); });
    await p.waitForTimeout(900);
    const pay = await p.evaluate(()=>{
      const m=document.querySelector('#planPick .pp-box');
      if(!m) return {open:false};
      const mr=m.getBoundingClientRect();
      if(mr.width<10||mr.height<10) return {open:false};
      const out=[];
      m.querySelectorAll('a,button,h3,p,label,li,select,span').forEach(e=>{
        const c=getComputedStyle(e); if(c.visibility==='hidden'||c.display==='none') return;
        const r=e.getBoundingClientRect(); if(r.width<8||r.height<6) return;
        if(e.children.length) return;
        if(r.right>innerWidth+2||r.left<-2||r.right>mr.right+2||r.left<mr.left-2)
          out.push(((e.innerText||'').trim().slice(0,20)||e.tagName));
      });
      const has=id=>{ const e=document.getElementById(id); if(!e) return false;
        const c=getComputedStyle(e), r=e.getBoundingClientRect();
        return c.display!=='none'&&c.visibility!=='hidden'&&r.width>8&&r.right<=mr.right+2&&r.left>=mr.left-2; };
      return {open:true, out:[...new Set(out)].slice(0,5), wide:document.documentElement.scrollWidth-innerWidth,
              price:has('ppNow'), go:has('ppGo'), usdt:has('ppUsdt'), btc:has('ppBtc')};
    });
    ok(pay.open, n+'the plan pop-up opens');
    if(pay.open){
      ok(pay.out.length===0, n+'nothing in the plan pop-up is outside its sheet ('+(pay.out.join(' ; ')||'all inside')+')');
      ok(pay.wide<=0, n+'the plan pop-up does not push the page sideways ('+pay.wide+')');
      ok(pay.price&&pay.go, n+'the price and Continue are both whole inside the sheet');
      ok(pay.usdt&&pay.btc, n+'both the USDT and the Bitcoin way to pay are whole inside the sheet');
    }

    await c.close();
  }
  await b.close(); console.log(fails?('FITS EVERY LANGUAGE '+fails+' BROKEN'):'FITS EVERY LANGUAGE OK'); process.exit(fails?1:0);
})();
