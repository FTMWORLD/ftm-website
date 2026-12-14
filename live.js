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
