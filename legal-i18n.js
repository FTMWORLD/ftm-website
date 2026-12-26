(function(){
  /* One engine for every page that is plain HTML: the legal pages and the trust engine.
     The script tag says which dictionary folder to read and where to put the language picker,
     so there is never a second copy of this logic. */
  var ME=document.currentScript||(function(){ var a=document.querySelectorAll('script[src*="legal-i18n"]'); return a[a.length-1]; })();
  var DIR=(ME&&ME.getAttribute('data-dir'))||'legal';
  var HOST=(ME&&ME.getAttribute('data-host'))||'.top-inner';
  var NOTE_AT=ME&&ME.hasAttribute('data-note')?ME.getAttribute('data-note'):'.crumb';
  var BASE=!!(ME&&ME.hasAttribute('data-base'));
  var RTL={ar:1,he:1,fa:1,ur:1};
  var ALIAS={'tl':'fil','zh-hant':'zh-tw','zh-hk':'zh-tw','zh-mo':'zh-tw','zh-tw':'zh-tw','zh-hans':'zh','zh-cn':'zh','zh-sg':'zh','iw':'he','in':'id','pa-guru':'pa'};
  var ATTRS=['placeholder','aria-label','title','alt'];
  var SKIP={SCRIPT:1,STYLE:1,NOSCRIPT:1,TEXTAREA:1,CODE:1,PRE:1};
  var INLINE={A:1,B:1,I:1,EM:1,STRONG:1,SPAN:1,BR:1,SMALL:1,U:1};
  var NOTE='This is a translation for your convenience. If it differs from the English version, the English version applies.';
  var READ_EN='Read in English';
  var LABEL='Language';
  var dict={}, langs={"en": "English", "ar": "العربية", "fr": "Français", "es": "Español", "pt": "Português", "ru": "Русский", "it": "Italiano", "vi": "Tiếng Việt", "de": "Deutsch", "bn": "বাংলা", "sw": "Kiswahili", "ko": "한국어", "pl": "Polski", "si": "සිංහල", "zh": "简体中文", "zh-tw": "繁體中文", "mn": "Монгол", "ta": "தமிழ்", "hi": "हिन्दी", "id": "Bahasa Indonesia", "ur": "اردو", "ja": "日本語", "tr": "Türkçe", "nl": "Nederlands", "uk": "Українська", "ro": "Română", "th": "ไทย", "he": "עברית", "el": "Ελληνικά", "cs": "Čeština", "sv": "Svenska", "hu": "Magyar", "ms": "Bahasa Melayu", "fil": "Filipino", "fa": "فارسی", "mr": "मराठी", "te": "తెలుగు", "gu": "ગુજરાતી", "kn": "ಕನ್ನಡ", "ml": "മലയാളം", "pa": "ਪੰਜਾਬੀ", "ne": "नेपाली", "my": "မြန်မာဘာသာ", "km": "ខ្មែរ", "uz": "Oʻzbekcha", "ha": "Hausa", "yo": "Yorùbá", "ig": "Igbo", "am": "አማርኛ", "zu": "isiZulu"}, cur='en', origTitle=document.title, done=[];
  function norm(t){ return String(t).replace(/⁠/g,'').replace(/‑/g,'-').replace(/(\u00a9\s*)(?:19|20)\d\d/g,'$1{year}').replace(/\s+/g,' ').trim(); }
  var pats=null;
  // A "{}" key is a sentence with a figure dropped into it. The slot has to accept anything, because a
  // figure can be "+132,410%", "25 Nov 2021" or "6.9 years" - but that makes a short key such as
  // "{} to {}" a wildcard that matches almost any sentence. Found on 25 December 2026 on the French
  // trust engine: "$10,000 grew to $13,250,959, about 183% a year" was being shown as "grew a",
  // because "{} to {}" was registered before "{} grew to {}, about {} a year" and the first match won.
  // The correct French sentence was sitting in the dictionary and lost to a two-word pattern.
  // Two rules settle it, and neither needs a list of exceptions:
  //   1. the key with the most literal text wins, so a precise sentence always beats a vague one;
  //   2. a slot holds a value - a figure, a date, a name - never a clause, so a match is refused when
  //      a slot runs past four words. That is what separates "25 Dec 2026" from half a sentence.
  var SLOT_WORDS=4;
  function buildPats(){
    pats=[];
    Object.keys(dict).forEach(function(k){
      if(k.indexOf('{}')<0) return;
      var raw=k.split('{}'), lit=0;
      for(var j=0;j<raw.length;j++) lit+=raw[j].length;
      var parts=raw.map(function(x){ return x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); });
      pats.push({ re:new RegExp('^'+parts.join('(.+?)')+'$'), out:dict[k], lit:lit });
    });
    pats.sort(function(a,b){ return b.lit-a.lit; });
  }
  function slotsFit(m){
    for(var i=1;i<m.length;i++){
      var v=m[i]; if(!v) continue;
      if(v.replace(/\s+/g,' ').trim().split(' ').length>SLOT_WORDS) return false;
    }
    return true;
  }
  // A figure dropped into a translated sentence still carries English grouping: "+132,410%" reads as
  // 132.41% to a German or French visitor, which is our headline claim off by a thousand. The grouping
  // is settled in one place for the whole site, FTMNUM in live.js.
  /* In Arabic, Hebrew, Farsi and Urdu the sentence runs right to left, and the bidirectional algorithm
     reads a leading "+" or "-" as a neutral character: it drifts to the far side of the words and leaves
     the digits behind, so "-8 to -6" is read as "8 to 6" and a loss bucket on the trust engine becomes a
     gain. A figure is one thing, so it is wrapped in an isolate (U+2066 ... U+2069), which keeps its sign,
     digits and per-cent sign together whichever way the words around it run. */
  function grp(v){
    var t=v;
    if(window.FTMNUM&&cur!=='en'){ try{ t=window.FTMNUM.group(v,cur); }catch(e){ t=v; } }
    return RTL[cur]?'\u2066'+t+'\u2069':t;
  }
  function fill(out,m){
    var i=1;
    return String(out).replace(/\{\}/g,function(){ var v=m[i++]; return v===undefined?'':grp(v); });
  }
  function tr(k){
    var n=norm(k);
    if(dict[n]!==undefined) return dict[n];
    if(!pats) buildPats();
    for(var i=0;i<pats.length;i++){
      var m=n.match(pats[i].re);
      if(m&&slotsFit(m)) return fill(pats[i].out,m);
    }
    return null;
  }
  function skipEl(el){ return !el||SKIP[el.nodeName]||(el.closest&&el.closest('svg,[data-no-i18n]')); }
  function isBlock(el){
    if(!el.children.length||SKIP[el.nodeName]||el.nodeName==='A'||el.nodeName==='BUTTON') return false;
    if(el.querySelector('[id],[class*="js-"],button,input,select,textarea,svg,img')) return false;
    var all=el.getElementsByTagName('*');
    for(var i=0;i<all.length;i++){ if(!INLINE[all[i].nodeName]) return false; }
    for(var c=el.firstChild;c;c=c.nextSibling){ if(c.nodeType===3&&/\S/.test(c.nodeValue)) return true; }
    return false;
  }
  function remember(fn){ done.push(fn); }
  var wroteText=new WeakMap(), wroteAttr=new WeakMap(), wroteHtml=new WeakMap();
  function trAttr(el,a){
    if(skipEl(el)||!el.hasAttribute||!el.hasAttribute(a)) return;
    var en=el.getAttribute(a), m=wroteAttr.get(el);
    if(m&&m[a]===en) return;
    var t=tr(en); if(!t) return;
    el.setAttribute(a,t); if(!m){ m={}; wroteAttr.set(el,m); } m[a]=t;
    remember(function(){ el.setAttribute(a,en); });
  }
  /* A chart label is text too. skipEl() skips everything inside an <svg>, because SVG text does not
     wrap: a longer translation runs off the chart instead of flowing onto a second line. That left all
     108 chart labels on the trust engine - "Share of weeks", "Winning week +7.30%", the hold-time
     buckets, the profile names on the axis - in English for 49 of our 50 languages, on the page whose
     charts are the argument. Found 25 December 2026.
     They are translated here and then made to fit: a label is shrunk until it takes no more width than
     the English took, so it can never reach further across the chart than it does today. Below 0.72 of
     the original size it would stop being readable, so there the English is kept. A chart that still
     reads beats a translation nobody can see. */
  var FIT_FLOOR=0.72;
  var svgOrig=new WeakMap(), svgTooLong=new WeakMap();
  // Returns true when the label is settled and need not be looked at again.
  function fitSvgText(el,enText,trText){
    var base=svgOrig.get(el);
    if(base===undefined){ base=parseFloat(getComputedStyle(el).fontSize)||0; svgOrig.set(el,base); }
    var w0=0; try{ w0=el.getComputedTextLength(); }catch(e){ w0=0; }
    el.style.fontSize='';
    el.textContent=trText;
    // A chart that is not on screen yet measures 0. Translate it anyway and leave it unsettled: the
    // section is drawn when the visitor opens it, the observer comes back, and it is fitted then.
    if(!w0) return false;
    var w1=0; try{ w1=el.getComputedTextLength(); }catch(e){ w1=0; }
    if(!w1||w1<=w0) return true;               // no wider than the English: nothing to do
    var k=w0/w1;
    if(k<FIT_FLOOR){ el.textContent=enText; svgTooLong.set(el,trText); return true; }
    if(base) el.style.fontSize=(base*k).toFixed(2)+'px';
    return true;
  }
  function translateSvg(root){
    var texts=root.querySelectorAll?root.querySelectorAll('svg text'):[];
    [].slice.call(texts).forEach(function(el){
      if(el.closest('[data-no-i18n]')) return;
      if(el.getElementsByTagName('*').length) return;   // only a plain label, never a composed one
      var en=(el.textContent||'');
      if(!/\S/.test(en)) return;
      if(wroteText.get(el)===en) return;
      if(svgTooLong.get(el)!==undefined) return;        // already measured as too long to fit
      var t=tr(en); if(!t||t===en) return;
      var settled=fitSvgText(el,en,t);
      // Mark what the fit rule actually wrote. A chart also carries labels we never translate (the
      // year on an axis, a market code), and those are laid out by the page itself: holding this
      // rule responsible for them would be measuring somebody else's work.
      if(el.textContent!==en) el.setAttribute('data-i18n-fit','');
      remember(function(){ el.style.fontSize=''; el.textContent=en; el.removeAttribute('data-i18n-fit'); });
      if(settled) wroteText.set(el,el.textContent);
    });
  }
  function translateTree(root){
    var els=[root].concat([].slice.call(root.getElementsByTagName('*'))), handled=[];
    els.forEach(function(el){
      if(skipEl(el)) return;
      for(var h=0;h<handled.length;h++){ if(handled[h].contains(el)) return; }
      ATTRS.forEach(function(a){ trAttr(el,a); });
      if(isBlock(el)){
        var en=el.innerHTML;
        if(wroteHtml.get(el)===en){ handled.push(el); return; }
        var t=tr(en);
        if(t){ el.innerHTML=t; wroteHtml.set(el,t); handled.push(el); remember(function(){ el.innerHTML=en; }); }
      }
    });
    var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null), n, list=[];
    while((n=w.nextNode())) list.push(n);
    list.forEach(function(tn){
      if(handled.some(function(h){ return h.contains(tn); })) return;
      trText(tn);
    });
    translateSvg(root);
  }
  function trText(tn){
    if(skipEl(tn.parentNode)||!/\S/.test(tn.nodeValue)) return;
    var en=tn.nodeValue;
    if(wroteText.get(tn)===en) return;
    var t=tr(en);
    // A figure standing on its own - "+132,410%", "$994,609" - carries no words, so it has no
    // translation key and used to be left exactly as English wrote it. To a German or French reader
    // that comma is a decimal point. There is nothing to translate here, only to group correctly.
    if(!t) t=grp(en)!==en?grp(en):null;
    if(!t) return;
    var put=en.match(/^\s*/)[0]+t+en.match(/\s*$/)[0];
    tn.nodeValue=put; wroteText.set(tn,put);
    remember(function(){ tn.nodeValue=en; });
  }

  /* The page keeps writing after the language is chosen: every drop-down on the trust engine redraws its
     section, and a section drawn after the one-off pass came back in English and stayed there. So the
     translation follows the page instead of happening once. */
  var observer=null, queued=[], timer=0;
  function flush(){
    timer=0; var ms=queued; queued=[];
    if(cur==='en') return;
    var roots=[];
    var svgRoots=[];
    function noteSvg(n){
      var el=n.nodeType===1?n:n.parentElement, g=el&&el.closest&&el.closest('svg');
      if(g&&g.parentNode&&svgRoots.indexOf(g.parentNode)<0) svgRoots.push(g.parentNode);
    }
    ms.forEach(function(m){
      if(m.type==='characterData'){ noteSvg(m.target); trText(m.target); return; }
      if(m.type==='attributes'){ trAttr(m.target,m.attributeName); return; }
      for(var i=0;i<m.addedNodes.length;i++){
        var n=m.addedNodes[i];
        if(n.nodeType===1) roots.push(n); else if(n.nodeType===3){ noteSvg(n); trText(n); }
      }
    });
    /* A chart is drawn by script long after the first pass, and every drop-down redraws it. skipEl()
       keeps the ordinary walk out of an <svg>, so those roots used to be thrown away here and the
       chart's labels stayed English however many times the page redrew them. The labels are text a
       visitor reads, so an svg root is sent to translateSvg instead of being dropped. */
    roots.forEach(function(r){
      if(!r.isConnected) return;
      if(skipEl(r)){ noteSvg(r); return; }
      translateTree(r);
    });
    svgRoots.forEach(function(r){ if(r.isConnected) translateSvg(r); });
  }
  function watch(){
    if(observer||cur==='en'||!document.body) return;
    observer=new MutationObserver(function(ms){ queued=queued.concat(ms); if(!timer) timer=setTimeout(flush,0); });
    observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTRS});
  }
  function unwatch(){
    if(observer){ observer.disconnect(); observer=null; }
    queued=[]; if(timer){ clearTimeout(timer); timer=0; }
  }
  /* The head is what a search engine reads. Its description and share text follow the same dictionary,
     so a translated page is also a translated result in 49 search engines. */
  var HEAD=['meta[name="description"]','meta[property="og:description"]','meta[name="twitter:description"]','meta[property="og:title"]','meta[name="twitter:title"]'];
  var headEn=HEAD.map(function(q){ var e=document.querySelector(q); return e?e.getAttribute('content'):null; });
  function headApply(){
    HEAD.forEach(function(q,i){ var e=document.querySelector(q), en=headEn[i];
      if(e&&en) e.setAttribute('content',tr(en)||en); });
  }
  function restore(){ unwatch(); while(done.length) done.pop()(); document.title=origTitle; var b=document.getElementById('lgNote'); if(b) b.remove(); }
  function note(){
    if(!NOTE_AT) return;
    var c=document.querySelector(NOTE_AT); if(!c) return;
    var d=document.createElement('p'); d.id='lgNote'; d.className='lg-note';
    d.appendChild(document.createTextNode((dict[NOTE]||NOTE)+' '));
    var a=document.createElement('a'); a.href='?lang=en'; a.textContent=dict[READ_EN]||READ_EN;
    a.addEventListener('click',function(e){ e.preventDefault(); choose('en'); });
    d.appendChild(a); c.parentNode.insertBefore(d,c.nextSibling);
  }
  /* A pass is finished when the dictionary has been fetched AND written into the page. Until then the
     mark is off, so anything waiting on the page - a test, a later script - waits on the thing itself
     rather than on a number of milliseconds that is right on an idle machine and wrong on a busy one.
     The mark sits on <html>; the observer watches <body>, so setting it starts no second pass. */
  function ready(code){
    try{ if(code) document.documentElement.setAttribute('data-i18n-ready',code);
         else document.documentElement.removeAttribute('data-i18n-ready'); }catch(e){}
  }
  function apply(code){
    restore(); cur=code; ready(null);
    document.documentElement.lang=code; document.documentElement.dir=RTL[code]?'rtl':'ltr';
    var sel=document.getElementById('lgSel'); if(sel){ sel.value=code; }
    if(code==='en'){ dict={}; pats=null; headApply(); ready('en'); return Promise.resolve(); }
    var urls=BASE?['/i18n/'+code+'.json','/i18n/'+DIR+'/'+code+'.json']:['/i18n/'+DIR+'/'+code+'.json'];
    return Promise.all(urls.map(function(u){
      return fetch(u).then(function(r){ return r.ok?r.json():{}; }).catch(function(){ return {}; });
    })).then(function(ds){
      if(cur!==code) return;
      dict={}; pats=null; ds.forEach(function(d){ Object.keys(d).forEach(function(k){ dict[norm(k)]=d[k]; }); });
      translateTree(document.body); headApply(); watch();
      var t=tr(origTitle); if(t) document.title=t;
      if(sel) sel.setAttribute('aria-label',dict[LABEL]||LABEL);
      note(); ready(code);
    });
  }
  function choose(code){
    try{ localStorage.setItem('ftm-lang',code); localStorage.setItem('ftm-lang-manual','1'); }catch(e){}
    try{ var u=new URL(location.href); u.searchParams.delete('lang'); history.replaceState(null,'',u.pathname+u.search+u.hash); }catch(e){}
    apply(code);
  }
  function detect(){
    var list=(navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||'en']).map(function(x){ return String(x).toLowerCase(); });
    for(var i=0;i<list.length;i++){
      var tag=list[i], p=tag.split('-'), ks=[tag,p.slice(0,2).join('-'),p[0]];
      for(var j=0;j<ks.length;j++){ var c=ALIAS[ks[j]]||ks[j]; if(langs[c]) return c; }
    }
    return 'en';
  }
  function picker(){
    var host=document.querySelector(HOST); if(!host||document.getElementById('lgSel')) return;
    var s=document.createElement('select'); s.id='lgSel'; s.className='lg-sel'; s.setAttribute('aria-label',LABEL); s.setAttribute('data-no-i18n','');
    Object.keys(langs).forEach(function(c){ var o=document.createElement('option'); o.value=c; o.textContent=langs[c]; s.appendChild(o); });
    s.addEventListener('change',function(){ choose(s.value); });
    var back=host.querySelector('.back'); host.insertBefore(s,back||null);
  }
  /* A downloaded file is not the page. Its words never pass the observer that translates what a
     visitor can see, so a script that writes one asks the dictionary here instead of carrying a
     second copy of it. English returns the English, so a caller never has to know the language. */
  window.FTMI18N = {
    t: function(s){ try{ return (cur && cur !== 'en' ? tr(s) : null) || s; }catch(e){ return s; } },
    lang: function(){ return cur || 'en'; }
  };
  function start(){
    picker();
    var code='en';
    try{ code=localStorage.getItem('ftm-lang-manual')==='1'?(localStorage.getItem('ftm-lang')||'en'):detect(); }catch(e){ code=detect(); }
    try{ var q=new URLSearchParams(location.search).get('lang'); if(q&&langs[q]){ code=q; try{ localStorage.setItem('ftm-lang',q); localStorage.setItem('ftm-lang-manual','1'); }catch(e){} } }catch(e){}
    apply(langs[code]?code:'en');
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
