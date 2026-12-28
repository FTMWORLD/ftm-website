/* One reader for the site document (api/v1/site), which carries the owner's Technicals settings:
   the words he has changed and the day's music. Two scripts want it on every page load - ftm-app.js
   reads j.words, sound.js reads j.music - and until 27 December 2026 each fetched it for itself, so
   every visitor paid for the same request twice. The answer is asked for once per page key and the
   same promise is handed to both. A failed read is not kept, so a later caller can try again. The
   key is the page ('home', 'app', 'other'), which is what makes sound.js ask again when the visitor
   opens or leaves the client area: a different key is a different question. */
window.FTMSite = (function(){
  var P = {};
  return function(page){
    var k = String(page || 'home');
    if(!P[k]) P[k] = fetch('/api/v1/site?page=' + encodeURIComponent(k))
      .then(function(r){ return r.ok ? r.json() : null; })
      .catch(function(){ delete P[k]; return null; });
    return P[k];
  };
})();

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
  /* Where a visitor came from, remembered for 30 days. The home page stores this in its own head
     script, because its later scripts read it while the page is still parsing. The other three pages
     did not store it at all until 28 December 2026: they read the memory through this same function
     but never wrote to it, so anybody whose FIRST page was the trust engine, the terms or the privacy
     page was remembered as nobody. That is not a rare path - performance.html carries 49 hreflang
     links and 49 sitemap entries, so Google sends people straight to it, and it is the page our posts
     send people to for proof. Every one of them reached the sign-up with no source, and the staff
     console counted them as "direct", which is the one figure the owner steers the whole of social
     media by. The guard is window.FTM_START: the home page sets it in the head, before this deferred
     file runs, so there it writes nothing and the home page's own rules - among them the a/b split
     that ads need - are untouched. Ads land on the home page, so that split stays where it is rather
     than being written out a second time here. */
  function keep(st){ try{ localStorage.setItem('ftm_src',JSON.stringify({s:st,t:Date.now()})); }catch(e){} }
  function src(){ try{ var q=new URLSearchParams(location.search).get('start');
    if(q){ var st=String(q).toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,20);
      if(st){ if(!window.FTM_START){ window.FTM_START=st; keep(st); } return window.FTM_START; } }
    var v=JSON.parse(localStorage.getItem('ftm_src')||'null'); if(v&&v.s&&Date.now()-v.t<30*864e5) return v.s; }catch(e){} return ''; }
  try{ src(); }catch(e){}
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
  var cache={},same={};
  /* One formatter per language and per number of decimals. A language that writes a four-digit
     figure exactly as English does needs nothing done to it, so it is remembered as "same" and
     every call for it returns the text untouched. */
  function fmt(lang,dec){
    if(same[lang]) return null;
    var key=lang+'|'+dec;
    if(cache[key]!==undefined) return cache[key];
    var f=null;
    try{
      if(same[lang]===undefined){
        same[lang]=(new Intl.NumberFormat(lang,{numberingSystem:'latn'}).format(1999)==='1,999');
        if(same[lang]) return null;
      }
      f=new Intl.NumberFormat(lang,{numberingSystem:'latn',minimumFractionDigits:dec,maximumFractionDigits:dec});
    }catch(e){ f=null; same[lang]=true; }
    return (cache[key]=f);
  }
  function lang(){
    var l=document.documentElement.getAttribute('lang')||'en';
    return l.toLowerCase();
  }
  /* A figure that carries a thousands comma is ALWAYS rewritten: "1,999" read as a decimal is the
     thousandfold error. A figure with only a decimal point is rewritten only where it is plainly one
     of our own figures - it carries a sign, a currency mark or a per cent sign - so that a version
     number, a ratio or a date is never touched. Pass only ENGLISH-sourced text: a sentence already
     translated is written in that language's own punctuation and must be left alone. */
  var RE=/([+\-\u2212\u2013$\u20AC\u00A3]?)(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d+)(\s?%?)/g;
  function group(text,l){
    if(text===null||text===undefined) return text;
    var s=String(text);
    if(!/\d/.test(s)) return s;
    var lg=l||lang();
    if(lg==='en'||lg.indexOf('en-')===0) return s;
    return s.replace(RE,function(m,pre,num,suf){
      var grouped=num.indexOf(',')>-1;
      if(!grouped&&!pre&&suf.indexOf('%')<0) return m;
      var n=+num.replace(/,/g,'');
      if(!isFinite(n)) return m;
      var cut=num.split('.')[1],f=fmt(lg,cut?cut.length:0);
      if(!f) return m;
      return pre+f.format(n)+suf;
    });
  }
  window.FTMNUM={ group:group, lang:lang };
  /* ftm-app.js is a blocking script and this file is deferred, so the home page is usually
     translated before this rule exists. Tell the translator the rule has arrived; it walks only
     the text it has not already settled, so this costs one pass and never runs for English. */
  try{ if(window.I18NE&&window.I18NE.refresh) window.I18NE.refresh(); }catch(e){}
})();
