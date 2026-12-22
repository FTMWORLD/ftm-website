// Site sound (owner 1 Dec 2026, changed the same evening: ONE very calm, quiet song for the whole website): our own music
// starts softly at the visitor's first tap (browsers allow no sound before it), the same song on every section and page, the speaker button
// turns it off and the choice is remembered; since 2 Dec it also plays in the client area (owner). The investment banner is a video.
// Run: node .github/tests/site-sound.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
// headless Chromium lets audio play without a tap, so this makes it behave like a real phone browser: sound only after the first tap
const BLOCK=`(()=>{ const AC=window.AudioContext; if(!AC) return; let act=false; ['pointerdown','mousedown','click','keydown','touchend'].forEach(k=>addEventListener(k,e=>{ if(e.isTrusted) act=true; },true));
  window.AudioContext=class extends AC{ constructor(...a){ super(...a); if(!act) super.suspend(); } get state(){ return act?super.state:'suspended'; } resume(){ return act?super.resume():Promise.reject(new Error('blocked')); } }; })();`;
(async()=>{ const b=await pw.chromium.launch({args:['--autoplay-policy=user-gesture-required']});
  for(const [n,vp] of [['laptop',{width:1366,height:850}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]){
    const c=await b.newContext({viewport:vp}); await c.addInitScript(BLOCK); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(800);
    ok(await p.evaluate(()=>!!document.querySelector('.snd-btn') && !FTMSound.state().on), n+': the speaker button is there and nothing plays before the first tap');
    await p.mouse.click(vp.width/2, 200); await p.waitForTimeout(1500);
    let s=await p.evaluate(()=>FTMSound.state()); ok(s.on && s.track==='site', n+': the first tap starts the site music ('+JSON.stringify(s)+')');
    ok(s.session, n+': the tap also opens the media audio channel, so iPhones on silent still play the song');
    { await p.evaluate(()=>FTMSound._ctx().suspend()); await p.waitForTimeout(300); await p.click('.snd-btn'); await p.waitForTimeout(800);
      const q=await p.evaluate(()=>FTMSound.state()); ok(q.on && q.ctx==='running', n+': when the phone blocked the sound, tapping the button starts it (it does not turn it off) '+JSON.stringify(q)); }
    await p.evaluate(()=>document.getElementById('pricing').scrollIntoView()); await p.waitForTimeout(2200);
    s=await p.evaluate(()=>FTMSound.state()); ok(s.track==='site', n+': the same one calm song keeps playing in the FTM MACHINE section ('+s.track+')');
    await p.evaluate(()=>document.getElementById('invest').scrollIntoView()); await p.waitForTimeout(2200);
    s=await p.evaluate(()=>FTMSound.state()); ok(s.track==='site', n+': and in the FTM Investment section ('+s.track+')');
    const v=await p.evaluate(()=>{ const x=document.querySelector('.inv-banner-img .inv-vid'); return x?{src:x.getAttribute('src'),paused:x.paused,ready:x.readyState}:null; });
    ok(v && /invest-consult\.(mp4|webm)/.test(v.src||'') && !v.paused, n+': the investment banner plays its video ('+JSON.stringify(v)+')');
    await p.evaluate(()=>document.querySelector('.busy-band').scrollIntoView({block:'center'})); await p.waitForTimeout(1500);
    const bv=await p.evaluate(()=>({music:FTMSound.state().on, video:!!document.querySelector('.busy-band video')}));
    ok(bv.music && !bv.video, n+': the song keeps playing at Made for busy people, which is a still picture with the FTM phone ('+JSON.stringify(bv)+')');
    const r=await p.evaluate(()=>{ const a=document.querySelector('.snd-btn').getBoundingClientRect(), f=document.querySelector('.float-support .fs-btn'); const q=f?f.getBoundingClientRect():null; return {a:[a.left,a.top,a.right,a.bottom], f:q&&[q.left,q.top,q.right,q.bottom], vw:innerWidth, vh:innerHeight}; });
    const over=r.f && !(r.a[2]<=r.f[0]||r.f[2]<=r.a[0]||r.a[3]<=r.f[1]||r.f[3]<=r.a[1]);
    ok(r.a[2]<=r.vw-8 && r.a[3]<=r.vh && over, n+': the speaker button sits inside the screen, inside the support circle (owner 14 Dec) ('+JSON.stringify(r)+')');
    if(vp.width<=520){ await p.evaluate(()=>window.scrollTo(0,0)); await p.waitForTimeout(1500);
      const sd=await p.evaluate(()=>{ const a=document.querySelector('.snd-btn').getBoundingClientRect(), q=document.querySelector('.float-support .fs-btn').getBoundingClientRect(); return {a:[a.left,a.top,a.right,a.bottom].map(Math.round), f:[q.left,q.top,q.right,q.bottom].map(Math.round)}; });
      const sw=sd.a[2]-sd.a[0], fw=sd.f[2]-sd.f[0], ov=Math.max(0,Math.min(sd.a[2],sd.f[2])-Math.max(sd.a[0],sd.f[0]))*Math.max(0,Math.min(sd.a[3],sd.f[3])-Math.max(sd.a[1],sd.f[1]));
      ok(sd.f[2]>0 && sw<fw && ov>=sw*sw*0.3, n+': on phones the small speaker circle sits inside the big support circle (owner 14 Dec) '+JSON.stringify(sd)); }
    if(vp.width<=520){ await p.evaluate(()=>{ const el=document.getElementById('markets')||document.getElementById('how'); el?el.scrollIntoView():window.scrollTo(0,3000); }); await p.waitForTimeout(1500);
      // the Activate bar slides up: measure it where it comes to rest, never while it is still moving
      await p.waitForFunction(()=>{ const bar=document.getElementById('mCtaBar'); if(!bar||!bar.classList.contains('on')) return false; const t=Math.round(bar.getBoundingClientRect().top); const same=window.__barT===t; window.__barT=t; return same; },null,{timeout:8000,polling:250}).catch(()=>{});
      const g=await p.evaluate(()=>{ const a=document.querySelector('.snd-btn').getBoundingClientRect(), c=document.getElementById('mCta').getBoundingClientRect(), bar=document.getElementById('mCtaBar'), br=bar.getBoundingClientRect(); return {on:bar.classList.contains('on'), a:[a.left,a.top,a.right,a.bottom], c:[c.left,c.top,c.right,c.bottom], barTop:br.top}; });
      ok(g.on && g.a[1]>=g.barTop && g.a[0]>=g.c[2]+8 && Math.abs((g.a[1]+g.a[3])/2-(g.c[1]+g.c[3])/2)<=3, n+': with the Activate bar shown, the speaker button sits inside the bar next to the button, not over the page ('+JSON.stringify(g)+')');
      await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight)); await p.waitForTimeout(1500);
      const ft=await p.evaluate(()=>{ const a=document.querySelector('.snd-btn').getBoundingClientRect(), t=document.querySelector('.risk .container'); const r=document.createRange(); r.selectNodeContents(t); const hit=[...r.getClientRects()].some(q=>!(a.right<=q.left||q.right<=a.left||a.bottom<=q.top||q.bottom<=a.top)); return {gap:innerHeight-a.bottom, hit}; });
      ok(ft.gap<=40 && !ft.hit, n+': at the end of the page it sits in the bottom corner, clear of the risk note text ('+JSON.stringify(ft)+')'); }
    { await p.evaluate(()=>{ const a=document.getElementById('appView'); if(a) a.hidden=false; document.body.classList.add('ftm-app'); }); await p.waitForTimeout(1900);
      const ap=await p.evaluate(()=>{ const b=document.querySelector('.snd-btn'), q=b.getBoundingClientRect(), top=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2); const f=document.querySelector('.float-support .fs-btn'), h=f&&f.getBoundingClientRect(); return {vis:getComputedStyle(b).display!=='none', ontop:!!(top&&top.closest('.snd-btn')), inside:q.right<=innerWidth&&q.bottom<=innerHeight, corner:Math.round(innerWidth-q.right), nested:!!(h&&q.width<h.width&&q.left>=h.left-2&&q.top>=h.top-2&&q.right<=h.right+2&&q.bottom<=h.bottom+2), st:FTMSound.state()}; });
      ok(ap.vis&&ap.ontop&&ap.inside&&ap.st.on&&ap.st.track==='site', n+': in the client area the song keeps playing and its button is on top, inside the screen '+JSON.stringify(ap));
      ok(ap.nested, n+': in the client area it is still the small circle inside the support circle, never loose over the page '+JSON.stringify(ap));
      await p.evaluate(()=>{ const a=document.getElementById('appView'); if(a) a.hidden=true; document.body.classList.remove('ftm-app'); }); await p.waitForTimeout(1900); }
    await p.click('.snd-btn'); await p.waitForTimeout(400);
    s=await p.evaluate(()=>({st:FTMSound.state(), ls:localStorage.getItem('ftm_snd'), label:document.querySelector('.snd-btn').getAttribute('aria-label')}));
    ok(!s.st.on && s.ls==='off' && s.label==='Turn sound on', n+': the button turns the sound off and remembers it ('+JSON.stringify(s)+')');
    // owner 11 Dec 2026 ("on the phone, when I click the button for the sound to stop, it doesn't stop"): the song used to
    // fade out for about a second after the tap, so the person still heard it, tapped again, and that second tap started it
    // again. The sound must be gone almost at once, and a second tap while it is still dying must never bring it back.
    { await p.evaluate(()=>{ localStorage.removeItem('ftm_snd'); }); await p.click('.snd-btn'); await p.waitForTimeout(900);
      ok(await p.evaluate(()=>FTMSound.state().session), n+': (sound back on for the stop test)');
      await p.click('.snd-btn'); await p.waitForTimeout(260);
      const quiet=await p.evaluate(()=>FTMSound.state().session);
      ok(!quiet, n+': tapping the button makes the sound stop straight away, not a second later');
      await p.evaluate(()=>{ localStorage.removeItem('ftm_snd'); }); await p.click('.snd-btn'); await p.waitForTimeout(900);
      ok(await p.evaluate(()=>FTMSound.state().session), n+': (sound back on for the two-tap test)');
      // the owner's own sequence: the second tap comes WHILE the song can still be heard. Both taps go in one
      // go, so the second one always lands inside that window - spacing two real clicks is a matter of
      // milliseconds and would test nothing on a fast run.
      await p.evaluate(()=>{ const t=document.querySelector('.snd-btn'); t.click(); t.click(); }); await p.waitForTimeout(900);
      const after=await p.evaluate(()=>({st:FTMSound.state(), ls:localStorage.getItem('ftm_snd')}));
      ok(!after.st.session && !after.st.on && after.ls==='off', n+': tapping again while it still sounds leaves it off, that second tap never starts it again ('+JSON.stringify(after)+')');
      await p.evaluate(()=>{ localStorage.setItem('ftm_snd','off'); }); }
    await p.reload({waitUntil:'load'}); await p.waitForTimeout(600); await p.mouse.click(vp.width/2,200); await p.waitForTimeout(800);
    ok(await p.evaluate(()=>!FTMSound.state().on), n+': after a reload a visitor who turned it off hears nothing');
    await p.evaluate(()=>localStorage.removeItem('ftm_snd'));
    const q=await c.newPage(); await q.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{}); await q.goto(BASE+'/performance.html',{waitUntil:'load'}); await q.waitForTimeout(600); await q.mouse.click(vp.width/2,300); await q.waitForTimeout(1500);
    const rq=await q.evaluate(()=>{ const a=document.querySelector('.snd-btn').getBoundingClientRect(), f=document.querySelector('.float-support .fs-btn'); const h=f&&f.getBoundingClientRect(); return h?{over:!(a.right<=h.left||h.right<=a.left||a.bottom<=h.top||h.bottom<=a.top),inside:a.width<h.width&&a.left>=h.left-2&&a.top>=h.top-2&&a.right<=h.right+2&&a.bottom<=h.bottom+2}:{over:false,inside:false}; }); ok(rq.over && rq.inside, n+': on the performance page the speaker button sits inside the support circle ('+JSON.stringify(rq)+')');
    s=await q.evaluate(()=>FTMSound.state()); ok(s.on && s.track==='site', n+': the performance page plays the same one song ('+JSON.stringify(s)+')');
    ok(!errs.length, n+': no script errors '+(errs[0]||'')); await c.close(); }
  // first visit on a phone that blocks sound until a tap (most phones): the 640 KB song is not downloaded while the page loads,
  // only at the first tap, so the hero and pictures get the whole connection (sales loop 4 Dec 2026)
  { const c=await b.newContext({viewport:{width:390,height:844}}); await c.addInitScript(BLOCK); const p=await c.newPage(); let mp3=0;
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{}); p.on('request',r=>{ if(/\/sound\/site\.mp3/.test(r.url())) mp3++; });
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(2500);
    const w=await p.evaluate(()=>({on:FTMSound.state().on, wait:document.querySelector('.snd-btn').classList.contains('snd-wait')}));
    ok(mp3===0 && !w.on && w.wait, 'first visit, sound blocked: the song is not downloaded before the first tap and the button shows it is waiting ('+JSON.stringify(w)+', files '+mp3+')');
    await p.mouse.click(195,200); await p.waitForTimeout(1500);
    ok(mp3>0 && await p.evaluate(()=>FTMSound.state().on), 'first visit, sound blocked: the first tap downloads and plays the song (files '+mp3+')'); await c.close(); }
  // 9 Dec 2026: a visitor from a social link (?start=tt) has the sign-up window opened for them by script, and that
  // synthetic click looked like their first tap, so the 626 KB song was downloaded on the slowest part of the visit
  // and the browser blocked it anyway. Only a real tap counts now.
  { const c=await b.newContext({viewport:{width:390,height:844}}); await c.addInitScript(BLOCK); const p=await c.newPage(); let mp3=0; const errs=[];
    p.on('pageerror',e=>errs.push(String(e).slice(0,90)));
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{}); p.on('request',r=>{ if(/\/sound\/site\.mp3/.test(r.url())) mp3++; });
    await p.goto(BASE+'/?start=tt',{waitUntil:'load'}); await p.waitForTimeout(3000);
    ok(mp3===0 && !(await p.evaluate(()=>FTMSound.state().on)), 'visitor from a social link: the sign-up window opening does not download the song (files '+mp3+')');
    await p.mouse.click(195,760); await p.waitForTimeout(2000);
    ok(mp3>0 && await p.evaluate(()=>FTMSound.state().on), 'visitor from a social link: their own first tap still starts the song (files '+mp3+')');
    ok(!errs.length, 'visitor from a social link: no script errors '+(errs[0]||'')); await c.close(); }
  // on by default (owner 1 Dec, late): where the browser allows sound without a tap, the song starts by itself, no tap needed
  { const b2=await pw.chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); const c=await b2.newContext({viewport:{width:390,height:844}}); const p=await c.newPage();
    await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{}); await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(2500);
    const s=await p.evaluate(()=>FTMSound.state()); ok(s.on && s.track==='site','on by default: where the browser allows it the song plays without any tap ('+JSON.stringify(s)+')'); await b2.close(); }
  // a visitor on Data Saver or a 2G/3G network: no music and no videos load by themselves (owner rule: cheap phones, slow networks); the speaker button still plays it
  { const c=await b.newContext({viewport:{width:390,height:844}}); await c.addInitScript(()=>{ Object.defineProperty(navigator,'connection',{get:()=>({saveData:true,effectiveType:'3g'})}); });
    const p=await c.newPage(); await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{}); let mp3=0; p.on('request',r=>{ if(/\/sound\/.*\.mp3|\.(mp4|webm)(\?|$)/.test(r.url())&&!/machine/.test(r.url())) mp3++; });
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(600); await p.mouse.click(195,200); await p.waitForTimeout(800);
    await p.evaluate(()=>document.querySelector('.busy-band').scrollIntoView({block:'center'})); await p.waitForTimeout(1200); await p.evaluate(()=>document.getElementById('invest').scrollIntoView()); await p.waitForTimeout(1200);
    const r=await p.evaluate(()=>({on:FTMSound.state().on, v1:!!document.querySelector('.busy-band video'), v2:document.querySelector('.inv-banner-img .inv-vid').getAttribute('src')}));
    ok(!r.on && !r.v1 && !r.v2 && mp3===0, 'data saver: no music and no video download by themselves ('+JSON.stringify(r)+', files '+mp3+')');
    await p.click('.snd-btn'); await p.waitForTimeout(1200); ok(await p.evaluate(()=>FTMSound.state().on), 'data saver: the speaker button still turns the music on');
    await c.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'SITE SOUND OK'); process.exit(fails?1:0); })();
