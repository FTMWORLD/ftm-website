(function(){
  var Y=String(new Date().getFullYear()), SPOTS='footer,.risk,[data-now]';
  function fill(){ var l=document.querySelectorAll('[data-now="year"]'), i;
    for(i=0;i<l.length;i++){ if(l[i].textContent!==Y) l[i].textContent=Y; } }
  function years(root){ if(!root||!document.createTreeWalker) return;
    var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null), n, v, out;
    while((n=w.nextNode())){ v=n.nodeValue; if(v.indexOf('©')<0) continue;
      out=v.replace(/(©\s*)((?:19|20)\d\d)/g,function(m,a,y){ return y===Y?m:a+Y; });
      if(out!==v) n.nodeValue=out; } }
  function run(){ fill(); var l=document.querySelectorAll(SPOTS), i; for(i=0;i<l.length;i++) years(l[i]); }
  function start(){ run();
    if(!window.MutationObserver) return;
    var t=null, mo=new MutationObserver(function(){ clearTimeout(t); t=setTimeout(run,80); });
    var l=document.querySelectorAll(SPOTS), i;
    for(i=0;i<l.length;i++) mo.observe(l[i],{childList:true,subtree:true,characterData:true}); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
(function(){
  var sent=false, t0=Date.now(), nth=1;
  try{ nth=Math.min(200,(parseInt(sessionStorage.getItem('ftm_pages'),10)||0)+1); sessionStorage.setItem('ftm_pages',String(nth)); }catch(e){}
  function src(){ try{ var q=new URLSearchParams(location.search).get('start'); if(q) return q;
    var v=JSON.parse(localStorage.getItem('ftm_src')||'null'); if(v&&v.s&&Date.now()-v.t<30*864e5) return v.s; }catch(e){} return ''; }
  function send(){
    if(sent) return; sent=true;
    var d={p:location.pathname,r:document.referrer||'',s:src(),l:(navigator.language||''),n:nth,t:Math.round((Date.now()-t0)/1000)};
    try{ d.m=!!localStorage.getItem('ftm_app_seen'); }catch(e){}
    try{ var s=JSON.stringify(d);
      if(navigator.sendBeacon&&navigator.sendBeacon('/api/v1/track',new Blob([s],{type:'application/json'}))) return;
      fetch('/api/v1/track',{method:'POST',body:s,headers:{'Content-Type':'application/json'},keepalive:true}).catch(function(){});
    }catch(e){} }
  addEventListener('pagehide',send);
  document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='hidden') send(); });
  setTimeout(send,90000);
})();
