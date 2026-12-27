(function(){
  var S=document.currentScript, PAGE=(S&&S.getAttribute('data-page'))||'home', V='?v=3';
  var VOL={site:.5}, ctx=null, master=null, buf={}, cur=null, on=false, want=true, started=false, timer=0;
  try{ want=localStorage.getItem('ftm_snd')!=='off'; }catch(e){}
  function slow(){ var c=navigator.connection||navigator.mozConnection||navigator.webkitConnection; return !!(c && (c.saveData || /(^|-)2g$|^3g$/.test(c.effectiveType||''))); }
  function t(x){ try{ return (window.I18NE&&I18NE.t)?I18NE.t(x):x; }catch(e){ return x; } }
  var css='.snd-btn{position:fixed;right:25px;bottom:calc(88px + env(safe-area-inset-bottom,0px));z-index:89;width:46px;height:46px;border-radius:50%;border:1px solid rgba(227,182,47,.45);background:rgba(11,20,64,.72);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#E3B62F;display:grid;place-items:center;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.28);transition:bottom .35s cubic-bezier(.2,.8,.2,1),transform .2s,opacity .3s;padding:0}'+
    '.snd-btn:hover{transform:scale(1.06)}.snd-btn:focus-visible{outline:2px solid #E3B62F;outline-offset:3px}'+
    '.snd-btn .snd-eq{display:flex;align-items:flex-end;gap:3px;height:16px}.snd-btn .snd-eq i{display:block;width:3px;height:4px;border-radius:2px;background:currentColor;transition:height .3s}'+
    '.snd-btn.playing .snd-eq i{height:16px;transform-origin:bottom;animation:sndEq 1s ease-in-out infinite}.snd-btn.playing .snd-eq i:nth-child(2){animation-delay:-.35s}.snd-btn.playing .snd-eq i:nth-child(3){animation-delay:-.7s}.snd-btn.playing .snd-eq i:nth-child(4){animation-delay:-.2s}'+
    '.snd-btn .snd-x{position:absolute;width:22px;height:2px;background:currentColor;transform:rotate(-45deg);border-radius:2px;opacity:0;transition:opacity .2s}.snd-btn.muted .snd-x{opacity:.9}.snd-btn.muted{color:rgba(227,182,47,.75)}'+
    '@keyframes sndEq{0%,100%{transform:scaleY(.25)}50%{transform:scaleY(1)}}'+
    '@media (max-width:520px){.snd-btn{right:20px;bottom:calc(80px + env(safe-area-inset-bottom,0px));width:44px;height:44px}}'+
    '.snd-btn.snd-wait::after{content:"";position:absolute;inset:-1px;border-radius:50%;border:2px solid rgba(227,182,47,.6);pointer-events:none;animation:sndPulse 1.8s ease-out infinite}@keyframes sndPulse{0%{transform:scale(1);opacity:.65}70%,100%{transform:scale(1.6);opacity:0}}'+
    '.snd-btn.snd-hide{display:none}.snd-btn.snd-app:not(.snd-fs){width:40px;height:40px;right:18px;z-index:2147483000}'+
    '@media (prefers-reduced-motion:reduce){.snd-btn.playing .snd-eq i{animation:none;height:10px;transform:none}.snd-btn.snd-wait::after{animation:none;opacity:0}}'+
    '.float-support{position:fixed}'+
    '.snd-btn.snd-fs{position:absolute;right:18px;bottom:18px;width:32px;height:32px;z-index:3;border:2px solid rgba(255,255,255,.9);background:#0B1440;box-shadow:0 4px 12px rgba(11,20,64,.45);transition:transform .2s,opacity .3s}'+
    '.snd-btn.snd-fs:hover{transform:scale(1.08)}'+
    '.float-support.fs-hassnd .fs-btn svg{width:22px;height:22px;transform:translate(7px,7px)}'+
    '.snd-btn.snd-fs .snd-eq{height:12px;gap:2.5px}.snd-btn.snd-fs .snd-eq i{width:2.5px;height:3px}'+
    '.snd-btn.snd-fs.playing .snd-eq i{height:12px}'+
    '.snd-btn.snd-fs .snd-x{width:15px}'+
    '@media (max-width:520px){.snd-btn.snd-fs{right:17px;bottom:17px;width:30px;height:30px}}';
  var st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
  var b=document.createElement('button'); b.type='button'; b.className='snd-btn'+(want&&!slow()?'':' muted'); b.setAttribute('data-no-i18n','');
  b.innerHTML='<span class="snd-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="snd-x" aria-hidden="true"></span>';
  function label(){ var l=t(on||want?'Turn sound off':'Turn sound on'); b.setAttribute('aria-label',l); b.title=l; b.setAttribute('aria-pressed',on?'true':'false'); }
  function inApp(){ var a=document.getElementById('appView'); return !!(window.__ftmAppOpen || (a && !a.hidden)); }

  var lastB='', lastR='', lastH=null;
  function place(){ var bar=document.getElementById('mCtaBar'), mm=document.querySelector('.mobile-menu.open'), hide=!!mm, app=inApp()||document.body.classList.contains('ftm-app'); b.classList.toggle('snd-app',app);
    if(hide!==lastH){ lastH=hide; b.classList.toggle('snd-hide',hide); } if(hide) return;
    var fs=document.querySelector('.float-support'), barOn=!!(bar&&bar.classList.contains('on')&&getComputedStyle(bar).display!=='none'), chat=!!(fs&&!fs.classList.contains('fs-tuck')&&getComputedStyle(fs).display!=='none');
    /* Owner 14 Dec 2026: the small sound button sits on the big red support circle, the way it was: tap the small
       one for the music, the big one for support. Being a child of the support button it follows it on every page,
       every section and every screen by itself, with no measuring, so support is always one tap away. */
    if(chat && !barOn){ if(b.parentNode!==fs){ fs.appendChild(b); } b.classList.add('snd-fs'); fs.classList.add('fs-hassnd'); if(lastB){ lastB=''; b.style.bottom=''; } if(lastR){ lastR=''; b.style.right=''; } return; }
    if(b.classList.contains('snd-fs')){ b.classList.remove('snd-fs'); if(fs) fs.classList.remove('fs-hassnd'); document.body.appendChild(b); lastB=lastR=''; b.style.bottom=''; b.style.right=''; }
    if(app){ var nb0='calc(18px + env(safe-area-inset-bottom,0px))'; if(nb0!==lastB){ lastB=nb0; b.style.bottom=nb0; } if(lastR){ lastR=''; b.style.right=''; } return; }
    var nb=barOn?'calc(26px + env(safe-area-inset-bottom,0px))':(innerWidth<=520&&!chat&&fs)?'calc(26px + env(safe-area-inset-bottom,0px))':'', nr='';
    if(innerWidth<=520&&!barOn){ var tg=chat?fs.querySelector('.fs-btn'):(!fs?document.querySelector('.fs-help'):null);
      if(tg&&getComputedStyle(tg).display!=='none'&&tg.offsetWidth){ var cs=getComputedStyle(chat?fs:tg); nr=(parseFloat(cs.right)+tg.offsetWidth+10)+'px'; nb=(parseFloat(cs.bottom)+(tg.offsetHeight-b.offsetHeight)/2)+'px'; } }
    if(nb!==lastB){ lastB=nb; b.style.bottom=nb; } if(nr!==lastR){ lastR=nr; b.style.right=nr; } }
  var el=null, fadeT=0, stopT=0;
  /* Which song plays is decided by the site (api/_lib/daymusic.js): the piece that belongs to what today is in the
     world, a piece the owner picked, a song he put up himself, or the FTM song. */
  function src(){ var m=window.FTM_MUSIC; return (m&&m.src)?m.src:('/sound/site.mp3'+V); }
  function audio(){ if(el) return el; el=new Audio(); el.loop=true; el.preload='auto'; el.setAttribute('playsinline',''); el.setAttribute('x-webkit-airplay','deny'); try{ el.volume=0; }catch(e){} el.src=src(); return el; }
  function fade(to){ clearInterval(fadeT); clearTimeout(stopT); var a=audio(), dn=to===0, step=dn?.25:.04;
    fadeT=setInterval(function(){ var v=a.volume, n=dn?Math.max(to,v-step):Math.min(to,v+step); try{ a.volume=n; }catch(e){} if(n===to||a.volume===v){ clearInterval(fadeT); if(dn) a.pause(); } },dn?40:60);
    if(dn) stopT=setTimeout(function(){ clearInterval(fadeT); try{ a.pause(); }catch(e){} },200); }
  function session(){ try{ if(navigator.audioSession && navigator.audioSession.type!=='playback') navigator.audioSession.type='playback'; }catch(e){} }
  function show(ok){ on=ok; if(ok) started=true; b.classList.toggle('playing',ok); b.classList.toggle('muted',!ok&&!want); b.classList.toggle('snd-wait',!ok&&want); label(); }
  var EV=['pointerdown','mousedown','click','keydown','touchend'];
  function off(){ EV.forEach(function(k){ document.removeEventListener(k,first,true); }); }
  function start(){ session(); var a=audio(), pr=null; try{ pr=a.play(); }catch(e){}
    var ok=function(){ show(true); off(); fade(VOL.site); };
    if(pr&&pr.then) pr.then(ok).catch(function(){ show(false); }); else if(!a.paused) ok(); }
  function live(){ return !!(el && !el.paused); }
  function stop(){ show(false); fade(0); }
  function tick(){ timer=0; place(); }
  function soon(){ if(!timer) timer=setTimeout(tick,250); }
  b.addEventListener('click',function(e){ e.stopPropagation(); if(live()){ want=false; try{ localStorage.setItem('ftm_snd','off'); }catch(x){} stop(); } else { want=true; try{ localStorage.removeItem('ftm_snd'); }catch(x){} start(); } });
  // Only a real tap counts. A social visitor (?start=ig/tt/...) has the sign-up window opened for them by
  // script, and that synthetic click used to look like their first tap: the 626 KB song was downloaded on
  // the slowest part of the visit and the browser then blocked it anyway, so nobody heard it (9 Dec 2026).
  function first(e){ if(e && e.isTrusted===false) return; if(e && e.target && e.target.closest && e.target.closest('.snd-btn')) return; if(!want || slow()) return; if(live()){ off(); return; } start(); }
  EV.forEach(function(k){ document.addEventListener(k,first,true); });
  addEventListener('scroll',soon,{passive:true}); addEventListener('resize',soon);
  document.addEventListener('visibilitychange',function(){ if(!on||!el) return; if(document.hidden) el.pause(); else { var pr=el.play(); if(pr&&pr.catch) pr.catch(function(){}); } });
  setInterval(function(){ place(); if(askedPage) ask(); },1500);
  function allowed(cb){ try{ if(navigator.getAutoplayPolicy){ cb(navigator.getAutoplayPolicy('mediaelement')==='allowed'); return; } }catch(e){}
    var t=new Audio(), pr=null, done=function(v){ if(t){ try{ t.pause(); }catch(e){} t.removeAttribute('src'); t=null; cb(v); } }; t.preload='auto'; t.src='data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YaAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
    try{ pr=t.play(); }catch(e){ done(false); return; } if(pr&&pr.then) pr.then(function(){ done(true); },function(){ done(false); }); else done(!t.paused); setTimeout(function(){ done(false); },1500); }
  function auto(){ if(!want || slow()) return; allowed(function(y){ if(on||!want) return; if(y) start(); else show(false); }); }
  /* Which song: the site decides, per page. The home page, the client area and the other pages can each carry a
     different one on a day when several things are happening in the world, so this is asked again when the
     visitor opens or leaves the client area. */
  var askedPage='';
  function wantPage(){ return inApp()?'app':(PAGE==='home'?'home':'other'); }
  function ask(){ var w=wantPage(); if(w===askedPage) return; askedPage=w;
    (window.FTMSite?window.FTMSite(w):fetch('/api/v1/site?page='+w).then(function(r){ return r.ok?r.json():null; })).then(function(j){ if(!j||!j.music) return; window.FTM_MUSIC=j.music; reload(j.music); }).catch(function(){ askedPage=''; }); }
  function mount(){ label(); document.body.appendChild(b); place(); auto(); if(document.readyState==='complete') setTimeout(ask,0); else addEventListener('load',function(){ setTimeout(ask,0); }); }
  if(document.body) mount(); else document.addEventListener('DOMContentLoaded',mount);
  function reload(m){ if(m&&m.vol) VOL.site=Math.min(1,Math.max(.05,+m.vol||.5));
    var want2=src(); if(!el){ if(on) start(); return; }
    if(el.getAttribute('src')!==want2 && el.src.indexOf(want2)<0){ var was=!el.paused; try{ el.pause(); }catch(e){} el.src=want2; if(was){ try{ el.volume=0; }catch(e){} var pr=el.play(); if(pr&&pr.then) pr.then(function(){ fade(VOL.site); },function(){ show(false); }); } }
    else if(!el.paused) fade(VOL.site); }
  window.FTMSound={start:start, stop:stop, reload:reload, state:function(){ var p=!!el&&!el.paused; return {on:on, want:want, track:on?'site':null, page:PAGE, src:el?el.src:null, session:p, ctx:p?'running':'suspended'}; }, _ctx:function(){ return {suspend:function(){ if(el) el.pause(); return Promise.resolve(); }}; }};
})();
