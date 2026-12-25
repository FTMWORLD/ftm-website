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

/* One rule for how a figure is grouped, used everywhere a number reaches a reader in their own
   language. English writes a thousand as "1,999"; German, Dutch, Turkish, Indonesian and others read
   that comma as a DECIMAL point, so "1,999€" is read as one euro ninety-nine and "+132,410%" as
   132.41%. Found on 25 December 2026 on the checkout panel and on the trust engine's headline.
   The grouping is not ours to invent: Intl gives each language what CLDR says, and that also settles
   the languages that group a four-digit number with nothing at all (Spanish, Italian, Polish,
   Hungarian) and those that use a narrow no-break space (French, Czech, Russian, Swedish, Ukrainian).
   Latin digits always: FTM writes its figures in one alphabet, so a page never mixes two.
   Only the separators change. The number itself is never touched. */
(function(){
  var cache={};
  function fmt(lang){
    if(cache[lang]!==undefined) return cache[lang];
    var f=null;
    try{ f=new Intl.NumberFormat(lang,{numberingSystem:'latn'}); if(f.format(1999)==='1,999') f=null; }catch(e){ f=null; }
    return (cache[lang]=f);
  }
  function lang(){
    var l=document.documentElement.getAttribute('lang')||'en';
    return l.toLowerCase();
  }
  function group(text,l){
    if(text===null||text===undefined) return text;
    var s=String(text);
    if(s.indexOf(',')<0) return s;
    var f=fmt(l||lang());
    if(!f) return s;
    return s.replace(/\d{1,3}(?:,\d{3})+/g,function(m){
      var n=+m.replace(/,/g,'');
      return (n||n===0)?f.format(n):m;
    });
  }
  window.FTMNUM={ group:group, lang:lang };
})();
