(function(){
  var S=document.currentScript, PAGE=(S&&S.getAttribute('data-page'))||'home', V='?v=3';
  var VOL={site:.5}, ctx=null, master=null, buf={}, cur=null, on=false, want=true, started=false, timer=0;
  try{ want=localStorage.getItem('ftm_snd')!=='off'; }catch(e){}
  function slow(){ var c=navigator.connection||navigator.mozConnection||navigator.webkitConnection; return !!(c && (c.saveData || /(^|-)2g$|^3g$/.test(c.effectiveType||''))); }
  function t(x){ try{ return (window.I18NE&&I18NE.t)?I18NE.t(x):x; }catch(e){ return x; } }
  var css='.snd-btn{position:fixed;right:25px;bottom:calc(88px + env(safe-area-inset-bottom,0px));z-index:89;width:46px;height:46px;border-radius:50%;border:1px solid rgba(227,182,47,.45);background:rgba(11,20,64,.72);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#E3B62F;display:grid;place-items:center;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.28);transition:bottom .35s cubic-bezier(.2,.8,.2,1),transform .2s,opacity .3s;padding:0}'+
    '.snd-btn:hover{transform:scale(1.06)}.snd-btn:focus-visible{outline:2px solid #E3B62F;outline-offset:3px}'+
    '.snd-btn .snd-eq{display:flex;align-items:flex-end;gap:3px;height:16px}.snd-btn .snd-eq i{display:block;width:3px;height:4px;border-radius:2px;background:currentColor;transition:height .3s}'+
    '.snd-btn.playing .snd-eq i{animation:sndEq 1s ease-in-out infinite}.snd-btn.playing .snd-eq i:nth-child(2){animation-delay:-.35s}.snd-btn.playing .snd-eq i:nth-child(3){animation-delay:-.7s}.snd-btn.playing .snd-eq i:nth-child(4){animation-delay:-.2s}'+
    '.snd-btn .snd-x{position:absolute;width:22px;height:2px;background:currentColor;transform:rotate(-45deg);border-radius:2px;opacity:0;transition:opacity .2s}.snd-btn.muted .snd-x{opacity:.9}.snd-btn.muted{color:rgba(227,182,47,.75)}'+
    '@keyframes sndEq{0%,100%{height:4px}50%{height:16px}}'+
    '@media (max-width:520px){.snd-btn{right:20px;bottom:calc(80px + env(safe-area-inset-bottom,0px));width:44px;height:44px}}'+
    '.snd-btn.snd-hide{display:none}.snd-btn.snd-app{width:40px;height:40px;right:18px;z-index:2147483000}'+
    '@media (prefers-reduced-motion:reduce){.snd-btn.playing .snd-eq i{animation:none;height:10px}}';
  var st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
  var b=document.createElement('button'); b.type='button'; b.className='snd-btn'+(want&&!slow()?'':' muted'); b.setAttribute('data-no-i18n','');
  b.innerHTML='<span class="snd-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="snd-x" aria-hidden="true"></span>';
  function label(){ var l=t(on||want?'Turn sound off':'Turn sound on'); b.setAttribute('aria-label',l); b.title=l; b.setAttribute('aria-pressed',on?'true':'false'); }
  function inApp(){ var a=document.getElementById('appView'); return !!(window.__ftmAppOpen || (a && !a.hidden)); }
  function load(name){
    if(buf[name]) return buf[name];
    buf[name]=fetch('/sound/'+name+'.mp3'+V).then(function(r){ return r.arrayBuffer(); }).then(function(a){ return new Promise(function(res,rej){ ctx.decodeAudioData(a,res,rej); }); })
      .then(function(ab){ var d=ab.getChannelData(0), n=d.length, s=0, e=n-1; while(s<n&&Math.abs(d[s])<1e-4) s++; while(e>s&&Math.abs(d[e])<1e-4) e--; return {ab:ab, a:s/ab.sampleRate, z:(e+1)/ab.sampleRate}; });
    return buf[name];
  }
  function play(name){
    if(!ctx || (cur&&cur.name===name)) return;
    var old=cur, me={name:name}; cur=me;
    if(old){ try{ old.g.gain.cancelScheduledValues(ctx.currentTime); old.g.gain.setTargetAtTime(0,ctx.currentTime,.5); var os=old.src; setTimeout(function(){ try{ os.stop(); }catch(e){} },3000); }catch(e){} }
    load(name).then(function(x){ if(cur!==me) return; var src=ctx.createBufferSource(), g=ctx.createGain(); src.buffer=x.ab; src.loop=true; src.loopStart=x.a; src.loopEnd=x.z;
      g.gain.value=0; src.connect(g); g.connect(master); src.start(0,x.a); g.gain.setTargetAtTime(VOL[name]||.3,ctx.currentTime,.7); me.src=src; me.g=g; }).catch(function(){});
  }
  function zone(){ return 'site'; }

  var lastB='', lastH=null;
  function place(){ var bar=document.getElementById('mCtaBar'), mm=document.querySelector('.mobile-menu.open'), hide=!!mm, app=inApp()||document.body.classList.contains('ftm-app'); b.classList.toggle('snd-app',app);
    if(hide!==lastH){ lastH=hide; b.classList.toggle('snd-hide',hide); } if(hide) return;
    if(app){ var nb0='calc(18px + env(safe-area-inset-bottom,0px))'; if(nb0!==lastB){ lastB=nb0; b.style.bottom=nb0; } return; }
    var fs=document.querySelector('.float-support'), barOn=!!(bar&&bar.classList.contains('on')&&getComputedStyle(bar).display!=='none'), chat=!!(fs&&!fs.classList.contains('fs-tuck')&&getComputedStyle(fs).display!=='none');
    var nb=barOn?'calc(26px + env(safe-area-inset-bottom,0px))':(innerWidth<=520&&!chat&&fs)?'calc(26px + env(safe-area-inset-bottom,0px))':(innerWidth<=520&&document.querySelector('.fs-help'))?'calc(150px + env(safe-area-inset-bottom,0px))':'';
    if(nb!==lastB){ lastB=nb; b.style.bottom=nb; } }
  function tick(){ timer=0; place(); if(!on) return; if(document.hidden){ master.gain.setTargetAtTime(0,ctx.currentTime,.3); return; } master.gain.setTargetAtTime(1,ctx.currentTime,.4); play(zone()); }
  function soon(){ if(!timer) timer=setTimeout(tick,250); }
  var keep=null;
  function unmute(){ try{ if(navigator.audioSession && navigator.audioSession.type!=='playback') navigator.audioSession.type='playback'; }catch(e){}
    try{ if(!keep){ keep=document.createElement('audio'); keep.src='data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA=='; keep.loop=true; keep.setAttribute('playsinline',''); keep.setAttribute('x-webkit-airplay','deny'); keep.preload='auto'; keep.volume=0.01; }
      var pr=keep.play(); if(pr&&pr.catch) pr.catch(function(){}); }catch(e){} }
  function start(){
    if(on) return; var AC=window.AudioContext||window.webkitAudioContext; if(!AC) return; unmute();
    if(!ctx){ try{ ctx=new AC(); }catch(e){ return; } master=ctx.createGain(); master.gain.value=1; master.connect(ctx.destination); }
    if(ctx.state==='suspended' && ctx.resume) ctx.resume();
    on=true; started=true; b.classList.add('playing'); b.classList.remove('muted'); label(); tick();
  }
  function stop(){ on=false; try{ if(keep) keep.pause(); }catch(e){} b.classList.remove('playing'); b.classList.add('muted'); label(); if(cur&&ctx){ var c=cur; cur=null; try{ c.g.gain.setTargetAtTime(0,ctx.currentTime,.25); setTimeout(function(){ try{ c.src.stop(); }catch(e){} },1500); }catch(e){} } }
  b.addEventListener('click',function(e){ e.stopPropagation(); if(on&&ctx&&ctx.state!=='running'){ want=true; unmute(); try{ ctx.resume().then(function(){ soon(); }).catch(function(){}); }catch(x){} return; } if(on){ want=false; try{ localStorage.setItem('ftm_snd','off'); }catch(x){} stop(); } else { want=true; try{ localStorage.removeItem('ftm_snd'); }catch(x){} start(); } });
  function first(e){ if(e && e.target && e.target.closest && e.target.closest('.snd-btn')) return; ['pointerdown','mousedown','click','keydown','touchend'].forEach(function(k){ document.removeEventListener(k,first,true); }); if(on){ unmute(); if(ctx&&ctx.state==='suspended'&&ctx.resume) ctx.resume(); } else if(want && !started && !slow()) start(); }
  ['pointerdown','mousedown','click','keydown','touchend'].forEach(function(k){ document.addEventListener(k,first,true); });
  addEventListener('scroll',soon,{passive:true}); addEventListener('resize',soon); document.addEventListener('visibilitychange',function(){ if(!on) return; if(document.hidden){ master.gain.setTargetAtTime(0,ctx.currentTime,.2); } else { if(ctx.state==='suspended'&&ctx.resume) ctx.resume(); soon(); } });
  setInterval(function(){ if(on) tick(); else place(); },1500);
  function auto(){ if(!want || started || slow()) return; var AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
    try{ if(!ctx){ ctx=new AC(); master=ctx.createGain(); master.gain.value=1; master.connect(ctx.destination); } }catch(e){ return; }
    var go=function(){ if(ctx.state==='running' && !started && want) start(); };
    go(); if(!started && ctx.resume){ try{ ctx.resume().then(go).catch(function(){}); }catch(e){} } }
  function mount(){ label(); document.body.appendChild(b); place(); auto(); }
  if(document.body) mount(); else document.addEventListener('DOMContentLoaded',mount);
  window.FTMSound={start:start, stop:stop, state:function(){ return {on:on, want:want, track:cur&&cur.name, page:PAGE, session:!!(keep&&!keep.paused), ctx:ctx&&ctx.state}; }, _ctx:function(){ return ctx; }};
})();
