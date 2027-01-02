  window.FTM = window.FTM || {};
  window.FTM.nfmt = (function(){ var C={}; return function(loc,dp){
    var k=loc+'|'+(dp===undefined?'':dp), f=C[k];
    if(f===undefined){
      var o = dp===undefined ? null : {minimumFractionDigits:dp,maximumFractionDigits:dp};
      try{ f = o ? new Intl.NumberFormat(loc,o) : new Intl.NumberFormat(loc); }catch(e){ f=null; }
      if(!f || typeof f.format!=='function') f={format:function(v){ return o?Number(v).toLocaleString(loc,o):Number(v).toLocaleString(loc); }};
      C[k]=f;
    }
    return f; }; })();
  window.FTM.csym = (function(){ var C={}; return function(currency){
    if(C[currency]!==undefined) return C[currency];
    var s=null;
    try{ s=new Intl.NumberFormat('de-DE',{style:'currency',currency:currency,currencyDisplay:'narrowSymbol'})
            .formatToParts(0).filter(function(p){return p.type==='currency';})[0].value; }catch(e){ s=null; }
    C[currency]=s; return s; }; })();
  window.FTM.saveFile = function(blob,name){
    var u=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=u; a.download=name||'FTM'; a.rel='noopener'; a.style.display='none';
    document.body.appendChild(a); a.click();
    setTimeout(function(){ if(a.parentNode) a.parentNode.removeChild(a); },0);
    setTimeout(function(){ URL.revokeObjectURL(u); },60000);
  };
  window.FTM_T=function(s,a,b){ var I=window.FTM_I18N||window.I18NE; var o=(I&&I.t)?I.t(s):s;
    if(a!==undefined) o=String(o).replace('{}',a);
    if(b!==undefined) o=String(o).replace('{}',b);
    return o; };
  window.FTM.auth = (function(){
    var client = null;
    var recoveryHandler = null;
    var inviteLink = false;
    var setpwLink = false, setpwFired = false, paidLink = false, loginLink = false;
    var pendingKind = null;
    var codeVerifyUntil = 0;

    function ready(){ return !!client; }
    function authEmail(email, mode){
      var src=''; try{ var sv=JSON.parse(localStorage.getItem('ftm_src')||'null'); if(sv&&Date.now()-sv.t<30*864e5) src=sv.s; }catch(e){}
      var ref=(window.FTM&&window.FTM.affRef)?window.FTM.affRef():'';
      return fetch('/api/v1/auth-email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:email,mode:mode,src:src,ref:ref})})
        .then(function(r){ if(!r.ok){ var e=new Error('HTTP '+r.status); e.status=r.status; throw e; } return r.json(); });
    }
    function fireRecovery(kind){
      if(Date.now() < codeVerifyUntil) return;
      if(recoveryHandler) recoveryHandler(kind); else pendingKind = kind;
    }
    function wireRecovery(){
      if(!client || !client.auth.onAuthStateChange) return;
      client.auth.onAuthStateChange(function(event){
        if(event==='PASSWORD_RECOVERY'){
          if(setpwLink){ inviteLink=false; if(!setpwFired){ setpwFired=true; fireRecovery('invite'); } }
          else fireRecovery('recovery');
        }
        else if(loginLink && (event==='SIGNED_IN' || event==='INITIAL_SESSION')){
          loginLink = false;
          if(!setpwFired){ setpwFired=true; fireRecovery('login'); }
        }
        else if(inviteLink && (event==='SIGNED_IN' || event==='INITIAL_SESSION')){
          inviteLink = false;
          if(!setpwFired){ setpwFired=true; fireRecovery('invite'); }
        }
      });
    }

    function repairEntitlements(){
      return client.auth.getSession().then(function(r){
        var tok=r&&r.data&&r.data.session&&r.data.session.access_token; if(!tok) return [];
        return fetch('/api/v1/customer/entitlements',{headers:{Authorization:'Bearer '+tok}}).then(function(x){ return x.json(); }).then(function(j){ return (j&&j.products)||[]; });
      }).catch(function(){ return []; });
    }
    function fetchEntitlements(userId){
      return client.auth.getSession().then(function(r){
        var tok=r&&r.data&&r.data.session&&r.data.session.access_token; if(!tok) throw new Error('no session');
        return fetch('/api/v1/customer/entitlements',{headers:{Authorization:'Bearer '+tok}}).then(function(x){ if(!x.ok) throw new Error('HTTP '+x.status); return x.json(); });
      }).then(function(j){ if(!j || !Array.isArray(j.products)) throw new Error('bad answer'); return j.products; })
        .catch(function(){ return readEntitlements(userId); });
    }
    function readEntitlements(userId){
      return client.from('profiles').select('products').eq('id', userId).maybeSingle()
        .then(function(r){
          if(r.error){ console.warn('FTM.auth: entitlements lookup failed, checking payment:', r.error.message); return repairEntitlements(); }
          var p=(r.data && r.data.products) || [];
          return p.length ? p : repairEntitlements();
        })
        .catch(function(e){ console.warn('FTM.auth: entitlements lookup threw, treating as none:', e); return []; });
    }

    return {
      ready: ready,
      configure: function(url, anonKey){
        if(!window.supabase){ console.warn('FTM.auth: supabase-js did not load, staying in preview mode.'); return; }

        setpwLink = /[?&]setpw=1(&|$)/.test(location.search||'');
        paidLink = (setpwLink && !/[?&]free=1(&|$)/.test(location.search||'')) || (!setpwLink && /[#&?]type=invite(&|$)/.test((location.hash||'')+'&'+(location.search||'')));
        loginLink = /[?&]login=1(&|$)/.test(location.search||'') && /[#&]access_token=/.test(location.hash||'');
        inviteLink = /[#&?]type=(invite|signup)(&|$)/.test((location.hash||'')+'&'+(location.search||'')) || (setpwLink && /[#&]access_token=/.test(location.hash||''));
        client = window.supabase.createClient(url, anonKey);
        wireRecovery();
      },

      fromPaymentEmail: function(){ return paidLink; },
      onPasswordRecovery: function(cb){
        recoveryHandler = cb;
        if(pendingKind){ var k=pendingKind; pendingKind=null; cb(k); }
      },

      resetPassword: function(email){ return authEmail(email,'reset'); },
      sendSignup: function(email){ return authEmail(email,'signup'); },

      signIn: function(email, password){
        return client.auth.signInWithPassword({email:email, password:password}).then(function(r){
          if(r.error) throw new Error(r.error.message==='Invalid login credentials' ? 'That email or password is not correct.' : r.error.message);
          return fetchEntitlements(r.data.user.id).then(function(products){
            return {email:r.data.user.email, products:products, userId:r.data.user.id, name:((r.data.user.user_metadata||{}).full_name||'')};
          });
        });
      },
      signOut: function(){ return client.auth.signOut(); },

      sendOtp: function(email){ return authEmail(email,'login'); },

      verifyOtp: function(email, code, kinds){
        var K=kinds||['email','magiclink'];
        codeVerifyUntil = Date.now() + 8000;
        var settled=function(){ codeVerifyUntil = Date.now() + 1200; };
        var step=function(i){ return client.auth.verifyOtp({email:email, token:code, type:K[i]}).then(function(r0){
          return (r0.error && i+1<K.length) ? step(i+1) : r0; }); };
        return step(0).then(function(r){
          if(r.error){ settled(); throw new Error(r.error.message.indexOf('expired')!==-1 ? 'That code has expired. Request a new one.' : 'That code is not correct.'); }
          return fetchEntitlements(r.data.user.id).then(function(products){
            settled();
            return {email:r.data.user.email, products:products, userId:r.data.user.id, name:((r.data.user.user_metadata||{}).full_name||''), passwordSet:!!(r.data.user.user_metadata && r.data.user.user_metadata.password_set)};
          });
        }, function(e){ settled(); throw e; });
      },

      verifyTokenHash: function(th){
        return client.auth.verifyOtp({token_hash:th, type:'magiclink'}).then(function(r){
          if(r.error) throw new Error(r.error.message);
          return fetchEntitlements(r.data.user.id).then(function(products){
            return {email:r.data.user.email, products:products, userId:r.data.user.id, name:((r.data.user.user_metadata||{}).full_name||''), passwordSet:!!(r.data.user.user_metadata && r.data.user.user_metadata.password_set)};
          });
        });
      },

      updatePassword: function(newPassword){
        return client.auth.updateUser({password:newPassword, data:{password_set:true}}).then(function(r){
          if(r.error) throw new Error(r.error.message);
          return true;
        });
      },

      signInWithPassword: function(email, password){
        return client.auth.signInWithPassword({email:email, password:password}).then(function(r){
          if(r.error) throw new Error(r.error.message==='Invalid login credentials' ? 'That email or password is not correct.' : r.error.message);
          return fetchEntitlements(r.data.user.id).then(function(products){
            return {email:r.data.user.email, products:products, userId:r.data.user.id, name:((r.data.user.user_metadata||{}).full_name||'')};
          });
        });
      },

      getAccessToken: function(force){
        var fresh=function(){ return client.auth.refreshSession().then(function(r2){ var s2=r2&&r2.data&&r2.data.session; return s2?s2.access_token:null; }).catch(function(){ return null; }); };
        if(force) return fresh();
        return client.auth.getSession().then(function(r){
          var session=r.data && r.data.session;
          if(session && session.expires_at && session.expires_at*1000-Date.now()<30000) return fresh().then(function(t){ return t||session.access_token; });
          return session ? session.access_token : fresh();
        }).catch(function(){ return fresh(); });
      },

      saveMeta: function(data){
        if(!client||!data) return Promise.resolve(false);
        return client.auth.updateUser({data:data}).then(function(r){ return !(r&&r.error); }).catch(function(){ return false; });
      },
      getMeta: function(){
        if(!client) return Promise.resolve({});
        return client.auth.getSession().then(function(r){ var s=r.data&&r.data.session; return (s&&s.user&&s.user.user_metadata)||{}; }).catch(function(){ return {}; });
      },
      saveLang: function(code){
        if(!client||!code) return Promise.resolve(false);
        return client.auth.getSession().then(function(r){ var s=r.data&&r.data.session; if(!s||((s.user.user_metadata||{}).ftm_lang===code)) return false; return client.auth.updateUser({data:{ftm_lang:code}}).then(function(){ return true; }); }).catch(function(){ return false; });
      },

      restoreSession: function(){
        return client.auth.getSession().then(function(r){
          var session=r.data && r.data.session;
          if(!session) return null;
          return fetchEntitlements(session.user.id).then(function(products){
            return {email:session.user.email, products:products, userId:session.user.id, name:((session.user.user_metadata||{}).full_name||''), passwordSet:!!(session.user.user_metadata && session.user.user_metadata.password_set)};
          });
        });
      }
    };
  })();

  window.FTM.auth.configure(
    'https://wawyfgstobnjqwpnylhu.supabase.co',
    'sb_publishable_reT6pj68ulwy1pz_jdtBXA_boaMaHvM'
  );

  (function(){
    var toggle=document.getElementById('fsToggle'), panel=document.getElementById('fsPanel'), close=document.getElementById('fsClose');
    if(!toggle)return;
    function open(){ panel.hidden=false; toggle.setAttribute('aria-expanded','true'); }
    function shut(){ panel.hidden=true; toggle.setAttribute('aria-expanded','false'); }

    var menu=document.getElementById('fsMenu'), chat=document.getElementById('fsChat'), log=document.getElementById('fcLog'),
        form=document.getElementById('fcForm'), text=document.getElementById('fcText'), mic=document.getElementById('fcMic'),
        voice=document.getElementById('fcVoice'), hist=[], busy=false, speak=false;
    function lang(){ return document.documentElement.lang||'en'; }

    function chatMail(){ try{ return localStorage.getItem('ftm_chat_email')||''; }catch(e){ return ''; } }
    function gateOn(){ var known=chatMail()||(window.FTM&&FTM.session&&FTM.session.email); var g=document.getElementById('fcGate'), f=document.getElementById('fcForm'); g.hidden=!!known; f.hidden=!known; return !known; }
    document.getElementById('fcGate').addEventListener('submit',function(e){
      e.preventDefault(); var v=document.getElementById('fcGateMail').value.trim(), er=document.getElementById('fcGateErr');
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)){ er.hidden=false; return; }
      er.hidden=true; try{ localStorage.setItem('ftm_chat_email',v.toLowerCase()); }catch(x){}
      try{window.va&&window.va('event',{name:'AI chat email'});}catch(x){}
      gateOn(); text.focus();
    });
    function showChat(on){ menu.hidden=on; chat.hidden=!on; panel.classList.toggle('chat',on); if(on)setTimeout(function(){ if(gateOn()) document.getElementById('fcGateMail').focus(); else text.focus(); },50); }
    document.getElementById('fsAi').addEventListener('click',function(){ showChat(true); try{window.va&&window.va('event',{name:'AI chat'});}catch(x){} });
    document.getElementById('fcBack').addEventListener('click',function(){ showChat(false); });
    function add(cls,t){ var d=document.createElement('div'); d.className='fc-m '+cls; d.textContent=t; log.appendChild(d); log.scrollTop=log.scrollHeight; return d; }
    function say(t){
      if(!speak||!window.speechSynthesis)return;
      try{ speechSynthesis.cancel(); var u=new SpeechSynthesisUtterance(t), l=lang(); u.lang=l;
        var v=speechSynthesis.getVoices().filter(function(x){return x.lang&&x.lang.toLowerCase().indexOf(l.toLowerCase())===0;})[0]; if(v)u.voice=v;
        speechSynthesis.speak(u); }catch(e){}
    }
    voice.addEventListener('click',function(){ speak=!speak; voice.setAttribute('aria-pressed',String(speak)); if(!speak&&window.speechSynthesis)speechSynthesis.cancel(); });
    function ask(q){
      q=q.trim(); if(!q||busy)return; busy=true;
      add('me',q); hist.push({role:'user',content:q}); var w=add('bot wait','Thinking…');
      fetch('/api/v1/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({messages:hist.slice(-12),lang:lang(),email:chatMail()||(window.FTM&&FTM.session&&FTM.session.email)||''})})
        .then(function(r){return r.json().catch(function(){return{};}).then(function(j){return{ok:r.ok&&j.ok,j:j,s:r.status};});})
        .then(function(x){ w.remove(); busy=false;
          if(x.ok){ hist.push({role:'assistant',content:x.j.reply}); add('bot',x.j.reply); say(x.j.reply); }
          else { hist.pop(); add('bot',x.s===429?'Too many questions at once. Please wait a minute and try again.':'Sorry, I cannot answer right now. Please email ftmwebnation@gmail.com.'); } })
        .catch(function(){ w.remove(); busy=false; hist.pop(); add('bot','Sorry, I cannot answer right now. Please email ftmwebnation@gmail.com.'); });
    }
    form.addEventListener('submit',function(e){ e.preventDefault(); var q=text.value; text.value=''; ask(q); });
    var SR=window.SpeechRecognition||window.webkitSpeechRecognition, rec=null;
    mic.addEventListener('click',function(){
      if(!SR){ add('bot','Voice input is not supported in this browser. Please type your question.'); return; }
      if(rec){ rec.stop(); return; }
      rec=new SR(); rec.lang=lang(); rec.interimResults=false; rec.maxAlternatives=1;
      if(!speak){ speak=true; voice.setAttribute('aria-pressed','true'); }
      mic.classList.add('on');
      rec.onresult=function(ev){ var t=ev.results[0][0].transcript; ask(t); };
      rec.onerror=function(){ add('bot','I could not hear that. Please try again or type your question.'); };
      rec.onend=function(){ mic.classList.remove('on'); rec=null; };
      try{ rec.start(); }catch(e){ mic.classList.remove('on'); rec=null; }
    });
    toggle.addEventListener('click',function(){ panel.hidden ? open() : shut(); });
    close.addEventListener('click',shut);
    document.addEventListener('click',function(e){ if(!panel.hidden && !e.target.closest('#floatSupport')) shut(); });
    document.addEventListener('keydown',function(e){ if(e.key==='Escape' && !panel.hidden) shut(); });
  })();

  const nav=document.getElementById('nav');
  const heroEl=document.querySelector('.hero');
  let heroPx=0;
  const measureHero=()=>{heroPx=(heroEl?heroEl.offsetHeight:80)-80;};
  measureHero();
  const onScroll=()=>{nav.classList.toggle('on-hero',window.scrollY<heroPx);nav.classList.toggle('scrolled',window.scrollY>8);document.documentElement.classList.toggle('hfr',window.scrollY>10);};
  onScroll();addEventListener('scroll',onScroll,{passive:true});
  const remeasure=()=>{measureHero();onScroll();};
  addEventListener('resize',remeasure,{passive:true});
  addEventListener('load',remeasure);
  if(window.ResizeObserver&&heroEl) new ResizeObserver(remeasure).observe(heroEl);
  const langWrap=document.querySelector('.nav-right .lang-wrap'),navLinks=document.querySelector('.nav-links'),navRight=document.querySelector('.nav-right');
  const placeLang=()=>{ if(!langWrap||!navLinks) return; const wide=matchMedia('(min-width:1241px)').matches; if(wide&&langWrap.parentNode!==navLinks) navLinks.appendChild(langWrap); else if(!wide&&langWrap.parentNode!==navRight) navRight.insertBefore(langWrap,navRight.firstChild); };
  placeLang();addEventListener('resize',placeLang,{passive:true});
  const burger=document.getElementById('burger'),menu=document.getElementById('mobileMenu');
  burger.addEventListener('click',()=>{const o=menu.classList.toggle('open');burger.setAttribute('aria-expanded',o);});
  menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>menu.classList.remove('open')));
  document.querySelectorAll('.has-dd').forEach(d=>{const t=d.querySelector('.dd-toggle');t.addEventListener('click',e=>{if(matchMedia('(hover:none)').matches||e.detail===0){e.preventDefault();const o=d.classList.toggle('open');t.setAttribute('aria-expanded',o);}});});
  document.addEventListener('click',e=>{if(!e.target.closest('.has-dd'))document.querySelectorAll('.has-dd.open').forEach(d=>d.classList.remove('open'));});

  const LANGS={"en": "English", "ar": "العربية", "fr": "Français", "es": "Español", "pt": "Português", "ru": "Русский", "it": "Italiano", "vi": "Tiếng Việt", "de": "Deutsch", "bn": "বাংলা", "sw": "Kiswahili", "ko": "한국어", "pl": "Polski", "si": "සිංහල", "zh": "简体中文", "zh-tw": "繁體中文", "mn": "Монгол", "ta": "தமிழ்", "hi": "हिन्दी", "id": "Bahasa Indonesia", "ur": "اردو", "ja": "日本語", "tr": "Türkçe", "nl": "Nederlands", "uk": "Українська", "ro": "Română", "th": "ไทย", "he": "עברית", "el": "Ελληνικά", "cs": "Čeština", "sv": "Svenska", "hu": "Magyar", "ms": "Bahasa Melayu", "fil": "Filipino", "fa": "فارسی", "mr": "मराठी", "te": "తెలుగు", "gu": "ગુજરાતી", "kn": "ಕನ್ನಡ", "ml": "മലയാളം", "pa": "ਪੰਜਾਬੀ", "ne": "नेपाली", "my": "မြန်မာဘာသာ", "km": "ខ្មែរ", "uz": "Oʻzbekcha", "ha": "Hausa", "yo": "Yorùbá", "ig": "Igbo", "am": "አማርኛ", "zu": "isiZulu"};
  const I18N={
    fr:{'pricing.title':"Payez une fois, laissez la machine travailler des années",'perf.title':"Des performances vérifiables",'how.title':"Comment fonctionne FTM MACHINE",'company.title':"Enregistrée et active depuis 2021",'hero.l1':"Investissez aujourd'hui,",'hero.l2':"Sécurisez demain",'nav.auto':'Trading auto','nav.trading':'Marchés','nav.partner':'Partenaires','nav.platforms':'Plateformes','nav.about':'À propos','nav.support':'Formation & support','btn.login':'Connexion','btn.open':'Ouvrir un compte','hero.eyebrow':'Trader pour','hero.sub':'Follow The Market. Forex, CFD sur métaux, actions, indices, matières premières, titres, crypto et marketing d\'affiliation sur une seule plateforme, plus FTM MACHINE pour le trading automatisé, avec un support 24h/24.','trust.title':'Tradez en toute confiance','trust.sub':'Follow The Market est conçu par des traders, analystes, investisseurs et programmeurs pour TOUT LE MONDE. Actif 24h/24 et 7j/7, exécution automatisée et gestion rigoureuse du risque.','trust.c1':'Performance vérifiée','trust.c2':'Transparence du risque','trust.c3':'Vision long terme','stat.customers':'Clients dans le monde','stat.volume':'Volume mensuel','stat.est':'Fondé en','markets.title':'Tous vos marchés au même endroit','mk.forex':'Forex','mk.derived':'Indices dérivés','mk.stocks':'Actions','mk.comm':'Matières premières','mk.crypto':'Cryptos','mk.indices':'Indices boursiers','link.learn':'En savoir plus','allday.title':'Tradez toute la journée','pay.title':'Votre argent, à votre façon','support.title':'Des réponses quand il le faut','partner.title':'Devenez partenaire FTM','reviews.title':'Ce que disent nos clients','steps.title':'Commencez en 3 étapes simples','step.signup':'Inscription','step.deposit':'Dépôt','step.trade':'Tradez','risk':'Les CFD sont des instruments complexes et présentent un risque élevé de pertes en raison de l\'effet de levier. FTM a travaillé dur pour réduire ce risque, mais vous devez comprendre le fonctionnement de ces produits avant d\'engager votre argent.'},
    es:{'pricing.title':"Pague una vez y deje que la máquina trabaje durante años",'perf.title':"Rendimiento que puede verificar",'how.title':"Cómo funciona FTM MACHINE",'company.title':"Registrada y operando desde 2021",'hero.l1':"Invierta hoy,",'hero.l2':"Asegure el mañana",'nav.auto':'Trading automático','nav.trading':'Mercados','nav.partner':'Socios','nav.platforms':'Plataformas','nav.about':'Nosotros','nav.support':'Formación y soporte','btn.login':'Iniciar sesión','btn.open':'Abrir cuenta','hero.eyebrow':'Trading para','hero.sub':'Follow The Market. Forex, CFD de metales, acciones, índices, materias primas, valores, cripto y marketing de afiliados en una sola plataforma, además de FTM MACHINE para trading automatizado, con soporte las 24 horas.','trust.title':'Opere con confianza','trust.sub':'Follow The Market está creado por traders, analistas, inversores y programadores para TODOS. Activo 24/7, ejecución automatizada y una gestión adecuada del riesgo.','trust.c1':'Rendimiento verificado','trust.c2':'Transparencia del riesgo','trust.c3':'Filosofía a largo plazo','stat.customers':'Clientes en el mundo','stat.volume':'Volumen mensual','stat.est':'Fundada en','markets.title':'Todos sus mercados en un solo lugar','mk.forex':'Forex','mk.derived':'Índices derivados','mk.stocks':'Acciones','mk.comm':'Materias primas','mk.crypto':'Criptomonedas','mk.indices':'Índices bursátiles','link.learn':'Más información','allday.title':'Opere todo el día','pay.title':'Su dinero, a su manera','support.title':'Respuestas cuando las necesite','partner.title':'Asóciese con FTM','reviews.title':'Lo que dicen nuestros clientes','steps.title':'Empiece en 3 sencillos pasos','step.signup':'Regístrese','step.deposit':'Deposite','step.trade':'Opere','risk':'Los CFD son instrumentos complejos con un alto riesgo de sufrir pérdidas debido al apalancamiento. FTM ha trabajado duro para minimizar ese riesgo, pero debe comprender cómo funcionan estos productos antes de comprometer su dinero.'},
    de:{'pricing.title':"Einmal zahlen, die Maschine jahrelang arbeiten lassen",'perf.title':"Nachprüfbare Performance",'how.title':"So funktioniert FTM MACHINE",'company.title':"Registriert und seit 2021 am Markt",'hero.l1':"Heute investieren,",'hero.l2':"Morgen absichern",'nav.auto':'Auto-Trading','nav.trading':'Märkte','nav.partner':'Partner','nav.platforms':'Plattformen','nav.about':'Über uns','nav.support':'Lernen & Support','btn.login':'Anmelden','btn.open':'Konto eröffnen','hero.eyebrow':'Trading für','hero.sub':'Follow The Market. Forex, Metall-CFD, Aktien, Indizes, Rohstoffe, Wertpapiere, Krypto und Affiliate-Marketing auf einer Plattform, plus FTM MACHINE für automatisiertes Trading, mit Support rund um die Uhr.','trust.title':'Handeln Sie mit Vertrauen','trust.sub':'Follow The Market wird von Tradern, Analysten, Investoren und Programmierern für ALLE entwickelt. Rund um die Uhr aktiv, automatisierte Ausführung und solides Risikomanagement.','trust.c1':'Geprüfte Performance','trust.c2':'Risikotransparenz','trust.c3':'Langfristige Philosophie','stat.customers':'Kunden weltweit','stat.volume':'Monatsvolumen','stat.est':'Gegründet','markets.title':'Alle Märkte an einem Ort','mk.forex':'Forex','mk.derived':'Abgeleitete Indizes','mk.stocks':'Aktien','mk.comm':'Rohstoffe','mk.crypto':'Kryptos','mk.indices':'Aktienindizes','link.learn':'Mehr erfahren','allday.title':'Rund um die Uhr handeln','pay.title':'Ihr Geld, Ihr Weg','support.title':'Antworten, wenn Sie sie brauchen','partner.title':'Partner von FTM werden','reviews.title':'Was unsere Kunden sagen','steps.title':'In 3 einfachen Schritten starten','step.signup':'Registrieren','step.deposit':'Einzahlen','step.trade':'Handeln','risk':'CFD sind komplexe Instrumente mit einem hohen Verlustrisiko aufgrund der Hebelwirkung. FTM hat hart daran gearbeitet, dieses Risiko zu minimieren, aber Sie sollten verstehen, wie diese Produkte funktionieren, bevor Sie Ihr Geld einsetzen.'},
    pt:{'pricing.title':"Pague uma vez, deixe a máquina trabalhar durante anos",'perf.title':"Desempenho que pode verificar",'how.title':"Como funciona a FTM MACHINE",'company.title':"Registada e a negociar desde 2021",'hero.l1':"Invista hoje,",'hero.l2':"Garanta o amanhã",'nav.auto':'Trading automático','nav.trading':'Mercados','nav.partner':'Parceiros','nav.platforms':'Plataformas','nav.about':'Sobre','nav.support':'Aprendizagem e suporte','btn.login':'Entrar','btn.open':'Abrir conta','hero.eyebrow':'Trading para','hero.sub':'Follow The Market. Forex, CFD de metais, ações, índices, commodities, títulos, cripto e marketing de afiliados numa só plataforma, mais FTM MACHINE para trading automatizado, com suporte 24 horas.','trust.title':'Negocie com confiança','trust.sub':'A Follow The Market é feita por traders, analistas, investidores e programadores para TODOS. Ativa 24/7, execução automatizada e uma gestão de risco adequada.','trust.c1':'Desempenho verificado','trust.c2':'Transparência de risco','trust.c3':'Filosofia de longo prazo','stat.customers':'Clientes no mundo','stat.volume':'Volume mensal','stat.est':'Fundada em','markets.title':'Todos os seus mercados num só lugar','mk.forex':'Forex','mk.derived':'Índices derivados','mk.stocks':'Ações','mk.comm':'Commodities','mk.crypto':'Criptos','mk.indices':'Índices de ações','link.learn':'Saiba mais','allday.title':'Negocie o dia todo','pay.title':'O seu dinheiro, à sua maneira','support.title':'Respostas quando precisar','partner.title':'Seja parceiro da FTM','reviews.title':'O que dizem os nossos clientes','steps.title':'Comece em 3 passos simples','step.signup':'Registe-se','step.deposit':'Deposite','step.trade':'Negocie','risk':'Os CFD são instrumentos complexos com um risco elevado de perdas devido à alavancagem. A FTM trabalhou muito para minimizar esse risco, mas deve compreender como funcionam estes produtos antes de comprometer o seu dinheiro.'},
    it:{'pricing.title':"Paga una volta, lascia lavorare la macchina per anni",'perf.title':"Performance verificabili",'how.title':"Come funziona FTM MACHINE",'company.title':"Registrata e sul mercato dal 2021",'hero.l1':"Investi oggi,",'hero.l2':"Proteggi il domani",'nav.auto':'Trading automatico','nav.trading':'Mercati','nav.partner':'Partner','nav.platforms':'Piattaforme','nav.about':'Chi siamo','nav.support':'Formazione e supporto','btn.login':'Accedi','btn.open':'Apri un conto','hero.eyebrow':'Trading per','hero.sub':'Follow The Market. Forex, CFD su metalli, azioni, indici, materie prime, titoli, cripto e affiliate marketing su un\'unica piattaforma, più FTM MACHINE per il trading automatizzato, con supporto 24 ore su 24.','trust.title':'Fai trading con fiducia','trust.sub':'Follow The Market è creata da trader, analisti, investitori e programmatori per TUTTI. Attiva 24/7, esecuzione automatizzata e una corretta gestione del rischio.','trust.c1':'Performance verificata','trust.c2':'Trasparenza del rischio','trust.c3':'Filosofia a lungo termine','stat.customers':'Clienti nel mondo','stat.volume':'Volume mensile','stat.est':'Fondata nel','markets.title':'Tutti i tuoi mercati in un unico posto','mk.forex':'Forex','mk.derived':'Indici derivati','mk.stocks':'Azioni','mk.comm':'Materie prime','mk.crypto':'Cripto','mk.indices':'Indici azionari','link.learn':'Scopri di più','allday.title':'Fai trading tutto il giorno','pay.title':'I tuoi soldi, a modo tuo','support.title':'Risposte quando ti servono','partner.title':'Diventa partner FTM','reviews.title':'Cosa dicono i nostri clienti','steps.title':'Inizia in 3 semplici passi','step.signup':'Registrati','step.deposit':'Deposita','step.trade':'Fai trading','risk':'I CFD sono strumenti complessi con un rischio elevato di perdite a causa della leva finanziaria. FTM ha lavorato duramente per ridurre al minimo questo rischio, ma devi capire come funzionano questi prodotti prima di impegnare il tuo denaro.'}
  };
  Object.assign(I18N,{"ar": {"nav.auto": "التداول الآلي", "nav.trading": "الأسواق", "nav.partner": "الشركاء", "nav.platforms": "المنصات", "nav.about": "من نحن", "nav.support": "التعلم والدعم", "btn.login": "تسجيل الدخول", "btn.open": "افتح حساباً", "hero.l1": "استثمر اليوم،", "hero.l2": "وأمّن غدك", "trust.title": "تداول بثقة", "trust.c1": "أداء موثّق", "trust.c2": "شفافية المخاطر", "trust.c3": "فلسفة طويلة الأمد", "markets.title": "كل أسواقك في مكان واحد", "link.learn": "اعرف المزيد", "allday.title": "تداول طوال اليوم", "support.title": "احصل على إجابات عندما تحتاجها", "partner.title": "كن شريكاً مع FTM", "reviews.title": "ماذا يقول عملاؤنا", "steps.title": "ابدأ في 3 خطوات بسيطة", "step.signup": "سجّل", "step.deposit": "أودع", "step.trade": "تداول", "perf.title": "أداء يمكنك التحقق منه", "how.title": "كيف تعمل FTM MACHINE", "pricing.title": "ادفع مرة واحدة ودع الآلة تعمل لسنوات", "company.title": "مسجلة وتتداول منذ 2021", "risk": "عقود الفروقات أدوات معقدة تنطوي على مخاطر عالية لتكبد خسائر بسبب الرافعة المالية. عملت FTM بجد لتقليل هذه المخاطر، لكن عليك فهم كيفية عمل هذه المنتجات قبل استثمار أموالك."}, "ru": {"nav.auto": "Автотрейдинг", "nav.trading": "Рынки", "nav.partner": "Партнёры", "nav.platforms": "Платформы", "nav.about": "О нас", "nav.support": "Обучение и поддержка", "btn.login": "Войти", "btn.open": "Открыть счёт", "hero.l1": "Инвестируй сегодня,", "hero.l2": "Обеспечь завтра", "trust.title": "Торгуйте с уверенностью", "trust.c1": "Проверенные результаты", "trust.c2": "Прозрачность рисков", "trust.c3": "Долгосрочная философия", "markets.title": "Все ваши рынки в одном месте", "link.learn": "Подробнее", "allday.title": "Торгуйте круглые сутки", "support.title": "Ответы, когда они нужны", "partner.title": "Станьте партнёром FTM", "reviews.title": "Что говорят наши клиенты", "steps.title": "Начните за 3 простых шага", "step.signup": "Регистрация", "step.deposit": "Пополнение", "step.trade": "Торговля", "perf.title": "Результаты, которые можно проверить", "how.title": "Как работает FTM MACHINE", "pricing.title": "Заплатите один раз, и машина будет работать годами", "company.title": "Зарегистрирована и торгует с 2021 года", "risk": "CFD — сложные инструменты с высоким риском убытков из-за кредитного плеча. FTM много работала, чтобы минимизировать этот риск, но вы должны понимать, как работают эти продукты, прежде чем вкладывать деньги."}, "vi": {"nav.auto": "Giao dịch tự động", "nav.trading": "Thị trường", "nav.partner": "Đối tác", "nav.platforms": "Nền tảng", "nav.about": "Về chúng tôi", "nav.support": "Học tập & hỗ trợ", "btn.login": "Đăng nhập", "btn.open": "Mở tài khoản", "hero.l1": "Đầu tư hôm nay,", "hero.l2": "Bảo đảm ngày mai", "trust.title": "Giao dịch với sự tự tin", "trust.c1": "Hiệu suất đã xác minh", "trust.c2": "Minh bạch rủi ro", "trust.c3": "Triết lý dài hạn", "markets.title": "Mọi thị trường ở một nơi", "link.learn": "Tìm hiểu thêm", "allday.title": "Giao dịch cả ngày", "support.title": "Nhận câu trả lời khi bạn cần", "partner.title": "Hợp tác cùng FTM", "reviews.title": "Khách hàng nói gì về chúng tôi", "steps.title": "Bắt đầu với 3 bước đơn giản", "step.signup": "Đăng ký", "step.deposit": "Nạp tiền", "step.trade": "Giao dịch", "perf.title": "Hiệu suất bạn có thể kiểm chứng", "how.title": "FTM MACHINE hoạt động thế nào", "pricing.title": "Trả một lần, để cỗ máy làm việc nhiều năm", "company.title": "Đã đăng ký và giao dịch từ 2021", "risk": "CFD là công cụ phức tạp với rủi ro thua lỗ cao do đòn bẩy. FTM đã nỗ lực giảm thiểu rủi ro đó, nhưng bạn nên hiểu cách các sản phẩm này hoạt động trước khi đầu tư tiền của mình."}, "bn": {"nav.auto": "অটো ট্রেডিং", "nav.trading": "মার্কেট", "nav.partner": "পার্টনার", "nav.platforms": "প্ল্যাটফর্ম", "nav.about": "আমাদের সম্পর্কে", "nav.support": "শেখা ও সহায়তা", "btn.login": "লগ ইন", "btn.open": "অ্যাকাউন্ট খুলুন", "hero.l1": "আজ বিনিয়োগ করুন,", "hero.l2": "আগামীকাল সুরক্ষিত করুন", "trust.title": "আত্মবিশ্বাসের সাথে ট্রেড করুন", "trust.c1": "যাচাইকৃত পারফরম্যান্স", "trust.c2": "ঝুঁকির স্বচ্ছতা", "trust.c3": "দীর্ঘমেয়াদী দর্শন", "markets.title": "আপনার সব মার্কেট এক জায়গায়", "link.learn": "আরও জানুন", "allday.title": "সারাদিন ট্রেড করুন", "support.title": "যখন দরকার তখনই উত্তর পান", "partner.title": "FTM-এর পার্টনার হোন", "reviews.title": "আমাদের গ্রাহকরা কী বলেন", "steps.title": "৩টি সহজ ধাপে শুরু করুন", "step.signup": "সাইন আপ", "step.deposit": "ডিপোজিট", "step.trade": "ট্রেড", "perf.title": "যাচাইযোগ্য পারফরম্যান্স", "how.title": "FTM MACHINE কীভাবে কাজ করে", "pricing.title": "একবার পরিশোধ করুন, মেশিন বছরের পর বছর কাজ করুক", "company.title": "নিবন্ধিত এবং ২০২১ থেকে ট্রেডিং", "risk": "CFD জটিল ইনস্ট্রুমেন্ট যেখানে লিভারেজের কারণে ক্ষতির ঝুঁকি বেশি। FTM সেই ঝুঁকি কমাতে কঠোর পরিশ্রম করেছে, তবে আপনার অর্থ বিনিয়োগের আগে এই পণ্যগুলি কীভাবে কাজ করে তা বোঝা উচিত।"}, "sw": {"nav.auto": "Biashara ya Kiotomatiki", "nav.trading": "Masoko", "nav.partner": "Washirika", "nav.platforms": "Majukwaa", "nav.about": "Kuhusu sisi", "nav.support": "Mafunzo na usaidizi", "btn.login": "Ingia", "btn.open": "Fungua akaunti", "hero.l1": "Wekeza Leo,", "hero.l2": "Linda Kesho", "trust.title": "Fanya biashara kwa kujiamini", "trust.c1": "Utendaji uliothibitishwa", "trust.c2": "Uwazi wa hatari", "trust.c3": "Falsafa ya muda mrefu", "markets.title": "Masoko yako yote mahali pamoja", "link.learn": "Jifunze zaidi", "allday.title": "Fanya biashara siku nzima", "support.title": "Pata majibu unapoyahitaji", "partner.title": "Shirikiana na FTM", "reviews.title": "Wateja wetu wanasema nini", "steps.title": "Anza kwa hatua 3 rahisi", "step.signup": "Jisajili", "step.deposit": "Weka pesa", "step.trade": "Fanya biashara", "perf.title": "Utendaji unaoweza kuthibitisha", "how.title": "Jinsi FTM MACHINE inavyofanya kazi", "pricing.title": "Lipa mara moja, acha mashine ifanye kazi kwa miaka", "company.title": "Imesajiliwa na inafanya biashara tangu 2021", "risk": "CFD ni vyombo tata vyenye hatari kubwa ya hasara kutokana na leverage. FTM imefanya kazi kwa bidii kupunguza hatari hiyo, lakini unapaswa kuelewa jinsi bidhaa hizi zinavyofanya kazi kabla ya kuweka pesa zako."}, "ko": {"nav.auto": "자동 매매", "nav.trading": "마켓", "nav.partner": "파트너", "nav.platforms": "플랫폼", "nav.about": "회사 소개", "nav.support": "학습 및 지원", "btn.login": "로그인", "btn.open": "계좌 개설", "hero.l1": "오늘 투자하고,", "hero.l2": "내일을 지키세요", "trust.title": "자신 있게 거래하세요", "trust.c1": "검증된 성과", "trust.c2": "리스크 투명성", "trust.c3": "장기적 철학", "markets.title": "모든 시장을 한곳에서", "link.learn": "더 알아보기", "allday.title": "하루 종일 거래", "support.title": "필요할 때 답을 얻으세요", "partner.title": "FTM과 파트너가 되세요", "reviews.title": "고객의 목소리", "steps.title": "간단한 3단계로 시작", "step.signup": "가입", "step.deposit": "입금", "step.trade": "거래", "perf.title": "검증 가능한 성과", "how.title": "FTM MACHINE 작동 방식", "pricing.title": "한 번 결제하고 머신이 수년간 일하게 하세요", "company.title": "2021년부터 등록 및 거래", "risk": "CFD는 레버리지로 인해 손실 위험이 높은 복잡한 상품입니다. FTM은 이 위험을 최소화하기 위해 노력했지만, 자금을 투입하기 전에 이 상품의 작동 방식을 이해해야 합니다."}, "pl": {"nav.auto": "Auto trading", "nav.trading": "Rynki", "nav.partner": "Partnerzy", "nav.platforms": "Platformy", "nav.about": "O nas", "nav.support": "Nauka i wsparcie", "btn.login": "Zaloguj się", "btn.open": "Otwórz konto", "hero.l1": "Inwestuj dziś,", "hero.l2": "Zabezpiecz jutro", "trust.title": "Handluj z pewnością", "trust.c1": "Zweryfikowane wyniki", "trust.c2": "Przejrzystość ryzyka", "trust.c3": "Długoterminowa filozofia", "markets.title": "Wszystkie rynki w jednym miejscu", "link.learn": "Dowiedz się więcej", "allday.title": "Handluj cały dzień", "support.title": "Odpowiedzi, gdy ich potrzebujesz", "partner.title": "Zostań partnerem FTM", "reviews.title": "Co mówią nasi klienci", "steps.title": "Zacznij w 3 prostych krokach", "step.signup": "Rejestracja", "step.deposit": "Wpłata", "step.trade": "Handel", "perf.title": "Wyniki, które możesz zweryfikować", "how.title": "Jak działa FTM MACHINE", "pricing.title": "Zapłać raz, a maszyna będzie pracować latami", "company.title": "Zarejestrowana i handluje od 2021", "risk": "CFD to złożone instrumenty o wysokim ryzyku strat z powodu dźwigni finansowej. FTM ciężko pracowało, by zminimalizować to ryzyko, ale powinieneś zrozumieć, jak działają te produkty, zanim zaangażujesz swoje pieniądze."}, "si": {"nav.auto": "ස්වයංක්‍රීය වෙළඳාම", "nav.trading": "වෙළඳපොළවල්", "nav.partner": "හවුල්කරුවන්", "nav.platforms": "වේදිකා", "nav.about": "අප ගැන", "nav.support": "ඉගෙනීම සහ සහාය", "btn.login": "පිවිසෙන්න", "btn.open": "ගිණුමක් විවෘත කරන්න", "hero.l1": "අද ආයෝජනය කරන්න,", "hero.l2": "හෙට සුරක්ෂිත කරන්න", "trust.title": "විශ්වාසයෙන් වෙළඳාම් කරන්න", "trust.c1": "තහවුරු කළ කාර්ය සාධනය", "trust.c2": "අවදානම් විනිවිදභාවය", "trust.c3": "දිගුකාලීන දර්ශනය", "markets.title": "ඔබේ සියලු වෙළඳපොළවල් එක තැනක", "link.learn": "තව දැනගන්න", "allday.title": "දවස පුරා වෙළඳාම් කරන්න", "support.title": "අවශ්‍ය විට පිළිතුරු ලබා ගන්න", "partner.title": "FTM සමඟ හවුල් වන්න", "reviews.title": "අපේ ගනුදෙනුකරුවන් කියන දේ", "steps.title": "සරල පියවර 3කින් ආරම්භ කරන්න", "step.signup": "ලියාපදිංචි වන්න", "step.deposit": "තැන්පත් කරන්න", "step.trade": "වෙළඳාම් කරන්න", "perf.title": "ඔබට තහවුරු කළ හැකි කාර්ය සාධනය", "how.title": "FTM MACHINE ක්‍රියා කරන ආකාරය", "pricing.title": "එක් වරක් ගෙවා, යන්ත්‍රය වසර ගණනාවක් වැඩ කිරීමට ඉඩ දෙන්න", "company.title": "ලියාපදිංචි වී 2021 සිට වෙළඳාම් කරයි", "risk": "CFD යනු ලීවරේජ් නිසා අලාභ සිදුවීමේ ඉහළ අවදානමක් සහිත සංකීර්ණ උපකරණ වේ. FTM එම අවදානම අවම කිරීමට වෙහෙස මහන්සි වී ඇත, නමුත් ඔබේ මුදල් යෙදවීමට පෙර මෙම නිෂ්පාදන ක්‍රියා කරන ආකාරය තේරුම් ගත යුතුය."}, "zh": {"nav.auto": "自动交易", "nav.trading": "市场", "nav.partner": "合作伙伴", "nav.platforms": "平台", "nav.about": "关于我们", "nav.support": "学习与支持", "btn.login": "登录", "btn.open": "开设账户", "hero.l1": "今日投资，", "hero.l2": "保障明天", "trust.title": "安心交易", "trust.c1": "经验证的业绩", "trust.c2": "风险透明", "trust.c3": "长期理念", "markets.title": "所有市场，一站集齐", "link.learn": "了解更多", "allday.title": "全天候交易", "support.title": "随时获得解答", "partner.title": "成为 FTM 合作伙伴", "reviews.title": "客户怎么说", "steps.title": "3 个简单步骤即可开始", "step.signup": "注册", "step.deposit": "入金", "step.trade": "交易", "perf.title": "可验证的业绩", "how.title": "FTM MACHINE 如何运作", "pricing.title": "一次付费，让机器为您工作多年", "company.title": "注册并自 2021 年起交易", "risk": "差价合约是复杂的金融工具，由于杠杆作用，存在较高的亏损风险。FTM 已努力将该风险降至最低，但在投入资金之前，您应了解这些产品的运作方式。"}, "zh-tw": {"nav.auto": "自動交易", "nav.trading": "市場", "nav.partner": "合作夥伴", "nav.platforms": "平台", "nav.about": "關於我們", "nav.support": "學習與支援", "btn.login": "登入", "btn.open": "開設帳戶", "hero.l1": "今日投資，", "hero.l2": "保障明天", "trust.title": "安心交易", "trust.c1": "經驗證的績效", "trust.c2": "風險透明", "trust.c3": "長期理念", "markets.title": "所有市場，一站集齊", "link.learn": "了解更多", "allday.title": "全天候交易", "support.title": "隨時獲得解答", "partner.title": "成為 FTM 合作夥伴", "reviews.title": "客戶怎麼說", "steps.title": "3 個簡單步驟即可開始", "step.signup": "註冊", "step.deposit": "入金", "step.trade": "交易", "perf.title": "可驗證的績效", "how.title": "FTM MACHINE 如何運作", "pricing.title": "一次付費，讓機器為您工作多年", "company.title": "註冊並自 2021 年起交易", "risk": "差價合約是複雜的金融工具，由於槓桿作用，存在較高的虧損風險。FTM 已努力將該風險降至最低，但在投入資金之前，您應了解這些產品的運作方式。"}, "mn": {"nav.auto": "Автомат арилжаа", "nav.trading": "Зах зээл", "nav.partner": "Түншүүд", "nav.platforms": "Платформууд", "nav.about": "Бидний тухай", "nav.support": "Сургалт ба дэмжлэг", "btn.login": "Нэвтрэх", "btn.open": "Данс нээх", "hero.l1": "Өнөөдөр хөрөнгө оруул,", "hero.l2": "Маргаашаа баталгаажуул", "trust.title": "Итгэлтэйгээр арилжаа хий", "trust.c1": "Баталгаажсан гүйцэтгэл", "trust.c2": "Эрсдэлийн ил тод байдал", "trust.c3": "Урт хугацааны философи", "markets.title": "Бүх зах зээл нэг дор", "link.learn": "Дэлгэрэнгүй", "allday.title": "Өдөржин арилжаа хий", "support.title": "Хэрэгтэй үед хариулт ав", "partner.title": "FTM-тэй түнш бол", "reviews.title": "Манай үйлчлүүлэгчид юу гэж хэлдэг вэ", "steps.title": "3 энгийн алхамаар эхэл", "step.signup": "Бүртгүүлэх", "step.deposit": "Орлого хийх", "step.trade": "Арилжаа", "perf.title": "Шалгаж болох гүйцэтгэл", "how.title": "FTM MACHINE хэрхэн ажилладаг вэ", "pricing.title": "Нэг удаа төлж, машиныг олон жил ажиллуул", "company.title": "Бүртгэгдсэн, 2021 оноос арилжаа хийж байна", "risk": "CFD нь хөшүүргийн улмаас алдагдал хүлээх өндөр эрсдэлтэй нарийн төвөгтэй хэрэгсэл юм. FTM энэ эрсдэлийг багасгахын тулд шаргуу ажилласан ч та мөнгөө оруулахаасаа өмнө эдгээр бүтээгдэхүүн хэрхэн ажилладгийг ойлгох хэрэгтэй."}, "ta": {"nav.auto": "தானியங்கி வர்த்தகம்", "nav.trading": "சந்தைகள்", "nav.partner": "கூட்டாளர்கள்", "nav.platforms": "தளங்கள்", "nav.about": "எங்களைப் பற்றி", "nav.support": "கற்றல் & ஆதரவு", "btn.login": "உள்நுழை", "btn.open": "கணக்கைத் திற", "hero.l1": "இன்று முதலீடு செய்,", "hero.l2": "நாளையைப் பாதுகாக்க", "trust.title": "நம்பிக்கையுடன் வர்த்தகம் செய்யுங்கள்", "trust.c1": "சரிபார்க்கப்பட்ட செயல்திறன்", "trust.c2": "இடர் வெளிப்படைத்தன்மை", "trust.c3": "நீண்டகாலத் தத்துவம்", "markets.title": "உங்கள் எல்லா சந்தைகளும் ஒரே இடத்தில்", "link.learn": "மேலும் அறிக", "allday.title": "நாள் முழுவதும் வர்த்தகம்", "support.title": "தேவைப்படும்போது பதில்கள்", "partner.title": "FTM உடன் கூட்டாளராகுங்கள்", "reviews.title": "எங்கள் வாடிக்கையாளர்கள் என்ன சொல்கிறார்கள்", "steps.title": "3 எளிய படிகளில் தொடங்குங்கள்", "step.signup": "பதிவு", "step.deposit": "வைப்பு", "step.trade": "வர்த்தகம்", "perf.title": "சரிபார்க்கக்கூடிய செயல்திறன்", "how.title": "FTM MACHINE எப்படி வேலை செய்கிறது", "pricing.title": "ஒருமுறை செலுத்துங்கள், இயந்திரம் பல ஆண்டுகள் வேலை செய்யட்டும்", "company.title": "பதிவு செய்யப்பட்டு 2021 முதல் வர்த்தகம்", "risk": "CFD-கள் சிக்கலான கருவிகள்; லீவரேஜ் காரணமாக இழப்பு ஏற்படும் அதிக ஆபத்து உள்ளது. FTM அந்த ஆபத்தைக் குறைக்க கடுமையாக உழைத்துள்ளது, ஆனால் உங்கள் பணத்தை ஈடுபடுத்தும் முன் இந்தத் தயாரிப்புகள் எப்படி வேலை செய்கின்றன என்பதைப் புரிந்துகொள்ள வேண்டும்."}});
  const RTL=new Set(['ar','ur','fa','he']);
  var START_LABEL={'fr':'Commencer','es':'Empezar','de':'Jetzt starten','pt':'Come\u00E7ar','it':'Inizia','ru':'\u041D\u0430\u0447\u0430\u0442\u044C','ar':'\u0627\u0628\u062F\u0623 \u0627\u0644\u0622\u0646','vi':'B\u1EAFt \u0111\u1EA7u','bn':'\u09B6\u09C1\u09B0\u09C1 \u0995\u09B0\u09C1\u09A8','sw':'Anza sasa','ko':'\uC2DC\uC791\uD558\uAE30','pl':'Zacznij','si':'\u0D86\u0DBB\u0DB8\u0DCA\u0DB7 \u0D9A\u0DBB\u0DB1\u0DCA\u0DB1','zh':'\u7ACB\u5373\u5F00\u59CB','zh-tw':'\u7ACB\u5373\u958B\u59CB','mn':'\u042D\u0445\u043B\u044D\u0445','ta':'\u0BA4\u0BCA\u0B9F\u0B99\u0BCD\u0B95\u0BC1\u0B99\u0BCD\u0B95\u0BB3\u0BCD'};
  Object.keys(START_LABEL).forEach(function(k){ if(I18N[k])I18N[k]['btn.start']=START_LABEL[k]; });

  const I18NE=(function(){
    var lang='en', dict={}, cache={}, touched=new Set(), observer=null, queued=[], raf=0, WORDS={}, nW=0;
    var textOrig=new WeakMap(), textLast=new WeakMap(), htmlOrig=new WeakMap(), htmlLast=new WeakMap(), attrOrig=new WeakMap();
    var ATTRS=['placeholder','aria-label','title','alt','label'];
    var SKIP={SCRIPT:1,STYLE:1,NOSCRIPT:1,TEXTAREA:1,CODE:1,PRE:1};
    var INLINE={A:1,B:1,I:1,EM:1,STRONG:1,SPAN:1,BR:1,SMALL:1,U:1};
    function norm(t){ return String(t).replace(/\u2060/g,'').replace(/\u2011/g,'-').replace(/\s+/g,' ').trim(); }
    function keepRange(v){ return String(v).replace(/(\d)\s?([\u2013-])\s?(\d)/g,function(m,a,d,b){ return a+'\u2060'+(d==='-'?'\u2011':d)+'\u2060'+b; }); }

    function grp(v){
      if(v===null||v===undefined||lang==='en'||!window.FTMNUM) return v;
      try{ return window.FTMNUM.group(v,lang); }catch(e){ return v; }
    }
    var fromHtml=new WeakSet(), seeded=false, staticPass=false, GRP=/\d{1,3}(?:,\d{3})+/;
    function fullPass(){ staticPass=true; try{ watch(); translateTree(document.body); } finally { staticPass=false; if(document.readyState!=='loading') seeded=true; } }

    var patterns=[];
    function buildPatterns(d){
      patterns=Object.keys(d).filter(function(k){ return k.indexOf('{}')>-1; }).map(function(k){

        var slot = k.indexOf('running on')>-1 ? '(.+)' : '([+\\-\u2212]?[$\u20AC]?\\d[\\d.,\u00A0 ]*[$\u20AC%]?)';
        var src=k.replace(/[.*+?^$()|[\]\\]/g,'\\$&').replace(/\{\}/g,slot);
        return {re:new RegExp('^'+src+'$'), tpl:d[k]};
      });
    }
    function lookup(key){
      var w=nW&&Object.prototype.hasOwnProperty.call(WORDS,key)?WORDS[key]:null;
      if(w!=null){ if(lang==='en') return w; var tw=dict[norm(w)]; if(tw) return tw; }
      var t=dict[key]; if(t) return t;
      for(var i=0;i<patterns.length;i++){
        var m=patterns[i].re.exec(key);
        if(m){ var n=0; return patterns[i].tpl.replace(/\{\}/g,function(){ return grp(m[++n]); }); }
      }
      return null;
    }
    function skipEl(el){ return !el || SKIP[el.nodeName] || (el.closest && el.closest('svg,[data-no-i18n]')); }
    function insideHandled(n){ for(var p=n.parentNode;p;p=p.parentNode){ if(htmlLast.has(p)) return true; } return false; }
    function isBlock(el){
      if(!el.children.length || SKIP[el.nodeName] || el.nodeName==='A' || el.nodeName==='BUTTON') return false;
      if(el.querySelector('[id],[class*="js-"],button,input,select,textarea,svg,img')) return false;
      var all=el.getElementsByTagName('*');
      for(var i=0;i<all.length;i++){ if(!INLINE[all[i].nodeName]) return false; }
      for(var c=el.firstChild;c;c=c.nextSibling){ if(c.nodeType===3 && /\S/.test(c.nodeValue)) return true; }
      return false;
    }
    function setText(node,en){
      var t=lookup(norm(en));
      if(!t && staticPass && fromHtml.has(node) && GRP.test(en)){ var r=grp(norm(en)); t=(r!==norm(en))?r:null; }
      if(!t) return;
      var lead=en.match(/^\s*/)[0], trail=en.match(/\s*$/)[0], v=keepRange(lead+t+trail);
      if(node.nodeValue!==v){ node.nodeValue=v; }
      textLast.set(node,v); touched.add(node);
    }
    function translateText(node){
      if(skipEl(node.parentNode) || !/\S/.test(node.nodeValue)) return;
      var last=textLast.get(node);
      if(last!==undefined && node.nodeValue===last) return;
      if(staticPass && !seeded) fromHtml.add(node);
      var en=node.nodeValue; textOrig.set(node,en); setText(node,en);
    }
    function translateAttrs(el){
      for(var i=0;i<ATTRS.length;i++){
        var a=ATTRS[i]; if(!el.hasAttribute(a)) continue;
        var rec=attrOrig.get(el)||{}, cur=el.getAttribute(a);
        if(rec[a] && rec[a].last===cur) continue;
        var t=lookup(norm(cur)); rec[a]={en:cur,last:t||cur}; attrOrig.set(el,rec);
        if(t){ el.setAttribute(a,t); touched.add(el); }
      }
    }
    var FIGATTR=['data-chg','data-v'];
    function groupAttrs(el){
      if(lang==='en'||!window.FTMNUM) return;
      for(var i=0;i<FIGATTR.length;i++){
        var a=FIGATTR[i]; if(!el.hasAttribute(a)) continue;
        var rec=attrOrig.get(el)||{}, cur=el.getAttribute(a);
        if((rec[a]&&rec[a].last===cur)||!GRP.test(cur)) continue;
        var g=grp(cur); if(g===cur) continue;
        rec[a]={en:cur,last:g}; attrOrig.set(el,rec);
        el.setAttribute(a,g); touched.add(el);
      }
    }
    function translateTree(root){
      if(root.nodeType===3){ if(!insideHandled(root)) translateText(root); return; }
      if(root.nodeType!==1 || skipEl(root)) return;
      var els=[root].concat([].slice.call(root.getElementsByTagName('*')));
      var handled=[];
      els.forEach(function(el){
        if(skipEl(el)) return;
        for(var h=0;h<handled.length;h++){ if(handled[h].contains(el)) return; }
        translateAttrs(el);
        if(staticPass) groupAttrs(el);
        if(isBlock(el)){
          var key=norm(el.innerHTML), t=dict[key];
          if(t){ if(!htmlOrig.has(el)) htmlOrig.set(el,el.innerHTML); el.innerHTML=t; htmlLast.set(el,t); touched.add(el); handled.push(el); }
        }
      });
      var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null), n, list=[];
      while((n=w.nextNode())) list.push(n);
      list.forEach(function(tn){ if(!insideHandled(tn) && !handled.some(function(h){return h.contains(tn);})) translateText(tn); });
    }
    function restoreAll(){
      touched.forEach(function(x){
        if(x.nodeType===3){ var o=textOrig.get(x); if(o!==undefined){ x.nodeValue=o; textLast.delete(x); } }
        else {
          if(htmlOrig.has(x)){ x.innerHTML=htmlOrig.get(x); htmlOrig.delete(x); htmlLast.delete(x); }
          var rec=attrOrig.get(x); if(rec){ Object.keys(rec).forEach(function(a){ x.setAttribute(a,rec[a].en); }); attrOrig.delete(x); }
        }
      });
      touched.clear();
    }
    function flush(){
      raf=0; var items=queued; queued=[];
      items.forEach(function(m){
        if(m.type==='childList'){ m.addedNodes.forEach(function(n){ translateTree(n); }); }
        else if(m.type==='characterData'){ if(!insideHandled(m.target)) translateText(m.target); }
        else if(m.type==='attributes'){ translateAttrs(m.target); }
      });
    }
    function watch(){
      if(observer) return;
      observer=new MutationObserver(function(ms){
        if(lang==='en' && !nW) return;
        queued=queued.concat(ms); if(!raf) raf=setTimeout(flush,0);
      });
      observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTRS});
    }
    function load(code){
      if(cache[code]) return Promise.resolve(cache[code]);
      return fetch('/i18n/'+code+'.json').then(function(r){ return r.ok?r.json():{}; }).catch(function(){ return {}; })
        .then(function(d){ cache[code]=d; return d; });
    }
    return {
      t:function(msg){ var r=(lang!=='en' && typeof msg==='string') ? lookup(norm(msg)) : null; return r||(typeof msg==='string'?grp(msg):msg); },
      words:function(w){
        WORDS=w||{}; nW=0; for(var k in WORDS){ if(Object.prototype.hasOwnProperty.call(WORDS,k)) nW++; }
        restoreAll(); if(lang!=='en'||nW){ fullPass(); }
      },
      refresh:function(){ if(lang!=='en'||nW){ restoreAll(); fullPass(); } },
      set:function(code){
        lang=code; restoreAll();
        if(code==='en'){ dict={}; patterns=[]; if(nW){ fullPass(); } return Promise.resolve(); }
        return load(code).then(function(d){
          if(lang!==code) return;
          dict=d; buildPatterns(d); fullPass();
        });
      }
    };
  })();
  window.FTM_I18N=I18NE;
  window.I18NE=I18NE;
  (function(){
    var go=function(){ var pg=(window.__ftmAppOpen?'app':'home');
      (window.FTMSite?window.FTMSite(pg):fetch('/api/v1/site?page='+pg).then(function(r){ return r.ok?r.json():null; })).then(function(j){
      if(!j) return;
      if(j.words&&Object.keys(j.words).length) try{ I18NE.words(j.words); }catch(e){}
    }).catch(function(){}); };
    if(document.readyState==='complete') setTimeout(go,0); else addEventListener('load',function(){ setTimeout(go,0); });
  })();

  (function(){
    var a=window.alert, c=window.confirm;
    window.alert=function(m){ return a.call(window,I18NE.t(m)); };
    window.confirm=function(m){ return c.call(window,I18NE.t(m)); };
  })();
  const LOCALE={zh:'zh-CN','zh-tw':'zh-TW'};
  const headMeta=(function(){
    var m=function(s){ return document.querySelector(s); },
        c=function(s){ var e=m(s); return e?(e.getAttribute('content')||''):''; },
        en={ title:document.title, desc:c('meta[name="description"]'), ogt:c('meta[property="og:title"]') },
        put=function(s,v){ var e=m(s); if(e&&v) e.setAttribute('content',v); };
    return function(){
      try{
        var t=I18NE.t(en.title), d=I18NE.t(en.desc), o=I18NE.t(en.ogt);
        if(t&&document.title!==t) document.title=t;
        put('meta[name="description"]',d); put('meta[property="og:description"]',d); put('meta[name="twitter:description"]',d);
        put('meta[property="og:title"]',o); put('meta[name="twitter:title"]',o);
      }catch(e){}
    };
  })();
  const applyLang=code=>{
    window.FTM_LOCALE=code==='en'?'en-GB':(LOCALE[code]||code);
    window.FTM_NUMLOCALE=(l=>{try{return Intl.NumberFormat.supportedLocalesOf([l]).length?l+'-u-nu-latn':'en-GB'}catch(e){return 'en-GB'}})(window.FTM_LOCALE);
    I18NE.set(code).then(()=>{ headMeta(); try{ if(window.FTM&&FTM.redrawAllViews) FTM.redrawAllViews(); }catch(e){} ['cStart','ivcAmt'].forEach(id=>{const el=document.getElementById(id);if(el)el.dispatchEvent(new Event('input',{bubbles:true}))}); });
    document.documentElement.lang=code;document.documentElement.dir=RTL.has(code)?'rtl':'ltr';
    document.getElementById('langCode').textContent=code.toUpperCase();
    document.querySelectorAll('#langList li').forEach(li=>li.setAttribute('aria-selected',li.dataset.code===code));
    document.querySelectorAll('#mobileLang button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.code===code));
    try{localStorage.setItem('ftm-lang',code)}catch(e){}
    try{ if(window.FTM&&FTM.session&&FTM.auth&&FTM.auth.saveLang) FTM.auth.saveLang(code); }catch(e){}
  };
  (function(){ var last=''; setInterval(function(){ var f=window.FTM, e=f&&f.session&&f.session.email, c=document.documentElement.lang||'en'; if(!e||!f.auth||!f.auth.saveLang||last===e+'|'+c) return; last=e+'|'+c; f.auth.saveLang(c); },4000); })();
  const langMenu=document.getElementById('langMenu'),langList=document.getElementById('langList'),langBtn=document.getElementById('langBtn'),mobileLang=document.getElementById('mobileLang');

  const LANG_EN={en:'English',ar:'Arabic',fr:'French',es:'Spanish',pt:'Portuguese',ru:'Russian',it:'Italian',vi:'Vietnamese',de:'German',bn:'Bengali',sw:'Swahili',ko:'Korean',pl:'Polish',si:'Sinhala',zh:'Chinese Simplified Mandarin','zh-tw':'Chinese Traditional Taiwan',mn:'Mongolian',ta:'Tamil',hi:'Hindi',id:'Indonesian',ur:'Urdu',ja:'Japanese',tr:'Turkish',nl:'Dutch',uk:'Ukrainian',ro:'Romanian',th:'Thai',he:'Hebrew',el:'Greek',cs:'Czech',sv:'Swedish',hu:'Hungarian',ms:'Malay',fil:'Filipino Tagalog',fa:'Persian Farsi',mr:'Marathi',te:'Telugu',gu:'Gujarati',kn:'Kannada',ml:'Malayalam',pa:'Punjabi',ne:'Nepali',my:'Burmese Myanmar',km:'Khmer Cambodian',uz:'Uzbek',ha:'Hausa',yo:'Yoruba',ig:'Igbo',am:'Amharic',zu:'Zulu'};
  const LANG_ALSO={en:'english anglais ingles englisch uk usa america britain australia canada',ar:'arabic arabe arabisch saudi egypt uae emirates morocco',fr:'francais french franzosisch france belgique quebec',es:'espanol spanish spanien spain espana mexico latino',pt:'portugues portuguese brasil brazil portugal',ru:'russkiy russian russisch russia rossiya',it:'italiano italian italien italy italia',vi:'tieng viet vietnamese vietnam',de:'deutsch german allemand aleman deutschland germany osterreich austria schweiz',bn:'bangla bengali bangladesh',sw:'kiswahili swahili kenya tanzania',ko:'hangugeo korean korea',pl:'polski polish polska poland',si:'sinhala sri lanka',zh:'zhongwen chinese mandarin china putonghua',['zh-tw']:'chinese traditional taiwan hong kong',mn:'mongol mongolian mongolia',ta:'tamil india sri lanka',hi:'hindi india bharat',id:'bahasa indonesia indonesian',ur:'urdu pakistan',ja:'nihongo japanese japan nippon',tr:'turkce turkish turkiye turkey',nl:'nederlands dutch holland netherlands vlaams belgie',uk:'ukrainska ukrainian ukraine',ro:'romana romanian romania moldova',th:'thai thailand',he:'ivrit hebrew israel',el:'ellinika greek greece hellas',cs:'cestina czech cesko',sv:'svenska swedish sverige sweden',hu:'magyar hungarian hungary',ms:'bahasa melayu malay malaysia',fil:'filipino tagalog philippines pilipinas',fa:'farsi persian iran',mr:'marathi',te:'telugu',gu:'gujarati',kn:'kannada',ml:'malayalam kerala',pa:'punjabi panjabi',ne:'nepali nepal',my:'burmese myanmar burma',km:'khmer cambodia',uz:'ozbek uzbek uzbekistan',ha:'hausa nigeria niger',yo:'yoruba nigeria',ig:'igbo nigeria',am:'amharic ethiopia',zu:'isizulu zulu south africa'};
  const norm=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const langMatch=(code,q)=>{ if(!q) return true; const hay=norm(LANGS[code]+' '+code+' '+(LANG_EN[code]||'')+' '+(LANG_ALSO[code]||'')); if(hay.includes(q)) return true; return hay.split(/\s+/).some(w=>w.length>=4&&q.startsWith(w)); };
  const langRank=(code,q)=>!q?0:(code===q||norm(LANGS[code])===q||norm(LANG_EN[code]||'')===q?2:(norm(LANGS[code]).startsWith(q)||norm(LANG_EN[code]||'').startsWith(q)||code.startsWith(q)?1:0));
  const langOrder=(box,sel,q)=>{ const items=[...box.querySelectorAll(sel)]; items.sort((a,b)=>langRank(b.dataset.code,q)-langRank(a.dataset.code,q)||Object.keys(LANGS).indexOf(a.dataset.code)-Object.keys(LANGS).indexOf(b.dataset.code)); items.forEach(x=>box.appendChild(x)); };
  Object.entries(LANGS).forEach(([code,name])=>{
    const li=document.createElement('li');li.tabIndex=0;li.role='option';li.dataset.code=code;li.textContent=name;
    const pick=()=>{try{localStorage.setItem('ftm-lang-manual','1')}catch(e){}applyLang(code);langMenu.classList.remove('open');langBtn.setAttribute('aria-expanded','false');};
    li.onclick=pick;li.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick();}};
    langList.appendChild(li);
    const b=document.createElement('button');b.dataset.code=code;b.textContent=name;b.onclick=()=>{try{localStorage.setItem('ftm-lang-manual','1')}catch(e){}applyLang(code)};mobileLang.appendChild(b);
  });

  langBtn.onclick=e=>{
    e.stopPropagation();
    if(window.innerWidth<=640){
      var mm=document.getElementById('mobileMenu'), bg=document.getElementById('burger');
      if(!mm) return;
      if(mm.classList.contains('open')){ mm.classList.remove('open'); if(bg)bg.setAttribute('aria-expanded','false'); return; }
      mm.classList.add('open'); if(bg)bg.setAttribute('aria-expanded','true');
      mobileLangSearch.value=''; mobileLang.querySelectorAll('button').forEach(b=>{b.hidden=false;});
      mobileLang.scrollIntoView({behavior:'smooth',block:'start'});
      return;
    }
    const o=langMenu.classList.toggle('open');langBtn.setAttribute('aria-expanded',o);
    if(o){ langSearch.value=''; filterLangs(); setTimeout(()=>langSearch.focus(),0); }
  };

  const langSearch=document.getElementById('langSearch'),langEmpty=document.getElementById('langEmpty');
  const filterLangs=()=>{
    const q=norm(langSearch.value.trim()); let n=0;
    langOrder(langList,'li',q); langList.querySelectorAll('li').forEach(li=>{ const ok=langMatch(li.dataset.code,q); li.hidden=!ok; if(ok)n++; });
    langEmpty.hidden=n>0;
  };
  langSearch.oninput=filterLangs;
  langSearch.onkeydown=e=>{ if(e.key==='Enter'){ const f=langList.querySelector('li:not([hidden])'); if(f){e.preventDefault();f.click();} } };
  const mobileLangSearch=document.getElementById('mobileLangSearch');
  mobileLangSearch.oninput=()=>{ const q=norm(mobileLangSearch.value.trim()); langOrder(mobileLang,'button[data-code]',q); mobileLang.querySelectorAll('button[data-code]').forEach(b=>{ b.hidden=!langMatch(b.dataset.code,q); }); };
  (function(){ let box=null; const tr=x=>(window.I18NE&&I18NE.t)?I18NE.t(x):x;
    const close=()=>{ if(box){ box.hidden=true; document.documentElement.classList.remove('alp-open'); } };
    const open=()=>{ if(box&&box._lang!==document.documentElement.lang){ box.remove(); box=null; } if(!box){ box=document.createElement('div'); box._lang=document.documentElement.lang; box.className='alp'; box.id='appLangPop'; box.setAttribute('role','dialog'); box.setAttribute('aria-modal','true');
        box.innerHTML='<div class="alp-card"><div class="alp-top"><b>'+tr('Language')+'</b><button type="button" class="alp-x" aria-label="'+tr('Close')+'">×</button></div><label class="lang-search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg><input type="search" placeholder="'+tr('Search language')+'" autocomplete="off" spellcheck="false" aria-label="'+tr('Search language')+'"></label><div class="alp-list" role="listbox"></div><p class="alp-empty" hidden>'+tr('No language found')+'</p></div>';
        document.body.appendChild(box); const L=box.querySelector('.alp-list'), inp=box.querySelector('input'), em=box.querySelector('.alp-empty');
        Object.entries(LANGS).forEach(([code,name])=>{ const b=document.createElement('button'); b.type='button'; b.dataset.code=code; b.innerHTML='<span>'+name+'</span><small>'+code.toUpperCase()+'</small>'; b.onclick=()=>{ try{localStorage.setItem('ftm-lang-manual','1')}catch(e){} applyLang(code); close(); }; L.appendChild(b); });
        const f=()=>{ const q=norm(inp.value.trim()); langOrder(L,'button',q); let n=0; L.querySelectorAll('button').forEach(b=>{ const ok=langMatch(b.dataset.code,q); b.hidden=!ok; if(ok) n++; }); em.hidden=n>0; };
        inp.oninput=f; inp.onkeydown=e=>{ if(e.key==='Enter'){ const x=L.querySelector('button:not([hidden])'); if(x){ e.preventDefault(); x.click(); } } if(e.key==='Escape') close(); };
        box.addEventListener('click',e=>{ if(e.target===box||e.target.closest('.alp-x')) close(); }); box._f=f; }
      const cur=document.documentElement.lang||'en'; box.querySelectorAll('.alp-list button').forEach(b=>b.classList.toggle('on',b.dataset.code===cur));
      box.hidden=false; document.documentElement.classList.add('alp-open'); const inp=box.querySelector('input'); inp.value=''; box._f(); setTimeout(()=>{ if(window.innerWidth>640) inp.focus(); },30); };
    const mount=()=>{ document.querySelectorAll('.app-who').forEach(w=>{ if(w.querySelector('.app-lang')) return; const b=document.createElement('button'); b.type='button'; b.className='app-lang'; b.setAttribute('aria-label',tr('Language')); b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg><span></span>'; b.onclick=e=>{ e.stopPropagation(); open(); }; const um=w.querySelector('.um'); w.insertBefore(b,um||null); });
      document.querySelectorAll('.app-lang span').forEach(x=>{ x.textContent=(document.documentElement.lang||'en').toUpperCase(); }); };
    window.FTM=window.FTM||{}; window.FTM.openLang=open; window.FTM.mountAppLang=mount;
    if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',mount); else mount();
    new MutationObserver(()=>document.querySelectorAll('.app-lang span').forEach(x=>{ x.textContent=(document.documentElement.lang||'en').toUpperCase(); })).observe(document.documentElement,{attributes:true,attributeFilter:['lang']}); })();
  mobileLangSearch.onkeydown=e=>{ if(e.key==='Enter'){ const f=mobileLang.querySelector('button:not([hidden])'); if(f){e.preventDefault();f.click();} } };
  document.addEventListener('click',e=>{if(!e.target.closest('.lang-wrap')){langMenu.classList.remove('open');langBtn.setAttribute('aria-expanded','false');}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){langMenu.classList.remove('open');langBtn.setAttribute('aria-expanded','false');}});

  const detectLang=()=>{
    const ALIAS={'tl':'fil','zh-hant':'zh-tw','zh-hk':'zh-tw','zh-mo':'zh-tw','zh-tw':'zh-tw','zh-hans':'zh','zh-cn':'zh','zh-sg':'zh','iw':'he','in':'id','pa-guru':'pa'};
    const list=(navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||'en']).map(x=>String(x).toLowerCase());
    for(const tag of list){
      const parts=tag.split('-');
      for(const k of [tag,parts.slice(0,2).join('-'),parts[0]]){const c=ALIAS[k]||k;if(LANGS[c])return c}
    }
    return 'en';
  };
  let saved='en';try{saved=localStorage.getItem('ftm-lang-manual')==='1'?(localStorage.getItem('ftm-lang')||'en'):detectLang()}catch(e){saved=detectLang()}
  try{const q=new URLSearchParams(location.search).get('lang');if(q&&LANGS[q]){saved=q;try{localStorage.setItem('ftm-lang',q);localStorage.setItem('ftm-lang-manual','1')}catch(e){}}}catch(e){}
  applyLang(LANGS[saved]?saved:'en');

  (()=>{
    const pen='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
    const F=[['cStartOut','cStart','amt','€'],['cRateOut','cRate','pct','%'],['cYearsOut','cYears','int',''],['ivcAmtO','ivcAmt','amt','€'],['ivcRetO','ivcRet','pct','%'],['ivcYearsO','ivcYears','int','']];
    F.forEach(([oid,sid,kind,unit])=>{
      const o=document.getElementById(oid),sl=document.getElementById(sid);if(!o||!sl)return;
      const box=document.createElement('span');box.className='calc-field';
      box.innerHTML=pen+'<input type="text" autocomplete="off" spellcheck="false">'+'<span class="u">'+(unit||'')+'</span>';
      const inp=box.querySelector('input');
      inp.setAttribute('inputmode',kind==='pct'&&+sl.min<0?'text':'decimal');
      inp.setAttribute('aria-label',window.FTM_T('{}, type a value',(o.closest('label')?o.closest('label').firstChild.textContent.trim():window.FTM_T('Value'))));
      o.after(box);o.classList.add('calc-out-hidden');
      box.addEventListener('click',()=>inp.focus());
      const show=()=>{if(document.activeElement===inp)return;const t=o.textContent.replace(/[€%\s]/g,'');inp.value=t};
      sl.addEventListener('input',show);show();
      new MutationObserver(show).observe(o,{childList:true,characterData:true,subtree:true});
      const clearExact=()=>{delete sl.dataset.exact};
      sl.addEventListener('pointerdown',clearExact);sl.addEventListener('keydown',clearExact);
      inp.addEventListener('focus',()=>{inp.select()});
      inp.addEventListener('input',()=>{const c=inp.value.replace(kind==='amt'?/[^0-9.,]/g:/[^0-9.,\-\u2212]/g,'');if(c!==inp.value)inp.value=c});
      const apply=()=>{
        let t=inp.value.trim();const neg=/^[-−]/.test(t);
        let n=kind==='amt'?parseInt(t.replace(/[^0-9]/g,''),10):parseFloat(t.replace(/\./g,'').replace(',','.').replace(/[^0-9.]/g,''));
        if(kind!=='amt'&&/^\-?\d+(\.\d+)?$/.test(t.replace('−','-')))n=Math.abs(parseFloat(t.replace('−','-')));
        if(isNaN(n)){inp.blur();show();return}
        if(neg)n=-n;
        if(kind==='amt'){const lo=+sl.dataset.lo,hi=+sl.dataset.hi;n=Math.min(hi,Math.max(lo,Math.round(n)));sl.dataset.exact=n;sl.value=Math.round(1000*Math.log(n/lo)/Math.log(hi/lo))}
        else{n=Math.min(+sl.max,Math.max(+sl.min,Math.round(n)));sl.value=n}
        sl.dispatchEvent(new Event('input',{bubbles:true}));
        inp.blur();show();
      };
      inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();apply()}if(e.key==='Escape'){inp.blur();show()}});
      inp.addEventListener('change',apply);
    });
  })();

  (()=>{
    const H=document.getElementById('clkH');if(!H)return;
    const M=document.getElementById('clkM'),S=document.getElementById('clkS'),T=document.getElementById('clkTime'),Z=document.getElementById('clkZone'),track=document.getElementById('czTrack');
    const off=d=>{const m=-d.getTimezoneOffset(),s=m>=0?'+':'−',a=Math.abs(m);return 'UTC'+(m?s+Math.floor(a/60)+(a%60?':'+String(a%60).padStart(2,'0'):''):'')};
    const ZONES=[['UTC','UTC'],['Los Angeles','America/Los_Angeles'],['Chicago','America/Chicago'],['New York','America/New_York'],['Toronto','America/Toronto'],['Mexico City','America/Mexico_City'],['São Paulo','America/Sao_Paulo'],['London','Europe/London'],['Paris','Europe/Paris'],['Frankfurt','Europe/Berlin'],['Zurich','Europe/Zurich'],['Lagos','Africa/Lagos'],['Johannesburg','Africa/Johannesburg'],['Cairo','Africa/Cairo'],['Nairobi','Africa/Nairobi'],['Istanbul','Europe/Istanbul'],['Moscow','Europe/Moscow'],['Riyadh','Asia/Riyadh'],['Dubai','Asia/Dubai'],['Karachi','Asia/Karachi'],['Mumbai','Asia/Kolkata'],['Jakarta','Asia/Jakarta'],['Singapore','Asia/Singapore'],['Hong Kong','Asia/Hong_Kong'],['Shanghai','Asia/Shanghai'],['Seoul','Asia/Seoul'],['Tokyo','Asia/Tokyo'],['Sydney','Australia/Sydney'],['Auckland','Pacific/Auckland']];
    const BULL='<span class="cz-bull" aria-hidden="true"><svg viewBox="0 0 64 48" fill="currentColor"><path d="M4 6c3 8 9 12 16 12h2c-3 2-5 6-5 10 0 7 6 12 12 14v4h6v-4c6-2 12-7 12-14 0-4-2-8-5-10h2c7 0 13-4 16-12-5 3-10 4-15 3-3-1-6-2-10-2H29c-4 0-7 1-10 2-5 1-10 0-15-3zm22 20a2.5 2.5 0 110 5 2.5 2.5 0 010-5zm12 0a2.5 2.5 0 110 5 2.5 2.5 0 010-5z"/></svg><span>Bullish</span></span>';
    const fmt={};ZONES.forEach(([,tz])=>{try{fmt[tz]={t:new Intl.DateTimeFormat('en-GB',{timeZone:tz,hour:'2-digit',minute:'2-digit',hour12:false}),o:new Intl.DateTimeFormat('en-GB',{timeZone:tz,timeZoneName:'shortOffset'})}}catch(e){}});
    const zoneOff=(tz,d)=>{try{const p=fmt[tz].o.formatToParts(d).find(x=>x.type==='timeZoneName');return p?p.value.replace('GMT','UTC').replace('-','−'):''}catch(e){return ''}};
    const item=(name,tz,d,hid)=>`<span class="cz"${hid?' aria-hidden="true"':''}><span data-no-i18n>${name}</span><b>${fmt[tz]?fmt[tz].t.format(d):''}</b><small>${tz==='UTC'?'UTC':zoneOff(tz,d)}</small></span>`;
    let lastMin=-1;
    const tick=()=>{if(document.hidden||window.__ftmAppOpen)return;const d=new Date(),h=d.getHours(),m=d.getMinutes(),s=d.getSeconds();
      H.setAttribute('transform',`rotate(${(h%12)*30+m*.5} 100 100)`);M.setAttribute('transform',`rotate(${m*6+s*.1} 100 100)`);S.setAttribute('transform',`rotate(${s*6} 100 100)`);
      T.textContent=[h,m,s].map(x=>String(x).padStart(2,'0')).join(':');
      const zl=(window.FTM_I18N?FTM_I18N.t('Your local time'):'Your local time')+' · '+off(d);if(Z.textContent!==zl)Z.textContent=zl;
      if(m!==lastMin){lastMin=m;
        const row=ZONES.filter(([,tz])=>fmt[tz]).map(([n,tz])=>item(n,tz,d,false)).join(''),rowh=ZONES.filter(([,tz])=>fmt[tz]).map(([n,tz])=>item(n,tz,d,true)).join('');
        track.innerHTML=row+BULL+rowh+BULL.replace('class="cz-bull"','class="cz-bull"');}
    };
    tick();setInterval(tick,1000);
  })();

  document.querySelectorAll('.marquee').forEach(m=>{
    const on=()=>m.classList.add('held'),off=()=>m.classList.remove('held');
    m.addEventListener('touchstart',on,{passive:true});
    ['touchend','touchcancel'].forEach(ev=>m.addEventListener(ev,off,{passive:true}));
  });


  (()=>{
    const logAmt=el=>{if(el.dataset.exact)return +el.dataset.exact;const lo=+el.dataset.lo,hi=+el.dataset.hi,v=lo*Math.pow(hi/lo,+el.value/1000),q=Math.pow(10,Math.max(2,Math.floor(Math.log10(v))-1));return Math.min(hi,Math.max(lo,Math.round(v/q)*q))};
    const st=document.getElementById('cStart'),rt=document.getElementById('cRate'),yr=document.getElementById('cYears');
    if(!st)return;
    const eur=n=>window.FTM.nfmt(window.FTM_NUMLOCALE||'en-GB').format(Math.round(n))+'€';
    const calc=()=>{
      const P=logAmt(st),r=+rt.value/100,Y=+yr.value;
      document.getElementById('cStartOut').textContent=eur(P);
      document.getElementById('cRateOut').textContent=rt.value+'%';
      document.getElementById('cYearsOut').textContent=Y;
      const series=[];for(let i=0;i<=Y;i++)series.push(P*Math.pow(1+r,i));
      const end=series[Y];
      document.getElementById('cResult').textContent=eur(end);
      document.getElementById('cGain').textContent='+'+eur(end-P)+' growth';
      document.getElementById('cPct').textContent='+'+Math.round((end-P)/P*100).toLocaleString(window.FTM_NUMLOCALE||'en-GB')+'%';
      const bars=document.getElementById('cBars');
      if(bars){ const step=Math.max(1,Math.ceil(Y/12)); let h='';
        for(let i=step;i<=Y;i+=step) h+='<div class="lt-bar"><i style="height:'+Math.max(4,Math.round(series[i]/end*1000)/10)+'%"></i><span>'+i+'</span></div>';
        if(bars.innerHTML!==h) bars.innerHTML=h; }
      const ln=document.getElementById('cLine');
      if(ln){ const W=300,H=120,max=Math.max(...series);
        const pts=series.map((v,i)=>[i*(W/Y||0),H-6-(v/max)*(H-12)]);
        ln.setAttribute('points',pts.map(p=>p.join(',')).join(' '));
        document.getElementById('cArea').setAttribute('d','M'+pts.map(p=>p.join(' ')).join(' L ')+` L ${W} ${H} L 0 ${H} Z`); }
    };
    [st,rt,yr].forEach(i=>i.addEventListener('input',calc));calc();
  })();

  (()=>{
    const texts=[...document.querySelectorAll('.market-text')],phones=[...document.querySelectorAll('.market-stage .phone')];
    if(!texts.length)return;
    let cur=-1;
    const set=i=>{if(i===cur)return;cur=i;phones.forEach((p,k)=>{p.classList.toggle('active',k===i);p.classList.toggle('prev',k<i);});};
    const pick=()=>{const mid=innerHeight/2;let best=0,bd=Infinity;texts.forEach((t,k)=>{const r=t.getBoundingClientRect();const d=Math.abs((r.top+r.bottom)/2-mid);if(d<bd){bd=d;best=k;}});set(best);};
    let raf=0;const onScroll=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;pick();});};
    addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);pick();
  })();

  (function(){
    var overlay=document.getElementById('authOverlay'),app=document.getElementById('appView');
    var form=document.getElementById('authForm'),err=document.getElementById('authError');
    var emailEl=document.getElementById('authEmail'),passEl=document.getElementById('authPass');
    if(!overlay)return;
    var LIVE = window.FTM && window.FTM.auth && window.FTM.auth.ready();

    var ACCOUNTS={'sam@example.com':['auto'],'demo@ftm.com':['auto'],'ftmwebnation@gmail.com':['auto','invest'],'investor@example.com':['invest']};

    var otpStage = 'email';
    if(LIVE){
      document.getElementById('authPassRow').hidden=true;
      document.getElementById('authSub').textContent='Log in with the email on your FTM account. We’ll email you a code.';
    }

    function open(){
      overlay.hidden=false;err.hidden=true;document.body.style.overflow='hidden';
      if(LIVE) showEmailStage();
      setTimeout(function(){emailEl.focus();},50);
    }
    function close(){overlay.hidden=true;document.body.style.overflow='';try{ if(window.FTM.pk) window.FTM.pk.stopQuiet(); }catch(e){}}
    window.FTM=window.FTM||{};
    window.FTM.pk=(function(){
      function b2a(b){ var s='',u=new Uint8Array(b); for(var i=0;i<u.length;i++) s+=String.fromCharCode(u[i]); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
      function a2b(s){ s=String(s).replace(/-/g,'+').replace(/_/g,'/'); while(s.length%4) s+='='; var r=atob(s), u=new Uint8Array(r.length); for(var i=0;i<r.length;i++) u[i]=r.charCodeAt(i); return u.buffer; }
      var sup=null;
      function supported(){
        if(sup) return sup;
        var ok=window.PublicKeyCredential && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable && /(^|\.)ftmwealthnation\.com$/.test(location.hostname);
        sup=(ok ? PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(function(){ return false; }) : Promise.resolve(false)).then(function(v){ supOk=!!v; return v; });
        return sup;
      }
      function post(body,tok){
        var h={'content-type':'application/json'}; if(tok) h.authorization='Bearer '+tok;
        return fetch('/api/v1/passkey',{method:'POST',headers:h,body:JSON.stringify(body)}).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if(!r.ok||!j.ok){ var e=new Error(j.error||'PASSKEY_FAILED'); e.code=j.error; throw e; } return j; }); });
      }
      function cred(c){
        var r=c.response, o={id:c.id, rawId:b2a(c.rawId), type:c.type, clientExtensionResults:c.getClientExtensionResults?c.getClientExtensionResults():{}, response:{clientDataJSON:b2a(r.clientDataJSON)}};
        if(c.authenticatorAttachment) o.authenticatorAttachment=c.authenticatorAttachment;
        if(r.attestationObject){ o.response.attestationObject=b2a(r.attestationObject); o.response.transports=r.getTransports?r.getTransports():[]; }
        if(r.authenticatorData){ o.response.authenticatorData=b2a(r.authenticatorData); o.response.signature=b2a(r.signature); if(r.userHandle) o.response.userHandle=b2a(r.userHandle); }
        return o;
      }
      function token(){ return (window.FTM.auth&&window.FTM.auth.getAccessToken) ? Promise.resolve(window.FTM.auth.getAccessToken()) : Promise.reject(new Error('NO_AUTH')); }
      function mark(on){ try{ if(on) localStorage.setItem('ftm_pk_on','1'); else localStorage.removeItem('ftm_pk_on'); }catch(e){} }
      var FRESH=120000, regPre=null, logPre=null, supOk=null;
      function pubCreate(o){ return {challenge:a2b(o.challenge), rp:o.rp, user:{id:a2b(o.user.id), name:o.user.name, displayName:o.user.displayName}, pubKeyCredParams:o.pubKeyCredParams, timeout:o.timeout, attestation:o.attestation||'none', authenticatorSelection:o.authenticatorSelection,
              excludeCredentials:(o.excludeCredentials||[]).map(function(x){ return {id:a2b(x.id), type:'public-key', transports:x.transports}; })}; }
      function myId(){ try{ return localStorage.getItem('ftm_pk_id')||''; }catch(e){ return ''; } }
      function keepId(id){ try{ if(id) localStorage.setItem('ftm_pk_id',id); else localStorage.removeItem('ftm_pk_id'); }catch(e){} }
      var pickAll=false;
      function pubGet(o,any){ var id=(!any && !pickAll)?myId():''; return {challenge:a2b(o.challenge), rpId:o.rpId, timeout:o.timeout, userVerification:o.userVerification||'required', allowCredentials:id?[{id:a2b(id), type:'public-key', transports:['internal']}]:[]}; }
      function prepRegister(){ if(regPre && regPre.j && Date.now()-regPre.at<FRESH) return Promise.resolve(regPre);
        return token().then(function(t){ return post({action:'register-options'},t).then(function(j){ regPre={j:j,t:t,at:Date.now()}; return regPre; }); }); }
      function prepLogin(){ if(logPre && logPre.j && Date.now()-logPre.at<FRESH) return Promise.resolve(logPre);
        return post({action:'login-options'}).then(function(j){ logPre={j:j,at:Date.now()}; return logPre; }); }
      function doRegister(p){ regPre=null; return navigator.credentials.create({publicKey:pubCreate(p.j.options)}).then(function(c){ return post({action:'register-verify', state:p.j.state, response:cred(c)},p.t).then(function(r){ keepId(c.id); return r; }); }); }
      var quiet=null;
      function stopQuiet(){ if(quiet){ try{ quiet.abort(); }catch(e){} quiet=null; } }
      function doLogin(p){ logPre=null; stopQuiet(); var named=!pickAll && !!myId();
        return navigator.credentials.get({publicKey:pubGet(p.j.options)}).then(function(c){ pickAll=false; return post({action:'login-verify', state:p.j.state, response:cred(c)}).then(function(r){ keepId(c.id); return r; }); },
          function(e){ if(named && e && e.name==='NotAllowedError') pickAll=true; throw e; }); }
      function quietLogin(){
        if(!window.PublicKeyCredential || !PublicKeyCredential.isConditionalMediationAvailable) return Promise.resolve(null);
        return PublicKeyCredential.isConditionalMediationAvailable().then(function(ok){ if(!ok) return null;
          return post({action:'login-options'}).then(function(j){ stopQuiet(); var ac=new AbortController(); quiet=ac;
            return navigator.credentials.get({publicKey:pubGet(j.options,true), mediation:'conditional', signal:ac.signal}).then(function(c){ if(quiet===ac) quiet=null;
              return post({action:'login-verify', state:j.state, response:cred(c)}).then(function(r){ keepId(c.id); return window.FTM.auth.verifyTokenHash(r.token_hash); }).then(function(r){ mark(true); return r; }); }); }); })
          .catch(function(e){ if(e && e.name==='AbortError') return null; throw e; });
      }
      function register(){
        var p=(regPre && regPre.j && Date.now()-regPre.at<FRESH) ? regPre : null;
        return (p ? doRegister(p) : prepRegister().then(doRegister))
          .then(function(r){ mark(true); setTimeout(function(){ prepRegister().catch(function(){}); },0); return r; }, function(e){ if(e && e.name==='InvalidStateError'){ mark(true); return {ok:true, already:true}; } throw e; });
      }
      function login(){
        var p=(logPre && logPre.j && Date.now()-logPre.at<FRESH) ? logPre : null;
        return (p ? doLogin(p) : prepLogin().then(doLogin))
          .then(function(r){ return window.FTM.auth.verifyTokenHash(r.token_hash); }).then(function(r){ mark(true); return r; })
          .catch(function(e){ setTimeout(function(){ prepLogin().catch(function(){}); },0); throw e; });
      }
      function anySupport(){ return !!(window.PublicKeyCredential && navigator.credentials && /(^|\.)ftmwealthnation\.com$/.test(location.hostname)); }
      function status(){ return token().then(function(t){ return post({action:'status'},t); }); }
      function off(){ return token().then(function(t){ return post({action:'remove-all'},t); }).then(function(r){ mark(false); return r; }); }
      return {supNow:function(){ return supOk; }, fresh:function(){ return !!(logPre && logPre.j && Date.now()-logPre.at<FRESH); }, supported:supported, anySupport:anySupport, quietLogin:quietLogin, stopQuiet:stopQuiet, prepLogin:prepLogin, prepRegister:prepRegister, register:register, login:login, status:status, off:off, isOn:function(){ try{ return localStorage.getItem('ftm_pk_on')==='1'; }catch(e){ return false; } }};
    })();

    document.querySelectorAll('.js-login').forEach(function(b){b.addEventListener('click',function(e){
      e.preventDefault();

      if(LIVE && window.FTM && FTM.session && FTM.session.email){
        if(!ftmIdleExpired()){ window.FTM.auth.restoreSession().then(function(r){ if(r){ FTM.session={email:r.email,products:r.products,name:r.name||''}; enter(r.email,r.products,false,r.name); } else { FTM.session=null; open(); } }).catch(function(){ enter(FTM.session.email, FTM.session.products, false); }); return; }
        FTM.session=null; try{ window.FTM.auth.signOut(); }catch(e3){}
      }
      open();
    });});
    window.FTM_loginWired=true;

    document.getElementById('authClose').addEventListener('click',close);
    overlay.addEventListener('click',function(e){if(e.target===overlay)close();});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!overlay.hidden)close();});
    document.getElementById('authToPricing').addEventListener('click',close);
    function fail(msg){err.classList.remove('ok');err.textContent=msg;err.hidden=false;}

    function isNetworkError(e){
      var m=(e&&e.message||'').toLowerCase();
      return m.indexOf('load failed')>-1 || m.indexOf('failed to fetch')>-1 ||
             m.indexOf('network')>-1 || m.indexOf('networkerror')>-1;
    }
    function authFail(e2,fallback){
      if(isNetworkError(e2)){
        try{
          window.FTM.auth.configure('https://wawyfgstobnjqwpnylhu.supabase.co','sb_publishable_reT6pj68ulwy1pz_jdtBXA_boaMaHvM');
        }catch(e3){}
        fail('Connection hiccup. Check your signal and tap Log in again.');
        return;
      }
      fail((e2&&e2.message)||fallback);
    }

    var otpEl=document.getElementById('authOtp'), submitBtn=document.getElementById('authSubmit');

    function showEmailStage(){
      otpStage='email';
      document.getElementById('authEmailRow').hidden=false;
      document.getElementById('authPassRow').hidden=false;
      emailEl.disabled=false;
      document.getElementById('authOtpRow').hidden=true;
      document.getElementById('authOtpBackRow').hidden=true;
      document.getElementById('authPwToggleRow').hidden=false;
      document.getElementById('authSub').textContent='';
      submitBtn.textContent='Continue';
      submitBtn.hidden=false;
      err.hidden=true;
    }
    function showCodeStage(mail){
      otpStage='code';
      document.getElementById('authEmailRow').hidden=true;
      document.getElementById('authPassRow').hidden=true;
      document.getElementById('authOtpRow').hidden=false;
      document.getElementById('authOtpSentTo').textContent=window.FTM_T('Code sent to {}. It expires shortly, so enter it soon.',mail);
      document.getElementById('authOtpBackRow').hidden=false;
      document.getElementById('authOtpBack').textContent=window.FTM_T('Use a different email, or resend the code');
      document.getElementById('authPwToggleRow').hidden=true;
      submitBtn.textContent='Verify & log in';
      submitBtn.hidden=false;
      err.hidden=true;
      otpEl.value='';
      setTimeout(function(){otpEl.focus();},50);
    }

    function showResetStage(){
      otpStage='reset';
      document.getElementById('authEmailRow').hidden=false;
      document.getElementById('authPassRow').hidden=true;
      document.getElementById('authOtpRow').hidden=true;
      document.getElementById('authOtpBackRow').hidden=false;
      document.getElementById('authOtpBack').textContent=window.FTM_T('Back to log in');
      document.getElementById('authPwToggleRow').hidden=true;
      document.getElementById('authSub').textContent='Enter the email on your FTM account and we’ll send a link to reset your password.';
      submitBtn.textContent='Send reset link';
      submitBtn.hidden=false;
      err.hidden=true;
      setTimeout(function(){emailEl.focus();},50);
    }
    if(LIVE){
      document.getElementById('authOtpBack').addEventListener('click',function(e){
        e.preventDefault();
        showEmailStage(); emailEl.focus();
      });
      document.getElementById('authPwToggle').addEventListener('click',function(e){
        e.preventDefault();
        showResetStage();
      });
    }

    var MEM={};
    function loadPw(){ try{ return JSON.parse(localStorage.getItem('ftm-preview-pw')||'{}'); }catch(e){ return MEM; } }
    function savePw(o){ try{ localStorage.setItem('ftm-preview-pw',JSON.stringify(o)); }catch(e){ MEM=o; } }
    function makeSalt(){ var a=new Uint8Array(12); (window.crypto||{getRandomValues:function(x){for(var i=0;i<x.length;i++)x[i]=Math.floor(Math.random()*256);}}).getRandomValues(a); return Array.prototype.map.call(a,function(x){return ('0'+x.toString(16)).slice(-2);}).join(''); }
    function hashPw(pw,salt){
      if(window.crypto&&window.crypto.subtle){
        return crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+pw)).then(function(b){
          return Array.prototype.map.call(new Uint8Array(b),function(x){return ('0'+x.toString(16)).slice(-2);}).join('');
        });
      }
      var h=5381,t=salt+':'+pw; for(var i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))|0; return Promise.resolve('x'+h);
    }
    function toast(msg){
      var t=document.createElement('div'); t.className='ftm-toast'; t.textContent=msg; document.body.appendChild(t);
      setTimeout(function(){ t.style.transition='opacity .4s'; t.style.opacity='0'; setTimeout(function(){t.remove();},450); },5200);
    }
    function enter(mail,products,first,name){
      setTimeout(function(){ try{ if(window.FTM&&FTM.loginCheck) FTM.loginCheck(); }catch(e){} },1200);

      close(); passEl.value='';
      window.FTM=window.FTM||{};
      var keepName=(FTM.session&&FTM.session.email===mail&&FTM.session.name)||'';
      FTM.session={email:mail,products:products,name:name||keepName};
      var wish=null; try{ wish=sessionStorage.getItem('ftm_open'); }catch(e){}
      if(wish==='invest') FTM.openArea('invest');
      else if(products && products.length) FTM.openArea(products[0]);
      else FTM.openArea('auto');
      var held=null; try{ held=sessionStorage.getItem('ftm_view'); }catch(e){}
      if(!/^(metrics|perf|calendar|board|community|aff|prop|kyc|port|earn|accounts|sessions|charts|staff)$/.test(held||'')) held=null;
      if(FTM.showView && !wish && !(products && products[0]==='invest')) FTM.showView(held||'metrics');
      if(FTM.showView && wish && /^(perf|calendar|board|community|aff|prop|shares|kyc|port|earn|accounts|sessions)$/.test(wish)) setTimeout(function(){ FTM.showView(wish); try{ sessionStorage.removeItem('ftm_open'); }catch(e){} },240);
      if(first) toast('Password set. Use it next time you log in. You can change it any time with Change password.');
      if(LIVE && products && products.length && !window.__ftmWelcomed && window.FTM.auth && window.FTM.auth.getAccessToken){
        window.__ftmWelcomed=1;
        window.FTM.auth.getAccessToken().then(function(t){ if(t) fetch('/api/v1/customer/welcome',{method:'POST',headers:{Authorization:'Bearer '+t}}).catch(function(){}); }).catch(function(){});
      }
      return (LIVE && window.FTM.loadLive) ? window.FTM.loadLive() : Promise.resolve();
    }

    var pendingPwSuccess = null;
    function pwEmailMode(on){ var f=document.getElementById('pwFields'), sv=document.getElementById('pwSave'), sd=document.getElementById('pwSend'); if(f) f.hidden=!!on; if(sv) sv.hidden=!!on; if(sd){ sd.hidden=!on; sd.disabled=false; } }
    function promptSetPassword(r, invited){
      close(); pwEmailMode(false);
      var pwm=document.getElementById('pwModal');
      document.getElementById('pwTitle').textContent = invited ? 'Welcome to FTM — create your password' : 'Set a password for next time';
      var paidWelcome = !!(r.products&&r.products.length) && !!(window.FTM.auth.fromPaymentEmail && window.FTM.auth.fromPaymentEmail());
      document.querySelector('#pwModal .hint').textContent = (invited && !paidWelcome && r.products && r.products.length)
        ? 'Your FTM account is ready. Choose a password of at least 8 characters to finish setting up and log straight in.'
        : (invited && !paidWelcome)
        ? 'Your FTM account is ready. Choose a password of at least 8 characters to finish setting up and log straight in.'
        : invited
        ? 'Your payment went through and your account is ready. Choose a password of at least 8 characters to finish setting up and log straight in.'
        : 'You logged in with an emailed code. Set a password now so you can skip that step next time — or keep using the code, entirely up to you.';
      document.getElementById('pwCurRow').hidden=true;
      document.getElementById('pwSkipRow').hidden=!!invited;
      ['pwCur','pwNew','pwNew2'].forEach(function(i){document.getElementById(i).value='';});
      document.getElementById('pwErr').hidden=true; document.getElementById('pwOk').hidden=true;
      pwm.hidden=false;
      setTimeout(function(){document.getElementById('pwNew').focus();},40);

      function proceed(){
        document.getElementById('pwSkipRow').hidden=true;
        document.getElementById('pwTitle').textContent='Set your password';
        document.querySelector('#pwModal .hint').textContent='Choose a password of at least 8 characters. You can also keep logging in with an emailed code instead — setting one here is optional.';
        enter(r.email,r.products,false,r.name);
      }
      document.getElementById('pwSkip').addEventListener('click',function(e){ e.preventDefault(); pwm.hidden=true; proceed(); },{once:true});

      pendingPwSuccess = proceed;
    }

    window.FTM_signupCode=function(mail, code){
      if(!(window.FTM && FTM.auth && FTM.auth.verifyOtp)) return Promise.reject(new Error('not ready'));
      return window.FTM.auth.verifyOtp(mail, code, ['invite','recovery','magiclink','email','signup']).then(function(r){
        if(r.passwordSet) return enter(r.email,r.products,false,r.name);
        promptSetPassword(r, true);
      });
    };

    if(LIVE){
      form.addEventListener('submit',function(e){
        e.preventDefault();
        err.hidden=true;
        if(otpStage==='email'){
          var mail=emailEl.value.trim().toLowerCase(), pwVal=passEl.value;
          if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail))return fail('Enter a valid email address.');
          submitBtn.disabled=true;
          if(pwVal){

            window.FTM.auth.signInWithPassword(mail,pwVal).then(function(r){
              submitBtn.disabled=false;
              enter(r.email,r.products,false,r.name);
            }).catch(function(e2){ submitBtn.disabled=false; authFail(e2,'That password isn’t correct for this email.'); });
          } else {
            window.FTM.auth.sendOtp(mail).then(function(){
              submitBtn.disabled=false;
              showCodeStage(mail);
            }).catch(function(){

              submitBtn.disabled=false;
              showCodeStage(mail);
            });
          }
        } else if(otpStage==='reset'){
          var mail4=emailEl.value.trim().toLowerCase();
          if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail4))return fail('Enter a valid email address.');
          submitBtn.disabled=true;
          var showSent=function(){
            submitBtn.disabled=false;
            document.getElementById('authSub').textContent='If {} has an FTM account, we’ve sent a link to reset the password. Check your inbox.'.replace('{}',mail4);
            submitBtn.hidden=true;
          };
          window.FTM.auth.resetPassword(mail4).then(showSent).catch(function(e2){

            if(isNetworkError(e2)){ submitBtn.disabled=false; authFail(e2,'Could not send that.'); }
            else showSent();
          });
        } else {
          var mail2=emailEl.value.trim().toLowerCase(), code=otpEl.value.trim();
          if(!/^\d{4,10}$/.test(code))return fail('Enter the code from your email.');
          submitBtn.disabled=true;
          window.FTM.auth.verifyOtp(mail2,code).then(function(r){
            submitBtn.disabled=false;
            if(r.passwordSet) enter(r.email,r.products,false,r.name);
            else promptSetPassword(r);
          }).catch(function(e2){ submitBtn.disabled=false; authFail(e2,'Could not verify that code.'); });
        }
      });

      (function(){
        var row=document.getElementById('authPkRow'), b=document.getElementById('authPk'); if(!row||!b||!window.FTM.pk) return;
        var P0=window.FTM.pk; row.hidden=true;
        var warm=function(){ var ov=document.getElementById('authOverlay'); if(P0.isOn() && !(window.FTM.session&&window.FTM.session.email) && !document.hidden && (!ov||ov.hidden)) P0.supported().then(function(ok){ if(ok) P0.prepLogin().catch(function(){}); }); };
        warm(); setInterval(warm,100000); document.addEventListener('visibilitychange',warm);
        var quietGo=function(){ if(P0._q) return; P0._q=1; P0.quietLogin().then(function(r){ P0._q=0; if(r) enter(r.email,r.products,false,r.name); }).catch(function(){ P0._q=0; }); };
        var sync=function(){ var pr=document.getElementById('authPassRow'), orow=document.getElementById('authOtpRow'), er=document.getElementById('authEmailRow');
          var loginMode=!!(pr && !pr.hidden && orow && orow.hidden && er && !er.hidden), P=P0, ov=document.getElementById('authOverlay'), open=!(ov&&ov.hidden);
          row.hidden=true; if(!open){ P._auto=0; return; } if(!(loginMode && P.isOn())) return;
          if(!P._auto && P.supNow()===true){ P._auto=1; var er2=document.getElementById('authError'); if(er2) er2.hidden=true;
            P._busy=1; P.login().then(function(r){ P._busy=0; enter(r.email,r.products,false,r.name); }).catch(function(e2){ P._busy=0; var c=e2&&(e2.code||e2.name);
              if(c==='UNKNOWN_PASSKEY') fail('This device has no FTM Face ID yet. Log in with your email once, then turn on Face ID in the menu.'); quietGo(); });
            return; }
          P.supported().then(function(ok){ if(ok){ P.prepLogin().catch(function(){}); if(!P._busy) quietGo(); } }); };
        sync(); new MutationObserver(sync).observe(document.getElementById('authForm'),{attributes:true,subtree:true,attributeFilter:['hidden']});
        new MutationObserver(sync).observe(document.getElementById('authOverlay'),{attributes:true,attributeFilter:['hidden']});
        b.addEventListener('click',function(){
          b.disabled=true; var er2=document.getElementById('authError'); if(er2) er2.hidden=true;
          window.FTM.pk.login().then(function(r){ b.disabled=false; enter(r.email,r.products,false,r.name); })
            .catch(function(e2){ b.disabled=false; var c=e2&&(e2.code||e2.name);
              fail(c==='UNKNOWN_PASSKEY'?'This device has no FTM Face ID yet. Log in with your email once, then turn on Face ID in the menu.':(c==='NotAllowedError'?'Face ID was cancelled or timed out. Tap the button to try again.':'Face ID login did not work. Log in with your email instead.')); });
        });
      })();

      var wasInApp=false; try{ wasInApp = sessionStorage.getItem('ftm_in_app')==='1'; }catch(e2){}

      if(ftmIdleExpired()){ wasInApp=false; try{ sessionStorage.removeItem('ftm_in_app'); sessionStorage.removeItem('ftm_view'); sessionStorage.removeItem('ftm_staff_tab'); localStorage.removeItem('ftm_app_seen'); }catch(e4){}
        try{ window.FTM.auth.signOut(); }catch(e5){} }
      var lift=function(){ document.documentElement.classList.remove('ftm-restoring'); };
      setTimeout(lift,5000);
      (ftmIdleExpiredAtLoad?Promise.resolve(null):window.FTM.auth.restoreSession()).then(function(r){
        if(r){
          if(wasInApp){

            return enter(r.email,r.products,false,r.name).then(lift);
          }
          window.FTM=window.FTM||{}; FTM.session={email:r.email,products:r.products,name:r.name||''};
        }
        lift();
      }).catch(function(e2){ console.warn('FTM.auth: session restore failed:', e2); lift(); });

      window.FTM.auth.onPasswordRecovery(function(kind){
        if(kind==='login'){
          if(history.replaceState) history.replaceState(null,'',location.pathname);
          window.FTM.auth.restoreSession().then(function(r){
            lift();
            if(!r) return;
            window.FTM=window.FTM||{}; FTM.session={email:r.email,products:r.products,name:r.name||''};
            if(r.passwordSet) enter(r.email,r.products,false,r.name); else promptSetPassword(r);
          }).catch(function(){ lift(); });
          return;
        }
        if(kind==='invite'){
          if(history.replaceState) history.replaceState(null,'',location.pathname);
          window.FTM.auth.restoreSession().then(function(r){
            lift();
            if(r) promptSetPassword(r, true);
          }).catch(function(){ lift(); });
          return;
        }
        close();
        var pwm=document.getElementById('pwModal');
        pwEmailMode(false); document.getElementById('pwTitle').textContent='Reset your password';
        document.querySelector('#pwModal .hint').textContent='Choose a new password for your FTM account.';
        pendingPwSuccess=function(){ window.FTM.auth.restoreSession().then(function(r){ if(r){ window.FTM=window.FTM||{}; FTM.session={email:r.email,products:r.products,name:r.name||''}; enter(r.email,r.products,false,r.name); } }).catch(function(){}); };
        document.getElementById('pwCurRow').hidden=true;
        document.getElementById('pwSkipRow').hidden=true;
        ['pwCur','pwNew','pwNew2'].forEach(function(i){document.getElementById(i).value='';});
        document.getElementById('pwErr').hidden=true; document.getElementById('pwOk').hidden=true;
        pwm.hidden=false;
        lift();
        if(history.replaceState) history.replaceState(null,'',location.pathname+location.search);
        setTimeout(function(){document.getElementById('pwNew').focus();},40);
      });

      (function(){
        var q=location.search||'', h=location.hash||'';
        if(!/(^#|&)error/.test(h)) return;
        var setpw=/[?&]setpw=1(&|$)/.test(q);
        var m=q.match(/[?&]e=([^&#]+)/), mail=m?decodeURIComponent(m[1]):'';
        if(history.replaceState) history.replaceState(null,'',location.pathname);
        if(setpw && mail) fetch('/api/v1/password-link',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:mail,free:/[?&]free=1(&|$)/.test(q)})}).catch(function(){});
        lift(); open();
        if(mail) emailEl.value=mail;
        if(!setpw){ passEl.value=''; document.getElementById('authPassRow').hidden=true; var tg=document.getElementById('authPwToggleRow'); if(tg) tg.hidden=true; }
        var msg=setpw
          ? 'This link has expired or was already used. We have emailed you a new one: open the newest FTM email and tap Create my password. Or log in now: leave the password empty and tap Continue to get a code.'
          : 'This link has expired or was already used. Enter your email below and tap Continue: we will send you a new code to log in.';
        document.getElementById('authSub').textContent=(typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(msg):msg;
      })();
      (function(){
        var e0=window.FTM_earlyLogin; if(!e0) return;
        if(overlay.hidden) return;
        var typed=otpEl?otpEl.value:'';
        emailEl.value=e0.mail;
        showCodeStage(e0.mail);
        if(typed&&otpEl) otpEl.value=typed;
      })();
    } else {
      form.addEventListener('submit',function(e){
        e.preventDefault();
        var mail=emailEl.value.trim().toLowerCase(), pw=passEl.value;
        if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail))return fail('Enter a valid email address.');
        if(!pw)return fail('Enter your password.');
        var db=loadPw(), rec=db[mail];
        if(!rec){
          if(pw.length<8)return fail('Choose a password of at least 8 characters. This first password becomes your password.');
          var salt=makeSalt();
          hashPw(pw,salt).then(function(h){ db[mail]={salt:salt,hash:h}; savePw(db); enter(mail,ACCOUNTS[mail]||[],true); });
        } else {
          hashPw(pw,rec.salt).then(function(h){ if(h!==rec.hash)return fail('That password is not correct.'); enter(mail,ACCOUNTS[mail]||[],false); });
        }
      });
    }
    var authResetBtn=document.getElementById('authReset');
    if(!LIVE){ document.getElementById('authFirstTimeHint').hidden=false; }
    if(LIVE || !authResetBtn){ if(authResetBtn) authResetBtn.hidden=true; }
    else {
      authResetBtn.addEventListener('click',function(){
        try{ localStorage.removeItem('ftm-preview-pw'); }catch(e){} MEM={};
        err.hidden=false; err.textContent='Saved preview passwords cleared. Your next log in sets a new password.';
      });
    }

    var pwm=document.getElementById('pwModal');
    function pwErr(m){ var x=document.getElementById('pwErr'); x.textContent=m; x.hidden=false; document.getElementById('pwOk').hidden=true; }
    if(LIVE){

      document.getElementById('pwCurRow').hidden=true;
      document.getElementById('pwTitle').textContent='Set your password';
      document.querySelector('#pwModal .hint').textContent='Choose a password of at least 8 characters. You can also keep logging in with an emailed code instead — setting one here is optional.';
    }
    document.querySelectorAll('.js-pw').forEach(function(b){ b.addEventListener('click',function(){
      ['pwCur','pwNew','pwNew2'].forEach(function(i){document.getElementById(i).value='';});
      document.getElementById('pwErr').hidden=true; document.getElementById('pwOk').hidden=true;
      if(LIVE){ pwEmailMode(true); document.getElementById('pwSkipRow').hidden=true; document.getElementById('pwTitle').textContent='Change password';
        document.querySelector('#pwModal .hint').textContent='For your safety, we email you a link to change your password. Open it on any device and choose your new password there.'; }
      pwm.hidden=false; setTimeout(function(){document.getElementById(LIVE?'pwSend':'pwCur').focus();},40);
    }); });
    document.getElementById('pwSend').addEventListener('click',function(){
      var sd=this, mail=(window.FTM&&FTM.session&&FTM.session.email)||'', tr=function(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; }; if(!mail||sd.disabled) return; sd.disabled=true;
      var ok=document.getElementById('pwOk'), er=document.getElementById('pwErr'); er.hidden=true;
      fetch('/api/v1/auth-email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:mail,mode:'reset'})}).then(function(r){ if(!r.ok) throw new Error('send'); return r.json(); }).then(function(){
        ok.textContent=tr('We emailed a link to {}. Open it to choose your new password. Your current password keeps working until then.').replace('{}',mail); ok.hidden=false;
        setTimeout(function(){ sd.disabled=false; },60000);
      }).catch(function(){ sd.disabled=false; pwErr(tr('We could not send the email. Please try again in a few minutes.')); });
    });
    function pwClose(){ pwm.hidden=true; }
    document.getElementById('pwClose').addEventListener('click',pwClose);
    pwm.addEventListener('click',function(e){ if(e.target===pwm)pwClose(); });
    document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&!pwm.hidden)pwClose(); });

    if(LIVE){
      document.getElementById('pwSave').addEventListener('click',function(){
        var n1=document.getElementById('pwNew').value, n2=document.getElementById('pwNew2').value;
        if(n1.length<8)return pwErr('Your new password needs at least 8 characters.');
        if(n1!==n2)return pwErr('The two new passwords do not match.');
        window.FTM.auth.updatePassword(n1).then(function(){
          document.getElementById('pwErr').hidden=true; document.getElementById('pwOk').hidden=false;
          document.getElementById('pwOk').textContent='Password set. You can use it next time, or keep logging in with an emailed code.';
          ['pwCur','pwNew','pwNew2'].forEach(function(i){document.getElementById(i).value='';});
          var after=pendingPwSuccess; pendingPwSuccess=null;
          setTimeout(function(){ pwClose(); if(after) after(); },1800);
        }).catch(function(e2){
          pwErr(e2.message||'Could not change your password.');
        });
      });
    } else {
      document.getElementById('pwSave').addEventListener('click',function(){
        var mail=(window.FTM&&FTM.session)?FTM.session.email:''; if(!mail)return;
        var cur=document.getElementById('pwCur').value, n1=document.getElementById('pwNew').value, n2=document.getElementById('pwNew2').value;
        var db=loadPw(), rec=db[mail];
        if(!rec)return pwErr('No password is saved for this email yet.');
        if(n1.length<8)return pwErr('Your new password needs at least 8 characters.');
        if(n1!==n2)return pwErr('The two new passwords do not match.');
        if(n1===cur)return pwErr('Choose a password different from the current one.');
        hashPw(cur,rec.salt).then(function(h){
          if(h!==rec.hash)return pwErr('Your current password is not correct.');
          var salt=makeSalt();
          return hashPw(n1,salt).then(function(nh){
            db[mail]={salt:salt,hash:nh}; savePw(db);
            document.getElementById('pwErr').hidden=true; document.getElementById('pwOk').hidden=false;
            ['pwCur','pwNew','pwNew2'].forEach(function(i){document.getElementById(i).value='';});
            setTimeout(pwClose,1800);
          });
        });
      });
    }

    document.getElementById('appLogout').addEventListener('click',function(){
      app.hidden=true;document.body.style.overflow='';
      try{ sessionStorage.removeItem('ftm_in_app'); sessionStorage.removeItem('ftm_view'); sessionStorage.removeItem('ftm_staff_tab'); }catch(e){}
      if(window.FTM){ FTM.session=null; if(FTM.forgetAll) FTM.forgetAll(); FTM._liveLoaded=false; FTM._acctsKnown=false; clearTimeout(FTM._liveRetryT); FTM._liveRetryT=null; FTM._liveFails=0; FTM.refreshing=false; FTM._snapTried=false; FTM._fromSnap=false; FTM._dataAt=null; if(FTM.clearSnaps) FTM.clearSnaps(); if(FTM.resetPlan) FTM.resetPlan(); if(FTM.liveBar) FTM.liveBar(false); }
      window.__ftmWelcomed=0;
      if(LIVE) window.FTM.auth.signOut().catch(function(e){console.warn('FTM.auth: sign out failed:',e);});
    });

    (function(){
      var ib=document.getElementById('rpInfoBtn'), it=document.getElementById('rpInfoTxt');
      if(!ib||!it) return;
      ib.addEventListener('click',function(){
        var open=it.hidden; it.hidden=!open; ib.setAttribute('aria-expanded',open?'true':'false');
      });
    })();
    document.getElementById('appConnect').addEventListener('click',function(){
      var acct=document.getElementById('appAcct'), pw=document.getElementById('appPass');
      var n=acct.value.trim();
      var srv=(window.FTM&&FTM.server)?FTM.server():'';
      var msg=document.getElementById('appConnectMsg');
      var btn=this;
      var blocked=function(r){ try{ navigator.sendBeacon('/api/v1/client-log', JSON.stringify({ev:'connect_blocked', reason:r, live:!!(window.FTM.remote&&window.FTM.remote.ready()), at:new Date().toISOString()})); }catch(e){} };
      if(!srv){ blocked('NO_SERVER'); alert('Pick or type your MT5 server first. It must match your account exactly.'); document.getElementById('appBroker').focus(); return; }
      if(!/^\d{5,12}$/.test(n)){ blocked('BAD_NUMBER'); alert('Enter your MT5 account number. It is the 5 to 12 digit number your broker gave you.'); acct.focus(); return; }
      if(!pw.value){ blocked('NO_PASSWORD'); alert('Enter your MT5 master trading password.'); pw.focus(); return; }
      var pwVal=pw.value;
      var profileMap={'Conservative':'CONSERVATIVE','Balanced':'BALANCED','Growth':'GROWTH'};
      var tier=profileMap[document.getElementById('appProfile').value]||'BALANCED';

      pw.value=''; pw.type='password';
      var eye=document.getElementById('appPassEye'); eye.setAttribute('aria-pressed','false'); eye.setAttribute('aria-label','Show password');

      if(window.FTM.remote && window.FTM.remote.ready()){
        btn.disabled=true; msg.hidden=true;
        window.FTM.remote.connectAccount(srv, n, pwVal, tier).then(function(r){
          var T=function(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; };
          msg.hidden=false; msg.className='hint'; msg.style.color='#1f8a5b';
          var tickT=0; btn._cxDone=false; btn._cxClosed=false; try{ if(window.FTM.celebrateWatch) window.FTM.celebrateWatch({accountId:r&&r.account_id, number:n}); }catch(eW){}
          msg.textContent=T('Account added. FTM is still checking it with your broker. Your Dashboard updates by itself.');
          var toDash=function(note){ if(!btn._cxClosed){ btn._cxClosed=true; btn.disabled=false; var W=window.FTM.cxWizard; if(W&&W.close) W.close(); var nv=document.querySelector('#appView .app-nav-item[data-view="metrics"]'); if(nv) nv.click(); } if(note) toast(T(note)); };
          setTimeout(function(){ if(!btn._cxDone) toDash(null); },1400);

          try{
            var FT=window.FTM;
            if(r && r.account_id && FT && FT.data && FT.data.accounts){
              FT.data.accounts.push({
                name:'Trading account', number:n, provider:null, server:srv,
                balance:null, equity:null, marginFree:null, lastReported:null,
                active:false, displayStatus:r.status||'SETUP_INCOMPLETE',
                statusReason:r.status_reason||'NEVER_VALIDATED', accountId:r.account_id,
                floating:null, currency:null, openPositions:0, riskTier:tier,
                validationReason:null, lastValidatedAt:null, tradeMode:null, canRetryPassword:false
              });
              if(FT.renderAccounts) FT.renderAccounts();
            }
            var tries=0, accId=r&&r.account_id, sig=null, t0c=Date.now(), lpFail=0;
            (function poll(){
              tries++;
              var useLp=!!(sig && FT.remote.waitAccount && lpFail<2);
              (useLp ? FT.remote.waitAccount(accId,sig).catch(function(e){ lpFail++; throw e; }) : FT.remote.fetchAccounts()).then(function(list){
                var a=list.filter(function(x){return x.accountId===accId;})[0];
                if(a && a.statusSignature) sig=a.statusSignature;
                var st=a&&a.displayStatus;
                if(btn._cxDone) return;
                if(st && st!=='SETUP_INCOMPLETE' && a.statusReason!=='VALIDATION_PENDING' && a.statusReason!=='NEVER_VALIDATED' && a.statusReason!=='NO_NODE_ASSIGNED'){
                  var good = st==='ACTIVE'||st==='PAUSED'||st==='INACTIVE'||st==='MAINTENANCE';
                  if(FT.loadLive) FT.loadLive().then(function(){ if(FT.render)FT.render(); if(FT.renderAccounts)FT.renderAccounts(); if(FT.renderActivate)FT.renderActivate(); });
                  if(good){ btn._cxDone=true; msg.style.color='#1f8a5b'; msg.textContent=T('Account connected.'); setTimeout(function(){ toDash(null); if(FT.celebrateCheck) FT.celebrateCheck([a]); },btn._cxClosed?0:600); }
                  else { btn._cxDone=true; btn.disabled=false; var why=T(FT.reasonText?FT.reasonText(a):'Connection needs attention. Open Accounts to see why.'); msg.style.color='#E5323E'; msg.textContent=why; if(btn._cxClosed){ toast(why); var na=document.querySelector('#appView .app-nav-item[data-view="accounts"]'); if(na) na.click(); } }
                  return;
                }
                if(Date.now()-t0c<10*60000) setTimeout(poll, (sig && lpFail<2) ? 150 : (Date.now()-t0c<60000?2000:5000));
              }).catch(function(){ if(btn._cxDone) return; if(Date.now()-t0c<10*60000) setTimeout(poll,3000); });
            })();
          }catch(uiErr){ console.warn('FTM: connect succeeded, list refresh skipped:', uiErr); }
        }).catch(function(e){ blocked('API_'+String((e&&e.code)||(e&&e.status)||'ERR').slice(0,40));
          btn.disabled=false;
          msg.hidden=false; msg.className='hint';

          msg.style.color = '#E5323E';
          msg.textContent=e.message||'Could not connect that account. Check the details and try again.';
        });
      } else {
        blocked('NOT_READY'); alert('Preview only. In the live client area this sends account '+n+' on '+srv+' and your master password securely to the FTM backend to connect FTM MACHINE. The password has been cleared from this form.');
      }
    });

    ['appPass','acctFixPass','appAcct'].forEach(function(id){
      var inp=document.getElementById(id); if(!inp)return;
      inp.addEventListener('paste',function(e){
        var cd=e.clipboardData||window.clipboardData; if(!cd)return;
        var txt=cd.getData('text'); if(txt==null)return;
        var clean=txt.replace(/[\r\n\t]+/g,'').trim();
        if(clean===txt)return;
        e.preventDefault();
        var s=inp.selectionStart, en=inp.selectionEnd;
        if(typeof s==='number'){ inp.value=inp.value.slice(0,s)+clean+inp.value.slice(en); inp.selectionStart=inp.selectionEnd=s+clean.length; }
        else inp.value=clean;
      });
    });
    (function(){ var EYE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>', tr=function(x){ return (window.I18NE&&I18NE.t)?I18NE.t(x):x; };
      var add=function(inp){ if(inp._eye||inp.closest('.pw')&&inp.parentNode.querySelector('.pw-eye')) return; inp._eye=1; var w=document.createElement('div'); w.className='pw pw-auto'; inp.parentNode.insertBefore(w,inp); w.appendChild(inp);
        var b=document.createElement('button'); b.type='button'; b.className='pw-eye'; b.setAttribute('aria-pressed','false'); b.setAttribute('aria-label',tr('Show password')); b.innerHTML=EYE; w.appendChild(b);
        b.addEventListener('click',function(e){ e.preventDefault(); var on=inp.type==='password'; inp.type=on?'text':'password'; b.setAttribute('aria-pressed',on?'true':'false'); b.setAttribute('aria-label',tr(on?'Hide password':'Show password')); inp.focus(); }); };
      var scan=function(root){ (root||document).querySelectorAll('input[type="password"]').forEach(add); };
      window.FTM=window.FTM||{}; window.FTM.pwEyes=scan; scan();
      new MutationObserver(function(ms){ ms.forEach(function(m){ m.addedNodes.forEach(function(n){ if(n.nodeType===1){ if(n.matches&&n.matches('input[type="password"]')) add(n); else if(n.querySelectorAll) scan(n); } }); }); }).observe(document.body,{childList:true,subtree:true}); })();
    document.getElementById('appPassEye').addEventListener('click',function(){
      var pw=document.getElementById('appPass'), on=pw.type==='password';
      pw.type=on?'text':'password';
      this.setAttribute('aria-pressed',on?'true':'false');
      this.setAttribute('aria-label',on?'Hide password':'Show password');
    });
    if((location.hash||'').toLowerCase()==='#login'){
      if(history.replaceState)history.replaceState(null,'',location.pathname+location.search);
      open();
    }
  })();

  window.FTM = window.FTM || {};
  (function(){
    var F = window.FTM;

    F.moneyIn = function(n, dp, currency){
      if(F._noLive) return '\u2014';
      if(n===null || n===undefined || isNaN(n)) return '\u2014';
      if(currency && F.dispCcy && F.dispCcy!==currency && F.fx && F.fx[currency] && F.fx[F.dispCcy]){ n=n/F.fx[currency]*F.fx[F.dispCcy]; currency=F.dispCcy; }
      dp = dp || 0;
      var loc = window.FTM_NUMLOCALE || 'en-GB';
      var v = F.nfmt(loc,dp).format(Math.abs(n));
      var sign = n<0 ? '-' : '';
      if(!currency) return sign+v;
      var sym = F.csym(currency);
      if(sym===null) return sign+v+' '+currency;
      return sign + (currency==='EUR' ? v+sym : (/^[A-Za-z]{2,}$/.test(sym) ? sym+'\u00a0'+v : sym+v));
    };
    function cur(n){ return F.moneyIn(n,2,F.data.account.currency); }
    F.unit=(function(){ try{ return localStorage.getItem('ftm_unit')==='percent'?'percent':'amount'; }catch(e){ return 'amount'; } })();
    F.unitPct=function(){ return F.unit==='percent'; };
    F.tradePct=function(t,M){ M=M||(F.metrics&&F.metrics()); var b=M&&M.balAt?M.balAt(+new Date(t.closeTime)):0; return b>0&&t.pl!=null?t.pl/b*100:0; };
    F.tradePcts=function(P,M){ M=M||(F.metrics&&F.metrics()); return (P||[]).map(function(t){ return F.tradePct(t,M); }); };
    F.pctS=function(v){ if(F._noLive) return '\u2014'; return (v>0.00499?'+':(v<-0.00499?'-':''))+Math.abs(v).toFixed(2)+'%'; };
    F.unitMount=function(){ ['perfYears','perfSymbols','pxYears','pxLP','mExp','mBestT','calRatio','dailyNet','sessBars','distChart','pxWorst','pxBest','pxWeeks','wdTable'].forEach(function(id){ var e=document.getElementById(id), c=e&&e.closest('.app-card'), row=c&&c.querySelector('.pd-row'); if(!row||row.querySelector('.u-tf')) return;
      var t=document.createElement('div'); t.className='tf u-tf'; t.setAttribute('role','group'); t.innerHTML='<button type="button" data-u="amount">\u20AC</button><button type="button" data-u="percent">%</button>';
      var ctl=document.createElement('div'); ctl.className='pd-ctl'; var sel=row.querySelector('select.pd-sel'); if(sel){ row.insertBefore(ctl,sel); ctl.appendChild(t); ctl.appendChild(sel); } else { row.appendChild(ctl); ctl.appendChild(t); } }); document.querySelectorAll('#appView .app-card .pd-row>select.pd-sel').forEach(function(sel){ var ctl=document.createElement('div'); ctl.className='pd-ctl'; sel.parentNode.insertBefore(ctl,sel); ctl.appendChild(sel); }); var sb=document.querySelector('#alList')&&document.querySelector('.al-head .st-bar'); if(sb&&!sb.querySelector('.u-tf')){ var t2=document.createElement('div'); t2.className='tf u-tf'; t2.setAttribute('role','group'); t2.innerHTML='<button type="button" data-u="amount">\u20AC</button><button type="button" data-u="percent">%</button>'; sb.insertBefore(t2,sb.firstChild); } };
    F.unitSync=function(){ F.unitMount(); document.querySelectorAll('.u-tf,#calUnit').forEach(function(tf){ tf.querySelectorAll('button[data-u]').forEach(function(b){ b.classList.toggle('is-on',b.getAttribute('data-u')===F.unit); }); }); var sw=document.getElementById('unitSw'); if(sw) sw.querySelectorAll('[data-unit]').forEach(function(b){ b.setAttribute('aria-pressed', b.dataset.unit===F.unit?'true':'false'); }); };
    F.setUnit=function(u){ F.unit=u==='percent'?'percent':'amount'; F.calUnit=F.unit; try{ localStorage.setItem('ftm_unit',F.unit); }catch(e){} F.unitSync();
      [F.render,F.renderPerfX,F.renderCalendar,F.renderSessionPerf,F.redrawAllViews].forEach(function(fn){ try{ if(fn) fn(); }catch(e){} }); var cu=document.querySelector('#curveUnit [data-u="'+F.unit+'"]'); if(cu&&!cu.classList.contains('is-on')) cu.click(); };
    document.addEventListener('click',function(e){ var b=e.target.closest&&e.target.closest('.u-tf button[data-u]'); if(b) F.setUnit(b.getAttribute('data-u')); });
    function cur0(n){ return F.moneyIn(Math.round(n),0,F.data.account.currency); }
    function pct(n,d){ if(F._noLive) return '\u2014'; return (n>0?'+':'') + n.toFixed(d===undefined?2:d) + '%'; }
    function tlab(t){ if(!t||!t.label) return ''; var l=(typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(t.label):t.label; return ' <span class="tr-lab">'+String(l).replace(/[<>&"]/g,'')+'</span>'; }
    window.FTM.tlab=tlab;
    function set(id,text,tone){
      var el=document.getElementById(id); if(!el)return;
      if(F._noLive && /^[+\-\u2212]?([\d.,\s]*\d[\d.,\s]*%?|\u2014)$/.test(String(text))){ text='\u2014'; tone=null; }
      el.textContent=text;
      el.classList.remove('val-up','val-down');
      if(tone==='up')el.classList.add('val-up');
      if(tone==='down')el.classList.add('val-down');
    }
    function tone(n){ return n>0?'up':(n<0?'down':null); }

    F.splitOn = true;
    F.es = function(){ var es=F.data&&F.data.engineStats; if(!es) return null; var va=F.viewedAccount&&F.viewedAccount(); if(es.accountId && va && va.accountId && es.accountId!==va.accountId) return null; return es; };
    F.initialDeposit = function(){ var es=F.es(); if(!es) return null;
      if(es.initialDeposit!=null && es.initialDeposit>0) return {amt:es.initialDeposit, t:es.initialDepositAt?Date.parse(es.initialDepositAt):null, kind:'deposit'};
      if(es.startBalance!=null && es.startBalance>0) return {amt:es.startBalance, t:es.startBalanceAt?Date.parse(es.startBalanceAt):es.firstAt, kind:'start'};
      if(es.historyTotal!=null && es.rows!=null && es.rows<es.historyTotal) return null;
      var f=(es.flows||[]).filter(function(x){ return x.amt>0; })[0], d0=(es.deals||[])[0];
      if(!f || (d0 && d0.t<f.t)) return null;
      return {amt:f.amt, t:f.t, kind:'deposit'}; };
    F.flows = function(){ return F.es() ? (F.data.flows||[]) : []; };
    var _mc=null;
    F.metricsFresh = function(){ _mc=null; };
    F.metrics = function(){
      if(_mc) return _mc;
      _mc=F._metricsRaw(); Promise.resolve().then(function(){ _mc=null; });
      return _mc;
    };
    F._metricsRaw = function(){ return FTMCalc.build({data:F.data, live:F.viewedAccount?F.viewedAccount():null, es:F.es(), flows:F.flows()}); };

    function cvHead(i){
      var R=F._cvRaw; if(!R||!R.curve.length) return;
      var nb=document.getElementById('cvNow'), ch=document.getElementById('cvChg'); if(!nb||!ch) return;
      var p=R.curve[i], sg=(i>0&&F._cvSeg)?F._cvSeg(F._cvFrom,p.t+1):{pl:0,pct:0}, c=sg.pl, pc=sg.pct;
      nb.textContent=cur(p.v);
      ch.textContent=(c>0?'+':(c<0?'-':''))+cur(Math.abs(c)).replace(/^-/,'')+'  ('+(pc>0?'+':'')+pc.toFixed(2)+'%)';
      ch.className=c>0?'up':(c<0?'dn':'');
    }
    F.cvHead=cvHead;
    function drawCurve(m){
      var svg=document.getElementById('mCurve'); if(!svg||!m.curve.length)return;
      F._cvSeg=m.seg;

      var all=m.curve;
      if(all.length>2 && all[all.length-1].t-all[0].t>4*864e5){
        var dayK=function(t){ var x=new Date(t); return x.getFullYear()*10000+x.getMonth()*100+x.getDate(); };
        var agg=[{t:all[0].t,v:all[0].v}], lastK=dayK(all[0].t);
        for(var ai=1;ai<all.length;ai++){
          var pt0=all[ai], k=dayK(pt0.t), tail=agg[agg.length-1];
          if(k===lastK && agg.length>1){ tail.t=pt0.t; tail.v=pt0.v; if(pt0.flow&&!pt0.adj) tail.flow=(tail.flow||0)+pt0.flow; }
          else { agg.push({t:pt0.t,v:pt0.v,flow:pt0.adj?undefined:pt0.flow}); lastK=k; }
        }
        all=agg;
      }
      var curve=all, r=F.curveRange; F._cvFrom=null;
      if(r && r!=='0'){
        var from;
        if(r==='ytd'){ from=new Date(new Date().getFullYear(),0,1).getTime(); }
        else { var dd=new Date(); dd.setMonth(dd.getMonth()-parseInt(r,10)); from=dd.getTime(); }
        var idx=-1;
        for(var q=0;q<all.length;q++){ if(all[q].t<from) idx=q; else break; }
        curve=all.slice(Math.max(0,idx));
        if(curve.length<2)curve=all.slice(-2);
        F._cvFrom=from;
      }

      var ZOOM_LEVELS=[1,0.7,0.5,0.35,0.22,0.12];
      var zi=F.curveZoomLevel||0; if(zi>=ZOOM_LEVELS.length)zi=ZOOM_LEVELS.length-1;
      if(zi>0){
        var keep=Math.max(2,Math.round(curve.length*ZOOM_LEVELS[zi]));
        curve=curve.slice(-keep); F._cvFrom=curve[0].t+1;
      }
      var zoomInBtn=document.getElementById('curveZoomIn'), zoomOutBtn=document.getElementById('curveZoomOut');
      if(zoomInBtn)zoomInBtn.disabled = zi>=ZOOM_LEVELS.length-1 || curve.length<=2;
      if(zoomOutBtn)zoomOutBtn.disabled = zi<=0;
      while(curve.length>2 && curve[1].flow>0 && curve[0].v<curve[1].v*0.05) curve=curve.slice(1);
      var tradeChg=[0]; for(var ci=1;ci<curve.length;ci++){ tradeChg.push(tradeChg[ci-1]+(curve[ci].flow&&!curve[ci].adj?0:(curve[ci].adj?0:curve[ci].v-curve[ci-1].v))); }
      F._cvRaw={curve:curve, chg:tradeChg};
      cvHead(curve.length-1);
      m={curve:curve};
      var bb=svg.getBoundingClientRect(), W=Math.max(240,Math.round(bb.width)||600), H=Math.max(150,Math.round(bb.height)||190);
      svg.setAttribute('viewBox','0 0 '+W+' '+H);
      var pT=16, pB=26, pL=4, pR=W<420?44:58;

      var pctMode = F.curveUnit==='percent';
      var vaEq=F.viewedAccount&&F.viewedAccount(), eqAmt=(vaEq && vaEq.equity!=null && isFinite(+vaEq.equity) && +vaEq.equity>0)?+vaEq.equity:null, eqNow=eqAmt, tNow=Date.now();
      var balAmt=m.curve[m.curve.length-1].v, flAmt=eqAmt==null?null:((vaEq.floating!=null&&isFinite(+vaEq.floating))?+vaEq.floating:eqAmt-balAmt);
      var eqHist=(eqNow!=null && !pctMode && F.data && Array.isArray(F.data.equityHist))?F.data.equityHist.filter(function(e){ return e && e.t>=m.curve[0].t && isFinite(e.v); }):[];
      var base = m.curve[0].v || 1;
      if(pctMode){
        m={curve:m.curve.map(function(p,i){ return {t:p.t, v:(i&&F._cvSeg)?F._cvSeg(F._cvFrom,p.t+1).pct:0, flow:p.flow, adj:p.adj}; })};
        if(eqAmt!=null && balAmt>0){ var lp=m.curve[m.curve.length-1].v; eqNow=((1+lp/100)*(1+flAmt/balAmt)-1)*100; } else eqNow=null;
      }
      var bench=null;
      if(pctMode && F.cmpSym && F._bench && F._bench[F.cmpSym] && m.curve.length>1){ var BC=F._bench[F.cmpSym], c0=m.curve[0].t, c1=m.curve[m.curve.length-1].t, base=null, bp=[];
        BC.forEach(function(k){ if(k.t<=c0) base=k.c; }); if(base==null && BC.length && BC[0].t<=c1) base=BC[0].o;
        if(base){ bp.push({t:c0,v:0}); BC.forEach(function(k){ if(k.t>c0 && k.t<=c1) bp.push({t:k.t,v:(k.c/base-1)*100}); }); if(bp.length>1) bench=bp; } }
      var vals=m.curve.map(function(p){return p.v;}).concat(bench?bench.map(function(p){return p.v;}):[]); if(eqNow!=null && !(F.curveZoomLevel>0)){ vals.push(eqNow); eqHist.forEach(function(e){ vals.push(e.v); }); }
      var lo=Math.min.apply(null,vals), hi=Math.max.apply(null,vals);
      if(hi===lo){ hi+=Math.abs(hi)*0.01||1; lo-=Math.abs(lo)*0.01||1; }
      var rawStep=(hi-lo)/3, mag=Math.pow(10,Math.floor(Math.log10(rawStep))), nrm=rawStep/mag;
      var step=(nrm<=1?1:nrm<=2?2:nrm<=2.5?2.5:nrm<=5?5:10)*mag;
      var gLo=Math.floor(lo/step)*step, gHi=Math.ceil(hi/step)*step; if(gHi===gLo) gHi=gLo+step;
      var t0=m.curve[0].t, t1=m.curve[m.curve.length-1].t; if(eqNow!=null && tNow>t1 && !(F.curveZoomLevel>0)) t1=tNow; var tSpan=(t1-t0)||1;
      var tLast=m.curve[m.curve.length-1].t, PW=W-pL-pR, tailF=0, eqOn=(eqNow!=null && !(F.curveZoomLevel>0) && tNow>tLast && m.curve.length>1);
      if(eqOn){ tailF=Math.max((tNow-tLast)/tSpan, W<420?0.16:0.1); tailF=Math.min(tailF,0.5); }
      var X=function(t){ if(m.curve.length<2) return pL; if(!eqOn) return pL+(t-t0)/tSpan*PW; if(t<=tLast) return pL+(t-t0)/((tLast-t0)||1)*PW*(1-tailF); return pL+PW*(1-tailF)+(t-tLast)/((tNow-tLast)||1)*PW*tailF; };
      var Xinv=function(x){ var f=(x-pL)/PW; if(!eqOn) return t0+f*tSpan; if(f<=1-tailF) return t0+f/(1-tailF)*(tLast-t0); return tLast+(f-(1-tailF))/tailF*(tNow-tLast); };
      var Y=function(v){ return pT+(1-(v-gLo)/(gHi-gLo))*(H-pT-pB); };
      var pts=m.curve.map(function(p){ return [Math.round(X(p.t)*10)/10, Math.round(Y(p.v)*10)/10]; });
      var dpath=(function(P){
        if(P.length<3) return 'M'+P.map(function(p){return p.join(' ');}).join(' L ');
        var n=P.length, dx=[], sl=[], tg=[];
        for(var i=0;i<n-1;i++){ dx[i]=(P[i+1][0]-P[i][0])||1e-6; sl[i]=(P[i+1][1]-P[i][1])/dx[i]; }
        tg[0]=sl[0]; tg[n-1]=sl[n-2];
        for(i=1;i<n-1;i++){ tg[i]=(sl[i-1]*sl[i]<=0)?0:(sl[i-1]+sl[i])/2; }
        for(i=0;i<n-1;i++){ if(sl[i]===0){ tg[i]=0; tg[i+1]=0; continue; } var a=tg[i]/sl[i], b2=tg[i+1]/sl[i], h=a*a+b2*b2; if(h>9){ var k=3/Math.sqrt(h); tg[i]=k*a*sl[i]; tg[i+1]=k*b2*sl[i]; } }
        var d='M'+P[0][0]+' '+P[0][1];
        for(i=0;i<n-1;i++){ var h3=dx[i]/3; d+=' C'+(P[i][0]+h3).toFixed(1)+' '+(P[i][1]+tg[i]*h3).toFixed(1)+' '+(P[i+1][0]-h3).toFixed(1)+' '+(P[i+1][1]-tg[i+1]*h3).toFixed(1)+' '+P[i+1][0]+' '+P[i+1][1]; }
        return d;
      })(pts);
      var last=pts[pts.length-1], yB=H-pB;
      var area=dpath+' L '+last[0]+' '+yB+' L '+pts[0][0]+' '+yB+' Z';
      var fmtY=function(v){ return pctMode ? (v>0?'+':'')+(Math.round(v*10)/10)+'%' : (Math.abs(v)>=1e4?F.moneyIn(v/1000,(Math.abs(v)>=1e5||step>=1000)?0:1,F.data.account.currency)+'K':cur(v)); };
      var grid='';
      for(var gv=gLo; gv<=gHi+step/2; gv+=step){ var gy=Math.round(Y(gv))+.5; grid+='<line x1="0" y1="'+gy+'" x2="'+(W-pR+6)+'" y2="'+gy+'"/>'; grid+='<text x="'+(W-2)+'" y="'+(gy+4)+'" text-anchor="end">'+fmtY(gv)+'</text>'; }
      var xt='', nT=tSpan<864e5?1:(W<420?3:5), xSeen={};
      for(var xi=0;xi<nT;xi++){ var xx=nT===1?pL:pL+PW*xi/(nT-1), tt=Xinv(xx), xl=new Date(tt).toLocaleDateString((window.FTM_LOCALE||'en-GB'),tSpan>200*864e5?{month:'short',year:'2-digit'}:{day:'numeric',month:'short'}); if(xSeen[xl]) continue; xSeen[xl]=1; xt+='<text x="'+xx.toFixed(1)+'" y="'+(H-8)+'" text-anchor="'+(xi===0?'start':(xi===nT-1?'end':'middle'))+'">'+new Date(tt).toLocaleDateString((window.FTM_LOCALE||'en-GB'),tSpan>200*864e5?{month:'short',year:'2-digit'}:{day:'numeric',month:'short'})+'</text>'; }
      var up=m.curve[m.curve.length-1].v>=m.curve[0].v;
      var key=(F.viewedAccount&&F.viewedAccount()||{}).id+'|'+F.curveRange+'|'+F.curveUnit+'|'+(F.curveZoomLevel||0);
      var anim=F._cvKey!==key; F._cvKey=key;
      svg.classList.toggle('cv-anim',anim);
      svg.innerHTML=
        '<defs><linearGradient id="curveG" x1="0" x2="0" y1="0" y2="1">'+
        '<stop offset="0" stop-color="#D4AF37" stop-opacity=".30"/>'+
        '<stop offset=".7" stop-color="#D4AF37" stop-opacity=".06"/>'+
        '<stop offset="1" stop-color="#D4AF37" stop-opacity="0"/></linearGradient>'+
        '<linearGradient id="curveL" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#C9A227"/><stop offset="1" stop-color="#E3B62F"/></linearGradient></defs>'+
        '<g class="cv-grid">'+grid+'</g><g class="cv-xt">'+xt+'</g>'+
        '<line class="cv-base" x1="0" x2="'+(W-pR+6)+'" y1="'+pts[0][1]+'" y2="'+pts[0][1]+'"/>'+
        '<path id="cvArea" d="'+area+'" fill="url(#curveG)"/>'+
        (bench?('<polyline class="cv-bench" fill="none" stroke="#152a7a" stroke-width="1.8" stroke-dasharray="5 4" opacity=".75" points="'+bench.map(function(p){ return X(p.t).toFixed(1)+','+Y(p.v).toFixed(1); }).join(' ')+'"/>'+'<text class="cv-bench-l" x="'+(X(bench[bench.length-1].t)-4).toFixed(1)+'" y="'+(Y(bench[bench.length-1].v)-8).toFixed(1)+'" text-anchor="end">'+((window.I18NE&&I18NE.t)?I18NE.t(F.cmpName):F.cmpName)+' '+(bench[bench.length-1].v>=0?'+':'')+bench[bench.length-1].v.toFixed(2)+'%</text>'):'')+
        '<path id="cvPath" pathLength="1" fill="none" stroke="url(#curveL)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" d="'+dpath+'"/>'+
        m.curve.map(function(p,i){ return (p.flow&&!p.adj) ? '<circle class="cv-flow" cx="'+pts[i][0]+'" cy="'+pts[i][1]+'" r="5.5" fill="'+(p.flow>0?'#16a34a':'#E5323E')+'"/>' : ''; }).join('')+
        (function(){ F._cvEq=null; if(!eqOn) return ''; var xe=X(tNow), ye=Y(eqNow), lx=last[0], ly=last[1], out='';
          var fl=flAmt, tone=fl>0.004?'up':(fl<-0.004?'dn':'flat');
          var eh=eqHist.filter(function(e){ return e.t<tNow; }).map(function(e){ return [X(e.t),Y(e.v)]; });
          var ed, ep;
          if(eh.length){ ep=eh.concat([[xe,ye]]); ed='M'+ep.map(function(q){ return q[0].toFixed(1)+' '+q[1].toFixed(1); }).join(' L '); }
          else { var mx=lx+(xe-lx)*0.55; ep=[[lx,ly],[xe,ye]]; ed='M'+lx+' '+ly+' C'+mx.toFixed(1)+' '+ly+' '+mx.toFixed(1)+' '+ye.toFixed(1)+' '+xe.toFixed(1)+' '+ye.toFixed(1); }
          var bx0=ep[0][0];
          out+='<defs><linearGradient id="cvEqG" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="'+(tone==='dn'?'#E5323E':(tone==='up'?'#16a34a':'#8a93b3'))+'" stop-opacity=".22"/><stop offset=".75" stop-color="'+(tone==='dn'?'#E5323E':(tone==='up'?'#16a34a':'#8a93b3'))+'" stop-opacity=".05"/><stop offset="1" stop-color="'+(tone==='dn'?'#E5323E':(tone==='up'?'#16a34a':'#8a93b3'))+'" stop-opacity="0"/></linearGradient></defs>';
          out+='<path class="cv-eqband" d="'+ed+' L '+xe.toFixed(1)+' '+yB+' L '+bx0.toFixed(1)+' '+yB+' Z" fill="url(#cvEqG)"/>';
          out+='<line class="cv-balx" x1="'+lx+'" y1="'+ly+'" x2="'+xe.toFixed(1)+'" y2="'+ly+'"/>';
          out+='<path class="cv-eqline '+tone+'" d="'+ed+'"/>';
          out+='<circle class="cv-eqhalo '+tone+'" cx="'+xe.toFixed(1)+'" cy="'+ye.toFixed(1)+'" r="9"/><circle class="cv-eqdot '+tone+'" cx="'+xe.toFixed(1)+'" cy="'+ye.toFixed(1)+'" r="4"/>';
          F._cvEq={x0:lx, x:xe, y:ye, v:eqNow, amt:eqAmt, pct:pctMode, fl:fl, bal:balAmt, t:tNow, tone:tone};
          return out; })()+
        '<circle id="cvPulse" cx="'+last[0]+'" cy="'+last[1]+'" r="4"/>'+
        '<circle id="cvEnd" cx="'+last[0]+'" cy="'+last[1]+'" r="4.5"/>'+
        '<line id="cvLine" x1="0" y1="'+pT+'" x2="0" y2="'+yB+'" visibility="hidden"/>'+
        '<circle id="cvDot" r="5.5" visibility="hidden"/>';
      svg.setAttribute('data-trend',up?'up':'down');
      (function(){ var key=document.getElementById('cvKey'); if(!key) return; key.hidden=!F._cvEq; key.className='cv-key '+(F._cvEq?F._cvEq.tone:''); })();
      var yax=document.getElementById('cvYAxis'); if(yax) yax.innerHTML='';
      var fmt=function(ts){ return new Date(ts).toLocaleDateString((window.FTM_LOCALE||'en-GB'),{month:'short',year:'numeric'}); };
      set('mCurveFrom', fmt(m.curve[0].t));
      set('mCurveTo', fmt(m.curve[m.curve.length-1].t));
      F._cv={pts:pts, data:m.curve, W:W, H:H};
      var hv=document.getElementById('mCurveHover');
      if(hv){ hv.textContent='Hover or touch the chart for an exact date'; hv.className='cv-read idle'; }
    }

    (function(){
      var svg=document.getElementById('mCurve'), tip=document.getElementById('cvTip'), wrap=svg&&svg.parentElement;
      if(!svg||!tip)return;
      function fmtV(v){ return F.curveUnit==='percent' ? (v>=0?'+':'')+v.toFixed(2)+'%' : cur(v); }
      function hide(){
        tip.hidden=true;
        if(F.cvHead&&F._cvRaw) F.cvHead(F._cvRaw.curve.length-1);
        var l=document.getElementById('cvLine'), d=document.getElementById('cvDot');
        if(l)l.setAttribute('visibility','hidden'); if(d)d.setAttribute('visibility','hidden');
        var hv=document.getElementById('mCurveHover');
        if(hv){ hv.textContent='Hover or touch the chart for an exact date'; hv.className='cv-read idle'; }
      }
      function move(clientX){
        var c=F._cv; if(!c||!c.pts.length)return;
        var r=svg.getBoundingClientRect(), vx=(clientX-r.left)/r.width*(c.W||600);
        var E=F._cvEq; if(E && vx>E.x0+(E.x-E.x0)*0.35){
          var l0=document.getElementById('cvLine'), d0=document.getElementById('cvDot'), T=function(k){ return window.I18NE&&I18NE.t?I18NE.t(k):k; };
          l0.setAttribute('x1',E.x); l0.setAttribute('x2',E.x); l0.setAttribute('visibility','visible'); d0.setAttribute('cx',E.x); d0.setAttribute('cy',E.y); d0.setAttribute('visibility','visible'); d0.style.stroke=E.tone==='dn'?'#E5323E':(E.tone==='up'?'#16a34a':''); 
          var dt=new Date(E.t), dS=dt.toLocaleDateString((window.FTM_LOCALE||'en-GB'),{weekday:'short',day:'numeric',month:'short',year:'numeric'})+' \u00B7 '+dt.toLocaleTimeString((window.FTM_LOCALE||'en-GB'),{hour:'2-digit',minute:'2-digit'}), fp=E.bal>0?E.fl/E.bal*100:0;
          tip.innerHTML='<span>'+dS+'</span><span>'+T('Equity')+'</span><b>'+(E.pct?(E.v>=0?'+':'')+E.v.toFixed(2)+'% \u00B7 ':'')+cur(E.amt)+'</b><span style="color:'+(E.fl>0?'#8fe0b4':(E.fl<0?'#ff9aa2':'#cfd5ea'))+'">'+T('Floating')+' '+(E.fl>0?'+':(E.fl<0?'-':''))+cur(Math.abs(E.fl)).replace(/^-/,'')+' ('+(fp>0?'+':'')+fp.toFixed(2)+'%)</span><span>'+T('Balance')+' '+cur(E.bal)+'</span>';
          tip.className='cv-tip eq'; tip.hidden=false;
          var ex=E.x/(c.W||600)*r.width, ey=E.y/(c.H||190)*r.height, tw2=tip.offsetWidth;
          tip.style.left=Math.max(tw2/2+4, Math.min(r.width-tw2/2-4, ex))+'px'; tip.style.top=ey+'px';
          var hv0=document.getElementById('mCurveHover'); if(hv0){ hv0.textContent=T('Equity')+' \u00B7 '+cur(E.amt); hv0.className='cv-read'; }
          return; }
        tip.className='cv-tip'; var dR=document.getElementById('cvDot'); if(dR) dR.style.stroke='';
        var best=0,bd=1e9;
        for(var i=0;i<c.pts.length;i++){ var d=Math.abs(c.pts[i][0]-vx); if(d<bd){bd=d;best=i;} }
        var p=c.pts[best], pt=c.data[best];
        var l=document.getElementById('cvLine'), dot=document.getElementById('cvDot');
        l.setAttribute('x1',p[0]); l.setAttribute('x2',p[0]); l.setAttribute('visibility','visible');
        dot.setAttribute('cx',p[0]); dot.setAttribute('cy',p[1]); dot.setAttribute('visibility','visible');
        var date=new Date(pt.t).toLocaleDateString((window.FTM_LOCALE||'en-GB'),{weekday:'short',day:'numeric',month:'short',year:'numeric'});
        var time=new Date(pt.t).toLocaleTimeString((window.FTM_LOCALE||'en-GB'),{hour:'2-digit',minute:'2-digit'});
        var prev=best>0?c.data[best-1].v:pt.v, chg=pt.v-prev;
        tip.innerHTML='<span>'+date+' \u00B7 '+time+'</span><b>'+fmtV(pt.v)+'</b>'+
          ((pt.flow&&!pt.adj)?'<span style="color:'+(pt.flow>0?'#8fe0b4':'#ff9aa2')+'">'+(window.I18NE&&I18NE.t?I18NE.t(pt.flow>0?'Deposited':'Withdrawn'):(pt.flow>0?'Deposited':'Withdrawn'))+' '+cur(Math.abs(pt.flow))+'</span>':best>0&&chg!==0?'<span style="color:'+(chg>=0?'#8fe0b4':'#ff9aa2')+'">'+(chg>=0?'\u25B2 +':'\u25BC ')+fmtV(chg)+'</span>':'');
        tip.hidden=false;
        var px=p[0]/(c.W||600)*r.width, py=p[1]/(c.H||190)*r.height;
        var tw=tip.offsetWidth, left=Math.max(tw/2+4, Math.min(r.width-tw/2-4, px));
        tip.style.left=left+'px'; tip.style.top=py+'px';
        var hv=document.getElementById('mCurveHover');
        if(hv){ hv.textContent=date+' \u00B7 '+fmtV(pt.v); hv.className='cv-read'; }
        if(F.cvHead) F.cvHead(best);
      }
      if(!svg._cvWired){ svg._cvWired=1;
      if(window.ResizeObserver){ var rw=0; new ResizeObserver(function(){ var w=Math.round(svg.getBoundingClientRect().width); if(w&&Math.abs(w-rw)>2&&F._cv&&!svg.closest('[hidden]')){ rw=w; clearTimeout(F._cvRs); F._cvRs=setTimeout(function(){ F.render(); },150); } }).observe(svg); }
      wrap.addEventListener('pointermove',function(e){ move(e.clientX); });
      wrap.addEventListener('pointerdown',function(e){ move(e.clientX); });
      wrap.addEventListener('pointerleave',hide);
      wrap.addEventListener('touchmove',function(e){ if(e.touches[0]){ move(e.touches[0].clientX); e.preventDefault(); } },{passive:false});
      wrap.addEventListener('touchend',function(){ setTimeout(hide,1800); });
      var zoomIn=document.getElementById('curveZoomIn'), zoomOut=document.getElementById('curveZoomOut');
      var ZOOM_MAX=5;
      if(zoomIn)zoomIn.addEventListener('click',function(){
        F.curveZoomLevel=Math.min(ZOOM_MAX,(F.curveZoomLevel||0)+1); F.render();
      });
      if(zoomOut)zoomOut.addEventListener('click',function(){
        F.curveZoomLevel=Math.max(0,(F.curveZoomLevel||0)-1); F.render();
      });
      var unitTF=document.getElementById('curveUnit');
      if(unitTF)unitTF.addEventListener('click',function(e){
        var b=e.target.closest('button'); if(!b)return;
        unitTF.querySelectorAll('button').forEach(function(x){x.classList.remove('is-on');});
        b.classList.add('is-on'); F.curveUnit=b.dataset.u; F.render();
      });
      var cmp=document.getElementById('cvCmp');
      if(cmp){
        (function(){ var mq=window.matchMedia('(max-width:600px)'), lab=function(){ var o=cmp.options[0], t=mq.matches?'Compare':'Compare with\u2026'; if(o.textContent!==t) o.textContent=t; }; lab(); if(mq.addEventListener) mq.addEventListener('change',lab); })();
        setInterval(function(){ var ok=!!(F.remote&&F.remote.ready&&F.remote.ready()&&F.session&&F.remote.api); cmp.hidden=!ok; },2000);
        cmp.addEventListener('change',function(){ var sym=cmp.value; F.cmpSym=sym||null; F.cmpName=sym?cmp.options[cmp.selectedIndex].text:''; 
          if(!sym){ var back=F._unitBeforeCmp; F._unitBeforeCmp=null; var ub=back&&back!==(F.curveUnit||'amount')&&unitTF&&unitTF.querySelector('[data-u="'+back+'"]'); if(ub) ub.click(); else F.render(); return; }
          if(F._unitBeforeCmp==null) F._unitBeforeCmp=F.curveUnit||'amount';
          if(F.curveUnit!=='percent'){ var pb=unitTF&&unitTF.querySelector('[data-u="percent"]'); if(pb) pb.click(); }
          F._bench=F._bench||{}; F._benchAt=F._benchAt||{};
          if(F._bench[sym] && Date.now()-F._benchAt[sym]<600000){ F.render(); return; }
          var pub=cmp.options[cmp.selectedIndex]&&cmp.options[cmp.selectedIndex].getAttribute('data-pub'); (pub?fetch('/api/v1/bench?symbol='+sym).then(function(r){ if(!r.ok) throw new Error('bench'); return r.json(); }):F.remote.api('/market/candles?symbol='+sym+'&tf=1d&limit=300')).then(function(j){ var c=((j&&j.candles)||[]).map(function(x){ return {t:pub?+x.t:(Date.parse(x.t)||(+x.t*1000)),o:+x.o,c:+x.c}; }).filter(function(k){ return isFinite(k.t)&&k.c>0; }); if(!c.length) throw new Error('empty'); F._bench[sym]=c; F._benchAt[sym]=Date.now(); F.render(); }).catch(function(){ cmp.value=''; F.cmpSym=null; F.render(); });
        });
      }
      }
    })();

    function drawSpark(m){
      var svg=document.getElementById('mSpark'); if(!svg)return;
      var W=300,H=54,bars=40;
      if(!m.dayOrder.length){svg.innerHTML='';return;}
      var first=new Date(m.dayOrder[0]).getTime(), last=new Date(m.dayOrder[m.dayOrder.length-1]).getTime();
      var span=(last-first)||1, buckets=new Array(bars).fill(0);
      F.data.closed.forEach(function(t){
        var i=Math.min(bars-1, Math.floor((t.closeTime-first)/span*bars));
        if(i>=0)buckets[i]++;
      });
      var max=Math.max.apply(null,buckets)||1, bw=W/bars;
      var sTr=(window.I18NE&&I18NE.t?I18NE.t:function(x){return x;}), sF=function(t){ return new Date(t).toLocaleDateString((window.FTM_LOCALE||undefined),{day:'numeric',month:'short',year:'numeric'}); };
      svg.innerHTML=buckets.map(function(c,i){
        var h=Math.max(2,(c/max)*(H-4)), a0=first+span*i/bars, a1=first+span*(i+1)/bars;
        return '<rect data-tip="'+sF(a0)+' – '+sF(a1)+': '+c+' '+sTr(c===1?'trade':'trades')+'" x="'+(i*bw+1).toFixed(2)+'" y="0" width="'+(bw-2).toFixed(2)+'" height="'+H+'" fill="transparent"/><rect pointer-events="none" x="'+(i*bw+1).toFixed(2)+'" y="'+(H-h).toFixed(2)+'" width="'+(bw-2).toFixed(2)+'" height="'+h.toFixed(2)+'" rx="1" fill="#1F3A93" opacity=".55"/>';
      }).join('');
    }

    function drawOpen(m){
      var tb=document.getElementById('mOpenRows'); if(!tb)return;
      var va=F.viewedAccount&&F.viewedAccount(), canClose=!!(va && !va.isMaster && !va.isPreview && va.canControl!==false);
      var na='<span class="op-na">&mdash;</span>';
      function money(v){ if(v==null) return na; return (F.unitPct&&F.unitPct()&&m.balance>0)?F.pctS(v/m.balance*100):((v>=0?'+':'')+cur(v)); }
      function rate(t){ if(t.pl==null||t.open==null||t.current==null) return null;
        var mv=(String(t.dir).toUpperCase()==='SELL')?(t.open-t.current):(t.current-t.open);
        if(!mv||Math.abs(mv)<1e-9) return null; var r=(t.pl-(t.swap||0))/mv; return r>0?r:null; }
      function level(t,which){
        var pre=which==='tp'?t.tpMoney:t.slMoney; if(pre!=null) return pre;
        var lvl=which==='tp'?t.tp:t.sl; if(lvl==null||t.open==null) return null;
        var r=rate(t); if(r==null) return null;
        return r*((String(t.dir).toUpperCase()==='SELL')?(t.open-lvl):(lvl-t.open));
      }
      tb.innerHTML=m.open.map(function(t){

        var cls=t.pl==null?'':(t.pl>=0?'pl-up':'pl-down');
        var plCell=t.pl==null?na:(F.unitPct&&F.unitPct()&&m.balance>0?F.pctS(t.pl/m.balance*100):((t.pl>=0?'+':'')+cur(t.pl)));
        var sub=String(t.dir)+' \u00b7 '+t.lots.toFixed(2);
        var lab=function(k){ return (window.FTM_T?FTM_T(k):k).replace(/"/g,''); };
        return '<tr><td><b>'+t.symbol+'</b>'+tlab(t)+'<small>'+sub+'</small></td><td class="'+cls+'" data-label="'+lab('Floating')+'">'+plCell+'</td><td data-label="'+lab('Target profit')+'">'+money(level(t,'tp'))+'</td><td data-label="'+lab('Estimated loss')+'">'+money(level(t,'sl'))+'</td><td>'+((canClose&&t.positionRef&&window.FTM.remote&&window.FTM.remote.ready()&&window.FTM.session)?'<button type="button" class="conn-btn pos-close" data-ref="'+String(t.positionRef).replace(/"/g,'')+'">Close</button>':'')+'</td></tr>';
      }).join('');
      var oN=m.open.length;
      set('mOpenHint', oN+' position'+(oN===1?'':'s')+' currently open.');
      var oe=document.getElementById('mOpenEmpty'); if(oe){ oe.hidden=m.open.length>0; var tbl=tb.closest('table'); if(tbl) tbl.hidden=!m.open.length; }
      var oa=document.getElementById('mOpenAll'); if(oa){ var tr2o=(window.I18NE&&I18NE.t)?I18NE.t:function(x){return x;}; oa.hidden=m.open.length<=2; oa.textContent=tr2o('All {} positions').replace('{}',m.open.length); }
    }

    var closedRowsCache=[], clShow=5;
    F.mergeEngineTrades=function(){ try{ var L=closedList(); if(L.length>(F.data.closed||[]).length) F.data.closed=L.slice().reverse(); }catch(e){} };
    function closedList(){
      var C=(F.data.closed||[]).slice(), es=F.data.engineStats, va=F.viewedAccount&&F.viewedAccount();
      if(es && es.deals && es.deals.length && (es.historyTotal==null || (es.rows||0)>=es.historyTotal*0.98) && (!es.accountId || !va || !va.accountId || es.accountId===va.accountId)){
        var outs=es.deals.filter(function(x){return !x.open && x.t;});
        if(outs.length>C.filter(function(t){return t.closeTime;}).length){
          var ins={}; es.deals.forEach(function(x){ if(x.open && x.pos) ins[x.pos]=x; });
          var byRef={}; C.forEach(function(t){ if(t.positionRef) byRef[String(t.positionRef)]=t; });
          var grp={}, outs2=[]; outs.forEach(function(x){ if(!x.pos){ outs2.push(x); return; } var g=grp[x.pos]; if(!g){ g=grp[x.pos]=Object.assign({},x); outs2.push(g); } else { g.pl+=x.pl; g.cost=(g.cost||0)+(x.cost||0); if(x.lots!=null) g.lots=(g.lots||0)+x.lots; if(x.t>g.t){ g.t=x.t; if(x.price!=null) g.price=x.price; } } });
          outs=outs2;
          var used={}, inUsed={}, out=outs.map(function(x){
            var t=(x.pos&&byRef[String(x.pos)]) || C.filter(function(c){ return !used[c.closeTime+'|'+c.symbol] && c.closeTime && Math.abs(c.closeTime-x.t)<3000 && (!x.symbol||c.symbol===x.symbol); })[0];
            if(t){ used[t.closeTime+'|'+t.symbol]=1; return t; }
            var o=x.pos&&ins[x.pos], oFee=(o&&!inUsed[x.pos])?o.pl:0; if(o) inUsed[x.pos]=1;
            return {symbol:x.symbol, dir:x.side==='SELL'?'BUY':(x.side==='BUY'?'SELL':x.side), lots:x.lots, openTime:o?o.t:x.t, closeTime:x.t, open:o&&o.price!=null?o.price:null, close:x.price!=null?x.price:null, pl:x.pl+oFee, commission:o?oFee:null, swap:null, label:null, positionRef:x.pos||null, fromEngine:true};
          });
          C=out;
        }
      }
      return C.filter(function(t){return t.closeTime;}).sort(function(a,b){ return (b.closeTime-a.closeTime) || ((b.openTime||0)-(a.openTime||0)); });
    }
    function drawClosed(){
      var tb=document.getElementById('mClosedRows'); if(!tb)return;
      var allC=closedList(), hasOwn=F.splitOn && allC.some(function(t){ return t.copiedByFtm===false; }), flt=document.getElementById('clFilter');
      if(flt){ flt.hidden=!hasOwn; var fv=hasOwn?flt.value:'all'; if(fv==='ftm') allC=allC.filter(function(t){ return t.copiedByFtm!==false; }); else if(fv==='own') allC=allC.filter(function(t){ return t.copiedByFtm===false; }); }
      if(F.pdFill) F.pdFill(tb.closest('.app-card')); var rcR=F.pdRange?F.pdRange(F.pdGet('rct')):null; if(rcR) allC=allC.filter(function(t){ var c=+new Date(t.closeTime); return c>=rcR[0]&&(rcR[1]==null||c<rcR[1]); });
      var recent=allC.slice(0,clShow);
      var ftmB=function(t){ return (F.splitOn && t.copiedByFtm===true) ? ' <i class="ftm-b" title="Copied by FTM" aria-label="Copied by FTM"></i>' : ''; };
      var xp=document.getElementById('clXp');
      if(xp){ xp.hidden=allC.length<=5; document.getElementById('clMore').hidden=allC.length<=clShow; document.getElementById('clLess').hidden=clShow<=5; }
      closedRowsCache=recent; var mC=F.metrics?F.metrics():null; if(F.unitSync) F.unitSync();
      tb.innerHTML=recent.map(function(t,i){
        var cls=t.pl==null?'':(t.pl>=0?'pl-up':'pl-down');
        var plCell=t.pl==null?'&mdash;':(F.unitPct&&F.unitPct()?F.pctS(F.tradePct(t,mC)):((t.pl>=0?'+':'')+cur(t.pl)));
        var fmt=function(ts){ return ts==null?'&mdash;':new Date(ts).toLocaleString((window.FTM_LOCALE||'en-GB'),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}); };
        return '<tr class="tr-click" data-i="'+i+'" tabindex="0"><td>'+fmt(t.openTime)+'</td><td>'+fmt(t.closeTime)+'</td><td>'+t.symbol+ftmB(t)+tlab(t)+'</td><td>'+(t.dir||'&mdash;')+'</td><td>'+(t.lots!=null?t.lots.toFixed(2):'&mdash;')+'</td><td class="'+cls+'">'+plCell+'</td></tr>';
      }).join('');
      var ul=document.getElementById('mClosedList');
      if(ul){ var fm=function(ts){ return ts==null?'':new Date(ts).toLocaleString((window.FTM_LOCALE||'en-GB'),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}); };
        var trw=function(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; };
        ul.innerHTML=recent.map(function(t,i){ var up=t.pl!=null&&t.pl>=0; return '<li class="tr-click" data-i="'+i+'" tabindex="0"><span class="al-ic trade">⇅</span><div><b>'+(t.symbol||'')+ftmB(t)+' · '+trw(String(t.dir||'').toUpperCase()==='SELL'?'Sell':'Buy')+tlab(t)+'</b><small>'+fm(t.closeTime)+(t.lots!=null?' · '+t.lots.toFixed(2):'')+'</small></div><span class="al-amt '+(t.pl==null?'':(up?'up':'dn'))+'">'+(t.pl==null?'&mdash;':(F.unitPct&&F.unitPct()?F.pctS(F.tradePct(t,mC)):((up?'+':'')+cur(t.pl))))+'</span></li>'; }).join(''); }
      if(F.pdHook&&!F.pdHooks.rct) F.pdHook('rct',drawClosed);
      set('mClosedHint', recent.length ? 'Your '+recent.length+' most recently closed trade'+(recent.length===1?'':'s')+'. Click a row for details.' : (rcR?'No trades closed in this period.':'No trades closed yet.'));
    }

    var tradeBack=null;
    function openTradeModal(t,back){
      tradeBack=typeof back==='function'?back:null;
      var box=document.getElementById('tradeModalBody'); if(!box)return;
      var openD=t.openTime==null?'\u2014':new Date(t.openTime).toLocaleString((window.FTM_LOCALE||'en-GB'),{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
      var closeD=new Date(t.closeTime).toLocaleString((window.FTM_LOCALE||'en-GB'),{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
      var durMs=t.closeTime-t.openTime, durMin=Math.round(durMs/60000);
      var dur=t.openTime==null?'\u2014':(durMin<60 ? durMin+' min' : (Math.floor(durMin/60)+'h '+(durMin%60)+'m'));
      var pl=t.pl==null?'&mdash;':((t.pl>=0?'+':'')+cur(t.pl));
      var rows=[
        ['Market', t.symbol+(t.label?' · '+((typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(t.label):t.label):'')],
        ['Direction', t.dir],
        ['Size (lots)', t.lots!=null?t.lots.toFixed(2):'&mdash;'],
        ['Entry price', t.open!=null?t.open:'&mdash;'],
        ['Close price', t.close!=null?t.close:'&mdash;'],
        ['Opened', openD],
        ['Closed', closeD],
        ['Duration', dur],
        ['Commission', t.commission!=null?cur(t.commission):'&mdash;'],
        ['Swap', t.swap!=null?cur(t.swap):'&mdash;'],
        ['Net P/L', pl]
      ];
      box.innerHTML=rows.map(function(r){ return '<div><dt>'+r[0]+'</dt><dd'+(r[0]==='Net P/L'?(' class="'+tone(t.pl)+'"'):'')+'>'+r[1]+'</dd></div>'; }).join('');
      document.getElementById('tradeModal').hidden=false;
      document.body.style.overflow='hidden';
    }

    F.openTradeModal = openTradeModal;
    (function(){
      var modal=document.getElementById('tradeModal'), closeBtn=document.getElementById('tradeModalClose');
      function shut(){ modal.hidden=true; document.body.style.overflow=''; var b=tradeBack; tradeBack=null; if(b) b(); }
      if(closeBtn)closeBtn.addEventListener('click',shut);
      if(modal)modal.addEventListener('click',function(e){ if(e.target===modal)shut(); });
      document.addEventListener('keydown',function(e){ if(e.key==='Escape' && modal && !modal.hidden){ e.stopImmediatePropagation(); shut(); } });
      var clM=document.getElementById('clMore'), clL=document.getElementById('clLess');
      if(clM) clM.addEventListener('click',function(){ clShow+=20; drawClosed(); });
      var clF=document.getElementById('clFilter'); if(clF) clF.addEventListener('change',function(){ clShow=5; drawClosed(); });
      if(clL) clL.addEventListener('click',function(){ clShow=5; drawClosed(); var c=clL.closest('.app-card'); if(c&&c.getBoundingClientRect().top<0) c.scrollIntoView({block:'start',behavior:'smooth'}); });
      var cl=document.getElementById('mClosedList');
      if(cl) cl.addEventListener('click',function(e){ var row=e.target.closest('.tr-click'); if(!row)return; var t=closedRowsCache[+row.dataset.i]; if(t)openTradeModal(t); });
      var tb=document.getElementById('mClosedRows');
      if(tb){
        tb.addEventListener('click',function(e){
          var row=e.target.closest('.tr-click'); if(!row)return;
          var t=closedRowsCache[+row.dataset.i]; if(t)openTradeModal(t);
        });
        tb.addEventListener('keydown',function(e){
          if(e.key!=='Enter' && e.key!==' ')return;
          var row=e.target.closest('.tr-click'); if(!row)return;
          e.preventDefault();
          var t=closedRowsCache[+row.dataset.i]; if(t)openTradeModal(t);
        });
      }
    })();

    F.curveRange='0';
    F.render = function(){
      if(F.mergeEngineTrades) F.mergeEngineTrades();
      F.metricsFresh();
      var m=F.metrics();
      set('mBalance', cur(m.balance));
      set('mEquity', cur(m.equity));
      set('mFloat', (F._noLive||F._feedDown) ? '\u2014 floating' : (F.unit==='percent'&&m.balance>0?((m.floating>=0?'+':'')+(m.floating/m.balance*100).toFixed(2)+'%'):((m.floating>=0?'+':'')+cur(m.floating)))+' floating', (F._noLive||F._feedDown) ? '' : tone(m.floating));
      set('mYear', pct(m.yearPct), tone(m.yearPL));
      set('mDDtile', '\u2014');

      var ES=F.es()||{};
      set('mGain', pct(m.gainPct), tone(m.gainPct));

      set('mGainAbs', m.deposits>0 ? ('on '+cur(m.deposits)+' deposited') : ('on '+cur(m.anchor)+' starting balance'));
      var netV=ES.closedPl!=null?ES.closedPl:m.netPL; set('mNet', (netV>=0?'+':'')+cur(netV), tone(netV));
      var avG=document.getElementById('appView'); if(avG){ var had=avG._gapLogged; if(m.gap&&!had){ avG._gapLogged=1; try{ navigator.sendBeacon('/api/v1/client-log', JSON.stringify({ev:'history_gap', reason:String(Math.round(m.gap)), live:true, at:new Date().toISOString()})); }catch(e){} } 
        var lg=function(ev,why){ var key='_lg_'+ev; if(avG[key]) return; avG[key]=1; try{ navigator.sendBeacon('/api/v1/client-log', JSON.stringify({ev:ev, reason:why, live:true, at:new Date().toISOString()})); }catch(e){} };
        if(ES.growthPct!=null && isFinite(m.gainPct) && Math.abs(ES.growthPct-m.gainPct)>0.011) lg('return_gap','site '+m.gainPct.toFixed(2)+' engine '+ES.growthPct.toFixed(2));
        if(ES.historyTotal && ES.rows!=null && ES.rows<ES.historyTotal) lg('history_partial', ES.rows+' of '+ES.historyTotal);
        if(ES.closedPl!=null && ES.deals && Math.abs(ES.closedPl-m.netPL)>0.011) lg('pl_gap','site '+m.netPL.toFixed(2)+' engine '+ES.closedPl.toFixed(2)); }
      set('mCount', String(ES.tradesClosed!=null?ES.tradesClosed:m.count));
      set('mStreakDays', String(m.bestDays));
      set('mStreakTrades', String(m.bestTrades));
      set('mStreakNowT', m.streakTrades+(m.streakTrades===1?' trade':' trades'));
      set('mStreakNowD', m.streakDays+(m.streakDays===1?' day':' days'));

      if(ES.ddBasis && ES.maxDDPct!=null){
        var eo=ES.ddEqObj||{}, co=ES.ddClosed||{};
        var eAbs=(eo.peak!=null&&eo.trough!=null)?(+eo.peak-+eo.trough):null, cAbs=(co.peak!=null&&co.trough!=null)?(+co.peak-+co.trough):null;
        var cPct=ES.ddClosedPct;
        var tileDD=ES.ddClosedPct!=null?ES.ddClosedPct:ES.maxDDPct;
        set('mDDtile', tileDD>0.005?'-'+tileDD.toFixed(2)+'%':'0.00%', tileDD>0.005?'down':null);
        set('mDDbal', cPct==null?'\u2014':((cAbs!=null?cur(cAbs)+' (':'')+cPct.toFixed(2)+'%'+(cAbs!=null?')':'')), cPct?'down':null);
        set('mDDeq', (eAbs!=null?cur(eAbs)+' (':'')+ES.maxDDPct.toFixed(2)+'%'+(eAbs!=null?')':''), ES.maxDDPct?'down':null);
      } else {
        set('mDDbal', '\u2014'); set('mDDeq', '\u2014');
      }
      set('mEq2', cur(m.equity));
      set('mBal2', cur(m.balance));
      var hiD=(ES.peakBalance!=null&&ES.peakBalanceAt)?new Date(ES.peakBalanceAt).toLocaleDateString((window.FTM_LOCALE||undefined),{day:'numeric',month:'short',year:'numeric'}):'';
      set('mHigh', ES.peakBalance!=null ? cur(ES.peakBalance) : '\u2014'); set('mHighD', hiD);

      (function(){ var dxS=document.getElementById('dxSplit'); if(!dxS) return; var trx=function(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; };
        var SP=null; if(F.splitOn){ if(ES.split&&ES.split.ftm&&ES.split.own) SP=ES.split; else { var C=F.data.closed||[], fl={}; C.forEach(function(t){ if(t.positionRef && t.copiedByFtm===true) fl[String(t.positionRef)]=1; }); if(C.some(function(t){ return t.copiedByFtm===false; }) && m.split) SP=m.split(function(p){ return !!fl[p]; }); } }
        var own=SP&&SP.own, show=!!(own && +own.trades_closed>0); dxS.hidden=!show; if(!show) return;
        var pc=function(x){ return x.pl_pct==null?'\u2014':((+x.pl_pct>0?'+':'')+(+x.pl_pct).toFixed(2)+'%'); }, cl=function(x){ return +x.pl_pct>0?'up':(+x.pl_pct<0?'dn':''); };
        var det=function(nm,x){ return trx(nm)+': '+((+x.closed_pl>0?'+':'')+cur(+x.closed_pl||0))+' · '+(+x.trades_closed||0)+' '+trx('trades')+(x.win_rate_pct!=null?' · '+trx('Win rate')+' '+(+x.win_rate_pct).toFixed(2)+'%':'')+(x.max_drawdown_closed_pct!=null?' · '+trx('Max drawdown')+' '+(+x.max_drawdown_closed_pct).toFixed(2)+'%':''); };
        dxS.innerHTML='<div class="hx-stat"><em>'+trx('FTM trades')+'</em><b class="'+cl(SP.ftm)+'">'+pc(SP.ftm)+'</b></div><div class="hx-stat" title="'+trx('Your own trades')+'"><em>'+trx('Own trades')+'</em><b class="'+cl(own)+'">'+pc(own)+'</b></div>';
        dxS.setAttribute('data-tip', det('FTM trades',SP.ftm)+'\n'+det('Your own trades',own)); })();
      var ini=F.initialDeposit(), iniTx=ini?cur(ini.amt)+(ini.t?' \u00B7 '+new Date(ini.t).toLocaleDateString((window.FTM_LOCALE||undefined),{day:'numeric',month:'short',year:'numeric'}):''):'\u2014', iniL=ini&&ini.kind==='start'?'Starting balance':'Initial deposit';
      var iniD=ini&&ini.t?new Date(ini.t).toLocaleDateString((window.FTM_LOCALE||undefined),{day:'numeric',month:'short',year:'numeric'}):''; set('mInit', ini?cur(ini.amt):'\u2014'); set('mInitD', iniD); set('mInitL', iniL); set('dxInitV', ini?cur(ini.amt):'\u2014'); set('dxInitD', iniD); var dxI2=document.getElementById('dxInit'); if(dxI2) dxI2.title=iniL+(iniD?' · '+iniD:''); set('dxInitL', iniL); var dxI=document.getElementById('dxInit'); if(dxI) dxI.hidden=!ini;
      var adjV=(ES.feesAdj||0)+(ES.creditTotal||0), adjW=document.getElementById('mAdjW'); if(adjW) adjW.hidden=!(Math.abs(adjV)>=0.005); set('mAdj', (adjV>0?'+':'')+cur(adjV), tone(adjV));
      set('mDep', cur(m.deposits||0)); set('mWdr', m.withdrawals?('-'+cur(m.withdrawals)):cur(0), m.withdrawals?'down':null); set('mNetDep', cur((m.deposits||0)-(m.withdrawals||0)));
      set('mFees', (m.fees>0.004?'+':'')+cur(m.fees), tone(Math.round(m.fees*100)));
      set('mLots', m.lots.toFixed(2));

      set('mExp', (m.expectancy>=0?'+':'')+cur(m.expectancy), tone(m.expectancy));
      set('mSD', cur(m.sd));
      set('mSharpe', m.sharpe==null?'\u2014':m.sharpe.toFixed(2), m.sharpe==null?null:tone(m.sharpe));
      set('mSortino', m.sortino==null?'\u2014':m.sortino.toFixed(2), m.sortino==null?null:tone(m.sortino));
      set('mAnnual', m.annual==null?'\u2014':(m.annual>0?'+':'')+m.annual.toFixed(2)+'%', m.annual==null?null:tone(m.annual));
      var ddM=(ES.ddClosed&&ES.ddClosed.peak!=null&&ES.ddClosed.trough!=null)?(+ES.ddClosed.peak-+ES.ddClosed.trough):null, netR=ES.closedPl!=null?ES.closedPl:m.netPL;
      set('mRecov', ddM>0.004?(netR/ddM).toFixed(2):'\u2014', ddM>0.004?tone(netR):null);
      var TX=m.tradeX||{}; set('mBestT', TX.best==null?'\u2014':(TX.best>0?'+':'')+cur(TX.best), TX.best==null?null:tone(TX.best)); set('mWorstT', TX.worst==null?'\u2014':(TX.worst>0?'+':'')+cur(TX.worst), TX.worst==null?null:tone(TX.worst));
      set('mRuns', (TX.winRun||0)+' / '+(TX.lossRun||0)); set('mLS', (TX.longs||0)+' / '+(TX.shorts||0));
      set('mLSw', (TX.longs?(TX.longWon/TX.longs*100).toFixed(2)+'%':'\u2014')+' / '+(TX.shorts?(TX.shortWon/TX.shorts*100).toFixed(2)+'%':'\u2014'));

      set('mWin', (ES.winRatePct!=null?ES.winRatePct:m.winRate).toFixed(2)+'%');
      set('mPF', m.profitFactor==null?'\u2014':m.profitFactor.toFixed(2), m.profitFactor==null?null:(m.profitFactor>=1?'up':'down'));
      set('mAvg', cur(m.avgWin)+' / '+cur(m.avgLoss));
      var mins=Math.round(m.avgDurMs/60000);
      set('mDur', Math.floor(mins/60)+'h '+(mins%60)+'m');
      F.renderStatCards();

      drawCurve(m); drawSpark(m); drawOpen(m); drawClosed();
    };
    F.renderStatCards=function(){
      var M0=F.metrics?F.metrics():null, c1=document.getElementById('mExp'), c2=document.getElementById('mWin'); if(!M0||!M0.range||!F.pdRange||!c1||!c2) return;
      F.pdFill(c1.closest('.app-card')); F.pdFill(c2.closest('.app-card'));
      var sg=function(v){ return (v>=0?'+':'')+cur(v); };
      var rs=F.pdRange(F.pdGet('mstat'));
      if(rs){ var R=M0.range(rs[0],rs[1]), X=M0.stats?M0.stats(rs[0],rs[1]):{};
        set('mExp', R.count?sg(R.expectancy):'\u2014', R.count?tone(R.expectancy):null); set('mSD', R.count>1?cur(X.sd||0):'\u2014');
        set('mSharpe', X.sharpe==null?'\u2014':X.sharpe.toFixed(2), X.sharpe==null?null:tone(X.sharpe)); set('mSortino', X.sortino==null?'\u2014':X.sortino.toFixed(2), X.sortino==null?null:tone(X.sortino));
        set('mAnnual', X.annual==null?'\u2014':(X.annual>0?'+':'')+X.annual.toFixed(2)+'%', X.annual==null?null:tone(X.annual));
        set('mPF', R.profitFactor==null?'\u2014':R.profitFactor.toFixed(2), R.profitFactor==null?null:(R.profitFactor>=1?'up':'down')); set('mAvg', R.count?cur(R.avgWin)+' / '+cur(R.avgLoss):'\u2014'); }
      F.pdFill(document.getElementById('mDDbal').closest('.app-card')); F.pdFill(document.getElementById('mDep').closest('.app-card'));
      var rr=F.pdRange(F.pdGet('mrisk')), dF=function(t){ return t?new Date(t).toLocaleDateString((window.FTM_LOCALE||undefined),{day:'numeric',month:'short',year:'numeric'}):''; };
      if(rr){ var K=M0.range(rr[0],rr[1]), kp=K.dd.pct;
        set('mDDbal', K.count||K.high!=null?(cur(K.dd.abs)+' ('+kp.toFixed(2)+'%)'):'\u2014', kp>0.004?'down':null); set('mDDeq', '\u2014');
        set('mHigh', K.high!=null?cur(K.high):'\u2014'); set('mHighD', dF(K.highAt));
        set('mRecov', K.dd.abs>0.004?(K.pl/K.dd.abs).toFixed(2):'\u2014', K.dd.abs>0.004?tone(K.pl):null); }
      var rf=F.pdRange(F.pdGet('mflow'));
      if(rf){ var Q=M0.range(rf[0],rf[1]);
        set('mDep', cur(Q.deposits)); set('mWdr', Q.withdrawals?('-'+cur(Q.withdrawals)):cur(0), Q.withdrawals?'down':null); set('mNetDep', cur(Q.deposits-Q.withdrawals));
        set('mFees', (Q.fees>0.004?'+':'')+cur(Q.fees), tone(Math.round(Q.fees*100))); set('mLots', Q.lots.toFixed(2)); }
      var rt=F.pdRange(F.pdGet('mtrade'));
      if(rt){ var T=M0.range(rt[0],rt[1]), mn=Math.round((T.avgDurMs||0)/6e4);
        set('mWin', T.winRate==null?'\u2014':T.winRate.toFixed(2)+'%'); set('mDur', T.count?Math.floor(mn/60)+'h '+(mn%60)+'m':'\u2014');
        set('mBestT', T.best==null?'\u2014':sg(T.best), T.best==null?null:tone(T.best)); set('mWorstT', T.worst==null?'\u2014':sg(T.worst), T.worst==null?null:tone(T.worst));
        set('mRuns', (T.winRun||0)+' / '+(T.lossRun||0)); set('mLS', (T.longs||0)+' / '+(T.shorts||0));
        set('mLSw', (T.longs?(T.longWon/T.longs*100).toFixed(2)+'%':'\u2014')+' / '+(T.shorts?(T.shortWon/T.shorts*100).toFixed(2)+'%':'\u2014')); }
      if(F.unitPct()){ var pS=F.pctS, q=function(r){ return F.tradePcts(M0.range(r?r[0]:null,r?r[1]:null).trades,M0); }, A=q(rs), B=rt?q(rt):(rs?q(null):A);
        if(!rs) A=q(null);
        var n=A.length, mu=n?A.reduce(function(x,y){ return x+y; },0)/n:0, sd=n>1?Math.sqrt(A.reduce(function(x,y){ return x+(y-mu)*(y-mu); },0)/(n-1)):0,
          W=A.filter(function(v){ return v>0; }), Ls=A.filter(function(v){ return v<0; }), av=function(a){ return a.length?a.reduce(function(x,y){ return x+y; },0)/a.length:0; };
        set('mExp', n?pS(mu):'\u2014', n?tone(mu):null); set('mSD', n>1?sd.toFixed(2)+'%':'\u2014'); set('mAvg', n?pS(av(W)).replace('+','')+' / '+pS(-av(Ls)).replace('+',''):'\u2014');
        var bt=B.length?Math.max.apply(null,B):null, wt=B.length?Math.min.apply(null,B):null;
        set('mBestT', bt==null?'\u2014':pS(bt), bt==null?null:tone(bt)); set('mWorstT', wt==null?'\u2014':pS(wt), wt==null?null:tone(wt)); }
    };

    window.FTM.remote = (function(){

      window.FTM.why=function(e,fb){
        var t=function(x){ return (window.I18NE&&I18NE.t)?I18NE.t(x):x; };
        var m=e&&e.message;
        if(m && m!==fb && !/^HTTP \d+$/.test(m) && !/^[A-Z][A-Z0-9_]{2,}$/.test(String(m).trim()) && !/Failed to fetch|NetworkError|Load failed|JSON|Unexpected token/i.test(m)) return t(m);
        var c=e&&(e.code||(e.status?'HTTP '+e.status:(m?'network':'')));
        return t(fb)+(c?' ('+c+')':'');
      };
      function safeMsg(m, fallback){
        return (m && !/^[A-Z][A-Z0-9_]{2,}$/.test(String(m).trim())) ? m : fallback;
      }
      var BASE = '/api/v1/customer';
      function ready(){ return !!(window.FTM.auth && window.FTM.auth.ready()); }

      function getTokenWithRetry(triedOnce){
        return window.FTM.auth.getAccessToken().then(function(token){
          if(token) return token;
          if(triedOnce) return null;
          return new Promise(function(resolve){ setTimeout(resolve,350); }).then(function(){
            return getTokenWithRetry(true);
          });
        });
      }
      function call(path, opts, again){
        opts = opts || {};
        return (again?window.FTM.auth.getAccessToken(true):getTokenWithRetry(false)).then(function(token){
          if(!token) throw Object.assign(new Error('Your session has expired. Log in again and retry.'), {code:'UNAUTHENTICATED', status:401});
          return fetch(BASE+path, {
            method: opts.method||'GET',
            headers: {
              'Authorization': 'Bearer '+token,
              'Content-Type': 'application/json'
            },
            body: opts.body ? JSON.stringify(opts.body) : undefined
          });
        }).then(function(r){
          if(r.status===401 && !again) return call(path, opts, true);
          return r.json().catch(function(){ return {ok:false, error:'BAD_RESPONSE'}; }).then(function(j){
            if(!r.ok || j.ok===false) throw Object.assign(new Error(j.message||('HTTP '+r.status)), {code:j.error, status:r.status, issues:j.issues, body:j});
            return j;
          });
        }, function(e){ if(e && e.status===401 && !again) return call(path, opts, true); throw e; });
      }

      var num=FTMCalc.num, px=FTMCalc.px, mapAccount=FTMCalc.mapAccount, mapExecution=FTMCalc.mapExecution;
      var openLogged={};
      function openCheck(id, L, left){
        var a=((window.FTM.data&&window.FTM.data.accounts)||[]).filter(function(x){ return x.accountId===id; })[0];
        if(!a || !a.openKnown || a.openPositions===L.length) return L;
        if(left==null) left=2;
        return call('/accounts').then(function(j){
          var r=((j&&j.accounts)||[]).map(mapAccount).filter(function(x){ return x.accountId===id; })[0];
          var n=(r&&r.openKnown)?r.openPositions:null;
          if(r){ var A=(window.FTM.data&&window.FTM.data.accounts)||[]; for(var i=0;i<A.length;i++) if(A[i].accountId===id){ A[i].openPositions=r.openPositions; A[i].openKnown=r.openKnown; } }
          if(n==null || n===L.length) return L;
          if(left>0) return fetchPos(id).then(function(L2){ return openCheck(id, L2, left-1); }, function(){ return L; });
          L.recount={n:n, listed:L.length};
          var k=id+'|'+L.length+'|'+n;
          if(!openLogged[k]){ openLogged[k]=1; try{ navigator.sendBeacon('/api/v1/client-log', JSON.stringify({ev:'positions_stale', reason:'list '+L.length+' acct '+n+' '+String(id).slice(0,8), live:true, at:new Date().toISOString()})); }catch(e){} }
          return L;
        }, function(){ return L; });
      }
      function fetchPos(accountId){
        return call('/accounts/'+accountId+'/positions').then(function(j){
          return (j.positions||[]).map(function(p){
            return { symbol:p.market||p.symbol, label:(typeof p.label==='string'&&p.label)?p.label:(p.welcome_trade===true?'Welcome trade':null), dir:p.side, lots:num(p.volume),
              open:px(p.open_price), current:px(p.current_price),
              pl:p.floating_profit!=null?num(p.floating_profit):null,
              swap:p.swap!=null?num(p.swap):null,
              snapshotAt:p.snapshot_at?Date.parse(p.snapshot_at):null,
              tp:px(p.take_profit!=null?p.take_profit:(p.tp!=null?p.tp:p.tp_price)),
              sl:px(p.stop_loss!=null?p.stop_loss:(p.sl!=null?p.sl:p.sl_price)),
              tpMoney:p.target_profit!=null?num(p.target_profit):null,
              slMoney:p.estimated_loss!=null?num(p.estimated_loss):null,
              positionRef:p.position_ref||null, openTime:p.opened_at?Date.parse(p.opened_at):null, partialCloses:p.partial_closes||0 };
          });
        });
      }

      return {
        ready: ready,
        fetchAccounts: function(){
          return call('/accounts').then(function(j){ window.FTM.accountLimit = j.account_limit || null; return j.accounts.map(mapAccount); });
        },
        waitAccount: function(accountId, since){
          return call('/accounts?wait_for='+encodeURIComponent(accountId)+'&since='+encodeURIComponent(since)+'&wait=8').then(function(j){ window.FTM.accountLimit = j.account_limit || window.FTM.accountLimit || null; return (j.accounts||[]).map(mapAccount); });
        },
        fetchExecutions: function(accountId, offset){
          var q = '?limit=200&offset=' + (offset||0);
          return call('/accounts/'+accountId+'/history'+q).then(function(j){
            var trades = (j.trades||[]).map(mapExecution);
            var page = j.page || {};
            var nextOffset = (page.offset!=null && page.limit!=null && page.total!=null && (page.offset+page.limit)<page.total)
              ? (page.offset+page.limit) : null;
            return { executions: trades, nextOffset: nextOffset, summary: j.summary||null };
          });
        },
        fetchAllExecutions: function(accountId){

          var out=[], self=this;
          function page(offset){
            return self.fetchExecutions(accountId, offset).then(function(r){
              out = out.concat(r.executions);
              return r.nextOffset!=null ? page(r.nextOffset) : out;
            });
          }
          return page(0);
        },
        fetchMe: function(){ return call('/me'); },
        fetchBilling: function(){ return call('/billing'); },
        api: function(path, opts){ return call(path, opts); },
        fetchInvestments: function(){ return call('/investments').then(function(j){ return (j.investments||[]).map(function(v){ return {id:v.id||v.investment_id, amount:num(v.amount), joined:String(v.joined_at||v.created_at||'').slice(0,10),
          server:true, status:v.status||null, valueNow:num(v.value_now), profit:num(v.profit_to_date), withdrawable:num(v.withdrawable_now), returnPct:num(v.return_pct),
          eligibleFrom:v.eligible_from||null, endsOn:v.ends_on||null, nextOn:v.next_withdrawal_on||null, pending:v.pending||[], history:v.history||[]}; }).filter(function(v){ return v.amount>0 && v.joined; }); }); },
        requestInvestmentWithdrawal: function(id, amount, reqId){ return call('/investments/'+encodeURIComponent(id)+'/withdraw', { method:'POST', body:{ amount: amount.toFixed(2), client_request_id: reqId } }); },
        pauseAccount: function(accountId, closeOpen){ return call('/accounts/'+encodeURIComponent(accountId)+'/pause', { method:'POST', body: closeOpen?{close_open:true}:{} }); },
        setRiskTier: function(accountId, tier, ack){ var b={risk_tier:tier}; if(ack) b.growth_acknowledged=true; return call('/accounts/'+encodeURIComponent(accountId)+'/risk_tier', { method:'PUT', body:b }); },
        resumeAccount: function(accountId){ return call('/accounts/'+encodeURIComponent(accountId)+'/resume', { method:'POST' }); },
        activateAccount: function(accountId){ return call('/accounts/'+encodeURIComponent(accountId)+'/activate', { method:'POST' }); },
        closePosition: function(accountId, ref){ return call('/accounts/'+encodeURIComponent(accountId)+'/positions/'+encodeURIComponent(ref)+'/close', { method:'POST' }); },
        fetchStats: function(accountId){
          var rk=function(r){ return String(r.ticket||r.deal||r.id||'')+'|'+(r.time||r.closed_at||'')+'|'+(r.type||'')+'|'+(r.net!=null?r.net:r.profit); };
          var more=function(j,pages){
            var H=j.history||[], tot=+j.history_total||0; if(!tot || H.length>=tot || pages>=25) return Promise.resolve(j);
            return call('/accounts/'+accountId+'/stats?limit=2000&offset='+H.length).then(function(k){
              var seen={}; H.forEach(function(r){ seen[rk(r)]=1; }); var add=((k&&k.history)||[]).filter(function(r){ return !seen[rk(r)]; });
              if(!add.length) return j; j.history=H.concat(add); return more(j,pages+1);
            }).catch(function(){ return j; });
          };
          return call('/accounts/'+accountId+'/stats?limit=2000').then(function(j){ return (j && !j.pending) ? more(j,0) : j; }).then(function(j){
            return FTMCalc.mapStats(j, accountId);
          });
        },
        fetchPositions: function(accountId){
          return fetchPos(accountId).then(function(L){ return openCheck(accountId, L); });
        },

        connectAccount: function(brokerServer, accountNumber, password, riskTier){
          return call('/accounts', { method:'POST', body: {
            broker_server: brokerServer,
            account_number: String(accountNumber),
            password: password,
            risk_tier: riskTier
          }}).then(function(j){
            return j;
          }).catch(function(e){
            if(e.status===422 && e.issues){
              throw new Error(e.issues.map(function(i){return i.message;}).join(' '));
            }
            var friendly={
              UNAUTHENTICATED:'Your session has expired. Log in again and retry.',
              CUSTOMER_NOT_PERMITTED:'Your FTM plan does not include connecting a trading account. Choose a plan to continue.',
              ACCOUNT_ALREADY_CONNECTED:'This trading account is already connected to FTM.',

              ACCOUNT_REMOVAL_IN_PROGRESS:'This account is still being removed. Please wait a minute and try again.',
              ACCOUNT_LIMIT:'You can connect up to 3 accounts. Remove one to add another.',
              ACCOUNT_NOT_READY:'This account is not ready yet. Wait until it shows as connected, then try again.',

              PASSWORD_TRIES_EXHAUSTED:'Too many attempts with these login details. Check your password, then remove the account and add it again.',
              CUSTOMER_API_NOT_CONFIGURED:'FTM is briefly in maintenance. Try again in a few minutes.'
            };
            console.warn('FTM add account refused:', e.status, e.code, e.body);
            var out=new Error(friendly[e.code] || window.FTM.why(e,'Could not connect that account.'));
            out.code=e.code;
            throw out;
          });
        },

        updateAccountPassword: function(accountId, password){
          return call('/accounts/'+accountId+'/password', { method:'PUT', body:{ password: password } }).then(function(j){
            return j;
          }).catch(function(e){
            var friendly={
              UNAUTHENTICATED:'Your session has expired. Log in again and retry.',
              ACCOUNT_NOT_FOUND:'That account could not be found.',
              ACCOUNT_PROVISIONED:'This account could not be removed right now. Please try again in a minute.',
              ACCOUNT_DISABLED:'This account is no longer active on FTM. Remove it and add it again to continue.',
              PASSWORD_TRIES_EXHAUSTED:'Too many attempts with these login details. Check your password, then remove the account and add it again.',
              CUSTOMER_API_NOT_CONFIGURED:'FTM is briefly in maintenance. Try again in a few minutes.'
            };
            throw new Error(friendly[e.code] || window.FTM.why(e,'Could not update that password.'));
          });
        },

        removeAccount: function(accountId){
          var F2=window.FTM||{};
          var q=function(c){ var d=F2.deviceId?F2.deviceId():''; var s2=(d?'device='+encodeURIComponent(d):'')+(c?(d?'&':'')+'code='+encodeURIComponent(c):''); return s2?'?'+s2:''; };
          var one=function(c){ return call('/accounts/'+accountId+q(c), { method:'DELETE' }); };
          var del=function(){ return F2.withCode?F2.withCode(one):one(null); };
          return del().catch(function(e){
            if(e.code!=='ACCOUNT_PROVISIONED') throw e;
            return call('/accounts/'+encodeURIComponent(accountId)+'/pause', { method:'POST', body:{close_open:true} }).catch(function(){})
              .then(function(){ return new Promise(function(r){ setTimeout(r,4000); }); }).then(del);
          }).then(function(j){
            if(j && j.removed===false) throw Object.assign(new Error('Could not remove that account.'),{code:'NOT_REMOVED'});
            return j;
          }).catch(function(e){
            var friendly={
              UNAUTHENTICATED:'Your session has expired. Log in again and retry.',
              ACCOUNT_NOT_FOUND:'That account could not be found.',
              OPEN_POSITIONS:'This account still has open copied positions. You can remove it once they have closed.',
              CUSTOMER_API_NOT_CONFIGURED:'FTM is briefly in maintenance. Try again in a few minutes.'
            };
            console.warn('FTM remove account failed:', e.status, e.code, e.body);
            var out=new Error(friendly[e.code] || safeMsg(e.message,'Could not remove that account.')); out.code=friendly[e.code]?null:(e.code||(e.status?'HTTP '+e.status:null)); throw out;
          });
        }
      };
    })();

    (function seed(){
      var seedv=20260917;
      function rnd(){ seedv=(seedv*1103515245+12345)%2147483648; return seedv/2147483648; }
      var symbols=[['XAU/USD',.34],['EUR/USD',.2],['GBP/JPY',.14],['US 500',.12],['BTC/USD',.1],['Volatility 75',.1]];
      function pick(){ var r=rnd(),a=0; for(var i=0;i<symbols.length;i++){a+=symbols[i][1]; if(r<=a)return symbols[i][0];} return symbols[0][0]; }

      var closed=[], now=Date.now(), start=now-330*864e5, t=start;
      while(t<now-2*864e5){
        t += (rnd()*2.4+0.6)*864e5;
        var perDay = rnd()<0.35 ? 2 : 1;
        for(var k=0;k<perDay && t<now-2*864e5;k++){
          var win=rnd()<0.58;
          var size=Math.round((rnd()*0.22+0.06)*100)/100;
          var scale=size/0.15;
          var mag=(win ? (rnd()*rnd()*150+34) : (rnd()*rnd()*168+38)) * scale;
          var pl=win? mag : -mag;
          var comm=-(size*2.6), swap=-(rnd()*1.5);
          var openT=t+rnd()*6*36e5, dur=(rnd()*7+0.4)*36e5;
          closed.push({symbol:pick(), dir:rnd()<0.54?'Buy':'Sell', lots:size,
            openTime:openT, closeTime:openT+dur,
            pl:Math.round((pl+comm+swap)*100)/100, commission:Math.round(comm*100)/100, swap:Math.round(swap*100)/100});
        }
      }
      F.data={
        account:{currency:'EUR', deposits:10000, withdrawals:0},
        closed:closed,
        profile:{handle:'FTM-TRADES', country:'DE', flag:'\uD83C\uDDE9\uD83C\uDDEA', bio:'Running FTM MACHINE on Balanced since 2025.', visible:true, followers:24, following:3, blocked:[]},
        members:[
          {id:'amara', name:'Amara O.', flag:'\uD83C\uDDF3\uD83C\uDDEC', country:'NG', bio:'Gold only, Balanced profile. Two years in.', gain:14.1, following:true},
          {id:'lukas', name:'Lukas B.', flag:'\uD83C\uDDE9\uD83C\uDDEA', country:'DE', bio:'Indices overnight. Conservative profile.', gain:9.4, following:true},
          {id:'priya', name:'Priya S.', flag:'\uD83C\uDDEE\uD83C\uDDF3', country:'IN', bio:'Started on demo, live since March.', gain:22.8, following:true},
          {id:'mateo', name:'Mateo R.', flag:'\uD83C\uDDE6\uD83C\uDDF7', country:'AR', bio:'Growth profile. Not for the faint hearted.', gain:31.2, following:false},
          {id:'chloe', name:'Chlo\u00E9 D.', flag:'\uD83C\uDDEB\uD83C\uDDF7', country:'FR', bio:'Did it by hand for years. Now hands off.', gain:11.6, following:false},
          {id:'tunde', name:'Tunde A.', flag:'\uD83C\uDDF3\uD83C\uDDEC', country:'NG', bio:'Eight months hands off. Checks the app, not charts.', gain:18.3, following:false},
          {id:'yuki',  name:'Yuki T.', flag:'\uD83C\uDDEF\uD83C\uDDF5', country:'JP', bio:'Five year plan holder. Tokyo session watcher.', gain:16.0, following:false},
          {id:'sofia', name:'Sofia M.', flag:'\uD83C\uDDF5\uD83C\uDDF9', country:'PT', bio:'Risk first. Knows her max loss before entry.', gain:7.9, following:false},
          {id:'hassan',name:'Hassan I.', flag:'\uD83C\uDDE6\uD83C\uDDEA', country:'AE', bio:'Small account, Conservative, no margin calls yet.', gain:5.2, following:false}
        ],
        threads:[
          {id:'amara', msgs:[
            {from:'them', text:'Hey, saw you are on Balanced too. How has gold been treating you this month?'},
            {from:'me',   text:'Steady. Two loss days but the rest held up.'},
            {from:'them', text:'Same here. I stopped watching the charts entirely, honestly better for my sleep.'}
          ]},
          {id:'lukas', msgs:[
            {from:'them', text:'Do you pause the machine around high impact news?'},
            {from:'me',   text:'I used to. Now I leave it, the stops handle it.'}
          ]},
          {id:'priya', msgs:[
            {from:'them', text:'Thanks for the tip on the risk profiles, switched to Balanced last week.'}
          ]}
        ],
        leaderboard:[
          {name:'BeBee8',       country:'SK', flag:'\uD83C\uDDF8\uD83C\uDDF0', profit:165384, size:400000},
          {name:'MILO1314',     country:'MY', flag:'\uD83C\uDDF2\uD83C\uDDFE', profit:83165,  size:400000},
          {name:'Wudl-Dtown',   country:'DE', flag:'\uD83C\uDDE9\uD83C\uDDEA', profit:53666,  size:200000},
          {name:'Vladislav B.', country:'IT', flag:'\uD83C\uDDEE\uD83C\uDDF9', profit:43390,  size:600000},
          {name:'Hairol M.',    country:'MY', flag:'\uD83C\uDDF2\uD83C\uDDFE', profit:41829,  size:400000},
          {name:'Amara O.',     country:'NG', flag:'\uD83C\uDDF3\uD83C\uDDEC', profit:28140,  size:200000},
          {name:'Kwame N.',     country:'GH', flag:'\uD83C\uDDEC\uD83C\uDDED', profit:19875,  size:100000},
          {name:'Elena V.',     country:'ES', flag:'\uD83C\uDDEA\uD83C\uDDF8', profit:14260,  size:100000},
          {name:'Yuki T.',      country:'JP', flag:'\uD83C\uDDEF\uD83C\uDDF5', profit:11930,  size:50000},
          {name:'Piotr W.',     country:'PL', flag:'\uD83C\uDDF5\uD83C\uDDF1', profit:8420,   size:50000},
          {name:'Sofia M.',     country:'PT', flag:'\uD83C\uDDF5\uD83C\uDDF9', profit:6310,   size:25000},
          {name:'You',          country:'DE', flag:'\uD83C\uDDE9\uD83C\uDDEA', profit:0,      size:10000, you:true},
          {name:'Hassan I.',    country:'AE', flag:'\uD83C\uDDE6\uD83C\uDDEA', profit:3180,   size:25000},
          {name:'Mei L.',       country:'SG', flag:'\uD83C\uDDF8\uD83C\uDDEC', profit:2240,   size:10000},
          {name:'Diego S.',     country:'AR', flag:'\uD83C\uDDE6\uD83C\uDDF7', profit:1490,   size:10000}
        ],
        plan:'5 Years',
        accounts:[
          {name:'FTM Balanced', number:'5739503', provider:'Deriv', server:'Deriv-Live', currency:'USD', balance:0, lastReported:Date.now()-12*60000, active:true},
          {name:'FTM Demo', number:'1514334467', provider:'Deriv', server:'Deriv-Demo', currency:'USD', balance:25000, lastReported:Date.now()-16*864e5, active:false}
        ],
        open:[
          {symbol:'XAU/USD', dir:'Buy',  lots:0.20, open:'2,412.40', current:'2,431.85', pl:389},
          {symbol:'EUR/USD', dir:'Sell', lots:0.50, open:'1.08670',  current:'1.08512',  pl:79},
          {symbol:'XAU/USD', dir:'Buy',  lots:0.10, open:'2,428.10', current:'2,431.85', pl:37},
          {symbol:'US 500',  dir:'Buy',  lots:0.30, open:'5,612.0',  current:'5,604.5',  pl:-22},
          {symbol:'GBP/JPY', dir:'Sell', lots:0.20, open:'198.420',  current:'198.115',  pl:41},
          {symbol:'BTC/USD', dir:'Buy',  lots:0.05, open:'61,240',   current:'61,905',   pl:33}
        ]
      };

      if(window.FTM.auth && window.FTM.auth.ready()){
        F.data.account = {currency:null, deposits:0, withdrawals:0};
        F.data.closed = [];
        F.data.open = [];
        F.data.accounts = [];
        F.data.plan = null;
      }
    })();

    function emptyLiveData(){
      return {
        account: {currency:null, deposits:0, withdrawals:0},
        closed: [], open: [], accounts: [],
        plan: null,

        profile: {handle:(F.session&&F.session.name)||'', country:'', flag:'', bio:'', visible:false, followers:0, following:0, blocked:[]}, members: [], threads: [], leaderboard: F.data.leaderboard

      };
    }
    function snapKey(){ return (F.session&&F.session.email) ? 'ftm_snap_'+String(F.session.email).toLowerCase() : null; }
    F.saveSnap=function(){
      try{ var k=snapKey(); if(!k||!F._liveLoaded||F._fromSnap) return;
        var o={v:1, t:F._dataAt||Date.now(), viewNum:F.viewNum||null, accounts:F.data.accounts, account:F.data.account, closed:(F.data.closed||[]).slice(-2000), open:F.data.open||[], flows:F.data.flows||[], es:F.data.engineStats||null};
        var str=JSON.stringify(o); if(str.length>3e6){ o.es=null; str=JSON.stringify(o); }
        localStorage.setItem(k,str);
      }catch(e){}
    };
    F.loadSnap=function(){
      try{ var k=snapKey(); if(!k) return false; var o=JSON.parse(localStorage.getItem(k)||'null');
        if(!o||o.v!==1||!o.accounts||!o.accounts.length||Date.now()-o.t>7*864e5) return false;
        F.data.accounts=o.accounts; F.data.account=o.account||F.data.account; F.data.closed=o.closed||[]; F.data.open=o.open||[]; F.data.flows=o.flows||[]; F.data.engineStats=o.es||null;
        if(o.viewNum && !F.viewNum) F.viewNum=o.viewNum;
        F._dataAt=o.t; F._fromSnap=true; return true;
      }catch(e){ return false; }
    };
    F.clearSnaps=function(){ try{ Object.keys(localStorage).forEach(function(k){ if(k.indexOf('ftm_snap_')===0) localStorage.removeItem(k); }); }catch(e){} };
    function liveBar(show){ var b=document.getElementById('liveBar'); if(b) b.hidden=!show;
      var was=!!F._noLive; F._noLive = !!show && !F._liveLoaded;
      if(was===!!F._noLive) return;
      try{ if(F.render) F.render(); if(F.redrawAllViews) F.redrawAllViews(); if(F.renderAccounts) F.renderAccounts();
        if(F.header){ var onI=document.querySelector('.app-nav-item.is-on'); F.header(onI?onI.dataset.view:'metrics'); }
        if(F.updStamp) F.updStamp(); if(F.noLiveScrub) setTimeout(F.noLiveScrub,0); }catch(e){} }
    F.liveBar=liveBar;
    var ZERO=/^[+\-\u2212]?(?:[$\u20ac\u00a3\u20a6]\s?)?0(?:[.,]0+)?\s*%?$/;
    F.noLiveScrub=function(){ if(!F._noLive) return;
      document.querySelectorAll('.app-view[data-view="metrics"],.app-view[data-view="calendar"],.app-view[data-view="perf"],.app-view[data-view="sessions"],.app-view[data-view="charts"]').forEach(function(sec){
        sec.querySelectorAll('b,strong,dd,td,span,em').forEach(function(e){ if(e.children.length) return; if(ZERO.test(e.textContent.trim())){ e.textContent='\u2014'; e.classList.remove('val-up','val-down','pl-up','pl-down'); } }); }); };
    setInterval(function(){ if(F._noLive && !document.hidden) F.noLiveScrub(); },1200);
    function feedDown(down){
      var b=document.getElementById('feedBar'), was=!!F._feedDown; F._feedDown=!!down;
      if(b) b.hidden=!down;
      try{ document.documentElement.classList.toggle('feed-off', !!down); }catch(e){}
      if(was===!!F._feedDown) return;
      try{ if(F.render) F.render(); if(F.updStamp) F.updStamp(); }catch(e){}
    }
    F.feedDown=feedDown;
    F.feedCheck=function(){
      return fetch('/api/v1/health',{cache:'no-store'}).then(function(r){ return r.ok?r.json():null; })
        .then(function(j){ var st=j&&j.feed_state; feedDown(!!(st&&st.ok===false)); return !!F._feedDown; })
        .catch(function(){ feedDown(false); return false; });
    };
    (function(){ var t=null;
      function run(){ var app=document.getElementById('appView'); if(!app||app.hidden||document.hidden) return; F.feedCheck(); }
      F.feedWatch=function(){ if(t) return; run(); t=setInterval(run,60000); };
      document.addEventListener('visibilitychange',function(){ if(!document.hidden) run(); });
    })();
    function loadLive(){
      if(!F.remote || !F.remote.ready()) return Promise.resolve(false);
      if(F.session && !F._commReal){ F._commReal=true; if(F.data.members) F.data.members.length=0; if(F.data.threads) F.data.threads.length=0;
        var pr=F.data.profile||(F.data.profile={}); Object.keys(pr).forEach(function(k){ delete pr[k]; }); Object.assign(pr,{handle:'', country:'', flag:'', bio:'', visible:false, followers:0, following:0, blocked:[]}); }
      if(!F._liveLoaded && !F._snapTried && F.session){ F._snapTried=true;
        if(F.loadSnap()){ F._liveLoaded=true; setTimeout(function(){ try{ F.render(); if(F.redrawAllViews) F.redrawAllViews(); if(F.renderAccounts) F.renderAccounts(); if(F.updStamp) F.updStamp(); }catch(e){} },0); } }
      var seq=F._loadSeq=(F._loadSeq||0)+1;
      return F.remote.fetchAccounts().then(function(accounts){
        if(seq!==F._loadSeq) return true;
        F.propAccounts = accounts.filter(function(a){ return a.isProp; });
        if(F.propAccounts.length) accounts = accounts.filter(function(a){ return !a.isProp; });
        if(!accounts.length && (F.data.accounts||[]).length && !F._emptyOk){ F._emptyOk=true; liveLog('accounts_empty','had '+F.data.accounts.length); return new Promise(function(r){ setTimeout(r,2500); }).then(function(){ return seq===F._loadSeq ? loadLive() : true; }); }
        F._emptyOk=false; F._liveFails=0; F._liveEnded=false; clearTimeout(F._liveRetryT); F._liveRetryT=null;
        liveBar(false);
        try{ if(F.feedWatch) F.feedWatch(); }catch(eF){}
        F._acctsKnown=true;
        try{ if(F.celebrateCheck) F.celebrateCheck(accounts); }catch(eC){}
        if(!accounts.length){ F.data = emptyLiveData(); setTimeout(function(){ try{ F.render(); }catch(e){} },0); return true; }

        F.data.accounts = accounts;

        var primary = accounts.find(function(a){return F.viewNum && String(a.number)===String(F.viewNum);}) || accounts.find(function(a){return a.active;}) || accounts[0];

        F.data.account = {currency: primary.currency || null, deposits:0, withdrawals:0};
        return F.remote.fetchAllExecutions(primary.accountId).then(function(closed){
          return F.remote.fetchPositions(primary.accountId).then(function(open){
            if(seq!==F._loadSeq) return;
            F._liveLoaded = true; F._fromSnap = false; F._dataAt = Date.now();
            F.data.accounts = accounts; F.data.account = {currency: primary.currency || null, deposits:primary.deposits||0, withdrawals:primary.withdrawals||0};
            var sc=F._statsCache&&F._statsCache[primary.accountId]; F.data.flows = sc?sc.flows:[];
            if(sc){ if(sc.deposits!=null) F.data.account.deposits=sc.deposits; if(sc.withdrawals!=null) F.data.account.withdrawals=sc.withdrawals; }
            F.data.engineStats = sc||null;
            if(F.remote.fetchStats) F.remote.fetchStats(primary.accountId).then(function(st){
              if(!st || seq!==F._loadSeq) return;
              F._statsCache=F._statsCache||{}; F._statsCache[primary.accountId]=st;
              F.data.flows=st.flows; F.data.engineStats=st; if(st.deposits!=null) F.data.account.deposits=st.deposits; if(st.withdrawals!=null) F.data.account.withdrawals=st.withdrawals;
              if(F.render) F.render(); if(F.redrawAllViews) F.redrawAllViews(); if(F.saveSnap) F.saveSnap(); if(F.updStamp) F.updStamp();
            }).catch(function(){});
            F.data.closed = closed;
            F.data.open = open;
            F._cache=F._cache||{}; F._cacheAt=F._cacheAt||{};
            F._cache[primary.accountId]={closed:closed, open:open}; F._cacheAt[primary.accountId]=Date.now();
          });
        }).catch(function(err2){
          console.warn('FTM trade history/positions fetch failed (accounts still loaded):', err2);
          if(seq!==F._loadSeq) return;
          var c0=F._cache&&F._cache[primary.accountId];
          F.data.closed = c0?c0.closed:[];
          F.data.open = c0?c0.open:[];
        }).then(function(){ return true; });
      }).catch(function(err){

        console.warn('FTM live data fetch failed:', err);
        if(seq!==F._loadSeq) return false;
        var st=err&&err.status, hard=err && (st===403 || err.code==='EMAIL_ALREADY_REGISTERED');
        var anon=!(F.session && F.session.email);
        if(!(st===401 && anon)) liveLog('live_fail', String(st||'net')+' '+String((err&&err.code)||'').slice(0,30));
        if(st===401){ if(F.session && F.session.email) liveExpired(); return false; }
        if(F.session && (hard || !(F.data.accounts||[]).length)) F.data = emptyLiveData();
        if(hard && F.session && F.session.email){ try{ localStorage.removeItem('ftm_snap_'+String(F.session.email).toLowerCase()); }catch(e){} }
        if(!hard && F.session) liveRetry();
        liveBar(!hard && st!==401 && !!F.session && (F._liveFails||0)>=2);
        if(err && err.code==='EMAIL_ALREADY_REGISTERED'){
          var bar=document.getElementById('planBar'), txt=document.getElementById('planBarTxt');
          var tr=function(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; };
          if(bar&&txt){ txt.innerHTML=tr('<b>Your account is being linked.</b> This email already had an earlier FTM login. FTM has been told and links it for you shortly; nothing is lost.'); bar.hidden=false; bar.classList.remove('soon'); }
        }
        return false;
      });
    }

    F.emptyLiveData = emptyLiveData;
    function liveLog(ev,why){ try{ navigator.sendBeacon('/api/v1/client-log', JSON.stringify({ev:ev, reason:String(why||'').slice(0,60), live:true, at:new Date().toISOString()})); }catch(e){} }
    function liveRetry(){
      if(F._liveRetryT) return; var n=F._liveFails=(F._liveFails||0)+1, wait=[2000,5000,10000,20000,40000][Math.min(n-1,4)]; F.refreshing=true;
      try{ if(F.header){ var onI=document.querySelector('.app-nav-item.is-on'); F.header(onI?onI.dataset.view:'metrics'); } }catch(e){}
      F._liveRetryT=setTimeout(function go(){ F._liveRetryT=null; if(!F.session) return; if(document.hidden){ F._liveRetryT=setTimeout(go,3000); return; }
        loadLive().then(function(ok){ if(ok){ F.refreshing=false; try{ F.render(); if(F.redrawAllViews) F.redrawAllViews(); if(F.renderAccounts) F.renderAccounts(); if(F.header){ var onI=document.querySelector('.app-nav-item.is-on'); F.header(onI?onI.dataset.view:'metrics'); } }catch(e){} } else if(!F._liveRetryT && F.session && !F._liveEnded) liveRetry(); }); },wait);
    }
    function liveExpired(n){
      if(!(F.session && F.session.email)) return;
      var A=window.FTM.auth; if(!A||!A.getAccessToken){ liveRetry(); return; }
      var tries=+n||0;
      if(!tries){ if(F._expiring) return; F._expiring=true; }
      if(navigator.onLine===false){ F._expiring=false; F._liveFails=F._liveFails||1; liveLog('session_wait','offline'); return; }
      A.getAccessToken(true).then(function(t){ if(t){ F._expiring=false; liveRetry(); return; }
        if(tries<2){ liveLog('session_wait','refresh '+(tries+1)); setTimeout(function(){ liveExpired(tries+1); },tries?6000:2500); return; }
        F._expiring=false; F._liveEnded=true; liveLog('session_end','refresh failed'); var mail=F.session&&F.session.email; F.session=null; try{ if(F.forgetAll) F.forgetAll(); }catch(e){} try{ A.signOut(); }catch(e){}
        try{ sessionStorage.removeItem('ftm_in_app'); sessionStorage.removeItem('ftm_view'); sessionStorage.removeItem('ftm_staff_tab'); }catch(e){} var app=document.getElementById('appView'); if(app) app.hidden=true; document.documentElement.classList.remove('app-open');
        var l=document.querySelector('.js-login'); if(l) l.click(); setTimeout(function(){ var em=document.getElementById('authEmail'); if(em&&mail&&!em.value) em.value=mail; var er=document.getElementById('authError'); if(er){ er.classList.remove('ok'); er.textContent=(window.I18NE&&I18NE.t?I18NE.t('Your session has ended. Log in again to see your account.'):'Your session has ended. Log in again to see your account.'); er.hidden=false; } },300); });
    }
    window.addEventListener('online',function(){ if(F.session && (F._liveRetryT||F._liveFails)){ clearTimeout(F._liveRetryT); F._liveRetryT=null; F._liveFails=0; liveRetry(); } });
    document.addEventListener('visibilitychange',function(){ if(document.hidden||!F.session||!(F.remote&&F.remote.ready())) return; var app=document.getElementById('appView'); if(!app||app.hidden) return;
      if(F._liveFails || !F._dataAt || Date.now()-F._dataAt>120000){ clearTimeout(F._liveRetryT); F._liveRetryT=null; loadLive().then(function(ok){ if(ok){ F.refreshing=false; try{ F.render(); if(F.redrawAllViews) F.redrawAllViews(); if(F.renderAccounts) F.renderAccounts(); }catch(e){} } }); } });

    try{ F.viewNum = localStorage.getItem('ftm_view_acct') || null; }catch(e){ F.viewNum=null; }
    F.viewAccount = function(num){
      F.viewNum = num ? String(num) : null;
      try{ if(F.viewNum) localStorage.setItem('ftm_view_acct',F.viewNum); else localStorage.removeItem('ftm_view_acct'); }catch(e){}
      if(!(F.remote && F.remote.ready())){
        var A=F.data.accounts||[], on=A.find(function(a){return a.active;}), v=F.viewedAccount();
        if(!F._own) F._own={closed:F.data.closed, open:F.data.open};
        if(v && on && v!==on){ F.data.closed=[]; F.data.open=[]; } else { F.data.closed=F._own.closed; F.data.open=F._own.open; }
      }
      var done=function(){ if(F.render)F.render(); if(F.redrawAllViews)F.redrawAllViews(); if(F.renderAccounts)F.renderAccounts(); if(F.header){ var onI=document.querySelector('.app-nav-item.is-on'); F.header(onI?onI.dataset.view:'metrics'); } };
      if(F.remote && F.remote.ready()){
        var tgt=(F.data.accounts||[]).find(function(a){return String(a.number)===String(F.viewNum);});
        var c=tgt&&F._cache&&F._cache[tgt.accountId];
        if(tgt){ var sc2=F._statsCache&&F._statsCache[tgt.accountId]; F.data.closed=c?c.closed:[]; F.data.open=c?c.open:[]; F.data.engineStats=sc2||null; F.data.flows=sc2?sc2.flows:[];
          F.data.account=Object.assign({},F.data.account,{currency:tgt.currency||null, deposits:(sc2&&sc2.deposits!=null)?sc2.deposits:(tgt.deposits||0), withdrawals:(sc2&&sc2.withdrawals!=null)?sc2.withdrawals:(tgt.withdrawals||0)}); }
        F.refreshing=true; done();
        loadLive().then(function(){ F.refreshing=false; done(); });
      } else done();
    };
    F.viewedAccount = function(){
      var A=F.data.accounts||[];
      return A.find(function(a){return F.viewNum && String(a.number)===String(F.viewNum);}) || A.find(function(a){return a.active;}) || A[0] || null;
    };
    loadLive().then(function(){ F.render(); });

    function showPlan(){
      var s=F.session, line=document.getElementById('ivPlanLine');
      if(!(s && s.products && s.products.indexOf('auto')>-1) || !F.remote || !F.remote.ready()){ F.resetPlan(); return Promise.resolve(); }
      var tr=function(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; };
      var put=function(status,end){
        var st=tr({ACTIVE:'Active',PAST_DUE:'Payment overdue',CANCELED:'Cancelled',EXPIRED:'Expired',NONE:'Active'}[status]||'Active');
        F.planFree=false; F.planStatus=status||'ACTIVE'; F.planEnd=end||null; if(F.planBar) F.planBar(); if(F.graceCheck&&F.graceCheck()) return; setTimeout(function(){ if(F.subRing) F.subRing(); },0); F.planLabel=((!status||status==='ACTIVE'||status==='NONE')&&F.planName)?tr(F.planName):st; F.planOn=(!status||status==='ACTIVE'||status==='NONE'); var h=document.getElementById('hdrPlan'); if(h){ h.textContent=F.planLabel; h.classList.toggle('plan-on',F.planOn); h.classList.remove('plan-free'); } if(F.renderActivate) F.renderActivate();
        var d=end?new Date(end).toLocaleDateString((window.FTM_LOCALE||undefined),{day:'numeric',month:'long',year:'numeric'}):'';
        if(line) line.textContent=(d?tr('Plan status: {}. Paid until {}. Your payment receipts are emailed to you by Stripe.'):tr('Plan status: {}. Your payment receipts are emailed to you by Stripe.')).replace('{}',(F.planName&&F.planOn)?tr(F.planName)+' · '+st:st).replace('{}',d);
      };
      return F.remote.fetchBilling().then(function(j){ F.planLifetime=!!(j&&(j.lifetime||j.plan==='LIFETIME')); F.planName=(j&&{ANNUAL:'Annual',FIVE_YEARS:'5 Years',LIFETIME:'Lifetime'}[j.plan])||null; put(j&&j.status, j&&j.period_end); }).catch(function(){ put('ACTIVE',null); });
    }
    F.showPlan = showPlan;
    F.planBar = function(){
      var bar=document.getElementById('planBar'), txt=document.getElementById('planBarTxt'), app=document.getElementById('appView'); if(!bar||!txt) return;
      var st=F.planStatus, lapsed=(st==='EXPIRED'||st==='CANCELED'), due=(st==='PAST_DUE');
      var soon=(st==='ACTIVE'||st==='NONE') && F.planName==='5 Years' && F.planEnd && (Date.parse(F.planEnd)-Date.now())<30*864e5 && Date.parse(F.planEnd)>Date.now();
      var tr=function(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; };
      var html='';
      if(lapsed){ html=tr('<b>Your plan has ended.</b> Renew to keep FTM MACHINE trading for you. Your accounts and history stay as they are.'); var ge=F.planEnd&&!F.planLifetime?Date.parse(F.planEnd)+30*864e5:NaN; if(isFinite(ge)&&ge>Date.now()) html+=' '+tr('You can still log in until {}. After that you are logged out until you renew.').replace('{}',new Date(ge).toLocaleDateString((window.FTM_LOCALE||undefined),{day:'numeric',month:'long',year:'numeric'})); }
      else if(due) html=tr('<b>Your last payment did not go through.</b> Stripe has emailed you a link to update your card, so FTM MACHINE keeps trading for you.');
      else if(soon) html=tr('<b>Your plan ends on {}.</b> Renew to keep FTM MACHINE trading without a break.').replace('{}',new Date(F.planEnd).toLocaleDateString((window.FTM_LOCALE||undefined),{day:'numeric',month:'long',year:'numeric'}));
      txt.innerHTML=html; bar.hidden=!html; bar.classList.toggle('soon',!!soon&&!lapsed&&!due);
      if(app) app.classList.toggle('lapsed',lapsed);
    };
    F.resetPlan = function(){
      F.planName=null; F.planEnd=null; F.planLifetime=false; F.planStatus=null; F.planOn=false;
      F.planFree=!!(F.session && F.session.email);
      F.planLabel=F.planFree?((typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t('No subscription'):'No subscription'):null;
      var h=document.getElementById('hdrPlan'); if(h){ h.textContent=F.planLabel||'—'; h.classList.remove('plan-on'); h.classList.toggle('plan-free',F.planFree); }
      var line=document.getElementById('ivPlanLine'); if(line) line.textContent=((typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t('Subscription details will appear here once your plan is linked to your account.'):'Subscription details will appear here once your plan is linked to your account.');
      F.planStatus=null; if(F.planBar) F.planBar();
      if(F.renderActivate) F.renderActivate(); if(F.subRing) F.subRing();
    };
    F.subRing = function(){
      var arc=document.getElementById('subArc'); if(!arc) return;
      var tr=function(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; };
      var C=314.16, frac=0, left='\u2014', leftL=tr('days left'), plan=F.planFree?tr('No subscription'):(F.planName?tr(F.planName):tr('Auto Trading')), endT='', usedT='';
      var ren=document.getElementById('subRenew'), up=document.getElementById('subUp');
      if(F.planLifetime){ frac=1; left='\u221E'; leftL=tr('Lifetime'); endT=tr('Never expires'); }
      else if(F.planEnd && !F.planFree){ var end=Date.parse(F.planEnd), months=F.planName==='5 Years'?64:13, st=new Date(end); st.setMonth(st.getMonth()-months); var s0=st.getTime(), now=Date.now();
        frac=Math.max(0,Math.min(1,(now-s0)/(end-s0))); var d=Math.max(0,Math.ceil((end-now)/864e5)); left=String(d); leftL=tr(d===1?'day left':'days left');
        endT=tr('Paid until {}').replace('{}',new Date(end).toLocaleDateString((window.FTM_LOCALE||undefined),{day:'numeric',month:'short',year:'numeric'})); usedT=tr('{}% of your plan used').replace('{}',Math.round(frac*100)); }
      arc.style.strokeDashoffset=String(C*(1-frac)); arc.style.stroke=(!F.planLifetime && F.planEnd && frac>0.9)?'#E5323E':'#D4AF37';
      var set=function(id,t){ var e=document.getElementById(id); if(e) e.textContent=t; };
      set('subLeft',left); set('subLeftL',leftL); set('subPlan',plan); set('subEnd',endT); set('subUsed',usedT);
      var dLeft=(F.planEnd&&!F.planLifetime)?Math.ceil((Date.parse(F.planEnd)-Date.now())/864e5):null; if(ren){ ren.hidden=!!F.planLifetime || !!F.planFree || dLeft==null || dLeft>7; } if(up&&ren){ up.classList.toggle('btn-red',ren.hidden); up.classList.toggle('btn-outline',!ren.hidden); }
    };

    F.loadLive = function(){
      return loadLive().then(function(){
        F.render();
        showPlan();

        var onItem = document.querySelector('.app-nav-item.is-on');
        F.header(onItem ? onItem.dataset.view : 'metrics');

        if(F.redrawAllViews) F.redrawAllViews();
        else if(F.renderAccounts) F.renderAccounts();

        setTimeout(function(){ if(F.redrawAllViews) F.redrawAllViews(); },300);
      });
    };

    if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
      setInterval(function(){
        if(F.remote && F.remote.ready()) return;
        var app=document.getElementById('appView');
        if(!app || app.hidden) return;
        F.data.open.forEach(function(t){ t.pl = Math.round((t.pl + (Math.random()-0.47)*14)*100)/100; });
        var m=F.metrics(), el=document.getElementById('mEquity');
        set('mEquity', cur(m.equity));
        set('mFloat', (F._noLive||F._feedDown) ? '\u2014 floating' : (F.unit==='percent'&&m.balance>0?((m.floating>=0?'+':'')+(m.floating/m.balance*100).toFixed(2)+'%'):((m.floating>=0?'+':'')+cur(m.floating)))+' floating', (F._noLive||F._feedDown) ? '' : tone(m.floating));
        el.classList.remove('up','down'); void el.offsetWidth;
        el.classList.add(m.floating>=0?'up':'down');
        setTimeout(function(){ el.classList.remove('up','down'); },600);
        drawOpen(m);
      },1600);
    }

    var posBusy=false, posKey=null, posAcct=null, posReload=0;
    function livePositionsPoll(){
      if(posBusy || document.hidden) return;
      if(!F.remote || !F.remote.ready()) return;
      var app=document.getElementById('appView');
      if(!app || app.hidden) return;
      var liveAcct=(F.viewedAccount && F.viewedAccount()) || (F.data.accounts||[]).filter(function(a){return a.active;})[0];
      if(!liveAcct) return;
      if(posAcct!==liveAcct.accountId){ posAcct=liveAcct.accountId; posKey=null; }
      posBusy=true;
      F.remote.fetchPositions(liveAcct.accountId).then(function(open){
        if(posAcct!==liveAcct.accountId) return;
        var key=open.map(function(t){ return String(t.positionRef||(t.symbol+'@'+t.openTime))+':'+t.lots; }).sort().join(',');
        var changed=posKey!==null && key!==posKey; posKey=key;
        F.data.open=open;
        drawOpen(F.metrics()); if(F.liveStrip) F.liveStrip();
        if(changed && F.loadLive && Date.now()-posReload>8000){ posReload=Date.now(); return F.loadLive(); }
      }).catch(function(err){ console.warn('FTM live positions poll failed:', err); }).then(function(){ posBusy=false; });
    }
    F.livePositionsPoll=livePositionsPoll;
    setInterval(livePositionsPoll,5000);
    document.addEventListener('visibilitychange',function(){ if(!document.hidden) livePositionsPoll(); });
    window.addEventListener('focus',livePositionsPoll);
  })();

  (function(){
    var F=window.FTM; if(!F||!F.data)return;

    function money(n,dp,currency){
      return F.moneyIn(n,dp,currency===undefined ? F.data.account.currency : currency);
    }
    F.fmtSigned=function(n,dp){ return signed(n,dp); };
    function signed(n,dp){ n=+n; dp=dp||0; var r=+n.toFixed(dp); if(r===0 && n!==0 && dp<2){ dp=2; r=+n.toFixed(2); } if(r===0) return money(0,dp); return (r>0?'+':'')+money(r,dp); }
    function balAt(t){ var cv=F.metrics().curve||[], b=null; for(var i=0;i<cv.length;i++){ if(cv[i].t<t) b=cv[i].v; else break; } return b===null?(cv.length?cv[0].v:0):b; }
    function el(id){ return document.getElementById(id); }
    function key(ts){ var d=new Date(ts); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }

    function days(){
      var closed=F.data.closed.slice().sort(function(a,b){return a.closeTime-b.closeTime;});

      var map={}, order=[], cv=F.metrics().curve||[];
      var startOf=function(ts){ var t0=FTMCalc.dayStart(ts), t1=FTMCalc.dayEnd(ts), b=null, inflow=0; for(var i=0;i<cv.length;i++){ if(cv[i].t<t0) b=cv[i].v; else { if(cv[i].t<t1 && cv[i].flow>0) inflow+=cv[i].flow; } } if(b===null) b=cv.length?cv[0].v:0; return Math.max(0,b)+(b>0?0:inflow); };
      closed.forEach(function(t){
        var k=key(t.closeTime), known=(t.pl!==null && t.pl!==undefined);
        if(!map[k]){ map[k]={pl:null,trades:0,wins:0,unknownCount:0,start:startOf(t.closeTime)}; order.push(k); }
        map[k].trades++;
        if(known){ map[k].pl=(map[k].pl||0)+t.pl; if(t.pl>0)map[k].wins++; }
        else { map[k].unknownCount++; }
      });
      cv.forEach(function(p,i){ if(i===0||p.flow||Math.abs(p.v-cv[i-1].v)<0.005) return; var k=key(p.t); if(!map[k]){ map[k]={pl:0,trades:0,wins:0,unknownCount:0,start:startOf(p.t)}; order.push(k); } });
      order.sort();
      var MM=F.metrics();
      order.forEach(function(k){ if(map[k].pl===null) return; var a=k.split('-').map(Number), s0=new Date(a[0],a[1]-1,a[2]).getTime(), s1=new Date(a[0],a[1]-1,a[2]+1).getTime(), sg=MM.seg(s0,s1); map[k].pl=sg.pl; map[k].pct=sg.pct; });
      return {map:map, order:order};
    }

    var viewY, viewM;
    (function(){ var initD=days(); var last=initD.order[initD.order.length-1]; var d=last?new Date(last):new Date(); viewY=d.getFullYear(); viewM=d.getMonth(); })();

    function renderCalendar(){

      var D=days();
      var grid=el('calGrid'); if(!grid)return;
      var first=new Date(viewY,viewM,1), dim=new Date(viewY,viewM+1,0).getDate();
      var lead=(first.getDay()+6)%7;
      el('calTitle').textContent=first.toLocaleDateString((window.FTM_LOCALE||'en-GB'),{month:'long',year:'numeric'});

      var mTrades=0,mWins=0,mPL=null;
      for(var i=1;i<=dim;i++){ var k=key(new Date(viewY,viewM,i));
        var e=D.map[k]; if(e){ mTrades+=e.trades; mWins+=e.wins; } }
      var mSeg=F.metrics().seg(first.getTime(), new Date(viewY,viewM+1,1).getTime()); if(mTrades) mPL=mSeg.pl;
      el('calTrades').textContent=mTrades;
      el('calWins').textContent=mWins;
      el('calNet').textContent=mPL!==null?signed(mPL,2):(mTrades?'No data':'-');
      el('calNet').className=mPL>0?'val-up':(mPL<0?'val-down':'');
      var mPct=mPL!==null?mSeg.pct:0;
      el('calPct').textContent=mPL!==null?((mPct>=0?'+':'')+mPct.toFixed(2)+'%'):(mTrades?'No data':'-');
      el('calPct').className=mPct>0?'val-up':(mPct<0?'val-down':'');

      var pctPrimary = F.calUnit==='percent';
      function fitCal(g){
        if(!g||!g.offsetParent) return;
        requestAnimationFrame(function(){ if(!g.offsetParent) return;
          var VS=[].slice.call(g.querySelectorAll('.cal-cell .v,.cal-cell .q'));
          VS.forEach(function(v){ if(v.dataset.l){ if(v.textContent!==v.dataset.l) v.textContent=v.dataset.l; } else v.dataset.l=v.textContent; if(v.style.fontSize) v.style.removeProperty('font-size'); });
          var tight=function(v,floor){
            var f0=parseFloat(getComputedStyle(v).fontSize);
            var at=function(k){ if(k>0) v.style.setProperty('font-size',(f0-k*0.5)+'px','important'); else v.style.removeProperty('font-size');
              return v.clientWidth>0 && v.scrollWidth>v.clientWidth+1; };
            if(!at(0)) return false;
            var K=Math.min(24,Math.max(0,Math.floor((f0-floor)/0.5-1e-9)+1));
            if(!K) return true;
            var lo=1, hi=K, best=-1;
            while(lo<=hi){ var mid=(lo+hi)>>1; if(at(mid)) lo=mid+1; else { best=mid; hi=mid-1; } }
            if(best<0) return at(K);
            at(best); return false;
          };
          VS.filter(function(v){ return v.clientWidth>0 && v.scrollWidth>v.clientWidth+1; }).forEach(function(v){
            if(tight(v,9) && v.dataset.s){ v.textContent=v.dataset.s; v.style.removeProperty('font-size'); tight(v,8.5); }
          });
        });
      }
      if(!F._calFitBound){ F._calFitBound=1; var g0=document.getElementById('calGrid');
        if(g0 && window.ResizeObserver) new ResizeObserver(function(){ fitCal(g0); }).observe(g0);
        else window.addEventListener('resize',function(){ if(g0) fitCal(g0); }); }
      function kmb(amt,sym,tight){ var D=Math.abs(F.toDisp?F.toDisp(amt):amt), s0=amt<0?'-':'+', sc=D>=1e9?[1e9,'B']:(D>=1e6?[1e6,'M']:[1e3,'K']), q=D/sc[0], dp=(tight||q>=100)?0:1;
        return s0+(sym?F.moneyIn(Math.abs(amt)/sc[0],dp,F.data.account.currency):q.toFixed(dp))+sc[1]; }
      function cellText(amt,pc){
        var gw=(document.getElementById('calGrid')||{}).clientWidth||0;
        if(gw && gw/8<50){ var A=Math.abs(F.toDisp?F.toDisp(amt):amt), s0=amt<0?'-':'+', na=A>=1000?kmb(amt,false,true):(Math.round(A)>0?s0+Math.round(A):(+A.toFixed(2)>0?s0+A.toFixed(2):'0')), np=(pc>=0?'+':'')+pc.toFixed(1)+'%';
          na=na.replace(/^\+/,''); np=np.replace(/^\+/,''); if(gw/8<34){ na=na.replace(/^-/,''); np=np.replace(/^-/,''); }
          return pctPrimary?[np,na,np,na]:[na,np,na,np]; }
        var DA=Math.abs(F.toDisp?F.toDisp(amt):amt), big=DA>=1000, a=DA>=100000?kmb(amt,true):signed(amt,big?0:2), p=(pc>=0?'+':'')+pc.toFixed(2)+'%';
        var sh=DA>=1000?kmb(amt,true):a;
        return pctPrimary ? [p,a,p,sh] : [a,p,sh,p];
      }
      var html='', day=1-lead, weekPL=null, weekTr=0, weekF=1;
      for(var cell=0; cell<42; cell++){
        var inMonth = day>=1 && day<=dim;
        if(inMonth){
          var kk=key(new Date(viewY,viewM,day)), ent=D.map[kk];
          if(ent && ent.pl!==null){
            var pc=ent.pct||0, t=cellText(ent.pl,pc);
            html+='<div class="cal-cell day-click '+(ent.pl>=0?'up':'down')+'" data-day="'+kk+'" tabindex="0"><span class="d">'+day+'</span>'+
                  '<span class="v" data-s="'+t[2]+'">'+t[0]+'</span><span class="q" data-s="'+t[3]+'">'+t[1]+'</span></div>';
            weekPL=(weekPL||0)+ent.pl; weekTr+=ent.trades; weekF*=(1+pc/100);
          } else if(ent){

            html+='<div class="cal-cell unknown day-click" data-day="'+kk+'" tabindex="0"><span class="d">'+day+'</span><span class="v">No data</span></div>';
            weekTr+=ent.trades;
          } else {
            html+='<div class="cal-cell"><span class="d">'+day+'</span></div>';
          }
        } else {
          var od=new Date(viewY,viewM,day);
          html+='<div class="cal-cell off"><span class="d">'+od.getDate()+'</span></div>';
        }
        if(cell%7===6){
          if(weekPL!==null){
            var wp=(weekF-1)*100, wt=cellText(weekPL,wp);
            html+='<div class="cal-cell tot '+(weekPL>=0?'up':'down')+'"><span class="d">Week</span>'+
                  '<span class="v" data-s="'+wt[2]+'">'+wt[0]+'</span><span class="q" data-s="'+wt[3]+'">'+wt[1]+'</span></div>';
          } else if(weekTr){ html+='<div class="cal-cell tot"><span class="d">Week</span><span class="v">No data</span></div>'; }
          else { html+='<div class="cal-cell tot"><span class="d">Week</span><span class="v">-</span></div>'; }
          weekPL=null; weekTr=0; weekF=1;
        }
        day++;
      }
      grid.innerHTML=html;
      fitCal(grid);
      renderDayStats(D);
    }

    function renderDayStats(D){
      if(F.pdFill) F.pdFill(el('calWR').closest('.cal-side'));
      var KS=function(box){ var r=(F.pdRange&&F.pdGet)?F.pdRange(F.pdGet(box)):null; if(!r) return D.order;
        return D.order.filter(function(k){ var q=k.split('-').map(Number), t=new Date(q[0],q[1]-1,q[2]).getTime(); return t>=r[0]&&(r[1]==null||t<r[1]); }); };
      var U=F.unitPct&&F.unitPct(), pv=function(e){ return U?(e.pct||0):e.pl; };
      var ST=function(keys){ var o={w:0,l:0,ws:0,ls:0,net:0}; keys.forEach(function(k){ var e=D.map[k]; if(!e||e.pl===null)return; o.net+=e.pl;
        if(e.pl>0){o.w++;o.ws+=pv(e);} else if(e.pl<0){o.l++;o.ls+=Math.abs(pv(e));} }); return o; };
      var sW=ST(KS('cwr')), sA=ST(KS('cavg')), nKeys=KS('cnet'), sN=ST(nKeys);
      var winDays=sW.w, lossDays=sW.l, net=sN.net;
      var total=winDays+lossDays, wr=total?winDays/total*100:0;
      el('calWR').textContent=wr.toFixed(2)+'%';

      var g=el('calGauge'), R=74, cx=100, cy=96, SW=15;

      function pt(f){ var ang=Math.PI*(1-f); return [cx+R*Math.cos(ang), cy-R*Math.sin(ang)]; }

      function arc(f0,f1){
        var p0=pt(f0), p1=pt(f1);
        return 'M'+p0[0].toFixed(2)+' '+p0[1].toFixed(2)+' A'+R+' '+R+' 0 0 1 '+p1[0].toFixed(2)+' '+p1[1].toFixed(2);
      }
      var f=Math.max(0,Math.min(1,wr/100)), gap=total?0.018:0;
      var ticks='';
      for(var tk=0;tk<=10;tk++){
        var ta=Math.PI*(1-tk/10), r1=R+SW/2+4, r2=R+SW/2+(tk%5===0?11:7);
        ticks+='<line x1="'+(cx+r1*Math.cos(ta)).toFixed(2)+'" y1="'+(cy-r1*Math.sin(ta)).toFixed(2)+
               '" x2="'+(cx+r2*Math.cos(ta)).toFixed(2)+'" y2="'+(cy-r2*Math.sin(ta)).toFixed(2)+
               '" stroke="#C9CEDB" stroke-width="'+(tk%5===0?1.6:1)+'" stroke-linecap="round"/>';
      }
      var mk=pt(f), mo=[cx+(R+SW/2+2)*Math.cos(Math.PI*(1-f)), cy-(R+SW/2+2)*Math.sin(Math.PI*(1-f))],
          mi=[cx+(R-SW/2-2)*Math.cos(Math.PI*(1-f)), cy-(R-SW/2-2)*Math.sin(Math.PI*(1-f))];
      g.setAttribute('viewBox','0 0 200 124');
      g.innerHTML=
        ticks+
        '<path d="'+arc(0,1)+'" fill="none" stroke="#EEF0F5" stroke-width="'+SW+'" stroke-linecap="round"/>'+
        (total && f<1 ? '<path data-tip="'+(window.I18NE&&I18NE.t?I18NE.t:function(x){return x;})('Losing days')+': '+lossDays+' ('+(100-wr).toFixed(2)+'%)" d="'+arc(Math.min(1,f+gap),1)+'" fill="none" stroke="#F3B8BE" stroke-width="'+SW+'" stroke-linecap="round"/>' : '')+
        (f>0 ? '<path data-tip="'+(window.I18NE&&I18NE.t?I18NE.t:function(x){return x;})('Winning days')+': '+winDays+' ('+(+wr).toFixed(2)+'%)" d="'+arc(0,Math.max(0,f-gap))+'" fill="none" stroke="#2fa66b" stroke-width="'+SW+'" stroke-linecap="round"/>' : '')+
        (total ? '<line x1="'+mi[0].toFixed(2)+'" y1="'+mi[1].toFixed(2)+'" x2="'+mo[0].toFixed(2)+'" y2="'+mo[1].toFixed(2)+'" stroke="#0B1440" stroke-width="3" stroke-linecap="round"/>' : '')+
        '<text x="'+cx+'" y="'+(cy-14)+'" text-anchor="middle" font-family="Inter,sans-serif" font-size="30" font-weight="800" fill="#0B1440">'+winDays+'</text>'+
        '<text x="'+cx+'" y="'+(cy+2)+'" text-anchor="middle" font-family="Inter,sans-serif" font-size="10.5" font-weight="600" fill="#6B7188">of '+total+' trading days</text>'+
        '<text x="'+(cx-R)+'" y="'+(cy+22)+'" text-anchor="middle" font-family="Inter,sans-serif" font-size="9.5" font-weight="700" fill="#9AA0B4">0%</text>'+
        '<text x="'+(cx+R)+'" y="'+(cy+22)+'" text-anchor="middle" font-family="Inter,sans-serif" font-size="9.5" font-weight="700" fill="#9AA0B4">100%</text>';
      var leg=el('calGaugeLeg');
      if(leg) leg.innerHTML='<span><i class="gw"></i>'+winDays+' winning</span><span><i class="gl"></i>'+lossDays+' losing</span>';

      var avgW=sA.w?sA.ws/sA.w:0, avgL=sA.l?sA.ls/sA.l:0;
      el('calRatio').textContent=avgL?(avgW/avgL).toFixed(2):'-';
      var tot=avgW+avgL||1;
      var fW=U?avgW.toFixed(2)+'%':money(avgW,2), fL=(avgL>0?'-':'')+(U?avgL.toFixed(2)+'%':money(avgL,2));
      el('ratioWin').style.width=(avgW/tot*100)+'%'; el('ratioWin').setAttribute('data-tip',window.FTM_T('{} avg win day',fW)); el('ratioLoss').setAttribute('data-tip',window.FTM_T('{} avg loss day',fL));
      el('ratioLoss').style.width=(avgL/tot*100)+'%';
      el('ratioWinV').textContent=window.FTM_T('{} avg win day',fW);
      el('ratioLossV').textContent=window.FTM_T('{} avg loss day',fL);

      var rN=(F.pdRange&&F.pdGet)?F.pdRange(F.pdGet('cnet')):null, MN=F.metrics&&F.metrics(), netP=(U&&MN&&MN.seg)?MN.seg(rN?rN[0]:null,rN?rN[1]:null).pct:0;
      el('dailyNet').textContent=U?F.pctS(netP):signed(net,2);
      el('dailyNet').className='app-big '+((U?netP:net)>=0?'val-up':'val-down');

      var svg=el('dailyChart'), W=600,H=150, list=nKeys.slice(-120);
      var max=U?0.01:1; list.forEach(function(k){ if(D.map[k].pl!==null) max=Math.max(max,Math.abs(pv(D.map[k]))); });
      var bw=W/Math.max(list.length,1), mid=H/2;

      svg.innerHTML='<line x1="0" y1="'+mid+'" x2="'+W+'" y2="'+mid+'" stroke="rgba(11,20,64,.14)" stroke-width="1"/>'+
        list.map(function(k,i){ if(D.map[k].pl===null)return ''; var v=pv(D.map[k]); var h=Math.max(1.5,Math.abs(v)/max*(mid-6));
          return '<rect x="'+(i*bw+bw*0.18).toFixed(2)+'" y="'+(v>=0?(mid-h):mid).toFixed(2)+'" width="'+(bw*0.64).toFixed(2)+'" height="'+h.toFixed(2)+'" fill="'+(v>=0?'#2fa66b':'#E5323E')+'" rx="1"/>'; }).join('');
      if(list.length){
        var yr=list[0].slice(0,4)!==list[list.length-1].slice(0,4), fmt=function(k){ var q=k.split('-').map(Number); return new Date(q[0],q[1]-1,q[2]).toLocaleDateString((window.FTM_LOCALE||'en-GB'),yr?{day:'numeric',month:'short',year:'numeric'}:{day:'numeric',month:'short'}); };
        el('dailyFrom').textContent=fmt(list[0]); el('dailyTo').textContent=fmt(list[list.length-1]);
      } else { el('dailyFrom').textContent='—'; el('dailyTo').textContent=''; }
      svg._d={list:list,D:D,bw:bw};
      if(!svg._hb){ svg._hb=1; var card=svg.closest('.app-card'); card.classList.add('dly-card');
        var tip=document.createElement('div'); tip.className='dly-tip'; tip.hidden=true; card.appendChild(tip);
        var hl=document.createElementNS('http://www.w3.org/2000/svg','rect'); hl.setAttribute('class','dly-hl');
        var trd=function(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; };
        var show=function(cx){ var dd=svg._d; if(!dd||!dd.list.length) return; var r=svg.getBoundingClientRect(), i=Math.max(0,Math.min(dd.list.length-1,Math.floor((cx-r.left)/r.width*dd.list.length))), k=dd.list[i], m=dd.D.map[k]; if(!m) return;
          var a=k.split('-').map(Number), d0=new Date(a[0],a[1]-1,a[2]), s0=d0.getTime(), s1=FTMCalc.dayEnd(s0);
          var T=(F.data.closed||[]).filter(function(t){ var c=+t.closeTime; return c>=s0&&c<s1&&t.pl!=null; }).sort(function(x,y){ return y.pl-x.pl; });
          var best=T[0], worst=T[T.length-1], sym=function(t){ return t.market||t.symbol||''; };
          var dl=d0.toLocaleDateString((window.FTM_LOCALE||undefined),{weekday:'short',day:'numeric',month:'short',year:'numeric'});
          var pl=m.pl, pc=m.pct;
          tip.innerHTML='<b>'+dl+'</b>'+(pl==null?'<span>'+trd('No closed trades')+'</span>':'<span class="'+(pl>=0?'val-up':'val-down')+' dly-v">'+signed(pl,2)+(pc!=null&&isFinite(pc)?' · '+(pc>=0?'+':'')+pc.toFixed(2)+'%':'')+'</span>')+
            '<small>'+m.trades+' '+trd(m.trades===1?'trade':'trades')+(m.trades?' · '+m.wins+' '+trd(m.wins===1?'win':'wins'):'')+'</small>'+
            (best&&best.pl>0?'<small>'+trd('Best trade')+': '+sym(best)+' <i class="val-up">'+signed(best.pl,2)+'</i></small>':'')+
            (worst&&worst.pl<0?'<small>'+trd('Worst trade')+': '+sym(worst)+' <i class="val-down">'+signed(worst.pl,2)+'</i></small>':'');
          tip.hidden=false; var cr=card.getBoundingClientRect(), x=r.left-cr.left+(i+.5)/dd.list.length*r.width, w=tip.offsetWidth;
          tip.style.left=Math.max(8,Math.min(cr.width-w-8,x-w/2))+'px'; tip.style.top=(r.top-cr.top-8)+'px';
          hl.setAttribute('x',(i*dd.bw).toFixed(2)); hl.setAttribute('width',dd.bw.toFixed(2)); hl.setAttribute('y','0'); hl.setAttribute('height','150'); if(hl.parentNode!==svg) svg.insertBefore(hl,svg.firstChild); };
        var hide=function(){ tip.hidden=true; if(hl.parentNode) hl.parentNode.removeChild(hl); };
        var lastT=0; svg.addEventListener('mousemove',function(e){ if(Date.now()-lastT<1500) return; show(e.clientX); }); svg.addEventListener('mouseleave',function(){ if(Date.now()-lastT<1500) return; hide(); });
        svg.addEventListener('touchstart',function(e){ lastT=Date.now(); show(e.touches[0].clientX); },{passive:true}); svg.addEventListener('touchmove',function(e){ lastT=Date.now(); show(e.touches[0].clientX); },{passive:true});
        svg.addEventListener('click',function(e){ if(Date.now()-lastT<1500) show(e.clientX); });
        document.addEventListener('touchstart',function(e){ if(!card.contains(e.target)) hide(); },{passive:true});
        svg.style.cursor='crosshair'; svg.removeAttribute('aria-hidden'); }

      var up=new Array(24).fill(0), dn=new Array(24).fill(0), cnt=new Array(24).fill(0), fac=new Array(24).fill(1), UH=F.unitPct&&F.unitPct(), MH=F.metrics&&F.metrics();
      var hR=(F.pdRange&&F.pdGet)?F.pdRange(F.pdGet('hours')):null; if(F.pdFill) F.pdFill(el('distChart').closest('.app-card'));
      F.data.closed.filter(function(t){ return !hR||(t.closeTime>=hR[0]&&(hR[1]==null||t.closeTime<hR[1])); }).forEach(function(t){ var h=new Date(t.closeTime).getHours(); cnt[h]++; var v=t.pl;
        if(UH&&t.pl!=null){ v=F.tradePct(t,MH); fac[h]*=1+v/100; } if(v>=0)up[h]+=v; else dn[h]+=Math.abs(v); });
      var hh=function(h){ return (h<10?'0':'')+h+':00'; }, trd=function(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; };
      el('distHours').innerHTML=up.map(function(v,i){ return '<span class="'+(cnt[i]?'on':'')+(i%3===0?' k':'')+'">'+((cnt[i]||i%3===0)?(i<10?'0':'')+i:'')+'</span>'; }).join('');
      var dInfo=function(i){ var net=UH?(fac[i]-1)*100:up[i]-dn[i]; el('distInfo').innerHTML=cnt[i]?('<b>'+hh(i)+'–'+hh((i+1)%24)+'</b> · '+cnt[i]+' '+trd(cnt[i]===1?'trade':'trades')+' · <span class="'+(net>=0?'val-up':'val-down')+'">'+(UH?F.pctS(net):(net>=0?'+':'-')+money(Math.abs(net),2))+'</span>'):(hh(i)+'–'+hh((i+1)%24)+' · '+trd('No trades')); };
      var best=-1; for(var bi=0;bi<24;bi++){ if(cnt[bi] && (best<0 || up[bi]-dn[bi]>up[best]-dn[best])) best=bi; } if(best>=0) dInfo(best); else el('distInfo').textContent='';
      var dsv=el('distChart'); if(!dsv._hb){ dsv._hb=1; var pick=function(e){ var r=dsv.getBoundingClientRect(); var i=Math.max(0,Math.min(23,Math.floor((e.clientX-r.left)/r.width*24))); dInfo(i); }; dsv.addEventListener('mousemove',pick); dsv.addEventListener('click',pick); dsv.style.cursor='pointer'; }
      var mx=UH?0.01:1; for(var i=0;i<24;i++){ mx=Math.max(mx,up[i],dn[i]); }
      var dsvg=el('distChart'), DW=600, DH=190, dmid=DH/2, dbw=DW/24;
      dsvg.innerHTML='<line x1="0" y1="'+dmid+'" x2="'+DW+'" y2="'+dmid+'" stroke="rgba(11,20,64,.14)" stroke-width="1"/>'+
        up.map(function(v,i){ var h=v/mx*(dmid-8);
          return h>0?'<rect x="'+(i*dbw+dbw*0.2).toFixed(2)+'" y="'+(dmid-h).toFixed(2)+'" width="'+(dbw*0.6).toFixed(2)+'" height="'+h.toFixed(2)+'" fill="#2fa66b" rx="2"/>':''; }).join('')+
        dn.map(function(v,i){ var h=v/mx*(dmid-8);
          return h>0?'<rect x="'+(i*dbw+dbw*0.2).toFixed(2)+'" y="'+dmid+'" width="'+(dbw*0.6).toFixed(2)+'" height="'+h.toFixed(2)+'" fill="#E5323E" rx="2"/>':''; }).join('');
    }

    F.renderCalendar=function(){ try{ renderCalendar(); }catch(e){} };
    el('calPrev').addEventListener('click',function(){ viewM--; if(viewM<0){viewM=11;viewY--;} renderCalendar(); });
    el('calNext').addEventListener('click',function(){ viewM++; if(viewM>11){viewM=0;viewY++;} renderCalendar(); });
    F.calUnit=F.unit||'amount';
    var calUnitTF=el('calUnit');
    if(calUnitTF)calUnitTF.addEventListener('click',function(e){
      var b=e.target.closest('button'); if(!b)return; if(F.setUnit) F.setUnit(b.dataset.u); else { F.calUnit=b.dataset.u; renderCalendar(); }
    });

    (function(){
      var dayModal=document.getElementById('dayTradesModal'), dayClose=document.getElementById('dayTradesClose');
      var dayRows=document.getElementById('dayTradesRows');
      var dayCache=[];
      function shutDay(){ dayModal.hidden=true; document.body.style.overflow=''; }
      if(dayClose)dayClose.addEventListener('click',shutDay);
      if(dayModal)dayModal.addEventListener('click',function(e){ if(e.target===dayModal)shutDay(); });
      document.addEventListener('keydown',function(e){ if(e.key==='Escape' && dayModal && !dayModal.hidden)shutDay(); });
      function openDay(dayKey){
        var trades=F.data.closed.filter(function(t){ return key(t.closeTime)===dayKey; })
          .sort(function(a,b){return a.closeTime-b.closeTime;});
        dayCache=trades;
        var d=new Date(dayKey+'T00:00:00');
        document.getElementById('dayTradesTitle').textContent=d.toLocaleDateString((window.FTM_LOCALE||'en-GB'),{weekday:'long',day:'numeric',month:'long',year:'numeric'});
        document.getElementById('dayTradesHint').textContent=window.FTM_T(trades.length===1?'{} trade closed this day. Click a row for full details.':'{} trades closed this day. Click a row for full details.',trades.length);
        dayRows.innerHTML=trades.map(function(t,i){
          var cls=t.pl==null?'':(t.pl>=0?'pl-up':'pl-down');
          var plCell=t.pl==null?'&mdash;':signed(t.pl,2);
          var fmt=function(ts){ return ts==null?'&mdash;':new Date(ts).toLocaleTimeString((window.FTM_LOCALE||'en-GB'),{hour:'2-digit',minute:'2-digit'}); };
          return '<tr class="tr-click" data-i="'+i+'" tabindex="0"><td>'+fmt(t.openTime)+'</td><td>'+fmt(t.closeTime)+'</td><td>'+t.symbol+(window.FTM.tlab?window.FTM.tlab(t):"")+'</td><td>'+t.dir+'</td><td>'+t.lots.toFixed(2)+'</td><td class="'+cls+'">'+plCell+'</td></tr>';
        }).join('');
        var dn=el('dayNet'); if(dn){ var net=trades.reduce(function(a,t){ return a+(+t.pl||0); },0), e2=new Date(d); e2.setDate(e2.getDate()+1); var sg=F.metrics?F.metrics().seg(d.getTime(),e2.getTime()):null;
          var nv=el('dayNetV'); nv.textContent=signed(net,2); nv.className=net>0?'up':(net<0?'dn':''); var np=el('dayNetP'); np.textContent=sg&&isFinite(sg.pct)?(sg.pct>0?'+':'')+sg.pct.toFixed(2)+'%':''; np.className=nv.className; dn.hidden=!trades.length; }
        (function(){ var tr=function(x){ return (window.I18NE&&I18NE.t)?I18NE.t(x):x; }, va=F.viewedAccount&&F.viewedAccount(), es=F.es?F.es():null, M=F.metrics?F.metrics():null;
          var bal=(va&&va.balance!=null)?va.balance:(M?M.balance:null), cur=(va&&va.currency)||(F.data.account&&F.data.account.currency);
          el('dtmBal').textContent=bal!=null&&isFinite(bal)?(F.moneyIn?F.moneyIn(bal,2,cur):money(bal,2)):'—';
          var pr=String((va&&va.riskTier)||(es&&es.riskRange&&es.riskRange.profile)||'').toUpperCase().replace(/_.*$/,'');
          el('dtmRisk').textContent=pr==='GROWTH'?tr('Growth'):pr==='BALANCED'?tr('Balanced'):pr==='CONSERVATIVE'?tr('Conservative'):'—';
          el('dtmAcct').textContent=va?((va.isMaster||va.isPreview)?tr('FTM master account'):tr('Account')+' '+(va.number||'')):''; })();
        dayModal.hidden=false;
        document.body.style.overflow='hidden';
      }
      var grid=document.getElementById('calGrid');
      if(grid){
        grid.addEventListener('click',function(e){
          var cell=e.target.closest('.day-click'); if(!cell)return;
          openDay(cell.dataset.day);
        });
        grid.addEventListener('keydown',function(e){
          if(e.key!=='Enter' && e.key!==' ')return;
          var cell=e.target.closest('.day-click'); if(!cell)return;
          e.preventDefault(); openDay(cell.dataset.day);
        });
      }
      if(dayRows)dayRows.addEventListener('click',function(e){
        var row=e.target.closest('.tr-click'); if(!row)return;
        var t=dayCache[+row.dataset.i]; if(t && F.openTradeModal){ dayModal.hidden=true; F.openTradeModal(t,function(){ dayModal.hidden=false; document.body.style.overflow='hidden'; var r=dayRows.querySelector('[data-i="'+row.dataset.i+'"]'); if(r) r.focus({preventScroll:true}); }); }
      });
    })();

    function renderPerf(){
      var byYear={};
      F.data.closed.forEach(function(t){ if(t.pl==null)return; var d=new Date(t.closeTime), y=d.getFullYear(), m=d.getMonth();
        byYear[y]=byYear[y]||{m:new Array(12).fill(null)};
        byYear[y].m[m]=byYear[y].m[m]||{pl:0,n:0};
        byYear[y].m[m].pl+=t.pl; byYear[y].m[m].n++; });
      var names=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      var head='<div class="perf-row"><span></span>'+names.map(function(n){return '<div class="perf-head">'+n+'</div>';}).join('')+'<div class="perf-head">Total</div></div>';
      if(F.pdFill) F.pdFill(el('perfYears').closest('.app-card')); var PY=F.pdRange?F.pdRange(F.pdGet('pyp')):null, yOk=function(y){ return !PY||(new Date(+y+1,0,1).getTime()>PY[0]&&(PY[1]==null||new Date(+y,0,1).getTime()<PY[1])); }, mOk=function(y,mi){ return !PY||(new Date(+y,mi+1,1).getTime()>PY[0]&&(PY[1]==null||new Date(+y,mi,1).getTime()<PY[1])); };
      var MM=F.metrics(), shw=function(sg){ return F.unit==='percent' ? ((sg.pct>=0?'+':'')+sg.pct.toFixed(2)+'%') : signed(sg.pl,0); };
      var rows=Object.keys(byYear).sort().reverse().filter(yOk).map(function(y){
        var tn=0;
        var cells=byYear[y].m.map(function(e,mi){
          if(!e||!mOk(y,mi))return '<div class="perf-cell'+(e?' pd-out':'')+'" data-m="'+names[mi]+'"><b>-</b></div>';
          tn+=e.n;
          var sg=MM.seg(new Date(+y,mi,1).getTime(), new Date(+y,mi+1,1).getTime());
          return '<div class="perf-cell '+(sg.pl>=0?'up':'down')+'" data-m="'+names[mi]+'"><b>'+shw(sg)+'</b><small>'+e.n+' trades</small></div>';
        }).join('');
        var ys=MM.seg(new Date(+y,0,1).getTime(), new Date(+y+1,0,1).getTime());
        return '<div class="perf-row"><span class="yr">'+y+'</span>'+cells+
          '<div class="perf-cell ytd '+(ys.pl>=0?'up':'down')+'" data-m="Total"><b>'+shw(ys)+'</b><small>'+tn+' trades</small></div></div>';
      }).join('');
      el('perfYears').innerHTML=head+rows; if(F.pdHook&&!F.pdHooks.pyp) F.pdHook('pyp',renderPerf);

      var bySym={};
      F.data.closed.forEach(function(t){ var b=bySym[t.symbol]=bySym[t.symbol]||{pl:0,n:0,w:0,lots:0};
        b.n++; b.lots+=(t.lots||0); if(t.pl!=null){ b.pl+=t.pl; if(t.pl>0)b.w++; } });
      var list=Object.keys(bySym).sort(function(a,b){return bySym[b].pl-bySym[a].pl;});
      el('perfSymbols').innerHTML='<thead><tr><th>Market</th><th>Trades</th><th>Win rate</th><th>Lots</th><th>Net P/L</th></tr></thead><tbody>'+
        list.map(function(k){ var b=bySym[k];
          return '<tr><td><b>'+k+'</b></td><td>'+b.n+'</td><td>'+(b.w/b.n*100).toFixed(2)+'%</td><td>'+b.lots.toFixed(2)+'</td>'+
                 '<td class="'+(b.pl>=0?'pl-up':'pl-down')+'">'+signed(b.pl,2)+'</td></tr>'; }).join('')+'</tbody>'; if(F.foldList) F.foldList(el('perfSymbols').tBodies[0],2);
      [['perfYears',!!rows],['perfSymbols',!!list.length]].forEach(function(x){ var c=el(x[0]).closest('.app-card'), m=c.querySelector('.px-empty'); if(!x[1]&&!m){ m=document.createElement('p'); m.className='px-empty'; m.textContent=(window.I18NE&&I18NE.t)?I18NE.t('Connect a trading account to see your figures here.'):'Connect a trading account to see your figures here.'; c.appendChild(m); } if(m) m.hidden=x[1]; });
      renderPerfX();
    }

    function renderPerfX(){
      var cov=F.data.closed.filter(function(t){return t.pl!=null;}).sort(function(a,b){return a.closeTime-b.closeTime;});
      var m=F.metrics(), A=(m.curve&&m.curve.length)?m.curve[0].v:(m.anchor>0?m.anchor:(m.deposits-m.withdrawals)), bal=A, has=cov.length>0;
      var FL=(F.data.flows||[]).filter(function(f){return f.t&&f.amt;}).map(function(f){return {t:f.t,amt:f.amt};});
      var EV=cov.map(function(t){return {t:t.closeTime,tr:t};}).concat(FL).sort(function(a,b){return a.t-b.t;});
      var loc=window.FTM_LOCALE||'en-GB', dS=function(t){return new Date(t).toLocaleDateString(loc,{day:'numeric',month:'short',year:'numeric'});};
      var mS=function(k){return new Date(k+'-01T00:00:00').toLocaleDateString(loc,{month:'short',year:'numeric'});};
      var pc=function(v){return (v>=0?'+':'')+v.toFixed(2)+'%';};
      var empty='<p class="px-empty">Connect a trading account to see your figures here.</p>';
      function bars(list,cls){ var mx=Math.max.apply(null,list.map(function(x){return x.n;}).concat([1]));
        return '<div class="px-bars'+(has?'':' px-sk')+'">'+list.map(function(x,i){ var h=has?x.n/mx*100:20+((i*37)%60);
          return '<div'+(has?' data-tip="'+String(x.l).replace(/"/g,'&quot;')+': '+x.n+(x.unit?' '+x.unit:'')+'"':'')+'><b>'+(has?x.n:'')+'</b><i class="'+(cls?cls(x):'nt')+'" style="height:'+h+'%"></i><small>'+x.l+'</small></div>';}).join('')+'</div>'+(has?'':empty); }
      function facts(id,rows){ el(id).innerHTML=rows.map(function(r){return '<div><dt>'+r[0]+'</dt><dd>'+(has?r[1]:'&mdash;')+'</dd></div>';}).join(''); }

      var tr=[], G={d:{},w:{},m:{},y:{}}, ord={d:[],w:[],m:[],y:[]};
      var p2=function(n){return (n<10?'0':'')+n;};
      function keys(ts){ var d=new Date(ts), y=d.getFullYear(), mo=d.getMonth(), da=d.getDate(), wk=new Date(y,mo,da-((d.getDay()+6)%7)); return {d:y+'-'+p2(mo+1)+'-'+p2(da), w:wk.getFullYear()+'-'+p2(wk.getMonth()+1)+'-'+p2(wk.getDate()), m:y+'-'+p2(mo+1), y:String(y)}; }
      function bounds(k,key){ var a=key.split('-').map(Number); if(k==='y') return [new Date(a[0],0,1),new Date(a[0]+1,0,1)]; if(k==='m') return [new Date(a[0],a[1]-1,1),new Date(a[0],a[1],1)]; if(k==='w') return [new Date(a[0],a[1]-1,a[2]),new Date(a[0],a[1]-1,a[2]+7)]; return [new Date(a[0],a[1]-1,a[2]),new Date(a[0],a[1]-1,a[2]+1)]; }
      cov.forEach(function(t){ var K=keys(t.closeTime);
        tr.push({p:F.tradePct(t,m), h:(t.closeTime-t.openTime)/36e5});
        ['d','w','m','y'].forEach(function(k){ if(!G[k][K[k]]){ G[k][K[k]]={n:0}; ord[k].push(K[k]); } G[k][K[k]].n++; }); });
      function ret(k){ return ord[k].map(function(key){ var b=bounds(k,key), a=b[0].getTime(), z=b[1].getTime(), sg=m.seg(a,z); return {k:key,r:sg.pct,pl:sg.pl,s:m.balAt(a),e:m.balAt(z),n:G[k][key].n}; }); }
      var Y=ret('y'), M=ret('m'), W=ret('w'), D=ret('d');
      if(F.pdFill) F.pdFill(el('pxDist').closest('.app-view')||document);
      var PR=function(box){ return (F.pdRange&&F.pdGet)?F.pdRange(F.pdGet(box)):null; };
      function sub(box){ var r=PR(box); if(!r) return {cov:cov,tr:tr,W:W,D:D,M:M,G:G,ord:ord,r:null}; var lo=r[0], hi=r[1]==null?Infinity:r[1], c=cov.filter(function(t){ return t.closeTime>=lo&&t.closeTime<hi; });
        var t2=[], G2={d:{},w:{},m:{},y:{}}, o2={d:[],w:[],m:[],y:[]}; c.forEach(function(t){ var K=keys(t.closeTime); t2.push({p:F.tradePct(t,m), h:(t.closeTime-t.openTime)/36e5});
          ['d','w','m','y'].forEach(function(k){ if(!G2[k][K[k]]){ G2[k][K[k]]={n:0}; o2[k].push(K[k]); } G2[k][K[k]].n++; }); });
        var rt=function(k){ return o2[k].map(function(key){ var b=bounds(k,key), a=Math.max(b[0].getTime(),lo), z=Math.min(b[1].getTime(),hi), sg=m.seg(a,z); return {k:key,r:sg.pct,pl:sg.pl,s:m.balAt(a),e:m.balAt(z),n:G2[k][key].n}; }); };
        return {cov:c,tr:t2,W:rt('w'),D:rt('d'),M:rt('m'),G:G2,ord:o2,r:r}; }

      var CVy=m.curve||[];
      var inY=function(y,f){ var a=new Date(+y.k,0,1).getTime(), z=new Date(+y.k+1,0,1).getTime(), t=0; CVy.forEach(function(p){ if(p.t>=a&&p.t<z&&f(p)) t+=p.flow; }); return t; };
      var sg2=function(n){ return (n>0?'+':(n<0?'-':''))+money(Math.abs(n),2); };
      var z0=function(v){ return Math.abs(v)<0.005?0:v; };
      var yIn=function(box,y){ var r=PR(box); return !r||(new Date(+y+1,0,1).getTime()>r[0]&&(r[1]==null||new Date(+y,0,1).getTime()<r[1])); }, mIn=function(box,k){ var r=PR(box), y=+k.slice(0,4), mo=+k.slice(5,7)-1; return !r||(new Date(y,mo+1,1).getTime()>r[0]&&(r[1]==null||new Date(y,mo,1).getTime()<r[1])); };
      var Yp=Y.filter(function(y){ return yIn('pyr',y.k); }), hasY=has&&Yp.length;
      el('pxYears').classList.toggle('yr-pc',!!(F.unitPct&&F.unitPct()));
      if(F.unitPct&&F.unitPct()){ var mk=function(L,f){ return L.reduce(function(a2,x){ return a2===null||f(x.r,a2.r)?x:a2; },null); };
        el('pxYears').innerHTML='<thead><tr><th>Year</th><th>Return</th><th>Best month</th><th>Worst month</th><th>Profitable months</th></tr></thead><tbody>'+
        (hasY?Yp.slice().reverse().map(function(y){ var ms=M.filter(function(x){return x.k.slice(0,4)===y.k;}), up=ms.filter(function(x){return x.r>0;}).length, bm=mk(ms,function(p,q){ return p>q; }), wm=mk(ms,function(p,q){ return p<q; });
          var cl=function(v){ return v>0?'pl-up':(v<0?'pl-down':''); };
          return '<tr><td><b>'+y.k+'</b></td><td class="yr-ret '+cl(y.r)+'"><b>'+pc(y.r)+'</b></td><td class="'+(bm?cl(bm.r):'')+'">'+(bm?pc(bm.r)+' · '+mS(bm.k):'&mdash;')+'</td><td class="'+(wm?cl(wm.r):'')+'">'+(wm?pc(wm.r)+' · '+mS(wm.k):'&mdash;')+'</td><td>'+up+' / '+ms.length+'</td></tr>'; }).join('')
         :'<tr>'+new Array(6).join('<td>&mdash;</td>')+'</tr>')+'</tbody>'; } else
      el('pxYears').innerHTML='<thead><tr><th>Year</th><th>Start</th><th>Net deposits</th><th>Profit</th><th>End</th><th>Return</th><th>Profitable months</th></tr></thead><tbody>'+
        (hasY?Yp.slice().reverse().map(function(y){ var ms=M.filter(function(x){return x.k.slice(0,4)===y.k;}), up=ms.filter(function(x){return x.r>0;}).length;
          var nd=z0(inY(y,function(p){return p.flow&&!p.adj;}));
          return '<tr><td><b>'+y.k+'</b></td><td>'+money(z0(y.s),2)+'</td><td>'+(nd?sg2(nd):money(0,2))+'</td><td class="'+(y.pl>0?'pl-up':(y.pl<0?'pl-down':''))+'"><b>'+sg2(z0(y.pl))+'</b></td><td class="yr-end"><b>'+money(z0(y.e),2)+'</b></td><td class="yr-ret '+(y.r>=0?'pl-up':'pl-down')+'"><b>'+pc(y.r)+'</b></td><td>'+up+' / '+ms.length+'</td></tr>';}).join('')
         :'<tr>'+new Array(8).join('<td>&mdash;</td>')+'</tr>')+'</tbody>';

      var mn=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      var yrs=has?Y.map(function(y){return y.k;}).reverse().filter(function(y){ return yIn('pmon',y); }):[String(new Date().getFullYear())]; if(!yrs.length) yrs=[String(new Date().getFullYear())];
      el('pxHeat').innerHTML='<div class="px-heat"><div class="h"></div>'+mn.map(function(n){return '<div class="h">'+n+'</div>';}).join('')+'<div class="h">Total</div>'+
        yrs.map(function(y){ var row='<div class="y">'+y+'</div>';
          for(var i=1;i<=12;i++){ var x=M.filter(function(q){return q.k===y+'-'+String(i).padStart(2,'0');})[0];
            if(!x||!mIn('pmon',x.k)){row+='<div data-m="'+mn[i-1]+'"'+(x?' class="pd-out"':'')+'></div>';continue;} var a=Math.min(Math.abs(x.r)/15,1)*.75+.15, c=x.r>=0?'47,174,116':'226,71,90';
            row+='<div data-m="'+mn[i-1]+'" style="background:rgba('+c+','+a.toFixed(2)+');color:'+(a>.55?'#fff':'var(--ink)')+'" data-tip="'+mS(x.k)+': '+pc(x.r)+'">'+(x.r>0?'+':'')+x.r.toFixed(2)+'</div>'; }
          var yy=Y.filter(function(q){return q.k===y;})[0];
          return row+'<div class="ytot '+(yy&&yy.r<0?'pl-down':'pl-up')+'" style="background:none;color:'+(yy?(yy.r<0?'var(--red-dark)':'#1f8a5b'):'')+'">'+(yy?pc(yy.r):'')+'</div>'; }).join('')+'</div>'+(has?'':empty);

      var wb=[[-1e9,-5,'< −5%'],[-5,-2,'−5 – −2%'],[-2,0,'−2 – 0%'],[0,2,'0 – 2%'],[2,5,'2 – 5%'],[5,1e9,'> 5%']];
      var SWH=sub('pwh'); el('pxWhist').innerHTML=bars(wb.map(function(b){return {l:b[2],lo:b[0],n:SWH.W.filter(function(x){return x.r>=b[0]&&x.r<b[1];}).length};}),function(x){return x.lo<0?'down':'up';});
      var W0=W; W=sub('pwk').W; var wUp=W.filter(function(x){return x.r>0;}).length, best=function(L){return L.reduce(function(a,x){return x.r>a.r?x:a;},L[0]||{r:0});}, worst=function(L){return L.reduce(function(a,x){return x.r<a.r?x:a;},L[0]||{r:0});};
      var avgW=W.length?W.reduce(function(a,x){return a+x.r;},0)/W.length:0;
      var MUw=!(F.unitPct&&F.unitPct()), fw=function(o){ return MUw?sg2(z0(o.pl||0)):pc(o.r); }, avgP=W.length?W.reduce(function(a,x){return a+(x.pl||0);},0)/W.length:0;
      facts('pxWeeks',[['Weeks traded',W.length],['Winning weeks',wUp+' ('+(W.length?(wUp/W.length*100).toFixed(2):'0.00')+'%)'],['Losing weeks',W.length-wUp],['Average week',MUw?sg2(z0(avgP)):pc(avgW)],['Best week',fw(best(W))+' · '+dS(best(W).k)],['Worst week',fw(worst(W))+' · '+dS(worst(W).k)]]);

      W=W0;
      var db=[[-1e9,-2,'< −2%'],[-2,-1,'−2 – −1%'],[-1,0,'−1 – 0%'],[0,1,'0 – 1%'],[1,2,'1 – 2%'],[2,1e9,'> 2%']];
      el('pxDist').innerHTML=bars(db.map(function(b){return {l:b[2],lo:b[0],n:sub('pdist').tr.filter(function(x){return x.p>=b[0]&&x.p<b[1];}).length};}),function(x){return x.lo<0?'down':'up';});
      var hb=[[0,1,'< 1 h'],[1,4,'1 – 4 h'],[4,24,'4 – 24 h'],[24,72,'1 to 3 days'],[72,1e9,'More than 3 days']];
      var SHO=sub('phold'); el('pxHold').innerHTML=bars(hb.map(function(b){return {l:b[2],n:SHO.tr.filter(function(x){return x.h>=b[0]&&x.h<b[1];}).length};}));

      var eps=[], pk=0, pkT=0, cur=null, CV=m.curve||[];
      CV.forEach(function(p,i){ if(i===0){ pk=p.v; pkT=p.t; return; } if(p.flow && (!p.adj || p.cr)){ pk+=p.flow; if(p.v>pk){ pk=p.v; pkT=p.t; } return; } var b=p.v;
        if(b>=pk){ if(cur){cur.rec=p.t;eps.push(cur);cur=null;} pk=b; pkT=p.t; }
        else { var dd=pk>0?(pk-b)/pk*100:0; if(!cur)cur={pk:pkT,dd:0}; if(dd>cur.dd){cur.dd=dd;cur.lo=p.t;} } });
      if(cur)eps.push(cur);
      eps=eps.filter(function(e){return e.dd>=0.01&&e.lo;});
      var ESd=F.es&&F.es(); if(ESd && ESd.drawdowns && ESd.drawdowns.length) eps=ESd.drawdowns.map(function(d){ return {pk:Date.parse(d.peak_at), lo:Date.parse(d.trough_at), dd:+d.depth_pct, rec:d.recovered_at?Date.parse(d.recovered_at):null}; }).filter(function(e){ return isFinite(e.dd)&&e.lo; });
      var PD2=PR('pldd'); if(PD2) eps=eps.filter(function(e){ return e.lo>=PD2[0]&&(PD2[1]==null||e.lo<PD2[1]); });
      eps.sort(function(a,b){return b.dd-a.dd;});
      var dd0=function(t){ var x=new Date(t); return new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(); }, dRec=function(e){ return Math.max(0,Math.round((dd0(e.rec||Date.now())-dd0(e.pk))/864e5)); };
      el('pxDD').innerHTML='<thead><tr><th>From the high on</th><th>Lowest point</th><th>Depth</th><th>Back to the high</th><th>Days to recover</th></tr></thead><tbody>'+
        (has&&eps.length?eps.slice(0,5).map(function(e){return '<tr><td>'+dS(e.pk)+'</td><td>'+dS(e.lo)+'</td><td class="pl-down">−'+e.dd.toFixed(2)+'%</td><td>'+(e.rec?dS(e.rec):'Not yet')+'</td><td>'+(e.rec?dRec(e):dRec(e)+' '+((window.I18NE&&I18NE.t)?I18NE.t('so far'):'so far'))+'</td></tr>';}).join('')
         :'<tr><td>&mdash;</td><td>&mdash;</td><td>&mdash;</td><td>&mdash;</td><td>&mdash;</td></tr>')+'</tbody>';
      (function(){ var esL=function(x){ return String(x==null?'':x).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }, X=sub('plp'), mode=F.lpMode||'days', up=function(v){ return '+'+v.toFixed(2)+'%'; }, U=F.unitPct&&F.unitPct();
        var tf=el('lpTf'); if(tf){ [].forEach.call(tf.querySelectorAll('button'),function(b){ b.classList.toggle('is-on',b.getAttribute('data-lp')===mode); if(!b._lp){ b._lp=1; b.addEventListener('click',function(){ F.lpMode=b.getAttribute('data-lp'); F.renderPerfX(); }); } }); }
        var rows='';
        if(mode==='days'){ var Dd=X.D.filter(function(d){ return d.r>0; }).sort(function(a,b){ return b.r-a.r; }).slice(0,5);
          rows='<thead><tr><th>Day</th><th>Result</th><th>Trades</th></tr></thead><tbody>'+(Dd.length?Dd.map(function(d){ return '<tr><td>'+dS(d.k)+'</td><td class="pl-up"><b>'+(U?up(d.r):sg2(d.pl))+'</b></td><td>'+d.n+'</td></tr>'; }).join(''):'<tr><td>&mdash;</td><td>&mdash;</td><td>&mdash;</td></tr>')+'</tbody>'; }
        else { var Tt=X.cov.map(function(t){ return {t:t,p:F.tradePct(t,m)}; }).filter(function(x){ return x.t.pl>0; }).sort(function(a,b){ return b.p-a.p; }).slice(0,5);
          rows='<thead><tr><th>Closed</th><th>Market</th><th>Direction</th><th>Result</th></tr></thead><tbody>'+(Tt.length?Tt.map(function(x){ return '<tr><td>'+dS(x.t.closeTime)+'</td><td>'+esL(x.t.symbol||'')+'</td><td>'+esL(String(x.t.dir||'').toUpperCase())+'</td><td class="pl-up"><b>'+(U?up(x.p):sg2(x.t.pl))+'</b></td></tr>'; }).join(''):'<tr><td>&mdash;</td><td>&mdash;</td><td>&mdash;</td><td>&mdash;</td></tr>')+'</tbody>'; }
        el('pxLP').innerHTML=rows; })();
      (function(){ var MU=!(F.unitPct&&F.unitPct()), fv=function(o){ return MU?sg2(z0(o.pl||0)):pc(o.r); }, tv=function(Xs,p){ var i=Xs.tr.map(function(x){ return x.p; }).indexOf(p); return MU?sg2(i>=0&&Xs.cov[i]?Xs.cov[i].pl:0):pc(p); };
        var X=sub('pworst'), T=X.tr, wt=T.reduce(function(a,x){return x.p<a?x.p:a;},T.length?T[0].p:0), e=!X.cov.length;
        facts('pxWorst',e?[['Worst trade','—'],['Worst day','—'],['Worst week','—'],['Worst month','—']]:[['Worst trade',tv(X,wt)],['Worst day',fv(worst(X.D))+' · '+dS(worst(X.D).k)],['Worst week',fv(worst(X.W))+' · '+dS(worst(X.W).k)],['Worst month',fv(worst(X.M))+' · '+mS(worst(X.M).k||'2000-01')]]);
        var Y2=sub('pbest'), T2=Y2.tr, bt=T2.reduce(function(a,x){return x.p>a?x.p:a;},T2.length?T2[0].p:0), e2=!Y2.cov.length;
        facts('pxBest',e2?[['Best trade','—'],['Best day','—'],['Best week','—'],['Best month','—']]:[['Best trade',tv(Y2,bt)],['Best day',fv(best(Y2.D))+' · '+dS(best(Y2.D).k)],['Best week',fv(best(Y2.W))+' · '+dS(best(Y2.W).k)],['Best month',fv(best(Y2.M))+' · '+mS(best(Y2.M).k||'2000-01')]]); })();
      (function(){ var XS=sub('pts'), cov=XS.cov, ord=XS.ord, G=XS.G, ES=XS.r?null:(F.es?F.es():null), TX=XS.r&&m.range?m.range(XS.r[0],XS.r[1]):(m.tradeX||{}), loc=window.FTM_LOCALE||'en-GB', n2=function(v,d){ return window.FTM.nfmt('en-US',d).format(+v); };
        var wins=cov.filter(function(t){ return t.pl>0.004; }).length, losses=cov.filter(function(t){ return t.pl<-0.004; }).length;
        var total=ES&&ES.tradesClosed!=null?ES.tradesClosed:cov.length; if(ES&&ES.wins!=null) wins=ES.wins; if(ES&&ES.losses!=null) losses=ES.losses;
        var even=Math.max(0,total-wins-losses), wl=wins+losses, wp=ES&&ES.winRatePct!=null?ES.winRatePct:(wl?wins/wl*100:0), lp=wl?100-wp:0;
        var dur=function(ms){ if(ms==null||!isFinite(ms)) return '—'; var mi=Math.max(0,Math.round(ms/60000)), d=Math.floor(mi/1440), h=Math.floor(mi%1440/60), mm=mi%60; return d?d+'d '+h+'h':h+'h '+mm+'m'; };
        var span=function(k){ if(!cov.length) return 1; var a=new Date(cov[0].closeTime), b=new Date(); if(k==='w'){ var ma=new Date(a.getFullYear(),a.getMonth(),a.getDate()-((a.getDay()+6)%7)), mb=new Date(b.getFullYear(),b.getMonth(),b.getDate()-((b.getDay()+6)%7)); return Math.max(1,Math.round((mb-ma)/6048e5)+1); } return Math.max(1,(b.getFullYear()-a.getFullYear())*12+b.getMonth()-a.getMonth()+1); };
        var dayMax=ord.d.reduce(function(a,k){ return G.d[k].n>(a?G.d[a].n:-1)?k:a; },null);
        var wd=[0,0,0,0,0,0,0]; cov.forEach(function(t){ wd[new Date(t.closeTime).getDay()]++; }); var wdi=wd.indexOf(Math.max.apply(null,wd));
        var wdName=new Date(2024,0,7+wdi).toLocaleDateString(loc,{weekday:'long'});
        var hold=cov.filter(function(t){ return t.openTime&&t.closeTime>=t.openTime; }).map(function(t){ return t.closeTime-t.openTime; });
        var sym={}; cov.forEach(function(t){ if(t.symbol) sym[t.symbol]=(sym[t.symbol]||0)+1; }); var top=Object.keys(sym).sort(function(a,b){ return sym[b]-sym[a]; })[0];
        var cnt=function(n,p){ return n2(n,0)+(p!=null?' · '+n2(p,2)+'%':''); };
        var day0=function(t){ var x=new Date(t); return new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(); }, dS2=function(t){ return new Date(t).toLocaleString(loc,{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}); };
        var ftmT=(F.data.closed||[]).filter(function(t){ return t.copiedByFtm!==false; }), opn=F.data.open||[], ev=[];
        ftmT.forEach(function(t){ if(t.openTime) ev.push(t.openTime); if(t.closeTime) ev.push(t.closeTime); }); opn.forEach(function(t){ if(t.openTime) ev.push(t.openTime); });
        var first=ev.length?Math.min.apply(null,ev):null, lastOpen=Math.max.apply(null,ftmT.map(function(t){ return t.openTime||0; }).concat(opn.map(function(t){ return t.openTime||0; }),[0]));
        var dset={}; ev.forEach(function(t){ dset[day0(t)]=1; }); var today=day0(Date.now()), nDays=first?Math.round((today-day0(first))/864e5)+1:0, active=Object.keys(dset).filter(function(k){ return +k<=today; }).length, idle=Math.max(0,nDays-active);
        var ds=Object.keys(dset).map(Number).sort(function(a,b){ return a-b; }), pause=0; for(var pi=1; pi<ds.length; pi++){ pause=Math.max(pause,Math.round((ds[pi]-ds[pi-1])/864e5)-1); } if(ds.length) pause=Math.max(pause,Math.round((today-ds[ds.length-1])/864e5));
        var lots=cov.reduce(function(a,t){ return a+(+t.lots||0); },0), mStart=new Date(new Date().getFullYear(),new Date().getMonth(),1).getTime(), mkts=Object.keys(sym).length;
        facts('pxAct',[['Trading since',first?dS(first):'—'],['Last trade',lastOpen?dS2(lastOpen):'—'],['Days without trading',first?n2(idle,0)+' · '+n2(nDays?idle/nDays*100:0,2)+'%':'—'],['Longest pause (days)',first?n2(pause,0):'—'],['Days since the last trade',lastOpen?n2(Math.round((today-day0(lastOpen))/864e5),0):'—'],['Open trades now',n2(opn.length,0)],['Trades this week',n2(cov.filter(function(t){ var n=new Date(); return t.closeTime>=new Date(n.getFullYear(),n.getMonth(),n.getDate()-((n.getDay()+6)%7)).getTime(); }).length,0)],['Trades this month',n2(cov.filter(function(t){ return t.closeTime>=mStart; }).length,0)]]);
        facts('pxTrades',[['Total trades',n2(total,0)],['Winning trades',cnt(wins,wp)],['Losing trades',cnt(losses,lp)],['Break-even trades',n2(even,0)],['Long trades, won',cnt(TX.longs||0,TX.longs?TX.longWon/TX.longs*100:null)],['Short trades, won',cnt(TX.shorts||0,TX.shorts?TX.shortWon/TX.shorts*100:null)],['Total lots traded',n2(lots,2)],['Average lot size',cov.length?n2(lots/cov.length,2):'—']]);
        facts('pxFreq',[['Trading days',n2(ord.d.length,0)],['Trades per trading day',ord.d.length?n2(cov.length/ord.d.length,2):'—'],['Trades per week',n2(cov.length/span('w'),2)],['Trades per month',n2(cov.length/span('m'),2)],['Most trades in one day',dayMax?n2(G.d[dayMax].n,0)+' · '+dS(new Date(dayMax+'T00:00:00').getTime()):'—'],['Busiest weekday',cov.length?wdName+' · '+n2(wd[wdi],0):'—'],['Markets traded',n2(Object.keys(sym).length,0)]]);
        facts('pxHabit',[['Most wins in a row',n2(TX.winRun||0,0)],['Most losses in a row',n2(TX.lossRun||0,0)],['Average time in a trade',hold.length?dur(hold.reduce(function(a,x){ return a+x; },0)/hold.length):'—'],['Longest trade',hold.length?dur(Math.max.apply(null,hold)):'—'],['Shortest trade',hold.length?dur(Math.min.apply(null,hold)):'—'],['Most traded market',top?top+' · '+n2(sym[top]/cov.length*100,2)+'%':'—']]);
      })();
      (function(){ var X=sub('psym'), bs={}; (X.r?X.cov:F.data.closed).forEach(function(t){ var b=bs[t.symbol]=bs[t.symbol]||{pl:0,n:0,w:0,lots:0}; b.n++; b.lots+=(t.lots||0); if(t.pl!=null){ b.pl+=t.pl; if(t.pl>0)b.w++; } });
        var U=F.unitPct&&F.unitPct(), GP=U&&m.groups?m.groups(X.r?X.r[0]:null,X.r?X.r[1]:null,function(t){ return t.symbol; }):null; Object.keys(bs).forEach(function(k){ bs[k].pc=GP&&GP[k]?GP[k].pct:0; });
        var L=Object.keys(bs).sort(function(a,b){return U?bs[b].pc-bs[a].pc:bs[b].pl-bs[a].pl;}); el('perfSymbols').innerHTML='<thead><tr><th>Market</th><th>Trades</th><th>Win rate</th><th>Lots</th><th>Net P/L</th></tr></thead><tbody>'+(L.length?L.map(function(k){ var b=bs[k];
          return '<tr><td><b>'+k+'</b></td><td>'+b.n+'</td><td>'+(b.w/b.n*100).toFixed(2)+'%</td><td>'+b.lots.toFixed(2)+'</td><td class="'+((U?b.pc:b.pl)>=0?'pl-up':'pl-down')+'">'+(U?F.pctS(b.pc):signed(b.pl,2))+'</td></tr>'; }).join(''):'<tr><td>&mdash;</td><td>0</td><td>&mdash;</td><td>&mdash;</td><td>&mdash;</td></tr>')+'</tbody>'; if(F.foldList) F.foldList(el('perfSymbols').tBodies[0],2); })();
    }
    F.renderPerfX=renderPerfX;

    function ago(ts){
      if(!ts)return 'Never';
      var m=Math.round((Date.now()-ts)/60000);
      if(m<1)return 'just now';
      if(m<60)return m+' minute'+(m===1?'':'s')+' ago';
      var h=Math.round(m/60); if(h<24)return h+' hour'+(h===1?'':'s')+' ago';
      var d=Math.round(h/24); return d+' day'+(d===1?'':'s')+' ago';
    }

    var STATUS_LABEL = {
      MAINTENANCE:      {text:'Platform maintenance', tone:'wait'},
      BLOCKED:          {text:'Not available for trading', tone:'wait'},
      SETUP_INCOMPLETE: {text:'Connecting', tone:'wait'},
      ACTION_REQUIRED:  {text:'Action required', tone:'bad'},

      SETUP_FAILED:     {text:'Action required', tone:'bad', support:true},
      OFFLINE:          {text:'Offline', tone:'bad'},
      PAUSED:           {text:'Connected, not trading', tone:'wait'},
      INACTIVE:         {text:'Connected, not trading', tone:'wait'},
      ACTIVE:           {text:'Active — trading', tone:'good'}
    };

    var STATUS_REASON_OVERRIDE = {
      NO_NODE_ASSIGNED: {text:'Connecting...', tone:'good'},

      VALIDATION_PENDING: {text:'Checking your new details…', tone:'wait'}
    };

    var VALIDATION_REASON_TEXT = {
      NOT_HEDGING:    'FTM requires a hedging account; please open one with your broker and connect that.',
      NOT_CONNECTED:  'We could not log in with these details. Check your password, account number and server, then try again.',
      LOGIN_MISMATCH: 'The details you entered logged into a different account than the account number you gave. Check the account number and try again.'
    };
    var VALIDATION_REASON_FALLBACK = 'FTM could not set up this account. Check your login details, then remove the account and add it again.';
    var CANNOT_TRADE_TEXT = 'Your broker does not allow trading on this account yet (for example a real account with no balance). Fund it at your broker: we check again automatically every hour and start copying as soon as trading is allowed. Nothing to do here.';
    var BELOW_MINIMUM_TEXT = 'The balance is below the FTM minimum. Deposit more with your broker, then remove the account and add it again.';
    var TRADE_MODE_LABEL = { DEMO:'Demo account', REAL:'Real account', CONTEST:'Contest account' };
    var DERIV_HINT='On Deriv: use the MT5 server name shown next to your MT5 account in Trader\'s Hub, and your MT5 password (not your Deriv login password).';
    var isDeriv=function(a){ return /deriv/i.test(String((a&&(a.provider||a.name||a.server))||'')); };
    F.isDeriv=isDeriv; F.DERIV_HINT=DERIV_HINT;
    F.reasonText=function(a){ var t=F._reasonText(a), tt=(typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t:function(x){return x;}; return (a && a.validationReason==='NOT_CONNECTED' && isDeriv(a)) ? tt(t)+' '+tt(DERIV_HINT) : t; };
    F._reasonText=function(a){ if(!a) return VALIDATION_REASON_FALLBACK; if(a.statusReason==='CANNOT_TRADE'||a.brokerTradeDisabled) return CANNOT_TRADE_TEXT; if(a.statusReason==='BELOW_MINIMUM') return BELOW_MINIMUM_TEXT;
      if(a.validationReason==='WRONG_SERVER' && a.serverHint) return 'This account is on server {}. Remove it and add it again with that server.'.replace('{}',String(a.serverHint));
      return (a.validationReason && VALIDATION_REASON_TEXT[a.validationReason]) || VALIDATION_REASON_FALLBACK; };
    function plainCode(c){ c=String(c||'').replace(/_/g,' ').toLowerCase(); return c ? c.charAt(0).toUpperCase()+c.slice(1) : 'Connecting'; }
    function renderAccounts(){
      var Lm=window.FTM.accountLimit, le=document.getElementById('acctLimit'); if(le){ le.hidden=!(Lm&&Lm.max); if(Lm&&Lm.max) le.textContent='{} of {} accounts used'.replace('{}',Lm.used).replace('{}',Lm.max); }
      var m=F.metrics(), A=F.data.accounts||[];
      el('acctRows').innerHTML=A.map(function(a,i){
        var status;
        if(F.pendingRemove && F.pendingRemove[a.accountId]){
          status='<span class="conn conn-wait">Removing…</span>';
        } else if(a.isMaster){
          status='<span class="conn conn-neutral">'+(a.viewOnlyLabel||'View only — FTM master account').replace(/</g,'&lt;')+'</span>'+((a.isPreview && F.viewedAccount && F.viewedAccount()===a)?'':'<div class="acct-menu"><button class="acct-menu-btn" type="button" data-menu-toggle="'+i+'" aria-haspopup="true" aria-expanded="false" aria-label="Account actions">&#8942;</button><div class="acct-menu-list" data-menu-list="'+i+'" hidden>'+(F.viewedAccount && F.viewedAccount()!==a?'<button class="acct-menu-item" data-viewst="'+i+'">View statistics</button>':'')+(a.isPreview?'':'<button class="acct-menu-item danger" data-remove="'+i+'">Remove account</button>')+'</div></div>')+'';
        } else if(a.displayStatus){
          var s = (a.statusReason && STATUS_REASON_OVERRIDE[a.statusReason]) ||
                  STATUS_LABEL[a.displayStatus] || {text:(a.statusText||plainCode(a.statusReason||a.displayStatus)), tone:'wait'};
          var detail = '';
          var showNote = (a.displayStatus==='ACTION_REQUIRED') || !!s.support;
          if(a.displayStatus==='ACTION_REQUIRED'){
            if(a.validationReason==='WRONG_SERVER' && a.serverHint) detail = ((typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t('This account is on server {}. Remove it and add it again with that server.'):'This account is on server {}. Remove it and add it again with that server.').replace('{}',String(a.serverHint).replace(/[<>&"]/g,''));
            else if(a.validationReason==='NOT_HEDGING') detail = VALIDATION_REASON_TEXT.NOT_HEDGING;
            else if(a.validationReason==='NOT_CONNECTED' && a.canRetryPassword) detail = 'The broker refused these login details. Check your password, account number and server, then try again.';
            if(a.validationReason==='NOT_CONNECTED' && F.isDeriv && F.isDeriv(a)){ var tt2=(typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t:function(x){return x;}; detail = tt2(detail||VALIDATION_REASON_TEXT.NOT_CONNECTED)+' '+tt2(F.DERIV_HINT); }
            else detail = (a.validationReason && VALIDATION_REASON_TEXT[a.validationReason]) || VALIDATION_REASON_FALLBACK;
          } else if(s.support){
            detail = VALIDATION_REASON_FALLBACK;
          }
          if(showNote && (a.statusReason==='CANNOT_TRADE' || a.brokerTradeDisabled)) detail = CANNOT_TRADE_TEXT;
          else if(showNote && a.statusReason==='BELOW_MINIMUM') detail = BELOW_MINIMUM_TEXT;
          var stTxt=s.text;
          if(a.displayStatus==='SETUP_INCOMPLETE' && F.pendSince){ var pm=a.validationWaitingSeconds!=null?Math.floor(a.validationWaitingSeconds/60):Math.floor((Date.now()-F.pendSince(a))/60000), tt=(typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t:function(x){return x;};
            if(pm>=1) stTxt=tt(s.text)+' · '+tt('{} min').replace('{}',pm);
            if((pm>=10 || a.validationDelayReason) && F.pendText){ showNote=true; detail=F.pendText(a); } }
          status='<span class="conn conn-'+s.tone+'" title="'+String(detail).replace(/"/g,'&quot;')+'">'+stTxt+'</span>';
          if(showNote) status+='<div class="acct-action-note">'+String(detail).replace(/</g,'&lt;')+'</div>';

          var items='';

          if(a.displayStatus==='ACTION_REQUIRED' && a.canRetryPassword) items+='<button class="acct-menu-item" data-fix="'+i+'">Update and try again</button>';

          if(a.canControl && a.active) items+='<button class="acct-menu-item" data-pause="'+i+'">Pause trading</button><button class="acct-menu-item" data-pauseclose="'+i+'">Pause and close all trades</button>';
          if(a.canControl) items+='<button class="acct-menu-item" data-risk="'+i+'">Change risk profile</button>';
          if(a.canControl && !a.isMaster && !a.active && a.displayStatus!=='ACTION_REQUIRED' && a.displayStatus!=='SETUP_INCOMPLETE') items+='<button class="acct-menu-item" data-switch="'+i+'">Trade on this account</button>';
          if(F.viewedAccount && F.viewedAccount()!==a) items+='<button class="acct-menu-item" data-viewst="'+i+'">View statistics</button>';
          items+='<button class="acct-menu-item danger" data-remove="'+i+'">Remove account</button>';
          status+='<div class="acct-menu"><button class="acct-menu-btn" type="button" data-menu-toggle="'+i+'" aria-haspopup="true" aria-expanded="false" aria-label="Account actions">&#8942;</button>'+
            '<div class="acct-menu-list" data-menu-list="'+i+'" hidden>'+items+'</div></div>';
        } else {
          status = a.active
            ? '<span class="conn conn-good">Connected</span>'
            : '<button class="conn-btn" data-connect="'+i+'">Connect</button>';
          if(F.viewedAccount && F.viewedAccount()!==a) status+=' <button class="conn-btn" data-viewst="'+i+'">View statistics</button>';
        }

        var stale = a.displayStatus && a.displayStatus!=='ACTIVE';
        var freshness = a.lastReported ? ' title="As of '+ago(a.lastReported)+'"' : '';
        var pl;
        if(a.floating==null){
          pl='<span class="running-pl none">&mdash;</span>';
        } else {
          var plTone=stale?'none':(a.floating>0?'up':(a.floating<0?'down':'none'));
          pl='<span class="running-pl '+plTone+'"'+freshness+'>'+(a.floating>0?'+':'')+money(a.floating,2,a.currency)+'</span>';
        }
        var balCell = a.balance==null ? '&mdash;' : '<span'+(stale?' class="running-pl none"':'')+freshness+'>'+money(a.balance,2,a.currency)+'</span>';
        var typeCell = a.currency ? '<span class="tag-demo">'+a.currency+'</span>' : '<span class="running-pl none">&mdash;</span>';

        var kindLabel = a.isPreview ? 'View only' : ((a.tradeMode && TRADE_MODE_LABEL[a.tradeMode]) || 'Account type not yet confirmed');
        var nameCell = '<b>'+a.name+'</b><div class="acct-kind">'+kindLabel+'</div>';
        return '<tr class="'+(a.active?'active':'')+'"><td>'+nameCell+'</td><td>'+a.number+'</td><td>'+(a.provider||a.server||'&mdash;')+'</td>'+
          '<td>'+typeCell+'</td>'+
          '<td>'+(a.server||'&mdash;')+'</td><td>'+balCell+'</td>'+
          '<td>'+pl+'</td>'+
          '<td>'+ago(a.lastReported)+'</td><td>'+status+'</td></tr>';
      }).join('')||'<tr class="acct-none"><td colspan="9">'+((window.I18NE&&I18NE.t)?I18NE.t('No account connected'):'No account connected')+'</td></tr>';
      var note=document.querySelector('.acct-note');
      if(!note){
        note=document.createElement('div'); note.className='acct-note';
        document.querySelector('[data-view="accounts"] .acct-list-card').appendChild(note);
      }
      var on=A.filter(function(a){return a.active;})[0];
      note.hidden=!A.length;
      note.innerHTML='<b>One account at a time.</b> FTM MACHINE is currently trading on <b>'+
        (on?on.name+' ('+on.number+')':'no account')+
        '</b>. Connecting a different account closes every open position on this one first, then starts trading on the new account.';
      var st=document.getElementById('mStatus');
      if(st) st.innerHTML=on?'<i></i>'+((window.I18NE&&I18NE.t)?I18NE.t('FTM MACHINE is trading for you'):'FTM MACHINE is trading for you'):'FTM MACHINE is not running yet';
    }

    F.renderAccounts = renderAccounts;
    el('acctRows').addEventListener('click',function(e){
      var b=e.target.closest('[data-connect]'); if(!b)return;
      var A=F.data.accounts, i=+b.dataset.connect, prev=A.filter(function(a){return a.active;})[0];
      var openN=F.data.open.length;
      if(prev){
        var warn='FTM MACHINE is trading on '+prev.name+'.\n\n';
        warn += openN
          ? ('Connecting '+A[i].name+' will close all '+openN+' open position'+(openN===1?'':'s')+' on '+prev.name+' at the current price, then start trading on '+A[i].name+'.')
          : ('Connecting '+A[i].name+' will stop trading on '+prev.name+'.');
        warn += '\n\nContinue?';
        if(!confirm(warn))return;
      }

      if(F.data.open.length){
        var now=Date.now();
        F.data.open.forEach(function(t){
          F.data.closed.push({symbol:t.symbol, dir:t.dir, lots:t.lots,
            openTime:now-36e5, closeTime:now,
            pl:Math.round(t.pl*100)/100, commission:0, swap:0});
        });
        F.data.open=[];
      }
      A.forEach(function(a,k){ a.active = k===i; });
      A[i].lastReported=Date.now();
      F.render();
      renderAccounts();
      header('accounts');
      if(F.renderBoard)F.renderBoard();
    });

    el('acctRows').addEventListener('click',function(e){
      var b=e.target.closest('[data-viewst]'); if(!b)return;
      var a=F.data.accounts[+b.dataset.viewst]; if(!a)return;
      closeAcctMenus(); F.viewAccount(a.number);
    });
    el('acctRows').addEventListener('click',function(e){
      var b=e.target.closest('[data-switch]'); if(!b)return;
      var a=F.data.accounts[+b.dataset.switch]; if(!a||!a.accountId)return;
      closeAcctMenus();
      var old=(F.data.accounts||[]).filter(function(x){return x.active;})[0];
      if(!confirm(old?'Trade on this account? Open trades on {} will be closed.'.replace('{}',(old.name||'')+' '+old.number):'Trade on this account?'))return;
      F.remote.activateAccount(a.accountId).then(function(){
        F.viewAccount(a.number);
      }).catch(function(err){
        alert(err.code==='ACCOUNT_NOT_READY'?'This account is not ready yet. Wait until it shows as connected, then try again.':F.why(err,'The trading account could not be switched. Please try again.'));
      });
    });
    F.told=function(msg){ var old=document.querySelector('.ftm-toast.ftm-told'); if(old) old.remove(); var t=document.createElement('div'); t.className='ftm-toast ftm-told'; t.setAttribute('role','status'); t.textContent=window.FTM_T?FTM_T(msg):msg; document.body.appendChild(t); setTimeout(function(){ t.style.transition='opacity .4s'; t.style.opacity='0'; setTimeout(function(){ t.remove(); },450); },6000); return t; };
    var PAUSED_MSG='Trading paused. No new trades will be opened; your open trades stay as they are.';
    F.CLOSED_MSG='Trading paused and every open trade closed.';
    var RESUMED_MSG='Trading resumed. FTM MACHINE is trading this account again.';
    el('acctRows').addEventListener('click',function(e){
      var b=e.target.closest('[data-pause]'); if(!b)return;
      closeAcctMenus();
      var a=F.data.accounts[+b.dataset.pause]; if(!a||!a.accountId)return;
      F.warnFirst('pause',function(){ F.remote.pauseAccount(a.accountId).then(function(){ F.told(PAUSED_MSG); F.viewAccount(F.viewNum||a.number); }).catch(function(err){ alert(F.why(err,'Trading could not be paused. Please try again.')); }); });
    });

    el('acctRows').addEventListener('click',function(e){
      var toggle=e.target.closest('[data-menu-toggle]');
      if(toggle){
        var list=el('acctRows').querySelector('[data-menu-list="'+toggle.dataset.menuToggle+'"]');
        var willOpen = list && list.hidden;
        el('acctRows').querySelectorAll('.acct-menu-list').forEach(function(l){ l.hidden=true; });
        el('acctRows').querySelectorAll('.acct-menu-btn').forEach(function(btn){ btn.setAttribute('aria-expanded','false'); });
        if(list && willOpen){
          list.hidden=false; toggle.setAttribute('aria-expanded','true');
          var r=toggle.getBoundingClientRect();
          list.style.top=(r.bottom+6)+'px';
          list.style.right=(window.innerWidth-r.right)+'px';
          list.style.left='auto';

          if(r.bottom+6+list.offsetHeight>window.innerHeight && r.top-6-list.offsetHeight>0){
            list.style.top='auto';
            list.style.bottom=(window.innerHeight-r.top+6)+'px';
          } else {
            list.style.bottom='auto';
          }
        }
        return;
      }
      if(!e.target.closest('.acct-menu-list')){
        el('acctRows').querySelectorAll('.acct-menu-list').forEach(function(l){ l.hidden=true; });
        el('acctRows').querySelectorAll('.acct-menu-btn').forEach(function(btn){ btn.setAttribute('aria-expanded','false'); });
      }
    });
    function closeAcctMenus(){
      var rows=document.getElementById('acctRows'); if(!rows)return;
      rows.querySelectorAll('.acct-menu-list').forEach(function(l){ l.hidden=true; });
      rows.querySelectorAll('.acct-menu-btn').forEach(function(btn){ btn.setAttribute('aria-expanded','false'); });
    }
    document.addEventListener('click',function(e){
      if(e.target.closest('.acct-menu'))return;
      closeAcctMenus();
    });

    window.addEventListener('scroll',closeAcctMenus,true);

    var fixTarget=null;
    el('acctRows').addEventListener('click',function(e){
      var b=e.target.closest('[data-fix]'); if(!b)return;
      var a=F.data.accounts[+b.dataset.fix]; if(!a)return;
      fixTarget=a;
      document.getElementById('acctFixServer').value=a.server||'';
      document.getElementById('acctFixNumber').value=a.number||'';
      document.getElementById('acctFixPass').value='';
      document.getElementById('acctFixErr').hidden=true;
      document.getElementById('acctFixOk').hidden=true;
      document.getElementById('acctFixSave').hidden=false;
      document.getElementById('acctFixSave').disabled=false;
      document.getElementById('acctFixModal').hidden=false;
    });
    el('acctRows').addEventListener('click',function(e){
      var b=e.target.closest('[data-remove]'); if(!b)return;
      var a=F.data.accounts[+b.dataset.remove]; if(!a)return;
      if(!confirm('Remove this account? FTM will stop copying trades to it and delete the saved password. Its trade history will no longer appear here.'))return;
      var id=a.accountId; F.pendingRemove=F.pendingRemove||{}; if(F.pendingRemove[id])return;
      F.pendingRemove[id]=Date.now();
      function rr(){ if(F.render)F.render(); renderAccounts(); } rr();
      function say(err){ alert(F.why(err,'Could not remove that account.')); }
      F.remote.removeAccount(id).then(function(){
        var tries=0;
        (function check(){
          F.remote.fetchAccounts().then(function(list){
            var still=list.some(function(x){return x.accountId===id;});
            if(!still || ++tries>=24){
              delete F.pendingRemove[id];
              if(!still) F.data.accounts=(F.data.accounts||[]).filter(function(x){return x.accountId!==id;});
              rr(); if(F.loadLive)F.loadLive();
              if(still) say({message:'This account could not be removed right now. Please try again in a minute.', code:'STILL_LISTED'});
              return;
            }
            setTimeout(check,5000);
          }).catch(function(){ if(++tries<24) setTimeout(check,5000); else { delete F.pendingRemove[id]; rr(); } });
        })();
      }).catch(function(err){
        delete F.pendingRemove[id]; rr();
        say(err);
      });
    });
    document.getElementById('acctFixClose').addEventListener('click',function(){
      document.getElementById('acctFixModal').hidden=true;
    });
    document.getElementById('acctFixSave').addEventListener('click',function(){
      var a=fixTarget; if(!a)return;
      var server=document.getElementById('acctFixServer').value.trim();
      var number=document.getElementById('acctFixNumber').value.trim();
      var pass=document.getElementById('acctFixPass').value;
      var errEl=document.getElementById('acctFixErr'), okEl=document.getElementById('acctFixOk'), saveBtn=document.getElementById('acctFixSave');
      errEl.hidden=true;
      function fail(msg){ saveBtn.disabled=false; errEl.hidden=false; errEl.textContent=msg; }
      if(!pass) return fail('Enter your MT5 master password.');
      if(!number) return fail('Enter your MT5 account number.');
      if(!server) return fail('Enter your MT5 server.');
      saveBtn.disabled=true;
      function finish(){
        saveBtn.disabled=false; saveBtn.hidden=true; okEl.hidden=false;
        setTimeout(function(){ document.getElementById('acctFixModal').hidden=true; if(F.loadLive)F.loadLive(); },1400);
      }
      var changed = (number!==a.number) || (server!==a.server);
      if(!changed){
        F.remote.updateAccountPassword(a.accountId, pass).then(finish).catch(function(e2){ fail(e2.message||'Could not update those details.'); });
      } else {

        F.remote.connectAccount(server, number, pass, a.riskTier||'BALANCED').then(function(){
          return F.remote.removeAccount(a.accountId).catch(function(){});
        }).then(finish).catch(function(e2){ fail(e2.message||'Could not update those details.'); });
      }
    });
    el('acctAdd').addEventListener('click',function(){
      var L=F.accountLimit; if(L && L.max && L.used>=L.max){ alert('You can connect up to {} accounts. Remove one to add another.'.replace('{}',L.max)); return; }
      show('metrics');
      var card=document.getElementById('appBroker');
      if(card){ card.closest('.app-card').scrollIntoView({behavior:'smooth',block:'center'}); setTimeout(function(){card.focus();},400); }
    });
    var pauseBtn=document.getElementById('pauseTradingBtn');
    if(pauseBtn){
      pauseBtn.hidden=true;
      setInterval(function(){
        var A=F.data.accounts||[], on=A.filter(function(a){return a.active;})[0], ctl=A.some(function(a){return a.canControl;});
        var paused=A.filter(function(a){return a.canControl && !a.active && a.displayStatus==='PAUSED';})[0];
        pauseBtn.hidden=!ctl || (!on && !paused);
        pauseBtn.textContent = on ? 'Pause trading' : 'Resume trading';
      },1500);
      pauseBtn.addEventListener('click',function(){
        var A=F.data.accounts||[], on=A.filter(function(a){return a.active;})[0];
        var paused=(F.viewedAccount&&F.viewedAccount()&&!F.viewedAccount().active)?F.viewedAccount():A.filter(function(a){return a.displayStatus==='PAUSED';})[0];
        if(on){
          F.warnFirst('pause',function(){ F.remote.pauseAccount(on.accountId).then(function(){ F.told(PAUSED_MSG); F.viewAccount(F.viewNum||on.number); }).catch(function(err){ alert(F.why(err,'Trading could not be paused. Please try again.')); }); });
        } else if(paused){
          F.remote.resumeAccount(paused.accountId).then(function(){ F.told(RESUMED_MSG); F.viewAccount(paused.number); }).catch(function(err){ alert(F.why(err,'Trading could not be resumed. Please try again.')); });
        }
      });
    }

    var SESSIONS=[
      {name:'Sydney',   from:21, to:6,  colour:'#A855F7'},
      {name:'Tokyo',    from:0,  to:9,  colour:'#E5323E'},
      {name:'London',   from:7,  to:16, colour:'#1F3A93'},
      {name:'New York', from:12, to:21, colour:'#D4AF37'}
    ];
    function inSession(h,s){ return s.from<s.to ? (h>=s.from&&h<s.to) : (h>=s.from||h<s.to); }
    var sessMode='open';

    function renderSessions(){
      var now=new Date(), uh=now.getUTCHours();
      el('sessClock').textContent=now.toUTCString().slice(17,25)+'\u00a0UTC';
      el('sessLocal').textContent='Local '+now.toLocaleTimeString((window.FTM_LOCALE||'en-GB'),{hour:'2-digit',minute:'2-digit'})+
        ' · '+Intl.DateTimeFormat().resolvedOptions().timeZone;
      el('sessList').innerHTML=SESSIONS.map(function(s){
        var on=inSession(uh,s);
        var local=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate(),uh,now.getUTCMinutes()));
        return '<li class="'+(on?'on':'')+'"><i></i>'+s.name+(on?' <span class="badge">LIVE</span>':'')+
               '<time>'+String(s.from).padStart(2,'0')+':00–'+String(s.to).padStart(2,'0')+':00\u00a0UTC</time></li>';
      }).join('');
      var next=null,wait=99;
      SESSIONS.forEach(function(s){ if(inSession(uh,s))return; var d=(s.from-uh+24)%24; if(d<wait){wait=d;next=s;} });
      el('sessNext').textContent=next?window.FTM_T('Next: {} opens in {}',next.name,wait+'h '+(60-now.getUTCMinutes())+'m'):window.FTM_T('All sessions open');
    }

    F.renderSessionPerf=function(){ try{ renderSessionPerf(); }catch(e){} };
    function renderSessionPerf(){
      var stats={};
      SESSIONS.forEach(function(s){ stats[s.name]={pl:0,n:0,w:0,f:1,ps:0}; });
      var U=F.unitPct&&F.unitPct(), MS=F.metrics&&F.metrics(), val=function(x){ return U?(x.f-1)*100:x.pl; }, fm=function(v,d){ return U?F.pctS(v):signed(v,d); };
      if(F.pdFill) F.pdFill(el('sessBars').closest('.app-view')||document); var sR=(F.pdRange&&F.pdGet)?F.pdRange(F.pdGet('sess')):null;
      F.data.closed.filter(function(t){ return !sR||(t.closeTime>=sR[0]&&(sR[1]==null||t.closeTime<sR[1])); }).forEach(function(t){
        var h=new Date(sessMode==='open'?t.openTime:t.closeTime).getUTCHours();
        var own=null, age=99; SESSIONS.forEach(function(s){ if(inSession(h,s)){ var a=(h-s.from+24)%24; if(a<age){ age=a; own=s; } } });
        if(own){ var x=stats[own.name]; x.n++; if(t.pl!=null){ x.pl+=t.pl; if(t.pl>0)x.w++; var tp=F.tradePct(t,MS); x.f*=1+tp/100; x.ps+=tp; } }
      });
      var best=null;
      SESSIONS.forEach(function(s){ if(!best||val(stats[s.name])>val(stats[best]))best=s.name; });
      el('sessBest').textContent='Best: '+best+' · '+fm(val(stats[best]),2);
      var trs=function(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; };
      var most=null, wr=null; SESSIONS.forEach(function(s){ var x=stats[s.name]; if(!most||x.n>stats[most].n) most=s.name; if(x.n && (!wr || x.w/x.n>stats[wr].w/stats[wr].n)) wr=s.name; });
      el('sessFacts').innerHTML='<div><span>'+trs('Most trades')+'</span><b>'+most+' · '+stats[most].n+'</b></div><div><span>'+trs('Best win rate')+'</span><b>'+(wr?wr+' · '+(stats[wr].w/stats[wr].n*100).toFixed(2)+'%':'\u2014')+'</b></div>';
      var items=SESSIONS.map(function(s){ var x=stats[s.name]; return '<span class="st-i"><i style="background:'+s.colour+'"></i><b>'+s.name+'</b> '+x.n+' '+trs(x.n===1?'trade':'trades')+' · <em class="'+(val(x)>=0?'val-up':'val-down')+'">'+fm(val(x),2)+'</em>'+(x.n?' · '+trs('Win rate')+' '+(x.w/x.n*100).toFixed(2)+'%':'')+'</span>'; }).join('');
      var stk=el('sessTicker'), sig=items; if(stk._sig!==sig){ stk._sig=sig; stk.innerHTML=items+items; }
      el('sessBest').className='app-big '+(val(stats[best])>=0?'val-up':'val-down');

      var mx=U?0.01:1; SESSIONS.forEach(function(s){ mx=Math.max(mx,Math.abs(val(stats[s.name]))); });
      el('sessBars').innerHTML=SESSIONS.map(function(s){
        var v=val(stats[s.name]), w=Math.abs(v)/mx*50;
        var fill=v>=0 ? 'left:50%;width:'+w+'%;background:#2fa66b' : 'right:50%;width:'+w+'%;background:#E5323E';
        var sx=stats[s.name]; return '<div class="row" data-tip="'+s.name+': '+fm(v,2)+' · '+sx.n+' '+trs(sx.n===1?'trade':'trades')+(sx.n?' · '+trs('Win rate')+' '+(sx.w/sx.n*100).toFixed(2)+'%':'')+'"><b>'+s.name+'</b><div class="track"><span class="fill" style="'+fill+'"></span></div>'+
               '<span class="val '+(v>=0?'val-up':'val-down')+'">'+(U?F.pctS(v):signed(v,0))+'</span></div>';
      }).join('');

      el('sessTable').innerHTML='<thead><tr><th>Session</th><th>Net P/L</th><th>Win rate</th><th>Trades</th><th>Expectancy</th></tr></thead><tbody>'+
        SESSIONS.map(function(s){ var x=stats[s.name];
          return '<tr><td><b>'+s.name+'</b></td><td class="'+(val(x)>=0?'pl-up':'pl-down')+'">'+fm(val(x),2)+'</td>'+
                 '<td>'+(x.n?(x.w/x.n*100).toFixed(2):'0.00')+'%</td><td>'+x.n+'</td><td>'+(x.n?(U?F.pctS(x.ps/x.n):signed(x.pl/x.n,2)):'-')+'</td></tr>';
        }).join('')+'</tbody>';
      (function(){ var tb=el('wdTable'); if(!tb) return; if(F.pdFill) F.pdFill(tb.closest('.app-card')); var wR=(F.pdRange&&F.pdGet)?F.pdRange(F.pdGet('wday')):null, W=[0,1,2,3,4,5,6].map(function(){ return {pl:0,n:0,w:0,f:1}; });
        F.data.closed.filter(function(t){ return t.pl!=null&&(!wR||(t.closeTime>=wR[0]&&(wR[1]==null||t.closeTime<wR[1]))); }).forEach(function(t){ var d=(new Date(t.closeTime).getDay()+6)%7, x=W[d]; x.n++; x.pl+=t.pl; if(t.pl>0.004) x.w++; x.f*=1+F.tradePct(t,MS)/100; });
        var nm=function(i){ return new Date(2024,0,1+i).toLocaleDateString((window.FTM_LOCALE||undefined),{weekday:'long'}); }, best=-1; W.forEach(function(x,i){ if(x.n&&(best<0||val(x)>val(W[best]))) best=i; });
        tb.innerHTML='<thead><tr><th>'+trs('Day')+'</th><th>'+trs('Result')+'</th><th>'+trs('Trades')+'</th><th>'+trs('Win rate')+'</th></tr></thead><tbody>'+W.map(function(x,i){ var v=U?(x.f-1)*100:x.pl;
          return '<tr'+(i===best?' class="wd-best"':'')+'><td><b>'+nm(i)+'</b></td><td class="'+(x.n?(v>=0?'pl-up':'pl-down'):'')+'">'+(x.n?fm(v,2):'—')+'</td><td>'+x.n+'</td><td>'+(x.n?(x.w/x.n*100).toFixed(2)+'%':'—')+'</td></tr>'; }).join('')+'</tbody>'; })();
    }
    el('sessMode').addEventListener('click',function(e){
      var b=e.target.closest('button'); if(!b)return;
      this.querySelectorAll('button').forEach(function(x){x.classList.remove('is-on');});
      b.classList.add('is-on'); sessMode=b.dataset.mode; renderSessionPerf();
    });

    var MARKETS=[
      {k:'XAUUSD',n:'Gold',dp:2,al:['XAUUSD','GOLD','XAUUSDM']},
      {k:'BTCUSD',n:'Bitcoin',dp:2,bin:'BTCUSDT',al:['BTCUSD','BTCUSDT','BITCOIN']},
      {k:'USTEC',n:'US Tech 100',dp:2,al:['USTEC','USTECH100','NAS100','US100','NASDAQ100','USTECH']},
      {k:'USDJPY',n:'USD/JPY',dp:3,al:['USDJPY']},
      {k:'HK50',n:'HK50',dp:2,al:['HK50','HSI','HONGKONG50','HK50CASH']},
      {k:'BOOM1000',n:'Boom 1000',dp:3,soon:true,al:['BOOM1000','BOOM1000INDEX']}];
    var TFS=[['1m','1m',60],['5m','5m',300],['15m','15m',900],['1H','1h',3600],['4H','4h',14400],['1D','1d',86400]];
    var CK={m:MARKETS[0], tf:TFS[2], data:[], src:null, ws:null, engineNo:false, unit:'amount', raf:0, hover:-1, seq:0};
    var trc=function(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; };
    var normSym=function(s){ return String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,''); };
    var ofMarket=function(sym,m){ var n=normSym(sym); return m.al.some(function(a){ return n===a || n.indexOf(a)===0; }); };
    el('ckPick').innerHTML=MARKETS.map(function(m,i){ return '<option value="'+i+'">'+trc(m.n)+(m.soon?' · '+trc('not traded yet'):'')+'</option>'; }).join('');
    el('ckTF').innerHTML=TFS.map(function(t){ return '<button class="'+(t===CK.tf?'is-on':'')+'" data-tf="'+t[1]+'">'+t[0]+'</button>'; }).join('');
    el('ckPick').addEventListener('change',function(){ CK.m=MARKETS[+this.value]; loadChart(); });
    el('ckTF').addEventListener('click',function(e){ var b=e.target.closest('button'); if(!b)return; this.querySelectorAll('button').forEach(function(x){x.classList.toggle('is-on',x===b);}); CK.tf=TFS.filter(function(t){return t[1]===b.dataset.tf;})[0]; loadChart(); });
    var ckU=el('ckUnit'); if(ckU) ckU.addEventListener('click',function(e){ var b=e.target.closest('button'); if(!b)return; this.querySelectorAll('button').forEach(function(x){x.classList.toggle('is-on',x===b);}); CK.unit=b.dataset.u; renderCandles(); });
    function stopLive(){ if(CK.ws){ try{ CK.ws.close(); }catch(e){} CK.ws=null; } }
    function loadChart(){
      var my=++CK.seq, m=CK.m, tf=CK.tf; stopLive(); CK.data=[]; CK.src=null; CK.meta={}; CK.unavail=null; renderCandles();
      var viaEngine=function(){ if(CK.engineNo || !(F.remote&&F.remote.ready&&F.remote.ready()&&F.remote.api)) return Promise.reject(0);
        return F.remote.api('/market/candles?symbol='+encodeURIComponent(m.k)+'&tf='+tf[1]+'&limit=300').then(function(j){ var c=(j&&(j.candles||j.rows))||[]; CK.meta={stale:!!(j&&j.stale), closed:!!(j&&j.market_closed), source:(j&&j.source)||null, digits:j&&j.digits}; if(!c.length) throw 0; return {src:'engine', rows:c.map(function(x){ return {t:Date.parse(x.t||x.time)||(+x.t*1000), o:+x.o, h:+x.h, l:+x.l, c:+x.c}; })}; })
          .catch(function(e){ if(e&&e.code==='NOT_AVAILABLE'){ CK.unavail=m.k; throw 0; } if(e&&e.status===404&&e.code==='NOT_FOUND') CK.engineNo=true; throw 0; }); };
      var viaBinance=function(){ if(!m.bin) return Promise.reject(0);
        return fetch('https://api.binance.com/api/v3/klines?symbol='+m.bin+'&interval='+tf[1]+'&limit=300').then(function(r){ if(!r.ok) throw 0; return r.json(); }).then(function(a){ return {src:'binance', rows:a.map(function(k){ return {t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4]}; })}; }); };
      viaEngine().catch(viaBinance).then(function(r){ if(my!==CK.seq) return; CK.data=r.rows; CK.src=r.src; renderCandles(); goLive(my); }).catch(function(){ if(my!==CK.seq) return; CK.src='none'; renderCandles(); });
    }
    function goLive(my){
      var m=CK.m, tf=CK.tf;
      if(CK.src==='binance' && window.WebSocket){ try{ var ws=new WebSocket('wss://stream.binance.com:9443/ws/'+m.bin.toLowerCase()+'@kline_'+tf[1]); CK.ws=ws;
        ws.onmessage=function(ev){ if(my!==CK.seq) return; var k; try{ k=JSON.parse(ev.data).k; }catch(e){ return; } if(!k) return; var bar={t:k.t,o:+k.o,h:+k.h,l:+k.l,c:+k.c}, D=CK.data, last=D[D.length-1];
          if(last && last.t===bar.t) D[D.length-1]=bar; else if(!last || bar.t>last.t){ D.push(bar); if(D.length>400) D.shift(); } schedule(); }; }catch(e){} }
      else if(CK.src==='engine'){ var poll=function(){ if(my!==CK.seq) return; var sec=document.querySelector('#appView .app-view[data-view="charts"]'); if(sec && sec.hidden){ return setTimeout(poll,5000); }
          var wait=2000; F.remote.api('/market/candles?symbol='+encodeURIComponent(m.k)+'&tf='+tf[1]+'&limit=3').then(function(j){ if(my!==CK.seq) return; CK.meta={stale:!!(j&&j.stale), closed:!!(j&&j.market_closed), source:(j&&j.source)||CK.meta.source}; ((j&&(j.candles||j.rows))||[]).forEach(function(x){ var bar={t:Date.parse(x.t||x.time)||(+x.t*1000),o:+x.o,h:+x.h,l:+x.l,c:+x.c}, D=CK.data, last=D[D.length-1]; if(last&&last.t===bar.t) D[D.length-1]=bar; else if(!last||bar.t>last.t) D.push(bar); }); schedule(); }).catch(function(e){ if(e&&(e.status===429||e.status===503)) wait=e.status===429?6000:3000; }).then(function(){ setTimeout(poll,wait); }); };
        setTimeout(poll,2000); }
    }
    function schedule(){ if(CK.raf) return; CK.raf=requestAnimationFrame(function(){ CK.raf=0; renderCandles(); }); }
    F.chartPositions=function(){ return ((F.data&&F.data.open)||[]).filter(function(p){ return ofMarket(p.symbol,CK.m); }); };
    function moneyU(v){ var b=(F.metrics&&F.metrics().balance)||0; if(CK.unit==='percent') return b>0?((v>=0?'+':'')+(v/b*100).toFixed(2)+'%'):'—'; return (v>=0?'+':'-')+F.moneyIn(Math.abs(v),2,F.data.account.currency); }
    function renderCandles(){
      var m=CK.m, D=CK.data, svg=el('ckChart'), dp=m.dp, P=F.chartPositions(), empty=el('ckEmpty');
      el('ckSymbol').textContent=trc(m.n);
      var mt=CK.meta||{}, isLive=(CK.src==='binance')||(CK.src==='engine' && !mt.stale && !mt.closed), live=el('ckLive'); if(live) live.hidden=!isLive;
      var stt=el('ckState'); if(stt){ var st=CK.src==='engine'&&mt.stale?trc('Prices delayed'):(CK.src==='engine'&&mt.closed?trc('Market closed'):''); stt.textContent=st; stt.hidden=!st; }
      var fl=P.reduce(function(a,p){ return a+(p.pl||0); },0), pos=el('ckPos');
      if(pos){ pos.hidden=!P.length; pos.innerHTML=P.length?('<b>'+trc('Your open trades')+'</b> '+P.map(function(p){ var up=(p.pl||0)>=0; return '<span class="ck-pt '+(up?'up':'dn')+'">'+trc(String(p.dir||'').toUpperCase()==='SELL'?'Sell':'Buy')+' '+(p.lots!=null?p.lots.toFixed(2):'')+' @ '+(p.open!=null?(+p.open).toFixed(dp):'—')+' <em>'+(p.pl==null?'—':moneyU(p.pl))+'</em></span>'; }).join('')+'<span class="ck-tot '+(fl>=0?'up':'dn')+'">'+trc('Floating')+' <em>'+moneyU(fl)+'</em></span>'):''; }
      if(!D.length){
        svg.innerHTML=''; if(empty){ empty.hidden=false; empty.textContent=CK.src===null?trc('Loading prices…'):(m.soon||CK.unavail===m.k?trc('Boom 1000 prices coming soon'):trc('Live prices for this market come from FTM’s trading terminal and appear here as soon as the price feed is connected.')); }
        el('ckQuote').textContent=P.length&&P[0].current!=null?(trc('Last price')+' '+(+P[0].current).toFixed(dp)):''; el('ckFrom').textContent=''; el('ckTo').textContent=''; return; }
      if(empty) empty.hidden=true;
      var bb=svg.getBoundingClientRect(), W=Math.max(320,Math.round(bb.width)||900), H=Math.max(220,Math.round(bb.height)||380); svg.setAttribute('viewBox','0 0 '+W+' '+H);
      var n=Math.min(D.length, Math.max(40, Math.floor((W-70)/7))), data=D.slice(-n), padR=70, padB=22, plotW=W-padR;
      var hi=-Infinity, lo=Infinity; data.forEach(function(d){ if(d.h>hi)hi=d.h; if(d.l<lo)lo=d.l; }); P.forEach(function(p){ if(p.open!=null){ hi=Math.max(hi,+p.open); lo=Math.min(lo,+p.open); } });
      var pad=(hi-lo)*0.1||1; hi+=pad; lo-=pad; var span=hi-lo;
      var y=function(v){ return 8+(hi-v)/span*(H-16-padB); }, bw=plotW/data.length, body=Math.max(1.2,bw*0.62);
      var g='', steps=6; for(var i=0;i<=steps;i++){ var v=hi-span*i/steps, yy=y(v); g+='<line x1="0" y1="'+yy.toFixed(1)+'" x2="'+plotW+'" y2="'+yy.toFixed(1)+'" stroke="rgba(11,20,64,.06)"/><text x="'+(plotW+8)+'" y="'+(yy+4).toFixed(1)+'" font-size="11" fill="#6B7188" font-family="Inter,sans-serif">'+v.toFixed(dp)+'</text>'; }
      var tl='', every=Math.max(1,Math.round(data.length/6)); data.forEach(function(d,i){ if(i%every) return; var dt=new Date(d.t), lab=CK.tf[2]>=86400?dt.toLocaleDateString((window.FTM_LOCALE||undefined),{day:'numeric',month:'short'}):dt.toLocaleTimeString((window.FTM_LOCALE||undefined),{hour:'2-digit',minute:'2-digit'}); tl+='<text x="'+(i*bw+bw/2).toFixed(1)+'" y="'+(H-6)+'" font-size="10.5" fill="#8a90a6" text-anchor="middle" font-family="Inter,sans-serif">'+lab+'</text>'; });
      var bars=data.map(function(d,i){ var x=i*bw+bw/2, up=d.c>=d.o, col=up?'#16a34a':'#E5323E', yo=y(d.o), yc=y(d.c), top=Math.min(yo,yc), h=Math.max(1,Math.abs(yc-yo));
        return '<line x1="'+x.toFixed(2)+'" y1="'+y(d.h).toFixed(2)+'" x2="'+x.toFixed(2)+'" y2="'+y(d.l).toFixed(2)+'" stroke="'+col+'"/><rect x="'+(x-body/2).toFixed(2)+'" y="'+top.toFixed(2)+'" width="'+body.toFixed(2)+'" height="'+h.toFixed(2)+'" fill="'+col+'" rx="'+(body>4?1:0)+'"/>'; }).join('');
      var last=data[data.length-1], ly=y(last.c), lup=last.c>=last.o, lcol=lup?'#16a34a':'#E5323E';
      var lines=P.filter(function(p){ return p.open!=null; }).map(function(p){ var yy=y(+p.open), up=(p.pl||0)>=0, c=up?'#16a34a':'#E5323E', sell=String(p.dir||'').toUpperCase()==='SELL';
        return '<line x1="0" y1="'+yy.toFixed(1)+'" x2="'+plotW+'" y2="'+yy.toFixed(1)+'" stroke="'+(sell?'#E5323E':'#1F3A93')+'" stroke-width="1.4" stroke-dasharray="6 4"/>'+
          '<rect x="4" y="'+(yy-11).toFixed(1)+'" width="'+(p.pl==null?96:150)+'" height="20" rx="6" fill="#0B1440"/><text x="10" y="'+(yy+3).toFixed(1)+'" font-size="11" font-weight="700" fill="#fff" font-family="Inter,sans-serif">'+(sell?'SELL':'BUY')+' '+(p.lots!=null?p.lots.toFixed(2):'')+'  <tspan fill="'+(up?'#8fe0b4':'#ff9aa2')+'">'+(p.pl==null?'':moneyU(p.pl))+'</tspan></text>'; }).join('');
      svg.innerHTML=g+tl+bars+lines+'<line x1="0" y1="'+ly.toFixed(1)+'" x2="'+plotW+'" y2="'+ly.toFixed(1)+'" stroke="'+lcol+'" stroke-width="1" stroke-dasharray="2 3"/>'+
        '<rect x="'+(plotW+2)+'" y="'+(ly-10).toFixed(1)+'" width="'+(padR-4)+'" height="20" rx="5" fill="'+lcol+'"/><text x="'+(plotW+7)+'" y="'+(ly+4).toFixed(1)+'" font-size="11" font-weight="800" fill="#fff" font-family="Inter,sans-serif">'+last.c.toFixed(dp)+'</text>'+
        (isLive?'<circle class="ck-pulse" cx="'+((data.length-1)*bw+bw/2).toFixed(1)+'" cy="'+ly.toFixed(1)+'" r="3.5" fill="'+lcol+'"/>':'')+
        '<line id="ckX" x1="0" y1="0" x2="0" y2="'+(H-padB)+'" stroke="rgba(11,20,64,.25)" stroke-dasharray="3 3" visibility="hidden"/>';
      var d0=data[0], hv=CK.hover>=0&&data[CK.hover]?data[CK.hover]:last, chg=hv.c-d0.o, chgp=d0.o?chg/d0.o*100:0;
      el('ckQuote').innerHTML='O '+hv.o.toFixed(dp)+'  H '+hv.h.toFixed(dp)+'  L '+hv.l.toFixed(dp)+'  C <b>'+hv.c.toFixed(dp)+'</b>  <span class="'+(chg>=0?'val-up':'val-down')+'">'+(chg>=0?'+':'')+chg.toFixed(dp)+' ('+(chgp>=0?'+':'')+chgp.toFixed(2)+'%)</span>';
      el('ckFrom').textContent=data.length+' '+trc('candles')+' · '+CK.tf[0];
      el('ckTo').textContent=CK.src==='binance'?trc('Live · Binance (BTC/USDT)'):(CK.src==='engine'?trc('FTM master prices (IC Markets, bid)'):'');
      svg._geo={bw:bw,n:data.length,plotW:plotW};
    }
    (function(){ var svg=el('ckChart'); if(!svg) return;
      svg.addEventListener('mousemove',function(e){ var g=svg._geo; if(!g) return; var r=svg.getBoundingClientRect(), vb=svg.viewBox.baseVal, x=(e.clientX-r.left)*(vb.width/r.width); if(x>g.plotW){ return; } var i=Math.max(0,Math.min(g.n-1,Math.floor(x/g.bw))); if(i!==CK.hover){ CK.hover=i; renderCandles(); var cx=el('ckX'); if(cx){ cx.setAttribute('x1',i*g.bw+g.bw/2); cx.setAttribute('x2',i*g.bw+g.bw/2); cx.setAttribute('visibility','visible'); } } });
      svg.addEventListener('mouseleave',function(){ CK.hover=-1; renderCandles(); });
      window.addEventListener('resize',function(){ if(CK.data.length) schedule(); }); })();
    setInterval(function(){ var sec=document.querySelector('#appView .app-view[data-view="charts"]'); if(sec && !sec.hidden && F.chartPositions().length) schedule(); },5000);

    var VIEW_META={
      metrics:  {t:'Account metrics',    s:'Every result from FTM MACHINE here.'},
      calendar: {t:'Trading calendar',   s:'Profit and loss for every day, week and month.'},
      perf:     {t:'Performance',        s:'How every month and every market has performed.'},
      board:    {t:'Leaderboard',        s:'Where you stand among other FTM accounts.'},
      community:{t:'FTM Community',      s:'Meet other people running FTM MACHINE, follow them and talk.'},
      accounts: {t:'Accounts overview',  s:'The accounts you have added to FTM.'},
      sessions: {t:'Trading sessions',   s:'Which session your results come from.'},
      charts:   {t:'Charts',             s:'Price history for the markets FTM MACHINE trades.'},
      kyc:      {t:'Know Your Customer', s:'Five quick questions so FTM can serve you better.'},
      aff:      {t:'FTM affiliate programme', s:'Earn 10% of every subscription payment of the people you bring to FTM.'},
      prop:     {t:'FTM prop',           s:'FTM buys the prop account, FTM MACHINE trades it, and you keep half of the profit.'},
      staff:    {t:'FTM staff',          s:'Tools for the FTM team. Customers never see this page.'},
      earn:     {t:'Subscribe and earn', s:'When our channels start earning, that money comes back to FTM members.'},
      port:     {t:'Portfolio',           s:'Everything you have with FTM, in one place.'},
      cashier:  {t:'Cashier',             s:'Deposit, withdraw or pause trading.'}
    };
    function header(name){
      var m=F.metrics(), A=F.data.accounts||[], on=A.filter(function(a){return a.active;})[0];
      var lead = (F.viewedAccount && F.viewedAccount()) || on || A[0];
      var meta=VIEW_META[name]||VIEW_META.metrics;
      var nd=document.getElementById('noDataBar');
      if(nd) nd.hidden = !(lead && lead!==on && !(F.data.closed||[]).length && !(F.data.open||[]).length);
      var fr=document.getElementById('statsFresh');
      if(fr){ var ts=lead&&(F._cacheAt&&F._cacheAt[lead.accountId]||lead.lastReported);
        fr.hidden=!(F.remote&&F.remote.ready()&&lead&&(ts||F.refreshing));
        if(!fr.hidden){ var tt=window.I18NE&&I18NE.t?I18NE.t:function(x){return x;};
          fr.innerHTML=(F.refreshing?'<span class="rf"></span>':'')+'<span></span>';
          fr.lastChild.textContent=(ts?tt('Last updated {}').replace('{}',new Date(ts).toLocaleString([], {dateStyle:'medium',timeStyle:'short'})):'')+(F.refreshing?(ts?' · ':'')+tt('Refreshing…'):''); } }
      var acctLabel = on ? ('Account '+(name==='metrics'?'metrics ':'')+on.number) : 'No account connected';
      document.getElementById('crumbView').textContent=meta.t;

      document.getElementById('crumbAcct').textContent= lead ? (lead.name+' '+lead.number) : (F._acctsKnown ? window.FTM_T('No account') : '\u2014');
      var ptEl=document.getElementById('pageTitle'), ptNm=(function(){ var n=(F.myName&&F.myName())||(F.session&&F.session.name)||''; n=String(n).trim().split(/\s+/)[0]||''; if(!n&&F.session&&F.session.email) n=String(F.session.email).split('@')[0]; return n?n.charAt(0).toUpperCase()+n.slice(1):''; })();
      if(name==='metrics'){ var ptT=(window.I18NE&&I18NE.t?I18NE.t('Account metrics'):'Account metrics'), ptH=ptNm?ptT+' <span class="pt-name"></span>':ptT+' '+(lead?lead.number:''); if(ptEl._h!==ptH+ptNm){ ptEl._h=ptH+ptNm; ptEl.innerHTML=ptH; var sp=ptEl.querySelector('.pt-name'); if(sp) sp.textContent=ptNm; } ptEl.title=lead?String(lead.name||'')+' '+lead.number:''; } else { ptEl._h=''; ptEl.textContent=meta.t; ptEl.title=''; }
      document.getElementById('pageSub').textContent = (lead && on && lead!==on && name==='metrics') ? 'Viewing statistics of {}. FTM MACHINE keeps trading on {}.'.replace('{}',lead.name+' '+lead.number).replace('{}',on.name+' '+on.number) : ((lead && !on && name==='metrics' && (F.data.accounts||[]).length) ? (/CONNECT|PENDING|PROVISION|STARTING|SYNC/i.test(String(lead.displayStatus||'')+' '+String(lead.statusReason||''))?'Connecting your account. FTM MACHINE starts as soon as it is ready.':'View only. FTM MACHINE is not trading on any of your accounts.') : meta.s);
      var ic=document.getElementById('pageIcon');
      var src=document.querySelector('.app-nav-item[data-view="'+name+'"] svg');
      ic.innerHTML = src ? src.outerHTML : '';
      var hp=document.getElementById('hdrPlan'); hp.textContent=(F.data.plan||F.planLabel||'—'); hp.classList.toggle('plan-on',!!(F.planLabel&&F.planOn)); hp.classList.toggle('plan-free',!!F.planFree); if(!F.planLabel&&F.showPlan&&!F._planAsked){ F._planAsked=1; F.showPlan().then(function(){ F._planAsked=0; }); }
      document.getElementById('hdrBal').textContent=money(m.balance,0);
      var st=document.getElementById('hdrStatus');

      if(lead && lead.displayStatus){
        var s=lead.isMaster?{text:'View only',tone:'good'}:(STATUS_LABEL[lead.displayStatus]||{text:String(lead.statusReason||lead.displayStatus).replace(/_/g,' ').toLowerCase().replace(/^./,function(x){return x.toUpperCase();}),tone:'wait'});
        st.textContent=s.text;
        st.className = s.tone==='good' ? 'ok' : (s.tone==='bad' ? 'val-down' : 'val-wait');
      } else {
        var run = on && (!lead || lead===on);
        st.textContent = run ? 'Running' : 'Not connected';
        st.className = run ? 'ok' : 'val-down';
      }
    }
    F.header=header;

    function forceDraw(name){
      try{
        if(name==='calendar')renderCalendar();
        if(name==='perf')renderPerf();
        if(name==='accounts')renderAccounts();
        if(name==='sessions'){ renderSessions(); renderSessionPerf(); }
        if(name==='charts'){ if(!CK.data.length||CK.src===null||CK.src==='none') loadChart(); else renderCandles(); }
        if(name==='board' && F.renderBoard) F.renderBoard();
        if(name==='community' && F.renderCommunity) F.renderCommunity();
        if(name==='prop' && F.renderProp) F.renderProp();
        if(name==='earn' && F.renderEarn) F.renderEarn();
        if(name==='port' && F.renderPort) F.renderPort();
        drawn[name]=true;
      }catch(e){
        console.error('FTM: '+name+' failed to render, other sections unaffected:', e);
      }
    }
    function draw(name){ fresh(); if(!drawn[name]) forceDraw(name); var i=rq.indexOf(name); if(i>=0) rq.splice(i,1); }
    var drawn={metrics:true};
    function fresh(){
      var em=F.whoseData?F.whoseData():'';
      if(F._drawnFor===em) return;
      F._drawnFor=em;
      try{ if(F.forgetAll) F.forgetAll(); }catch(e){}
      Object.keys(drawn).forEach(function(k){ if(k!=='metrics') drawn[k]=false; });
    }
    F.freshForMember=fresh;

    var rq=[], rqT=null;
    function queueDraw(list){
      (list||[]).forEach(function(n){ if(!drawn[n] && rq.indexOf(n)<0) rq.push(n); });
      if(rqT || !rq.length) return;
      rqT=setTimeout(function step(){ rqT=null; var n=rq.shift(); if(!n) return; forceDraw(n); if(rq.length) rqT=setTimeout(step,16); },0);
    }
    F.redrawAllViews = function(){
      fresh();
      var want=[];
      Object.keys(drawn).forEach(function(name){
        if(name==='metrics') return;
        var v=document.querySelector('.app-view[data-view="'+name+'"]');
        if(v && v.hidden){ drawn[name]=false; return; }
        want.push(name);
      });
      want.forEach(function(n){ var i=rq.indexOf(n); if(i>=0) rq.splice(i,1); forceDraw(n); });
    };

    var VIEW_ORDER=['metrics','accounts','perf','calendar','sessions','board','community','charts'];
    function show(name){
      if(name==='shares'){ if(window.FTM&&FTM.openShares) FTM.openShares(); return; }
      try{ sessionStorage.setItem('ftm_view',name); }catch(e){}
      header(name);

      if(name==='metrics'){
        document.querySelectorAll('.app-view').forEach(function(v){ if(VIEW_ORDER.indexOf(v.dataset.view)===-1) v.hidden=true; });
        var later=[];
        VIEW_ORDER.forEach(function(vname){
          var v=document.querySelector('.app-view[data-view="'+vname+'"]');
          if(!v)return;
          v.parentNode.appendChild(v);
          v.hidden=false;
          if(vname==='metrics'||vname==='accounts') draw(vname); else later.push(vname);
        });
        fresh(); queueDraw(later);
      } else {
        document.querySelectorAll('.app-view').forEach(function(v){ v.hidden = v.dataset.view!==name; });
        draw(name);
      }
      document.querySelectorAll('.app-nav-item').forEach(function(b){ b.classList.toggle('is-on', b.dataset.view===name); });
      if(F.navIntoView) F.navIntoView();
      if(name==='accounts')renderAccounts();
      var app=document.getElementById('appView'); if(app)app.scrollTop=0;
    }
    document.querySelectorAll('.app-nav-item').forEach(function(b){
      b.addEventListener('click',function(){ show(b.dataset.view); });
    });

    setTimeout(function(){ show('metrics'); },0);
    F.showView=function(name){ show(name); if(F._noLive){ setTimeout(F.noLiveScrub,0); setTimeout(F.noLiveScrub,400); } };
    F.navIntoView=function(smooth){ document.querySelectorAll('.app-nav').forEach(function(nav){ if(nav.scrollWidth<=nav.clientWidth+1) return; var on=nav.querySelector('.app-nav-item.is-on'); if(!on||!on.offsetParent) return;
      var nr=nav.getBoundingClientRect(), r=on.getBoundingClientRect(), pad=24; if(r.left>=nr.left+pad && r.right<=nr.right-pad) return;
      var target=nav.scrollLeft+(r.left-nr.left)-(nav.clientWidth-r.width)/2; try{ nav.scrollTo({left:Math.max(0,target),behavior:smooth===false?'auto':'smooth'}); }catch(e){ nav.scrollLeft=Math.max(0,target); } }); };
    window.addEventListener('resize',function(){ if(F.navIntoView) F.navIntoView(false); });

    var stacked=true;
    var origShow=show;
    show=function(name){ stacked=(name==='metrics'); origShow(name); };
    var appEl=document.getElementById('appView'), spyPending=false;
    function updateActiveByScroll(){
      spyPending=false;
      if(!stacked || !appEl)return;
      var threshold=appEl.getBoundingClientRect().top+130;
      var current=VIEW_ORDER[0];
      VIEW_ORDER.forEach(function(vname){
        var v=document.querySelector('.app-view[data-view="'+vname+'"]');
        if(!v || v.hidden)return;
        if(v.getBoundingClientRect().top<=threshold) current=vname;
      });
      document.querySelectorAll('.app-nav-item').forEach(function(b){ b.classList.toggle('is-on', b.dataset.view===current); });
      if(F.navIntoView) setTimeout(function(){ F.navIntoView(); },0);
    }
    if(appEl){
      appEl.addEventListener('scroll',function(){
        if(spyPending)return; spyPending=true;
        requestAnimationFrame(updateActiveByScroll);
      });
    }
    var sessOnScreen=false;
    (function(){ var v=document.querySelector('.app-view[data-view="sessions"]'); if(v && window.IntersectionObserver) new IntersectionObserver(function(es){ sessOnScreen=es[0].isIntersecting; },{root:document.getElementById('appView')}).observe(v); else sessOnScreen=true; })();
    setInterval(function(){
      if(document.hidden) return;
      var app=document.getElementById('appView'); if(!app||app.hidden) return;
      var v=document.querySelector('.app-view[data-view="sessions"]');
      if(v && !v.hidden && sessOnScreen) renderSessions();
    },5000);
  })();

  (function(){
    var F=window.FTM; if(!F||!F.data||!F.data.leaderboard)return;
    var SYM=F.data.account.currency==='USD'?'$':'€';
    function money(n){ var v=F.nfmt(window.FTM_NUMLOCALE||'en-GB').format(Math.abs(Math.round(n)));
      return (n<0?'-':'')+(SYM==='$'?SYM+v:v+SYM); }
    var SIZES=[['All',0],['10K',10000],['25K',25000],['50K',50000],['100K',100000],['200K',200000],['400K',400000]];
    var filter=0;

    function rows(){

      var m=F.metrics();
      return F.data.leaderboard.map(function(e){
        var profit = e.you ? m.netPL : e.profit;
        var size   = e.you ? (F.data.account.deposits-F.data.account.withdrawals) : e.size;
        return {name:e.name, flag:e.flag, country:e.country, you:!!e.you,
                profit:profit, size:size, equity:size+profit,
                gain: size>0 ? profit/size*100 : 0};
      }).filter(function(e){
        if(e.you && F.data.profile && !F.data.profile.visible) return false;
        return !filter || e.size===filter;
      })
        .sort(function(a,b){ return b.profit-a.profit; });
    }

    F.boardEntry=function(name){
      var saved=filter; filter=0;
      var list=rows(); filter=saved;
      for(var i=0;i<list.length;i++){ if(list[i].name===name) return {rank:i+1, total:list.length, entry:list[i]}; }
      return null;
    };
    function openFromBoard(e){
      var t=e.target.closest('[data-lb]'); if(!t)return;
      if(F.openMemberProfile) F.openMemberProfile(t.dataset.lb);
    }
    ['lbPodium','lbTable'].forEach(function(id){
      var host=document.getElementById(id); if(!host)return;
      host.addEventListener('click',openFromBoard);
      host.addEventListener('keydown',function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openFromBoard(e); } });
    });

    function render(){
      var list=rows(), medals=['🥇','🥈','🥉'];
      document.getElementById('lbDate').textContent=new Date().toLocaleDateString((window.FTM_LOCALE||'en-GB'),{day:'2-digit',month:'2-digit',year:'2-digit'});
      document.getElementById('lbPodium').innerHTML=list.slice(0,3).map(function(e,i){
        return '<div class="lb-card lb-click r'+(i+1)+(e.you?' you':'')+'" data-lb="'+e.name.replace(/"/g,'&quot;')+'" tabindex="0">'+
          '<div class="lb-top"><span class="lb-medal">'+medals[i]+'</span>'+
          '<div><div class="lb-name">'+e.name+(e.flag?'<span class="lb-flag">'+e.flag+'</span>':'')+'</div><div class="lb-country">'+e.country+'</div></div>'+
          '<span class="lb-rank">'+(i+1)+'</span></div>'+
          '<div class="lb-stats"><div><span>Equity</span><b>'+money(e.equity)+'</b></div>'+
          '<div class="g"><span>Gain %</span><b>'+e.gain.toFixed(0)+'%</b></div></div>'+
          '<div class="lb-size">Account size <b>'+money(e.size)+'</b></div></div>';
      }).join('');

      document.getElementById('lbTable').innerHTML=
        '<thead><tr><th>#</th><th>Name</th><th>Equity</th><th>Gain %</th><th>Account size</th><th>Country</th></tr></thead><tbody>'+
        list.map(function(e,i){
          return '<tr class="lb-click '+(e.you?'you':'')+'" data-lb="'+e.name.replace(/"/g,'&quot;')+'" tabindex="0"><td>'+(i+1)+'.</td>'+
            '<td><b>'+e.name+'</b>'+(e.you?'<span class="lb-you-tag">YOU</span>':'')+'</td>'+
            '<td>'+money(e.equity)+'</td>'+
            '<td class="'+(e.gain>=0?'pl-up':'pl-down')+'">'+e.gain.toFixed(0)+'%</td>'+
            '<td>'+money(e.size)+'</td><td>'+e.flag+' '+e.country+'</td></tr>';
        }).join('')+'</tbody>';
    }

    var tabs=document.getElementById('lbTabs');
    tabs.innerHTML=SIZES.map(function(t,i){
      return '<button class="'+(i===0?'is-on':'')+'" data-size="'+t[1]+'">'+t[0]+'</button>';
    }).join('');
    tabs.addEventListener('click',function(e){
      var b=e.target.closest('button'); if(!b)return;
      this.querySelectorAll('button').forEach(function(x){x.classList.remove('is-on');});
      b.classList.add('is-on'); filter=+b.dataset.size; render();
    });

    F.renderBoard=render;
    document.querySelectorAll('.app-nav-item[data-view="board"]').forEach(function(b){
      b.addEventListener('click',render);
    });
  })();

  (function(){
    var F=window.FTM; if(!F||!F.data||!F.data.profile)return;
    var P=F.data.profile, M=F.data.members, T=F.data.threads, openThread=T[0]?T[0].id:null;
    function el(id){ return document.getElementById(id); }
    function initials(n){ return String(n||'').replace(/[^A-Za-z ]/g,'').split(' ').filter(Boolean).slice(0,2).map(function(w){return w[0];}).join('').toUpperCase() || String(n||'?').charAt(0).toUpperCase(); }
    function avatarIn(x){ return (x && x.av && x.id) ? '<img src="/api/v1/community?avatar='+encodeURIComponent(x.id)+'&v='+encodeURIComponent(x.av)+'" alt="" decoding="async" data-n="'+esc(initials(x.name))+'">' : esc(initials(x&&x.name)); }
    function setH(node,h){ if(!node||node._h===h) return false; var keep={}; node.querySelectorAll('img[data-n]').forEach(function(i){ (keep[i.getAttribute('src')]=keep[i.getAttribute('src')]||[]).push(i); }); node.innerHTML=h; node._h=h;
      node.querySelectorAll('img[data-n]').forEach(function(i){ var o=keep[i.getAttribute('src')]; if(o&&o.length){ var old=o.shift(); if(old.complete&&old.naturalWidth) i.replaceWith(old); } }); return true; }
    document.addEventListener('error',function(e){ var t=e.target; if(t&&t.tagName==='IMG'&&t.dataset&&t.dataset.n!=null&&t.parentNode&&t.parentNode.classList.contains('avatar')){ var a=t.parentNode; a.classList.remove('has-img'); t.replaceWith(document.createTextNode(t.dataset.n)); } },true);
    function avSpan(x,extra){ return '<span class="avatar'+(x&&x.av?' has-img':'')+(extra?' '+extra:'')+'">'+avatarIn(x)+(x&&x.seen&&Date.now()-Date.parse(x.seen)<300000?'<i class="on-dot"></i>':'')+'</span>'; }
    function seenTxt(x){ if(!x||!x.seen) return ''; var d=Date.now()-Date.parse(x.seen); if(d<300000) return tr2('Online now'); var mn=Math.round(d/60000); if(mn<60) return tr2('Active {} min ago').replace('{}',mn); var hr=Math.round(mn/60); if(hr<48) return tr2('Active {} h ago').replace('{}',hr); return tr2('Active {} days ago').replace('{}',Math.round(hr/24)); }
    function flagTxt(cc){ cc=String(cc||'').toUpperCase(); return /^[A-Z]{2}$/.test(cc)?String.fromCodePoint(0x1F1E6+cc.charCodeAt(0)-65,0x1F1E6+cc.charCodeAt(1)-65):''; }
    function countryName(cc){ try{ return new Intl.DisplayNames([document.documentElement.lang||'en'],{type:'region'}).of(cc); }catch(e){ return cc; } }
    function member(id){ for(var i=0;i<M.length;i++){ if(M[i].id===id)return M[i]; } if(typeof CM!=='undefined'&&CM&&CM.extra&&CM.extra[id]) return CM.extra[id]; for(var j=0;j<T.length;j++){ if(T[j].id===id && T[j].name) return {id:id,name:T[j].name,av:T[j].av||null,seen:T[j].seen||null,flag:'',country:'',bio:'',gain:null,following:false}; } return null; }
    function tr2(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; }
    function LIVE(){ return !!(F.remote&&F.remote.ready&&F.remote.ready()&&F.session); }
    function capi(action, body){ return Promise.resolve(F.auth&&F.auth.getAccessToken?F.auth.getAccessToken():null).then(function(tok){ var ac=window.AbortController?new AbortController():null; if(ac) setTimeout(function(){ ac.abort(); },15000); return fetch('/api/v1/community',{signal:ac?ac.signal:undefined,method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+(tok||'')},body:JSON.stringify(Object.assign({action:action},body||{}))}).then(function(r){ return r.json().catch(function(){return {};}).then(function(j){ if(!r.ok||!j.ok){ var e=new Error((j&&j.error)||'FAILED'); e.code=(j&&j.error)||('HTTP_'+r.status); e.detail=j&&j.detail; throw e; } return j; }); }).catch(function(e){ if(e&&e.name==='AbortError'){ var t=new Error('TIMEOUT'); t.code='TIMEOUT'; throw t; } if(e&&e.code) throw e; var n=new Error('NETWORK'); n.code='NETWORK'; throw n; }); }); }
    var CERR={NICKNAME_INVALID:'Choose a nickname of 3 to 24 letters, digits, _ or -.',NICKNAME_TAKEN:'That name is already taken. Please choose another.',NICKNAME_RESERVED:'Names with FTM, admin or support are reserved. Please choose another.',NO_LINKS:'Selling signals or account management is not allowed in FTM Community.',NO_SELLING:'Selling signals or account management is not allowed in FTM Community.',READ_ONLY:'Messaging is for subscribers. You can browse for now.',PROFILE_FIRST:'Save your community profile first (My profile).',RATE_LIMIT:'You have sent a lot of messages today. Please try again tomorrow.'};
    function cerr(e){ var c=(e&&e.code)||'FAILED'; if(!CERR[c]){ try{ navigator.sendBeacon('/api/v1/client-log', JSON.stringify({ev:'community_error', reason:String(c)+' '+String((e&&e.detail)||'').slice(0,40), live:true, at:new Date().toISOString()})); }catch(x){} } return CERR[c]?tr2(CERR[c]):tr2('Something went wrong. Please try again.')+' ('+c+')'; }
    function flagOf(cc){ cc=String(cc||'').toUpperCase(); return /^[A-Z]{2}$/.test(cc)?String.fromCodePoint(0x1F1E6+cc.charCodeAt(0)-65,0x1F1E6+cc.charCodeAt(1)-65):''; }
    var CM={paid:false,poll:null,last:0,loaded:false};
    function liveLoad(full){
      if(!LIVE()) return Promise.resolve();
      if(CM.ensure) CM.ensure();
      return Promise.all([full||!CM.loaded?capi('me'):null, full||!CM.loaded||Date.now()-CM.last>8000?capi('members'):null, capi('threads')]).then(function(r){
        if(r[0]){ var me=r[0]; CM.paid=!!me.paid; CM.staff=!!me.staff; CM.loaded=true; if(F.notifBadge) F.notifBadge(me.notif_unread||0); var ft=document.querySelector('.ctab[data-tab="feed"]'); if(ft&&!ft.hidden&&F.feedLoad) setTimeout(function(){ F.feedLoad(false); },0); P.handle=me.profile.nickname||''; P.bio=me.profile.bio||''; P.visible=!!me.profile.visible; P.country=me.profile.country||''; P.flag=flagOf(P.country); P.followers=me.followers||0; P.av=me.profile.av||null; CM.mid=me.mid; CM.em=(F.session&&F.session.email)||''; sbAv(); var cs=el('cCountrySel'); if(cs && document.activeElement!==cs) cs.value=P.country||''; P.blocked=(me.blocked||[]).map(function(b){return b.mid;}); CM.blockedNames={}; (me.blocked||[]).forEach(function(b){ CM.blockedNames[b.mid]=b.nickname; });
          if(document.activeElement!==el('cName')) el('cName').value=P.handle; if(document.activeElement!==el('cBio')) el('cBio').value=P.bio;
          ['cRisk','cLink','cReach'].forEach(function(k){ var f=el(k), v=me.profile[k==='cRisk'?'risk':k==='cLink'?'link':'reach']||''; if(f&&document.activeElement!==f) f.value=v; });
          syncToggle(); }
        if(r[1]){ CM.last=Date.now(); M.length=0; r[1].members.forEach(function(x){ M.push({id:x.mid,lb:x.lb||null,name:x.nickname,country:x.country||'',flag:flagOf(x.country),bio:x.bio||'',gain:null,following:!!x.following,followers:x.followers||0,followingCount:x.following_count||0,followsYou:!!x.follows_you,av:x.av||null,sub:!!x.sub,seen:x.seen||null,since:x.since||null,posts:x.posts||0}); }); }
        var keep={}; T.forEach(function(t){ keep[t.id]=t; }); T.length=0; r[2].threads.forEach(function(t){ var o=keep[t.mid]||{id:t.mid,msgs:[]}; o.name=t.nickname; o.av=t.av||null; o.seen=t.seen||null; o.last=t.last; o.unread=t.unread; o.pending=false; T.push(o); });
        Object.keys(keep).forEach(function(k){ if(!T.some(function(t){return t.id===k;}) && keep[k].pending) T.unshift(keep[k]); });
        if(openThread && !T.some(function(t){return t.id===openThread;})) openThread=T[0]?T[0].id:null; if(!openThread && T[0]) openThread=T[0].id;
        renderOverview(); renderMembers(); renderBlocked(); renderChat();
        var ub=document.querySelector('#cTabs [data-tab="messages"]'); if(ub) ub.classList.toggle('has-unread', T.some(function(t){return t.unread;}));
        var mv=document.querySelector('#cTabs [data-tab="messages"].is-on'); if(mv && openThread) return loadThread(openThread);
      }).catch(function(e){ console.warn('community:', e&&e.code); });
    }
    function loadThread(mid){ if(!LIVE()||!mid) return Promise.resolve(); return capi('messages',{mid:mid}).then(function(j){ var th=T.filter(function(t){return t.id===mid;})[0]; if(!th){ th={id:mid,msgs:[],name:j.nickname}; T.unshift(th); } var sig=JSON.stringify([j.messages,j.seen_at,!!j.typing]); var pend=(th.msgs||[]).filter(function(m){ return m.sending||m.failed; }); th.msgs=j.messages.concat(pend); if(pend.length) sig+='#'+pend.length; var rx=CM.rx||{}; th.msgs.forEach(function(m){ var k=mid+'|'+m.t; if(k in rx){ m.reactions=m.reactions||{}; if(rx[k]) m.reactions.me=rx[k]; else delete m.reactions.me; sig+='~'+k+rx[k]; } }); th.unread=false; th.name=j.nickname; th.av=j.av||th.av; th.seen=j.online||th.seen; th.seenAt=j.seen_at||null; th.typing=!!j.typing; if(openThread===mid && (sig!==th.sig || !el('cChatLog').children.length)){ th.sig=sig; renderChat(); } }).catch(function(){}); }
    (function(){ var sec=document.querySelector('#appView .app-view[data-view="community"]'); if(!sec) return;
      var shown=function(){ return !sec.hidden && sec.offsetParent!==null; }; CM.ensure=function(){ if(!CM.poll && shown() && LIVE()) CM.poll=setInterval(tick,4000); };
      var tick=function(){ if(!shown()){ clearInterval(CM.poll); CM.poll=null; return; } if(document.hidden) return; liveLoad(false); };
      new MutationObserver(function(){ if(!sec.hidden && LIVE()){ liveLoad(true); if(!CM.poll) CM.poll=setInterval(tick,4000); } else if(sec.hidden && CM.poll){ clearInterval(CM.poll); CM.poll=null; } }).observe(sec,{attributes:true,attributeFilter:['hidden']});
      document.addEventListener('visibilitychange',function(){ if(!document.hidden && !sec.hidden && LIVE()){ liveLoad(false); if(!CM.poll) CM.poll=setInterval(tick,4000); } });
      F.communityLoad=liveLoad; F._cmState=function(){ return {poll:!!CM.poll, loaded:CM.loaded}; }; })();
    function esc(x){ return String(x==null?'':x).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }

    function renderOverview(){
      var m=F.metrics();
      setH(el('cAvatar'),avatarIn({id:CM.mid,av:P.av,name:P.handle||'?'})); el('cAvatar').classList.toggle('has-img',!!P.av); var pv=el('cAvPrev'); if(pv){ setH(pv,avatarIn({id:CM.mid,av:P.av,name:P.handle||'?'})); pv.classList.toggle('has-img',!!P.av); }
      el('cHandle').textContent=P.handle||tr2('Choose your name in My profile');
      el('cCountry').textContent=P.country?countryName(P.country):''; if(P.handle&&P.flag) el('cHandle').insertAdjacentHTML('beforeend','<span class="lb-flag">'+P.flag+'</span>');
      var pill=el('cVisPill');
      pill.textContent=P.visible?'Visible to members':'Hidden';
      pill.className='vis-pill '+(P.visible?'on':'off');

      var first=F.data.closed.length?F.data.closed[0].closeTime:Date.now();
      el('cMonths').textContent=Math.max(1,Math.round((Date.now()-first)/(30*864e5)));
      el('cTrades').textContent=m.count;
      el('cFollowers').textContent=P.visible?P.followers:0;
      el('cFollowing').textContent=M.filter(function(x){return x.following;}).length;

      var fol=M.filter(function(x){return x.following;});
      setH(el('cFeed'), fol.length ? fol.map(function(x){
        return '<div class="feed-row"><span data-peek="'+x.id+'">'+avSpan(x)+'</span>'+
          '<div><b data-peek="'+x.id+'">'+esc(x.name)+(x.flag?'<span class="lb-flag">'+x.flag+'</span>':'')+'</b><div class="lb-country">'+(x.country?esc(countryName(x.country)):'')+'</div></div>'+
          '<span class="g val-up">'+(x.gain==null?'':(x.gain>=0?'+':'')+x.gain.toFixed(2)+'%')+'</span></div>';
      }).join('') : '<div class="feed-empty"><b>Follow people to build your feed.</b>Members you follow will appear here once you start exploring the community.</div>');
    }

    function blocked(id){ return P.blocked.indexOf(id)!==-1; }
    var LBG={at:0,map:null,busy:false};
    function memGain(x){ if(LIVE() && (!LBG.at || Date.now()-LBG.at>300000) && !LBG.busy && F.remote && F.remote.api){ LBG.busy=true;
        F.remote.api('/leaderboard?board=SINCE_CONNECT').then(function(j){ var R=(j&&(j.entries||j.rows||j.leaderboard))||[], m={}; R.forEach(function(e){ var v=parseFloat(e.return_pct); if(e&&e.nickname&&isFinite(v)) m[String(e.nickname).toLowerCase()]=v; }); LBG.map=m; LBG.at=Date.now(); LBG.busy=false; renderMembers(); }).catch(function(){ LBG.at=Date.now(); LBG.busy=false; }); }
      if(LBG.map){ var k=String(x.lb||'').toLowerCase(), v=k?LBG.map[k]:undefined; if(typeof v!=='number') v=LBG.map[String(x.name||'').toLowerCase()]; if(typeof v==='number'&&isFinite(v)) return v; }
      var gg=x.gain==null||x.gain===''?NaN:+x.gain; return isFinite(gg)?gg:null; }
    function renderMembers(){
      var q=String((el('cSearch')||{}).value||'').trim().toLowerCase(); var list=M.filter(function(x){ return !blocked(x.id) && (!q || String(x.name).toLowerCase().indexOf(q)!==-1); });
      setH(el('cMembers'), list.length ? list.map(function(x){
        return '<div class="mem"><button class="kebab" data-menu="'+x.id+'" aria-label="More options for '+esc(x.name)+'">\u22EF</button>'+
          '<div class="top"><span data-peek="'+x.id+'">'+avSpan(x)+'</span>'+
          '<div><b data-peek="'+x.id+'">'+esc(x.name)+(x.flag?'<span class="lb-flag">'+x.flag+'</span>':'')+(x.sub?' <i class="sub-badge" title="'+esc(tr2('FTM subscriber'))+'"></i>':'')+'</b><div class="lb-country">'+(x.country?'<span>'+esc(countryName(x.country))+'</span>':'')+(x.followsYou?'<span class="fy">'+esc(tr2('Follows you'))+'</span>':'')+'</div><div class="mem-seen'+(x.seen&&Date.now()-Date.parse(x.seen)<300000?' on':'')+'">'+esc(seenTxt(x))+'</div></div></div>'+
          '<div class="mem-counts"><span class="mc"><b>'+(x.followers||0)+'</b><small>'+esc(tr2('followers'))+'</small></span><span class="mc"><b>'+(x.followingCount||0)+'</b><small>'+esc(tr2('following'))+'</small></span>'+(function(){ var g=memGain(x); return g==null?'':'<span class="mc mc-g '+(g>=0?'up':'dn')+'"><b>'+(g>0?'+':'')+g.toFixed(2)+'%</b><small>'+esc(tr2('Profit'))+'</small></span>'; })()+'</div>'+
          '<p class="bio">'+esc(x.bio||'')+'</p>'+
          '<div class="foot">'+
          '<button class="msg-btn" data-msg="'+x.id+'">Message</button>'+
          '<button class="follow'+(x.following?' on':'')+'" data-follow="'+x.id+'">'+(x.following?'Following':'Follow')+'</button></div></div>';
      }).join('') : (LIVE()&&!P.blocked.length ? '<div class="feed-empty"><b>'+tr2('No other members are visible yet.')+'</b>'+tr2('Members appear here as soon as they switch on Show me in the community.')+'</div>' : '<div class="feed-empty"><b>Nobody to show.</b>You have blocked every member in this list.</div>'));
    }

    var repTarget=null;
    function openReport(id){
      repTarget=id; var x=member(id);
      el('repWho').textContent=window.FTM_T('You are reporting {}. They will not be told who reported them.',x.name);
      el('repDone').hidden=true; el('repDetail').value=''; el('repBlock').checked=true;
      el('repModal').hidden=false;
    }
    function closeReport(){ el('repModal').hidden=true; }
    el('repClose').addEventListener('click',closeReport);
    el('repModal').addEventListener('click',function(e){ if(e.target===this)closeReport(); });
    document.addEventListener('keydown',function(e){ if(e.key==='Escape')closeReport(); });
    el('repSend').addEventListener('click',function(){
      if(!repTarget)return;
      if(LIVE()) capi('report',{mid:repTarget,reason:el('repDetail').value,post:CM.repPost||undefined}).catch(function(){}); CM.repPost=null;
      if(el('repBlock').checked) doBlock(repTarget,true);
      el('repDone').hidden=false;
      setTimeout(function(){ closeReport(); renderMembers(); renderChat(); renderBlocked(); },1400);
    });
    function doBlock(id,quiet){
      var x=member(id); if(!x)return;
      if(!quiet && !confirm('Block '+x.name+'? They will not be able to message you or see your profile, and you will not see them in Discover.')) return;
      if(!blocked(id)) P.blocked.push(id);
      x.following=false; if(LIVE()){ CM.blockedNames=CM.blockedNames||{}; CM.blockedNames[id]=x.name; capi('block',{mid:id}).then(function(){ liveLoad(true); }).catch(function(){}); }
      T=F.data.threads=F.data.threads.filter(function(t){ return t.id!==id; });
      if(openThread===id) openThread=T[0]?T[0].id:null;
      renderMembers(); renderChat(); renderOverview(); renderBlocked();
    }
    function renderBlocked(){
      var list=P.blocked.map(function(id){ return member(id) || (CM.blockedNames&&CM.blockedNames[id]?{id:id,name:CM.blockedNames[id]}:null); }).filter(Boolean);
      setH(el('cBlocked'), list.length ? list.map(function(x){
        return '<div class="blocked-row">'+avSpan(x)+
          '<b>'+x.name+'</b><button data-unblock="'+x.id+'">Unblock</button></div>';
      }).join('') : '<p class="blocked-empty">You have not blocked anyone.</p>');
    }
    el('cBlocked').addEventListener('click',function(e){
      var b=e.target.closest('[data-unblock]'); if(!b)return;
      P.blocked=P.blocked.filter(function(id){ return id!==b.dataset.unblock; });
      if(LIVE()) capi('unblock',{mid:b.dataset.unblock}).then(function(){ liveLoad(true); }).catch(function(){});
      renderBlocked(); renderMembers();
    });
    document.addEventListener('click',function(e){
      if(!e.target.closest('.mem-menu') && !e.target.closest('[data-menu]')){
        var m=document.querySelector('.mem-menu'); if(m)m.remove();
      }
    });
    el('cMembers').addEventListener('click',function(e){
      var pk=e.target.closest('[data-peek]'); if(pk){ openPeek(pk.dataset.peek); return; }
      var f=e.target.closest('[data-follow]'), g=e.target.closest('[data-msg]'), k=e.target.closest('[data-menu]');
      if(k){
        var was=document.querySelector('.mem-menu');
        if(was)was.remove();
        if(was && was.dataset.for===k.dataset.menu)return;
        var menu=document.createElement('div');
        menu.className='mem-menu'; menu.dataset.for=k.dataset.menu;
        menu.innerHTML='<button data-report="'+k.dataset.menu+'">Report</button>'+
                       '<button class="danger" data-block="'+k.dataset.menu+'">Block</button>';
        k.parentElement.appendChild(menu);
        return;
      }
      var r=e.target.closest('[data-report]'), b=e.target.closest('[data-block]');
      if(r){ document.querySelector('.mem-menu').remove(); openReport(r.dataset.report); return; }
      if(b){ document.querySelector('.mem-menu').remove(); doBlock(b.dataset.block); return; }
      if(f){ var x=member(f.dataset.follow); x.following=!x.following; renderMembers(); renderOverview(); if(LIVE()) capi(x.following?'follow':'unfollow',{mid:x.id}).then(function(){ liveLoad(true); }).catch(function(){}); }
      if(g){ openThread=g.dataset.msg; var gm=member(openThread);
        if(!T.some(function(t){return t.id===openThread;})) T.unshift({id:openThread,msgs:[],name:gm&&gm.name,pending:true});
        showTab('messages'); renderChat(); loadThread(openThread); }
    });

    var REACT=['❤️','👍','😂','😮','😢','🙏','🔥','🎉'];
    var ICO={reply:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5A5.5 5.5 0 0120 14.5v0A5.5 5.5 0 0114.5 20H11"/></svg>',del:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>'};
    var LNG=function(){ return document.documentElement.lang||undefined; };
    function hm(t){ try{ return t?new Date(t).toLocaleTimeString(LNG(),{hour:'2-digit',minute:'2-digit'}):''; }catch(e){ return ''; } }
    function dayKey(t){ var d=new Date(t||Date.now()); return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate(); }
    function dayLbl(t){ var d=new Date(t||Date.now()), n=new Date(), k=Math.round((new Date(n.getFullYear(),n.getMonth(),n.getDate())-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5);
      if(k===0) return tr2('Today'); if(k===1) return tr2('Yesterday');
      try{ return d.toLocaleDateString(LNG(), k<7?{weekday:'long'}:{day:'numeric',month:'long',year:d.getFullYear()!==n.getFullYear()?'numeric':undefined}); }catch(e){ return d.toDateString(); } }
    var EMO_RE=null; try{ EMO_RE=[new RegExp('^(?:\\p{Extended_Pictographic}|\\p{Emoji_Modifier}|\\p{Regional_Indicator}|\\u200D|\\uFE0F|\\u20E3)+$','u'), new RegExp('\\p{Extended_Pictographic}|\\p{Regional_Indicator}{2}','gu')]; }catch(e){}
    function jumbo(s){ var t=String(s||'').replace(/\s/g,''); if(!EMO_RE||!t||t.length>28||!EMO_RE[0].test(t)) return false; var m=t.match(EMO_RE[1]); return !!m && m.length<=3; }
    function chatName(from,x){ return from==='me'?tr2('You'):(x?x.name:''); }
    function renderChat(){
      setH(el('cThreads'),T.map(function(t){
        var x=member(t.id); if(!x)return '';
        var last=t.msgs[t.msgs.length-1], lt=last?(last.removed?tr2('Message removed'):last.text):(t.last===''?tr2('Message removed'):(t.last||tr2('No messages yet')));
        return '<div class="chat-item'+(t.id===openThread?' on':'')+'" data-t="'+t.id+'">'+
          avSpan(x)+'<div><b>'+esc(x.name)+(t.unread?' <i class="c-unread"></i>':'')+'</b>'+
          '<small>'+esc(lt)+'</small></div></div>';
      }).join(''));
      var th=T.filter(function(t){return t.id===openThread;})[0], x=th?member(th.id):null;
      setH(el('cChatHead'), x
        ? ('<button type="button" class="ch-who" data-peek="'+x.id+'" aria-label="'+esc(tr2('View profile'))+'">'+avSpan(x,'sm')+'<span class="ch-n"><b>'+esc(x.name)+(x.flag?'<span class="lb-flag">'+x.flag+'</span>':'')+(x.sub?' <i class="sub-badge"></i>':'')+'</b>'+(th.typing?'<small class="ty">'+esc(tr2('typing…'))+'</small>':'<small>'+esc(seenTxt(x))+'</small>')+'</span></button><span class="acts"><button data-creport="'+x.id+'">Report</button><button data-cblock="'+x.id+'">Block</button></span>')
        : 'Pick a conversation');
      var log=el('cChatLog'), atEnd=log.scrollHeight-log.scrollTop-log.clientHeight<90, n0=log.querySelectorAll('.msg-row').length;
      var day='', out=[];
      if(th&&x) th.msgs.forEach(function(m,i){
        var me=m.from==='me', nx=th.msgs[i+1], pv=th.msgs[i-1];
        var dk=dayKey(m.t); if(dk!==day){ day=dk; out.push('<div class="day-sep">'+esc(dayLbl(m.t))+'</div>'); }
        var lastMine=(me && !th.msgs.slice(i+1).some(function(z){return z.from==='me';}));
        var endRun=!nx||nx.from!==m.from||dayKey(nx.t)!==dk, gap=pv&&pv.from!==m.from;
        var R=m.reactions||{}, rv=[R.me,R.them].filter(Boolean), rh='';
        if(rv.length) rh='<div class="bub-r" data-react="'+esc(R.me||rv[0])+'" title="'+esc(tr2('React'))+'">'+(rv.length===2&&rv[0]===rv[1]?rv[0]+'<small>2</small>':rv.join(''))+'</div>';
        var body = m.removed ? esc(tr2('This message was removed.')) :
          (m.reply?'<span class="bub-q"><b>'+esc(chatName(m.reply.from,x))+'</b>'+esc(m.reply.text)+'</span>':'')+window.ftmLinkify(esc(m.text));
        var cls='bub '+(me?'me':'them')+(m.removed?' removed':(jumbo(m.text)&&!m.reply?' jumbo':''))+(m.sending?' sending':'')+(m.failed?' failed':'');
        var acts = m.removed||!m.t ? '' : '<div class="bub-acts">'+REACT.map(function(e){ return '<button type="button" data-react="'+e+'"'+(R.me===e?' class="on"':'')+' aria-label="'+esc(tr2('React'))+' '+e+'">'+e+'</button>'; }).join('')+'<i class="sep"></i><button type="button" data-reply aria-label="'+esc(tr2('Reply'))+'" title="'+esc(tr2('Reply'))+'">'+ICO.reply+'</button>'+(me?'<button type="button" data-unsend aria-label="'+esc(tr2('Remove'))+'" title="'+esc(tr2('Remove'))+'">'+ICO.del+'</button>':'')+'</div>';
        out.push('<div class="msg-row '+(me?'me':'them')+(gap?' gap':'')+(CM.actT&&CM.actT===m.t?' open':'')+'" data-mt="'+esc(m.t||'')+'">'+
          (me?'':(endRun?'<span data-peek="'+x.id+'">'+avSpan(x,'xs')+'</span>':'<span class="av-slot"></span>'))+
          '<div class="msg-col"><div class="'+cls+'">'+body+'<span class="bub-t">'+(m.sending?'<i class="bub-clock" aria-label="'+esc(tr2('Sending…'))+'"></i>':esc(hm(m.t||(m.lt?new Date(m.lt).toISOString():''))))+'</span></div>'+rh+(m.failed?'<button type="button" class="bub-retry" data-retry="'+esc(String(m.lt))+'">'+esc(tr2('Not sent. Tap to try again.'))+'</button>':'')+
          (lastMine&&th.seenAt&&m.t&&th.seenAt>=m.t?'<div class="bub-seen">'+esc(tr2('Seen'))+'</div>':'')+'</div>'+acts+'</div>');
      });
      if(th&&x&&th.typing) out.push('<div class="msg-row them gap"><span data-peek="'+x.id+'">'+avSpan(x,'xs')+'</span><div class="msg-col"><div class="bub them typing" aria-label="'+esc(tr2('typing…'))+'"><i></i><i></i><i></i></div></div></div>');
      if(!setH(log,out.join(''))) return;
      if(atEnd || log.querySelectorAll('.msg-row').length!==n0) log.scrollTop=log.scrollHeight;
    }
    el('cChatHead').addEventListener('click',function(e){
      var pk=e.target.closest('[data-peek]'); if(pk){ openPeek(pk.dataset.peek); return; }
      var r=e.target.closest('[data-creport]'), b=e.target.closest('[data-cblock]');
      if(r)openReport(r.dataset.creport);
      if(b)doBlock(b.dataset.cblock);
    });
    el('cThreads').addEventListener('click',function(e){
      var i=e.target.closest('[data-t]'); if(!i)return;
      openThread=i.dataset.t; CM.reply=null; CM.actT=null; showReply(); renderChat(); loadThread(openThread);
    });
    function curThread(){ return T.filter(function(t){return t.id===openThread;})[0]; }
    function msgByT(t){ var th=curThread(); return th?th.msgs.filter(function(m){return m.t===t;})[0]:null; }
    function react(t,e){ var th=curThread(), m=msgByT(t); if(!th||!m||m.removed) return; m.reactions=m.reactions||{}; if(m.reactions.me===e) delete m.reactions.me; else m.reactions.me=e; CM.actT=null; renderChat();
      var want=m.reactions.me||''; CM.rx=CM.rx||{}; CM.rx[th.id+'|'+t]=want;
      if(LIVE()) capi('react',{mid:th.id,t:t,e:want,set:1}).then(function(j){ if(CM.rx[th.id+'|'+t]===want) delete CM.rx[th.id+'|'+t]; var mm=msgByT(t); if(j.message&&mm){ mm.reactions=j.message.reactions; th.sig=null; renderChat(); } }).catch(function(er){ var ce=el('cChatErr'); if(ce){ ce.textContent=cerr(er); ce.hidden=false; } delete CM.rx[th.id+'|'+t]; loadThread(th.id); }); }
    function showReply(){ var bar=el('cReplyBar'), r=CM.reply; if(!bar) return; bar.hidden=!r; if(r){ el('cReplyWho').textContent=chatName(r.from,member(openThread)); el('cReplyTxt').textContent=r.text; } }
    el('cReplyX').addEventListener('click',function(){ CM.reply=null; showReply(); });
    el('cChatLog').addEventListener('click',function(e){
      var pk=e.target.closest('[data-peek]'); if(pk){ openPeek(pk.dataset.peek); return; }
      var row=e.target.closest('.msg-row'); if(!row) return; var t=row.dataset.mt;
      var rb=e.target.closest('[data-react]'); if(rb){ react(t,rb.dataset.react); return; }
      if(e.target.closest('[data-reply]')){ var m=msgByT(t); if(m){ CM.reply={t:t,from:m.from,text:m.text}; CM.actT=null; showReply(); renderChat(); el('cChatInput').focus(); } return; }
      if(e.target.closest('[data-unsend]')){ var th=curThread(); if(!th||!confirm(tr2('Remove this message for everyone?'))) return; CM.actT=null;
        if(LIVE()) capi('unsend',{mid:th.id,t:t}).then(function(){ loadThread(th.id); }).catch(function(er){ var ce=el('cChatErr'); if(ce){ ce.textContent=cerr(er); ce.hidden=false; } });
        else { var mm=msgByT(t); if(mm){ mm.removed=true; mm.text=''; delete mm.reactions; } renderChat(); } return; }
      if(e.target.closest('.bub')&&!e.target.closest('.bub.removed')&&t){ if(window.getSelection&&String(window.getSelection())) return; CM.actT=CM.actT===t?null:t; Array.prototype.forEach.call(el('cChatLog').querySelectorAll('.msg-row.open'),function(r){ if(r!==row) r.classList.remove('open'); }); row.classList.toggle('open',CM.actT===t); }
    });
    el('cChatLog').addEventListener('dblclick',function(e){ var b=e.target.closest('.bub'), row=e.target.closest('.msg-row'); if(b&&row&&row.dataset.mt&&!b.classList.contains('removed')){ e.preventDefault(); if(window.getSelection) try{ window.getSelection().removeAllRanges(); }catch(x){} react(row.dataset.mt,REACT[0]); } });
    document.addEventListener('click',function(e){ if(CM.actT && !e.target.closest('#cChatLog')){ CM.actT=null; Array.prototype.forEach.call(document.querySelectorAll('#cChatLog .msg-row.open'),function(r){ r.classList.remove('open'); }); } });

    var EMO_SETS=[['Recent',null],['Smileys','😀 😃 😄 😁 😆 😅 😂 🤣 😊 🙂 😉 😍 🥰 😘 😎 🤩 🥳 😇 🤗 🤔 🤫 😌 😴 😮 😲 🥹 😢 😭 😤 😡 🙄 😬 🤯 🥲 😏 😋 🤑 😱 🫡 🤐 😷'],['Gestures','👍 👎 👏 🙌 🙏 🤝 💪 👋 ✌️ 🤞 👌 🫶 ❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💯 ✨ 🔥 ⭐ 🌟 🎉 🎊 🎁 🏆 🥇 ✅ ☕ 🍀 🌍 🌅 🌱'],['Money & markets','💰 💵 💶 💷 💴 💸 🪙 💎 🏦 💳 📈 📉 📊 💹 🚀 🌙 🐂 🐻 ⏰ ⏳ 🎯 🧠 🔔 📅 🛡️ ⚖️ 🏠 🚗 ✈️ 🎓 👨‍👩‍👧 🧘 🏖️ 🥂 🍾 🧾']];
    var STICKERS='🚀 📈 💰 🏆 🎉 🔥 💎 🙌 🥂 🤑 💯 👏 🙏 ❤️ 😂 🤩 🥳 😎 🐂 🌟 ✅ 💪 🫡 🎯';
    function bigEmo(t){ try{ var x=String(t||'').trim(); if(!x||x.length>16) return false; return /^(?:\p{Extended_Pictographic}|\p{Emoji_Component}|\u200d|\ufe0f|\s)+$/u.test(x)&&Array.from(x.replace(/[\s\ufe0f\u200d]/g,'')).length<=3; }catch(e){ return false; } }
    function emoPicker(btn,pop,inp,after){ if(!btn||!pop||!inp) return function(){};
      var SETS=EMO_SETS;
      var cur=1, recent=function(){ try{ return JSON.parse(localStorage.getItem('ftm_emo_recent')||'[]').slice(0,24); }catch(e){ return []; } };
      if(recent().length) cur=0;
      function draw(){ var list=cur===0?recent():SETS[cur][1].split(' ');
        pop.innerHTML='<div class="emo-tabs" role="tablist">'+SETS.map(function(x,i){ return '<button type="button" role="tab" data-et="'+i+'" class="'+(i===cur?'on':'')+'">'+esc(tr2(x[0]))+'</button>'; }).join('')+'</div><div class="emo-grid">'+(list.length?list.map(function(e){ return '<button type="button" data-emo="'+esc(e)+'">'+e+'</button>'; }).join(''):'')+'</div>'; }
      function open(on){ pop.hidden=!on; btn.setAttribute('aria-expanded',on?'true':'false'); if(on) draw(); }
      btn.addEventListener('click',function(e){ e.stopPropagation(); open(pop.hidden); });
      pop.addEventListener('click',function(e){ e.stopPropagation(); var tb=e.target.closest('[data-et]'); if(tb){ cur=+tb.dataset.et; draw(); return; }
        var eb=e.target.closest('[data-emo]'); if(!eb) return; var em=eb.dataset.emo, a=inp.selectionStart==null?inp.value.length:inp.selectionStart, z=inp.selectionEnd==null?a:inp.selectionEnd;
        inp.value=inp.value.slice(0,a)+em+inp.value.slice(z); var pos=a+em.length; try{ inp.setSelectionRange(pos,pos); }catch(x){}
        try{ var r=recent().filter(function(q){return q!==em;}); r.unshift(em); localStorage.setItem('ftm_emo_recent',JSON.stringify(r.slice(0,24))); }catch(x){}
        if(!(window.matchMedia&&matchMedia('(pointer:coarse)').matches)) inp.focus(); inp.dispatchEvent(new Event('input',{bubbles:true})); if(after) after(); });
      document.addEventListener('click',function(e){ if(!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) open(false); });
      document.addEventListener('keydown',function(e){ if(e.key==='Escape'){ open(false); closePeek(); } });
      return function(){ open(false); };
    }
    var emoClose1=emoPicker(el('cEmoBtn'),el('cEmoPop'),el('cChatInput'),function(){ typing(); }), emoClose2=emoPicker(el('fdEmo'),el('fdEmoPop'),el('fdText'));
    CM.emoClose=function(){ emoClose1(); emoClose2(); };
    function typing(){ if(!LIVE()||!openThread||!el('cChatInput').value) return; var n=Date.now(); if(n-(CM.tyAt||0)<3500) return; CM.tyAt=n; capi('typing',{mid:openThread}).catch(function(){}); }
    el('cChatInput').addEventListener('input',typing);


    var FD={scope:'all',posts:[],more:false,open:{},full:{},img:null,busy:false,staff:false};
    var FTMAV='<span class="avatar ftm-av"><svg viewBox="0 0 24 24" fill="none" stroke="#D4AF37" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17l5-5 4 3 7-8"/></svg></span>';
    function ago(t){ var d=(Date.now()-Date.parse(t))/1000; if(!(d>=0)) d=0; if(d<60) return tr2('Just now'); if(d<3600) return tr2('{} min').replace('{}',Math.floor(d/60)); if(d<86400) return tr2('{} h').replace('{}',Math.floor(d/3600)); if(d<604800) return tr2('{} d').replace('{}',Math.floor(d/86400));
      try{ return new Date(t).toLocaleDateString(document.documentElement.lang||undefined,{day:'numeric',month:'short'}); }catch(e){ return ''; } }
    function auAv(a,cls){ if(a&&a.ftm) return FTMAV; var x={id:a.mid,name:a.nickname,av:a.av}; return '<span data-peek="'+esc(a.mid)+'">'+avSpan(x,cls)+'</span>'; }
    function auName(a){ return a&&a.ftm?'<b>FTM</b><i class="ftm-tick" title="'+esc(tr2('Official'))+'"></i>':'<b data-peek="'+esc(a.mid)+'">'+esc(a.nickname)+'</b>'+(a.country?'<span class="lb-flag">'+flagTxt(a.country)+'</span>':'')+(a.sub?' <i class="sub-badge"></i>':''); }
    var HEART='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7.5-4.6-9.3-9.2C1.4 7.4 3.6 4 7 4c2 0 3.6 1.2 5 3 1.4-1.8 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8C19.5 15.4 12 20 12 20z"/></svg>';
    var BUBBLE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.6A8 8 0 1 1 21 12z"/></svg>';

    var SHARE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 3v12M7 8l5-5 5 5"/></svg>', SAVE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
    function tagify(t){ return window.ftmLinkify(esc(t)).replace(/(^|[\s(])#([\p{L}\p{N}_]{2,30})/gu,function(m,a,tg){ return a+'<span class="fd-tag" data-tag="'+tg.toLowerCase()+'">#'+tg+'</span>'; }); }
    function vidHTML(p){ var v=p.video; if(!v||!/^\/social\/posts\/[\w\/.-]+\.mp4(\?v=\d+)?$/.test(v.src||'')) return ''; return '<div class="fd-vid"><video src="'+esc(v.src)+'"'+(v.poster&&/^\/social\/posts\/[\w\/.-]+\.(jpg|png)(\?v=\d+)?$/.test(v.poster)?' poster="'+esc(v.poster)+'"':'')+' controls playsinline preload="none"></video><button type="button" class="fd-dl" data-dl="'+esc(v.src)+'" data-dlname="'+esc('FTM-video.mp4')+'" aria-label="'+esc(tr2('Save to your phone'))+'" title="'+esc(tr2('Save to your phone'))+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>'; }
    function galHTML(p){ var L=p.imgs&&p.imgs.length?p.imgs:(p.img?[p.img]:[]); if(!L.length) return ''; return '<div class="fd-gal n'+Math.min(4,L.length)+'" data-dbl>'+L.slice(0,4).map(function(u,i){ return '<button type="button" class="fd-gi" data-ix="'+i+'"><img src="'+esc(u)+'" alt="" decoding="async" data-n=""></button>'; }).join('')+'<button type="button" class="fd-dl fd-dl-img" data-dl="'+esc(L[0])+'" data-dlname="'+esc('FTM-photo.jpg')+'" aria-label="'+esc(tr2('Save to your phone'))+'" title="'+esc(tr2('Save to your phone'))+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>'; }
    function pollHTML(p){ var q=p.poll; if(!q) return ''; var voted=q.mine>=0; return '<div class="fd-poll'+(voted?' voted':'')+'">'+q.options.map(function(o,i){ var pc=q.total?Math.round(o.votes*100/q.total):0; return '<button type="button" class="fd-po'+(q.mine===i?' mine':'')+'" data-vote="'+i+'"><i style="width:'+(voted?pc:0)+'%"></i><span>'+esc(o.text)+'</span>'+(voted?'<b>'+pc+'%</b>':'')+'</button>'; }).join('')+'<small>'+esc(tr2('{} votes').replace('{}',q.total))+'</small></div>'; }
    function rcHTML(c){ if(!c||!c.k) return ''; var loc=window.FTM_LOCALE||'en-GB';
      var M=function(v){ var n=+v||0, a; try{ a=Math.abs(n).toLocaleString(loc,{style:'currency',currency:c.cur||'USD',currencyDisplay:'narrowSymbol',minimumFractionDigits:2,maximumFractionDigits:2}); }catch(e){ a=Math.abs(n).toFixed(2)+' '+(c.cur||''); } return (n>0?'+':n<0?'-':'')+a; };
      var PC=function(v){ var n=+v||0; return (n>0?'+':n<0?'-':'')+Math.abs(n).toFixed(2)+'%'; }, cl=function(v){ return v>0?'up':v<0?'dn':''; };
      var D=function(ymd,o){ var a=String(ymd).split('-'); return new Date(+a[0],+a[1]-1,+a[2]).toLocaleDateString(loc,o); };
      var hm=function(t){ return t?new Date(t).toLocaleTimeString(loc,{hour:'2-digit',minute:'2-digit'}):'—'; };
      var net='<div class="rc-net"><span>'+esc(tr2('Net P&L'))+'</span><div><b class="'+cl(c.net)+'">'+esc(M(c.net))+'</b><small class="'+cl(c.pct)+'">'+esc(PC(c.pct))+'</small></div></div>', body='';
      if(c.k==='day'){ body='<div class="rc-t">'+esc(D(c.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+'</div><p class="rc-s">'+esc(c.n?(c.n===1?tr2('One trade closed this day.'):tr2('{} trades closed this day.').replace('{}',c.n)):tr2('No trades closed this day.'))+'</p>'+
          (c.rows&&c.rows.length>6?(function(){ var G={},O=[]; c.rows.forEach(function(r){ var k=r.s||''; if(!G[k]){G[k]={s:k,n:0,pl:0,d:{}};O.push(k);} var g=G[k]; g.n++; g.pl+=(+r.pl||0); var dd=String(r.d||'').trim(); if(dd) g.d[dd]=(g.d[dd]||0)+1; });
            O.sort(function(x,y){return G[y].n-G[x].n;});
            return '<div class="rc-wrap"><table class="rc-tb"><thead><tr><th>'+esc(tr2('Market'))+'</th><th>'+esc(tr2('Trades'))+'</th><th>P/L</th></tr></thead><tbody>'+O.map(function(k){ var g=G[k]; return '<tr><td><b>'+esc(g.s)+'</b></td><td>'+esc(g.n)+'</td><td class="'+cl(g.pl)+'">'+esc(M(g.pl))+'</td></tr>'; }).join('')+'</tbody></table></div>'; })():
          c.rows&&c.rows.length?'<div class="rc-wrap"><table class="rc-tb"><thead><tr><th>'+esc(tr2('Opened'))+'</th><th>'+esc(tr2('Closed'))+'</th><th>'+esc(tr2('Market'))+'</th><th>'+esc(tr2('Direction'))+'</th><th>'+esc(tr2('Size'))+'</th><th>P/L</th></tr></thead><tbody>'+
          c.rows.map(function(r){ return '<tr><td>'+esc(hm(r.o))+'</td><td>'+esc(hm(r.c))+'</td><td>'+esc(r.s||'')+'</td><td>'+esc(r.d||'')+'</td><td>'+esc(r.v!=null?(+r.v).toFixed(2):'')+'</td><td class="'+cl(r.pl)+'">'+esc(M(r.pl))+'</td></tr>'; }).join('')+'</tbody></table></div>':''); }
      else if(c.k==='week'){ body='<div class="rc-t">'+esc(D(c.from,{day:'numeric',month:'short'})+' – '+D(c.to,{day:'numeric',month:'long',year:'numeric'}))+'</div><p class="rc-s">'+esc(c.n===1?tr2('One trade closed this week.'):tr2('{} trades closed this week.').replace('{}',c.n))+'</p>'+
          (c.days&&c.days.length?'<div class="rc-wrap"><table class="rc-tb rc-wk"><thead><tr><th>'+esc(tr2('Day'))+'</th><th>'+esc(tr2('Trades'))+'</th><th>P/L</th><th>%</th></tr></thead><tbody>'+
          c.days.map(function(x){ return '<tr><td>'+esc(D(x.date,{weekday:'long',day:'numeric',month:'short'}))+'</td><td>'+x.n+'</td><td class="'+cl(x.pl)+'">'+esc(M(x.pl))+'</td><td class="'+cl(x.pct)+'">'+esc(PC(x.pct))+'</td></tr>'; }).join('')+'</tbody></table></div>':''); }
      else { var bd=function(x){ return x?'<b class="'+cl(x.pct)+'">'+esc(PC(x.pct))+'</b><small>'+esc(D(x.date,{day:'numeric',month:'short'}))+'</small>':'<b>—</b>'; };
        body='<div class="rc-t">'+esc(D(c.from,{month:'long',year:'numeric'}))+'</div><div class="rc-tiles"><div><span>'+esc(tr2('Trades'))+'</span><b>'+c.n+'</b></div><div><span>'+esc(tr2('Winning trades'))+'</span><b>'+(c.win!=null?Math.round(c.win)+'%':'—')+'</b></div><div><span>'+esc(tr2('Best day'))+'</span>'+bd(c.best)+'</div><div><span>'+esc(tr2('Worst day'))+'</span>'+bd(c.worst)+'</div></div>'; }
      return '<div class="rc rc-'+c.k+'"><div class="rc-k">'+esc(tr2(c.k==='day'?'Daily result':c.k==='week'?'Weekly result':'Monthly result'))+' · '+esc(tr2('FTM master account'))+'</div>'+body+net+'</div>'; }
    function postHTML(p){
      var cm=p.comments||[], showAll=!!FD.open[p.id], list=showAll?cm:(function(){ var mine=FD.justC&&FD.justC[p.id], top=cm.map(function(c,i){ return {c:c,i:i}; }).sort(function(a,b){ return ((b.c.likes||0)-(a.c.likes||0))||(a.i-b.i); }).slice(0,2).map(function(x){ return x.c; });
        if(mine&&!top.some(function(c){ return c.id===mine; })){ var mc=cm.filter(function(c){ return c.id===mine; })[0]; if(mc) top.push(mc); } return cm.filter(function(c){ return top.indexOf(c)!==-1; }); })(), long=(p.text||'').length>420||(p.text||'').split('\n').length>6;
      var asF=FD.owner&&FD.as==='ftm', meAv=asF?FTMAV:avSpan({id:CM.mid,name:P.handle||'?',av:P.av},'');
      if(FD.owner) meAv='<button type="button" class="fd-asflip" data-asflip title="'+esc(tr2('Switch profile'))+'" aria-label="'+esc(tr2('Switch profile'))+' · '+esc(asF?'FTM':(P.handle||''))+'">'+meAv+'</button>';
      return '<article class="fd-post'+(p.author.ftm?' ftm':'')+'" data-pid="'+esc(p.id)+'">'+
        '<div class="fd-h">'+auAv(p.author,'')+'<div class="who">'+auName(p.author)+'<small>'+esc(ago(p.t))+(p.edited?' · '+esc(tr2('Edited')):'')+(p.pinned?' · <span class="fd-pin">'+esc(tr2('Pinned'))+'</span>':'')+'</small></div><button type="button" class="fd-kebab" data-pmenu aria-label="'+esc(tr2('More options'))+'">&#8943;</button></div>'+
        rcHTML(p.card)+(p.text&&!p.card?'<div class="fd-text'+(long&&!FD.full[p.id]?' clamp':'')+'">'+tagify(p.text)+'</div>'+(long?'<button type="button" class="fd-seemore" data-see>'+esc(tr2(FD.full[p.id]?'Less':'More'))+'</button>':''):'')+
        vidHTML(p)+galHTML(p)+pollHTML(p)+
        '<div class="fd-stats">'+(p.likes?'<span>&#10084;&#65039; '+p.likes+'</span>':'')+(cm.length?'<span>&#128172; '+cm.length+'</span>':'')+'</div>'+
        '<div class="fd-acts"><button type="button" data-like class="'+(p.liked?'on':'')+'" aria-pressed="'+(p.liked?'true':'false')+'">'+HEART+'<span>'+esc(tr2('Like'))+'</span></button><button type="button" data-cmt>'+BUBBLE+'<span>'+esc(tr2('Comment'))+'</span></button><button type="button" data-share>'+SHARE+'<span>'+esc(tr2('Share'))+'</span></button><button type="button" class="fd-save'+(p.saved?' on':'')+'" data-save aria-label="'+esc(tr2('Save'))+'" aria-pressed="'+(p.saved?'true':'false')+'">'+SAVE+'</button></div>'+
        '<div class="fd-cmts">'+(showAll&&cm.length>2?'<div class="fd-cscroll">':'')+
          list.map(function(c){ return '<div class="fd-c" data-cid="'+esc(c.id)+'">'+auAv(c.author,'')+'<div><div class="fd-cb'+(bigEmo(c.text)?' fd-cbig':'')+'">'+auName(c.author)+'<p>'+window.ftmLinkify(esc(c.text))+'</p></div><div class="fd-cm">'+esc(ago(c.t))+'<button type="button" data-clike class="'+(c.liked?'on':'')+'">'+esc(tr2('Like'))+(c.likes?' · '+c.likes:'')+'</button>'+(c.can_delete?'<button type="button" data-cdel>'+esc(tr2('Delete'))+'</button>':'')+'</div></div></div>'; }).join('')+(showAll&&cm.length>2?'</div><button type="button" class="fd-call" data-cless>'+esc(tr2('Show less'))+'</button>':(cm.length>list.length?'<button type="button" class="fd-call" data-call>'+esc(tr2('View all {} comments').replace('{}',cm.length))+'</button>':''))+'</div>'+
        '<form class="fd-cform" data-cform>'+meAv+'<span class="fd-cwrap"><input type="text" maxlength="600" placeholder="'+esc(tr2('Write a comment…'))+'" autocomplete="off" enterkeyhint="send"><button type="button" class="fd-cemo" data-cemo aria-label="'+esc(tr2('Emoji and stickers'))+'" title="'+esc(tr2('Emoji and stickers'))+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c.9 1.2 2.1 1.8 3.5 1.8s2.6-.6 3.5-1.8"/><path d="M9 9.5h.01M15 9.5h.01"/></svg></button></span><button type="submit">'+esc(tr2('Send'))+'</button></form>'+
      '</article>';
    }
    function renderFeed(force){ var L=el('fdList'); if(!L) return; if(FD.editing&&!force) return; if(!force&&L.contains(document.activeElement)&&/INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
      var drafts={}, fpid=null, fpos=null; [].forEach.call(L.querySelectorAll('[data-pid] [data-cform] input'),function(i){ var pid=i.closest('[data-pid]').dataset.pid; if(i.value) drafts[pid]=i.value; if(document.activeElement===i){ fpid=pid; fpos=i.selectionStart; } }); FD.drafts=drafts;
      if(!FD.posts.length){ setH(L,'<div class="fd-empty"><b>'+esc(tr2('No posts yet.'))+'</b>'+esc(tr2('Be the first to share something with the community.'))+'</div>'); }
      else { var anc=null, ancTop=0; [].some.call(L.children,function(a){ var r=a.getBoundingClientRect(); if(r.bottom>70){ anc=a.dataset&&a.dataset.pid; ancTop=r.top; return true; } return false; });
        if(L.querySelector('.fd-empty')) { L.innerHTML=''; L._h=null; }
        var have={}; [].forEach.call(L.querySelectorAll(':scope>[data-pid]'),function(a){ have[a.dataset.pid]=a; }), prev=null;
        FD.posts.forEach(function(p){ var h=postHTML(p), cur=have[p.id]; delete have[p.id];
          if(cur&&cur._ph===h){ if(cur.previousElementSibling!==prev) L.insertBefore(cur,prev?prev.nextSibling:L.firstChild); prev=cur; return; }
          var t=document.createElement('div'); t.innerHTML=h; var na=t.firstElementChild; if(!na) return; na._ph=h;
          if(cur){ var ov=cur.querySelector('.fd-vid video'), nv=na.querySelector('.fd-vid video'); if(ov&&nv&&ov.getAttribute('src')===nv.getAttribute('src')) nv.parentNode.replaceChild(ov,nv);
            var keepImg={}; [].forEach.call(cur.querySelectorAll('img'),function(i){ keepImg[i.getAttribute('src')]=i; }); [].forEach.call(na.querySelectorAll('img'),function(i){ var o=keepImg[i.getAttribute('src')]; if(o&&o.complete){ i.replaceWith(o); } });
            L.replaceChild(na,cur); }
          else L.insertBefore(na,prev?prev.nextSibling:L.firstChild);
          prev=na; });
        Object.keys(have).forEach(function(k){ have[k].remove(); }); L._h=null;
        if(anc){ var aa=L.querySelector(':scope>[data-pid="'+anc+'"]'); if(aa){ var d=aa.getBoundingClientRect().top-ancTop; if(Math.abs(d)>1){ var sc=L.parentNode; while(sc&&sc!==document.body&&!(sc.scrollHeight>sc.clientHeight+2&&/auto|scroll/.test(getComputedStyle(sc).overflowY))) sc=sc.parentNode; if(sc&&sc!==document.body) sc.scrollTop+=d; else window.scrollBy(0,d); } } } }
      Object.keys(drafts).forEach(function(pid){ var i=L.querySelector('[data-pid="'+pid+'"] [data-cform] input'); if(i) i.value=drafts[pid]; });
      if(fpid){ var fi=L.querySelector('[data-pid="'+fpid+'"] [data-cform] input'); if(fi){ fi.focus(); try{ fi.setSelectionRange(fpos,fpos); }catch(x){} } }
      el('fdMore').hidden=!FD.more;
      var me=el('fdMe'), asF=FD.owner&&FD.as==='ftm'; if(me){ setH(me,asF?FTMAV.replace(/^<span[^>]*>|<\/span>$/g,''):avatarIn({id:CM.mid,av:P.av,name:P.handle||'?'})); me.classList.toggle('has-img',!asF&&!!P.av); me.classList.toggle('ftm-av',asF); }
      var asB=el('fdAs'); if(asB){ asB.hidden=!FD.owner; if(FD.owner){ var aa=el('fdAsAv'); setH(aa,avatarIn({id:CM.mid,av:P.av,name:P.handle||'?'})); aa.classList.toggle('has-img',!!P.av); el('fdAsNm').textContent=P.handle||''; [].forEach.call(asB.querySelectorAll('[data-as]'),function(b){ b.setAttribute('aria-pressed',String(b.dataset.as===FD.as)); }); } }
      var ro=el('fdRo'); el('fdCompose').classList.remove('ro'); if(el('fdList')) el('fdList').classList.remove('ro');
      if(ro) ro.remove();
      el('fdText').disabled=false; }
    function feedLoad(force,append){ if(!LIVE()){ renderFeed(); return Promise.resolve(); } if(FD.busy&&!force) return Promise.resolve(); FD.busy=true;
      var before=append&&FD.posts.length?FD.posts[FD.posts.length-1].t:undefined;
      if(!append) trending();
      return capi('feed',{scope:FD.scope,before:before}).then(function(j){ FD.busy=false; FD.staff=!!j.staff; FD.owner=!!j.owner; FD.posts=append?FD.posts.concat(j.posts):j.posts; FD.more=!!j.more; renderFeed(); }).catch(function(){ FD.busy=false; renderFeed(); }); }
    F.feedLoad=feedLoad;
    function setScope(sc,label){ FD.scope=sc; var std=['all','following','ftm','saved'].indexOf(sc)!==-1;
      document.querySelectorAll('#fdFilters [data-sc]').forEach(function(x){ x.classList.toggle('on',x.dataset.sc===sc); });
      el('fdScope').hidden=std; if(!std) el('fdScopeT').textContent=sc.charAt(0)==='#'?sc:window.FTM_T('Posts by {}',label||'');
      FD.posts=[]; renderFeed(true); feedLoad(true); var t=el('fdFilters'); if(t&&!std) t.scrollIntoView({block:'nearest'}); }
    F.feedScope=function(mid,name){ showTab('feed'); setScope(mid,name); };
    function trending(){ if(!LIVE()) return; capi('trending').then(function(j){ var T2=el('fdTrend'), L=j.tags||[]; T2.hidden=!L.length; T2.innerHTML='<span>'+esc(tr2('Trending'))+'</span>'+L.map(function(t){ return '<button type="button" data-tag="'+esc(t)+'">#'+esc(t)+'</button>'; }).join(''); }).catch(function(){}); }
    function upd(p){ for(var i=0;i<FD.posts.length;i++) if(FD.posts[i].id===p.id) FD.posts[i]=p; renderFeed(true); }
    function fderr(e){ var x=el('fdErr'); x.textContent=cerr(e); x.hidden=false; }
    (function(){ var ta=el('fdText'), btn=el('fdPost'), file=el('fdFile'); if(!ta) return;
      FD.imgs=[]; FD.poll=null; try{ FD.as=localStorage.getItem('ftm-as')==='ftm'?'ftm':'me'; }catch(e){ FD.as='me'; }
      function setAs(v){ FD.as=v==='ftm'?'ftm':'me'; try{ localStorage.setItem('ftm-as',FD.as); }catch(e){} var keep=document.activeElement&&document.activeElement.closest&&document.activeElement.closest('[data-cform]'), kp=keep&&keep.closest('[data-pid]')&&keep.closest('[data-pid]').dataset.pid, kv=keep&&keep.querySelector('input')?keep.querySelector('input').value:''; renderFeed(true); if(kp){ var f2=document.querySelector('[data-pid="'+kp+'"] [data-cform] input'); if(f2){ f2.value=kv; f2.focus(); } } }
      el('fdAs').addEventListener('click',function(e){ var b=e.target.closest('[data-as]'); if(b) setAs(b.dataset.as); });
      document.addEventListener('click',function(e){ var b=e.target.closest&&e.target.closest('[data-asflip]'); if(!b||!FD.owner) return; e.preventDefault(); setAs(FD.as==='ftm'?'me':'ftm'); });
      function prev(){ var P2=el('fdPrev'); P2.hidden=!FD.imgs.length; P2.className='fdc-prev n'+FD.imgs.length; P2.innerHTML=FD.imgs.map(function(d,i){ return '<span><img src="'+d+'" alt=""><button type="button" data-rm="'+i+'" aria-label="'+esc(tr2('Remove photo'))+'">&times;</button></span>'; }).join(''); }
      function pollDraw(){ var b=el('fdPoll'); b.hidden=!FD.poll; if(!FD.poll) return; el('fdPollOpts').innerHTML=FD.poll.map(function(v,i){ return '<input type="text" maxlength="80" data-po="'+i+'" placeholder="'+esc(tr2('Option {}').replace('{}',i+1))+'" value="'+esc(v)+'">'; }).join(''); el('fdPollAdd').hidden=FD.poll.length>=4; }
      el('fdPollBtn').addEventListener('click',function(){ if(!FD.poll){ FD.poll=['','']; pollDraw(); var f=document.querySelector('#fdPollOpts input'); if(f) f.focus(); } else { FD.poll=null; pollDraw(); } sync(); });
      el('fdPollAdd').addEventListener('click',function(){ if(FD.poll&&FD.poll.length<4){ FD.poll.push(''); pollDraw(); } });
      el('fdPollX').addEventListener('click',function(){ FD.poll=null; pollDraw(); sync(); });
      el('fdPollOpts').addEventListener('input',function(e){ var i=e.target.dataset.po; if(i!=null&&FD.poll) FD.poll[+i]=e.target.value; sync(); });
      el('fdPrev').addEventListener('click',function(e){ var r=e.target.closest('[data-rm]'); if(!r) return; FD.imgs.splice(+r.dataset.rm,1); prev(); sync(); });
      function sync(){ var pollOk=!FD.poll||FD.poll.filter(function(v){ return v.trim(); }).length>=2; btn.disabled=!((ta.value.trim()||FD.imgs.length)&&pollOk); ta.style.height='auto'; ta.style.height=Math.min(260,ta.scrollHeight)+'px'; }
      ta.addEventListener('input',function(){ el('fdErr').hidden=true; sync(); });
      file.addEventListener('change',function(){ var fs=[].slice.call(file.files||[]).slice(0,4-FD.imgs.length); file.value='';
        var next=function(i){ if(i>=fs.length) return; F.photoEdit(fs[i],{max:1440}).then(function(c){ if(c){ var q=0.85, d=c.toDataURL('image/jpeg',q); while(d.length>900000&&q>0.4){ q-=0.1; d=c.toDataURL('image/jpeg',q); } if(FD.imgs.length<4) FD.imgs.push(d); prev(); sync(); } next(i+1); })
          .catch(function(){ var x=el('fdErr'); x.textContent=tr2('That file is not a picture we can read.'); x.hidden=false; next(i+1); }); }; next(0); });
      function reset(){ ta.value=''; FD.imgs=[]; FD.poll=null; prev(); pollDraw(); sync(); }
      btn.addEventListener('click',function(){ var t=ta.value.trim(); if(!t&&!FD.imgs.length) return; var po=FD.poll?FD.poll.map(function(v){ return v.trim(); }).filter(Boolean):null;
        if(!LIVE()){ FD.posts.unshift({id:'l'+Date.now(),author:{mid:CM.mid||'me',nickname:P.handle||'You',av:P.av},text:t,imgs:FD.imgs.slice(),t:new Date().toISOString(),likes:0,liked:false,comments:[],mine:true,can_delete:true,poll:po?{options:po.map(function(x){ return {text:x,votes:0}; }),total:0,mine:-1}:null}); reset(); renderFeed(true); return; }
        btn.disabled=true; capi('post',{as:FD.owner?FD.as:undefined,text:t,images:FD.imgs.length?FD.imgs:undefined,poll:po?{options:po}:undefined}).then(function(j){ reset(); FD.posts.unshift(j.post); renderFeed(true); }).catch(function(e){ fderr(e); sync(); }); });
      el('fdFilters').addEventListener('click',function(e){ var b=e.target.closest('[data-sc]'); if(!b) return; setScope(b.dataset.sc); });
      el('fdTrend').addEventListener('click',function(e){ var b=e.target.closest('[data-tag]'); if(b) setScope('#'+b.dataset.tag); });
      el('fdScopeX').addEventListener('click',function(){ setScope('all'); });
      el('fdMore').addEventListener('click',function(){ feedLoad(true,true); });
      var L=el('fdList');
      function act(name,body,pid){ if(!LIVE()){ return; } return capi(name,body).then(function(j){ if(j.post) upd(j.post); else feedLoad(true); }).catch(function(e){ fderr(e); feedLoad(true); }); }
      L.addEventListener('click',function(e){ var d=e.target.closest('[data-dl]'); if(!d) return; e.preventDefault(); e.stopPropagation(); var url=d.getAttribute('data-dl'), name=d.getAttribute('data-dlname')||'FTM';
        var plain=function(){ var a=document.createElement('a'); a.href=url; a.download=name; a.rel='noopener'; document.body.appendChild(a); a.click(); a.remove(); };
        d.classList.add('busy'); fetch(url).then(function(r){ if(!r.ok) throw 0; return r.blob(); }).then(function(bl){ var f=null; try{ f=new File([bl],name,{type:bl.type||(/\.mp4$/.test(name)?'video/mp4':'image/jpeg')}); }catch(x){}
          if(f&&navigator.canShare&&navigator.canShare({files:[f]})&&/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return navigator.share({files:[f]}).catch(function(){});
          window.FTM.saveFile(bl,name); })
          .catch(plain).then(function(){ d.classList.remove('busy'); }); }, true);
      L.addEventListener('click',function(e){ var art=e.target.closest('[data-pid]'); if(!art) return; var pid=art.dataset.pid, p=FD.posts.filter(function(x){return x.id===pid;})[0]; if(!p) return;
        var pk=e.target.closest('[data-peek]'); if(pk){ openPeek(pk.dataset.peek); return; }
        var tg=e.target.closest('[data-tag]'); if(tg){ setScope('#'+tg.dataset.tag); return; }
        var gi=e.target.closest('[data-ix]'); if(gi){ var tm=Date.now(); if(FD.lastTap&&FD.lastTap.id===pid&&tm-FD.lastTap.t<320) return; FD.lastTap={id:pid,t:tm}; setTimeout(function(){ if(FD.lastTap&&FD.lastTap.t===tm) lightbox(p.imgs&&p.imgs.length?p.imgs:[p.img],+gi.dataset.ix); },330); return; }
        var vb=e.target.closest('[data-vote]'); if(vb){ var q=p.poll, i=+vb.dataset.vote; if(q.mine>=0) q.options[q.mine].votes--; if(q.mine===i){ q.mine=-1; q.total--; } else { if(q.mine<0) q.total++; q.mine=i; q.options[i].votes++; } renderFeed(true); act('vote',{id:pid,i:i}); return; }
        if(e.target.closest('[data-share]')){ openShare(p); return; }
        if(e.target.closest('[data-save]')){ p.saved=!p.saved; renderFeed(true); if(LIVE()) capi('bookmark',{id:pid}).then(function(j){ p.saved=!!j.saved; if(FD.scope==='saved'&&!p.saved){ FD.posts=FD.posts.filter(function(x){ return x!==p; }); } renderFeed(true); }).catch(fderr); return; }
        var cl=e.target.closest('[data-clike]'); if(cl){ var c=(p.comments||[]).filter(function(z){ return z.id===cl.closest('[data-cid]').dataset.cid; })[0]; if(c){ c.liked=!c.liked; c.likes=(c.likes||0)+(c.liked?1:-1); renderFeed(true); act('clike',{id:pid,cid:c.id}); } return; }
        if(e.target.closest('[data-like]')){ p.liked=!p.liked; p.likes+=p.liked?1:-1; renderFeed(true); act('like',{id:pid}); return; }
        if(e.target.closest('[data-ecancel]')){ FD.editing=null; renderFeed(true); return; }
        if(e.target.closest('[data-esave]')){ var v=art.querySelector('.fd-edit textarea').value.trim(); FD.editing=null; p.text=v; p.edited=true; renderFeed(true); act('edit',{id:pid,text:v}); return; }
        if(e.target.closest('[data-cmt]')){ var inp=art.querySelector('[data-cform] input'); if(inp) inp.focus(); return; }
        if(e.target.closest('[data-call]')){ FD.open[pid]=true; renderFeed(true); return; }
        if(e.target.closest('[data-cless]')){ FD.open[pid]=false; renderFeed(true); var a3=document.querySelector('[data-pid="'+pid+'"]'); if(a3&&a3.getBoundingClientRect().top<0) a3.scrollIntoView({block:'start'}); return; }
        if(e.target.closest('[data-see]')){ FD.full[pid]=!FD.full[pid]; renderFeed(true); return; }
        var cd=e.target.closest('[data-cdel]'); if(cd){ if(!confirm(tr2('Delete this comment?'))) return; act('delcomment',{id:pid,cid:cd.closest('[data-cid]').dataset.cid}); return; }
        if(e.target.closest('[data-pmenu]')){ var was=art.querySelector('.fd-menu'); document.querySelectorAll('.fd-menu').forEach(function(m){ m.remove(); }); if(was) return;
          var m=document.createElement('div'); m.className='fd-menu';
          m.innerHTML=(p.mine||FD.staff?'<button type="button" data-pa="edit">'+esc(tr2('Edit'))+'</button>':'')+(FD.staff?'<button type="button" data-pa="pin">'+esc(tr2(p.pinned?'Unpin':'Pin'))+'</button>':'')+(p.can_delete?'<button type="button" class="danger" data-pa="del">'+esc(tr2('Delete'))+'</button>':'')+(!p.mine&&!p.author.ftm?'<button type="button" data-pa="report">'+esc(tr2('Report'))+'</button>':'');
          if(m.innerHTML) art.appendChild(m); return; }
        var pa=e.target.closest('[data-pa]'); if(pa){ var k=pa.dataset.pa; pa.parentNode.remove();
          if(k==='pin') act('pin',{id:pid}).then(function(){ feedLoad(true); });
          if(k==='edit'){ var tx=art.querySelector('.fd-text'), box=document.createElement('div'); box.className='fd-edit'; box.innerHTML='<textarea maxlength="2000"></textarea><div><button type="button" class="btn btn-red btn-sm" data-esave>'+esc(tr2('Save'))+'</button> <button type="button" class="fdc-tool" data-ecancel>'+esc(tr2('Cancel'))+'</button></div>';
            box.querySelector('textarea').value=p.text||''; if(tx) tx.replaceWith(box); else art.querySelector('.fd-h').after(box); var see=art.querySelector('[data-see]'); if(see) see.remove(); box.querySelector('textarea').focus(); FD.editing=pid; }
          if(k==='del'){ if(!confirm(tr2('Delete this post?'))) return; FD.posts=FD.posts.filter(function(x){ return x.id!==pid; }); renderFeed(true); act('delpost',{id:pid}); }
          if(k==='report'){ CM.extra=CM.extra||{}; if(!member(p.author.mid)) CM.extra[p.author.mid]={id:p.author.mid,name:p.author.nickname,av:p.author.av}; CM.repPost=pid; openReport(p.author.mid); }
          return; }
      });
      L.addEventListener('dblclick',function(e){ var im=e.target.closest('[data-dbl]'), art=e.target.closest('[data-pid]'); if(!im||!art) return; var pid=art.dataset.pid, p=FD.posts.filter(function(x){return x.id===pid;})[0]; if(!p) return;
        FD.lastTap=null; var h=document.createElement('span'); h.className='fd-burst'; h.textContent='❤️'; im.appendChild(h); setTimeout(function(){ h.remove(); },850);
        if(!p.liked){ p.liked=true; p.likes++; var lb=art.querySelector('[data-like]'); if(lb){ lb.classList.add('on'); } setTimeout(function(){ renderFeed(true); },820); act('like',{id:pid}); } });
      L.addEventListener('submit',function(e){ var f=e.target.closest('[data-cform]'); if(!f) return; e.preventDefault(); var inp=f.querySelector('input'), v=inp.value.trim(), pid=f.closest('[data-pid]').dataset.pid; if(!v) return;
        if(!LIVE()){ var p=FD.posts.filter(function(x){return x.id===pid;})[0]; p.comments.push({id:'c'+Date.now(),author:{mid:CM.mid||'me',nickname:P.handle||'You'},text:v,t:new Date().toISOString(),can_delete:true}); inp.value=''; renderFeed(true); return; }
        inp.disabled=true; capi('comment',{id:pid,text:v,as:FD.owner?FD.as:undefined}).then(function(j){ inp.value=''; inp.disabled=false; try{ var lc=(j.post.comments||[]).filter(function(c){ return c.mine; }).slice(-1)[0]; if(lc){ FD.justC=FD.justC||{}; FD.justC[pid]=lc.id; } }catch(x){} upd(j.post); var a=document.querySelector('[data-pid="'+pid+'"] [data-cform] input'); if(a) a.focus(); }).catch(function(er){ inp.disabled=false; fderr(er); }); });
      document.addEventListener('click',function(e){ if(!e.target.closest('.fd-menu')&&!e.target.closest('[data-pmenu]')) document.querySelectorAll('.fd-menu').forEach(function(m){ m.remove(); }); });
      (function(){ var pop=document.createElement('div'); pop.className='emo-pop fd-cpop'; pop.id='fdCPop'; pop.hidden=true; document.body.appendChild(pop); var inp=null, form=null, cur=1, fpid=null;
        function live(){ if(form&&document.contains(form)) return; var a=fpid&&document.querySelector('[data-pid="'+fpid+'"] [data-cform]'); if(a){ form=a; inp=a.querySelector('input'); } }
        var TABS=[['Stickers',STICKERS]].concat(EMO_SETS.filter(function(x){ return x[1]; }));
        function draw(){ var list=TABS[cur][1].split(' ');
          pop.innerHTML='<div class="emo-tabs" role="tablist">'+TABS.map(function(x,i){ return '<button type="button" role="tab" data-et="'+i+'" class="'+(i===cur?'on':'')+'">'+esc(tr2(x[0]))+'</button>'; }).join('')+'</div>'+'<div class="emo-grid'+(cur===0?' stk':'')+'">'+list.map(function(e){ return '<button type="button" data-emo="'+esc(e)+'">'+e+'</button>'; }).join('')+'</div>'; }
        function place(btn){ var r=btn.getBoundingClientRect(), w=Math.min(352,innerWidth-24), left=Math.max(12,Math.min(r.right-w,innerWidth-w-12)); pop.style.width=w+'px'; pop.style.left=left+'px';
          var h=pop.offsetHeight||300; if(r.top>h+16){ pop.style.top=(r.top-h-8)+'px'; } else { pop.style.top=Math.min(r.bottom+8,innerHeight-h-8)+'px'; } }
        function close(){ pop.hidden=true; if(form){ var b=form.querySelector('[data-cemo]'); if(b) b.setAttribute('aria-expanded','false'); } }
        document.addEventListener('click',function(e){ var b=e.target.closest('[data-cemo]');
          if(b){ e.preventDefault(); e.stopPropagation(); var f=b.closest('[data-cform]'); if(!pop.hidden&&form===f){ close(); return; } form=f; inp=f.querySelector('input'); fpid=(f.closest('[data-pid]')||{dataset:{}}).dataset.pid||null; pop.hidden=false; b.setAttribute('aria-expanded','true'); draw(); place(b); return; }
          if(!pop.hidden&&!pop.contains(e.target)) close(); });
        pop.addEventListener('click',function(e){ e.stopPropagation(); var tb=e.target.closest('[data-et]'); if(tb){ cur=+tb.dataset.et; draw(); place(form.querySelector('[data-cemo]')); return; }
          var eb=e.target.closest('[data-emo]'); live(); if(!eb||!inp) return; var em=eb.dataset.emo;
          var a2=inp.selectionStart==null?inp.value.length:inp.selectionStart, z=inp.selectionEnd==null?a2:inp.selectionEnd; inp.value=inp.value.slice(0,a2)+em+inp.value.slice(z); var pos=a2+em.length; try{ inp.setSelectionRange(pos,pos); }catch(x){}
          if(!(window.matchMedia&&matchMedia('(pointer:coarse)').matches)) inp.focus(); });
        document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&!pop.hidden) close(); });
        window.addEventListener('resize',function(){ if(!pop.hidden) close(); });
        document.addEventListener('scroll',function(){ if(!pop.hidden) close(); },true);
      })();
      setInterval(function(){ var t=document.querySelector('.ctab[data-tab="feed"]'); if(t&&!t.hidden&&t.offsetParent!==null&&!document.hidden&&LIVE()) feedLoad(false); },15000);
    })();
    var NT={items:[]};
    function sbAv(){ var a=el('sbAv'); if(!a) return; var em=(F.session&&F.session.email)||'', nm=String((F.session&&F.session.name)||P.handle||em||'F').trim(), ltr=(nm.charAt(0)||'F').toUpperCase(), mine=CM.em===em, id=mine?CM.mid:null, av=mine?P.av:null, ck='ftm-sbav';
      if(!(id&&av)){ try{ var c=JSON.parse(localStorage.getItem(ck)||'null'); if(c&&c.e===em&&c.id&&c.av&&!mine){ id=c.id; av=c.av; } }catch(e){} }
      if(id&&av){ var src='/api/v1/community?avatar='+encodeURIComponent(id)+'&v='+encodeURIComponent(av); if(a._src!==src){ a._src=src; a.textContent=''; var im=document.createElement('img'); im.alt=''; im.decoding='async'; im.onerror=function(){ a._src=null; a.classList.remove('has-img'); a.textContent=ltr; }; im.src=src; a.appendChild(im); } a.classList.add('has-img'); if(mine&&CM.mid&&P.av){ try{ localStorage.setItem(ck,JSON.stringify({e:em,id:CM.mid,av:P.av})); }catch(e){} } }
      else { a._src=null; a.classList.remove('has-img'); if(a.textContent!==ltr||a.firstElementChild) a.textContent=ltr; if(mine&&CM.mid){ try{ localStorage.removeItem(ck); }catch(e){} } } }
    F.sbAv=sbAv;
    F.notifBadge=function(n){ var b=el('ntCount'); if(!b) return; b.hidden=!n; b.textContent=n>99?'99+':String(n||''); };
    function renderNotifs(){ var L=el('ntList'); if(!L) return;
      setH(L, NT.items.length?NT.items.map(function(n,i){ var a=n.by||{}, nm=a.ftm?'<b>FTM</b><i class="ftm-tick"></i>':'<b>'+esc(a.nickname)+'</b>';
        var txt=n.kind==='like'?nm+' '+esc(tr2('liked your post.')):n.kind==='comment'?nm+' '+esc(tr2('commented:'))+' “'+esc(n.text)+'”':n.kind==='follow'?nm+' '+esc(tr2('started following you.')):n.kind==='profile'?nm+' '+esc(tr2(n.text==='photo'?'updated their profile photo.':'updated their profile.')):nm+' '+esc(tr2('posted:'))+' “'+esc(n.text)+'”';
        var ic=n.kind==='like'?'❤':n.kind==='comment'?'💬':n.kind==='follow'?'+':n.kind==='profile'?'✎':'★', bg=n.kind==='follow'?'#16a34a':n.kind==='comment'?'#152a7a':(n.kind==='ftm'||n.kind==='profile')?'#D4AF37':'#E5323E';
        var av=a.ftm?FTMAV:avSpan({id:a.mid,name:a.nickname,av:a.av},'');
        return '<div class="nt-row'+(n.unread?' unread':'')+'" data-ni="'+i+'"><span style="position:relative;flex:none">'+av+'<i class="nt-ic" style="background:'+bg+'">'+ic+'</i></span><div class="nt-txt">'+txt+'<small>'+esc(ago(n.t))+'</small></div>'+(n.unread?'<i class="nt-dot"></i>':'')+'</div>'; }).join('')
        :'<div class="fd-empty"><b>'+esc(tr2('No notifications yet.'))+'</b>'+esc(tr2('When people like or comment on your posts, follow you, or update their profile, it shows here.'))+'</div>'); }
    F.notifsLoad=function(open){ if(!LIVE()){ renderNotifs(); return; } capi('notifs',{read:!!open}).then(function(j){ NT.items=j.items||[]; renderNotifs(); F.notifBadge(open?0:(j.unread||0)); }).catch(function(){}); };
    el('ntList').addEventListener('click',function(e){ var r=e.target.closest('[data-ni]'); if(!r) return; var n=NT.items[+r.dataset.ni]; if(!n) return;
      if((n.kind==='follow'||n.kind==='profile')&&n.by&&!n.by.ftm){ CM.extra=CM.extra||{}; if(!member(n.by.mid)) CM.extra[n.by.mid]={id:n.by.mid,name:n.by.nickname,av:n.by.av}; openPeek(n.by.mid); return; }
      FD.scope='all'; showTab('feed'); setTimeout(function(){ var a=document.querySelector('[data-pid="'+(n.post||'')+'"]'); if(a){ a.scrollIntoView({behavior:'smooth',block:'center'}); a.style.boxShadow='0 0 0 3px rgba(212,175,55,.6)'; setTimeout(function(){ a.style.boxShadow=''; },1800); } },900); });

    F.openFeedPost=function(key,tries){ var k=String(key||'');
      F.showView('community'); showTab('feed');
      if(!k) return;
      var hit=null, i; for(i=0;i<FD.posts.length;i++){ if(FD.posts[i].id===k||FD.posts[i].sched===k){ hit=FD.posts[i]; break; } }
      if(!hit){ var t=tries||0; if(t>7) return;
        if(t===0&&FD.scope!=='all'){ FD.scope='all'; FD.posts=[]; }
        if(!FD.busy) feedLoad(true);
        setTimeout(function(){ F.openFeedPost(k,t+1); },600); return; }
      FD.open[hit.id]=true; renderFeed(true);
      setTimeout(function(){ var a=document.querySelector('[data-pid="'+hit.id+'"]'); if(!a) return;
        a.scrollIntoView({behavior:'smooth',block:'center'});
        a.style.boxShadow='0 0 0 3px rgba(212,175,55,.6)';
        setTimeout(function(){ a.style.boxShadow=''; },1800); },140); };

    var SH={p:null};
    function shUrl(p){ return location.origin+'/p/'+encodeURIComponent(p.id); }
    function shText(p){ var a=p.author&&p.author.ftm?'FTM':(p.author&&p.author.nickname||''); var t=(p.text||'').replace(/\s+/g,' ').trim(); return (a?a+' · ':'')+(t.length>140?t.slice(0,139)+'…':t); }
    function shSay(t){ var m=el('shMsg'); m.textContent=t; m.hidden=false; clearTimeout(SH.tm); SH.tm=setTimeout(function(){ m.hidden=true; },4000); }
    function openShare(p){ SH.p=p; var im=(p.imgs&&p.imgs[0])||p.img;
      el('shPrev').innerHTML=(im?'<img src="'+esc(im)+'" alt="">':'')+'<div><b>'+esc(p.author&&p.author.ftm?'FTM':(p.author&&p.author.nickname||''))+'</b><span>'+esc((p.text||'').slice(0,120))+'</span></div>';
      el('shDl').hidden=!im; el('shMore').hidden=!navigator.share; el('shMsg').hidden=true; el('shSheet').hidden=false; }
    function closeShare(){ el('shSheet').hidden=true; }
    el('shX').addEventListener('click',closeShare); el('shSheet').addEventListener('click',function(e){ if(e.target===this) closeShare(); });
    function imgFile(u){ return fetch(u).then(function(r){ return r.blob(); }).then(function(b){ return new File([b],'ftm-post.jpg',{type:'image/jpeg'}); }); }
    function download(f){ window.FTM.saveFile(f,f.name); }
    function copy(t){ return (navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(t):Promise.reject()).catch(function(){ var x=document.createElement('textarea'); x.value=t; document.body.appendChild(x); x.select(); try{ document.execCommand('copy'); }catch(e){} x.remove(); }); }
    el('shGrid').addEventListener('click',function(e){ var b=e.target.closest('[data-sh]'); if(!b||!SH.p) return; var p=SH.p, u=shUrl(p), t=shText(p), k=b.dataset.sh, im=(p.imgs&&p.imgs[0])||p.img, E=encodeURIComponent;
      var open=function(href){ window.open(href,'_blank','noopener,width=640,height=640'); };
      if(k==='wa') open('https://wa.me/?text='+E(t+'\n'+u));
      if(k==='fb') open('https://www.facebook.com/sharer/sharer.php?u='+E(u));
      if(k==='x') open('https://twitter.com/intent/tweet?text='+E(t)+'&url='+E(u));
      if(k==='tg') open('https://t.me/share/url?url='+E(u)+'&text='+E(t));
      if(k==='in') open('https://www.linkedin.com/sharing/share-offsite/?url='+E(u));
      if(k==='mail') location.href='mailto:?subject='+E(tr2('From the FTM Community'))+'&body='+E(t+'\n\n'+u);
      if(k==='copy') copy(u).then(function(){ shSay(tr2('Link copied.')); });
      if(k==='more'&&navigator.share) navigator.share({title:'FTM Community',text:t,url:u}).catch(function(){});
      if(k==='dl'&&im) imgFile(im).then(function(f){ download(f); shSay(tr2('Photo saved.')); });
      if(k==='ig'){ copy(t+'\n'+u);
        if(im) imgFile(im).then(function(f){ if(navigator.canShare&&navigator.canShare({files:[f]})) return navigator.share({files:[f],text:t}).catch(function(){}); download(f); shSay(tr2('Photo saved and caption copied. Open Instagram and post it from your gallery.')); });
        else shSay(tr2('Link copied. Paste it in your Instagram story or bio.')); }
    });
    var LB={L:[],i:0};
    function lbShow(){ el('lbxImg').src=LB.L[LB.i]; el('lbxC').textContent=LB.L.length>1?(LB.i+1)+' / '+LB.L.length:''; el('lbxP').hidden=el('lbxN').hidden=LB.L.length<2; }
    function lightbox(L,i){ LB.L=L.filter(Boolean); LB.i=i||0; if(!LB.L.length) return; lbShow(); el('lbx').hidden=false; }
    function lbStep(d){ LB.i=(LB.i+d+LB.L.length)%LB.L.length; lbShow(); }
    el('lbxX').addEventListener('click',function(){ el('lbx').hidden=true; }); el('lbxP').addEventListener('click',function(e){ e.stopPropagation(); lbStep(-1); }); el('lbxN').addEventListener('click',function(e){ e.stopPropagation(); lbStep(1); });
    el('lbx').addEventListener('click',function(e){ if(e.target===this) this.hidden=true; });
    (function(){ var x0=null; el('lbx').addEventListener('touchstart',function(e){ x0=e.touches[0].clientX; },{passive:true}); el('lbx').addEventListener('touchend',function(e){ if(x0==null) return; var d=e.changedTouches[0].clientX-x0; if(Math.abs(d)>50) lbStep(d<0?1:-1); x0=null; }); })();
    document.addEventListener('keydown',function(e){ if(!el('lbx').hidden){ if(e.key==='Escape') el('lbx').hidden=true; if(e.key==='ArrowRight') lbStep(1); if(e.key==='ArrowLeft') lbStep(-1); } if(e.key==='Escape') closeShare(); });

    (function(){ var id=(location.search.match(/[?&]post=([a-z0-9]{4,24})/)||[])[1]; if(!id) return; var go=function(){
      fetch('/api/v1/community?postjson='+id).then(function(r){ return r.json(); }).then(function(j){ if(!j||!j.post) return; var p=j.post;
        var gal=p.imgs&&p.imgs.length?'<div class="fd-gal n'+Math.min(4,p.imgs.length)+'">'+p.imgs.slice(0,4).map(function(u){ return '<span class="fd-gi"><img src="'+esc(u)+'" alt=""></span>'; }).join('')+'</div>':'';
        el('ppBody').innerHTML='<article class="fd-post'+(p.ftm?' ftm':'')+'"><div class="fd-h">'+(p.ftm?FTMAV:'<span class="avatar">'+esc(initials(p.author))+'</span>')+'<div class="who"><b>'+esc(p.author)+'</b>'+(p.ftm?'<i class="ftm-tick"></i>':'')+'<small>'+esc(ago(p.t))+'</small></div></div>'+(p.text?'<div class="fd-text">'+tagify(p.text)+'</div>':'')+gal+'<div class="fd-stats">'+(p.likes?'<span>&#10084;&#65039; '+p.likes+'</span>':'')+(p.comments?'<span>&#128172; '+p.comments+'</span>':'')+'</div></article>';
        var live=!!(F.session&&F.remote&&F.remote.ready&&F.remote.ready());
        el('ppJoin').textContent=tr2(live?'Open in the Community':'Create your account'); el('ppLogin').hidden=live;
        el('ppModal').hidden=false; try{ history.replaceState(null,'',location.pathname); }catch(e){}
      }).catch(function(){});
      function close(){ el('ppModal').hidden=true; }
      el('ppX').addEventListener('click',close); el('ppModal').addEventListener('click',function(e){ if(e.target===this) close(); });
      el('ppJoin').addEventListener('click',function(){ close(); if(F.session&&F.openArea){ F.openArea('auto'); setTimeout(function(){ F.showView('community'); showTab('feed'); },400); } else { var b=document.querySelector('.js-signup'); if(b) b.click(); } });
      el('ppLogin').addEventListener('click',function(){ close(); var b=document.querySelector('.js-login'); if(b) b.click(); });
      }; if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
    })();
    var pkId=null;
    function closePeek(){ var s=el('cPeek'); if(s&&!s.hidden){ s.hidden=true; pkId=null; } }
    function renderPeek(){ var x=member(pkId); if(!x) return;
      var a=el('pkAv'); a.innerHTML=avatarIn(x)+(x.seen&&Date.now()-Date.parse(x.seen)<300000?'<i class="on-dot"></i>':''); a.classList.toggle('has-img',!!x.av);
      el('pkName').innerHTML=esc(x.name)+(x.country?'<span class="lb-flag">'+flagTxt(x.country)+'</span>':'')+(x.sub?' <i class="sub-badge" title="'+esc(tr2('FTM subscriber'))+'"></i>':'');
      var sb=[]; if(x.country) sb.push(esc(countryName(x.country))); var st=seenTxt(x); if(st) sb.push('<span class="'+(x.seen&&Date.now()-Date.parse(x.seen)<300000?'on':'')+'">'+esc(st)+'</span>');
      el('pkSub').innerHTML=sb.join(' &middot; ');
      var tg=[]; if(x.sub) tg.push('<span class="gold">'+esc(tr2('FTM subscriber'))+'</span>'); if(x.followsYou) tg.push('<span>'+esc(tr2('Follows you'))+'</span>');
      var be=F.boardEntry?F.boardEntry(x.name):null; if(be&&be.rank) tg.push('<span class="gold">'+esc(tr2('Leaderboard'))+' #'+be.rank+'</span>');
      el('pkTags').innerHTML=tg.join('');
      el('pkBio').textContent=x.bio||'';
      var since=''; try{ since=x.since?new Date(x.since).toLocaleDateString(LNG(),{month:'short',year:'numeric'}):'—'; }catch(e){ since='—'; }
      el('pkStats').innerHTML='<div><b>'+(x.followers||0)+'</b><span>'+esc(tr2('followers'))+'</span></div><div><b>'+(x.followingCount||0)+'</b><span>'+esc(tr2('following'))+'</span></div><div><b>'+esc(since)+'</b><span>'+esc(tr2('Member since'))+'</span></div>'; el('pkStats').insertAdjacentHTML('afterbegin','<div class="pk-posts" role="button" tabindex="0"><b>'+(x.posts||0)+'</b><span>'+esc(tr2('Posts'))+'</span></div>');
      var f=el('pkFollow'); f.textContent=tr2(x.following?'Following':'Follow'); f.className='follow'+(x.following?' on':'');
      el('pkMenu').hidden=true;
      renderAbout(x);
    }
    function renderAbout(x){
      var box=el('pkAbout'); if(!box) return;
      var rows=[], g=null;
      try{ g=memGain(x); }catch(e){ g=null; }
      if(x.country) rows.push([tr2('From'), esc(countryName(x.country)||x.country)+' <span class="lb-flag">'+flagTxt(x.country)+'</span>']);
      var since=''; try{ since=x.since?new Date(x.since).toLocaleDateString(LNG(),{month:'long',year:'numeric'}):''; }catch(e){ since=''; }
      if(since) rows.push([tr2('With FTM since'), esc(since)]);
      if(typeof g==='number'&&isFinite(g)) rows.push([tr2('Profit so far'), (g>=0?'+':'')+g.toFixed(2)+'%']);
      if(x.risk) rows.push([tr2('Risk profile'), esc(tr2(x.risk))]);
      var be=F.boardEntry?F.boardEntry(x.name):null;
      if(be&&be.rank) rows.push([tr2('Leaderboard'), '#'+be.rank]);
      if(x.reach) rows.push([tr2('Reach them'), esc(x.reach)]);
      if(x.link) rows.push([tr2('Link'), '<a href="'+esc(x.link)+'" target="_blank" rel="noopener nofollow">'+esc(String(x.link).replace(/^https?:\/\//,'').slice(0,42))+'</a>']);
      if(x.bio) rows.push([tr2('About'), esc(x.bio)]);
      var html=rows.map(function(r){ return '<div class="pk-ab"><span>'+esc(r[0])+'</span><b>'+r[1]+'</b></div>'; }).join('');
      if(!html) html='<div class="pk-ab pk-note">'+esc(tr2('This member has not shared anything else yet.'))+'</div>';
      if(CM.staff&&x.email) html+='<button type="button" class="pk-staff" id="pkStaff" data-mail="'+esc(x.email)+'">'+esc(tr2('Open in FTM staff'))+'</button>';
      box.innerHTML=html;
    }
    function pkSeg(which){
      var a=el('pkSegAbout'), p=el('pkSegPosts'), box=el('pkAbout');
      if(!a||!p||!box) return;
      var on=which==='about';
      box.hidden=!on; a.classList.toggle('on',on); p.classList.toggle('on',!on);
      a.setAttribute('aria-selected',on?'true':'false'); p.setAttribute('aria-selected',on?'false':'true');
      el('pkBio').hidden=on; el('pkStats').hidden=on;
    }
    function openPeek(id){ if(!id||blocked(id)) return; pkId=id; if(CM.emoClose) CM.emoClose(); if(!member(id)) return; pkSeg('posts'); renderPeek(); el('cPeek').hidden=false; el('pkX').focus({preventScroll:true});
      if(LIVE()) capi('profile',{mid:id}).then(function(j){ var m=j.member, x=member(id); if(!m||!x) return; Object.assign(x,{name:m.nickname,country:m.country||'',flag:flagOf(m.country),bio:m.bio||'',av:m.av||null,sub:!!m.sub,seen:m.seen||null,since:m.since||null,following:!!m.following,followsYou:!!m.follows_you,followers:m.followers||0,followingCount:m.following_count||0,posts:m.posts||0,risk:m.risk||'',link:m.link||'',reach:m.reach||'',email:j.staff_email||''});
        if(!M.some(function(q){return q.id===id;})){ CM.extra=CM.extra||{}; CM.extra[id]=x; } if(pkId===id) renderPeek(); }).catch(function(){}); }
    F.openPeek=openPeek;
    function cmToast(msg){ var t=document.createElement('div'); t.className='ftm-toast'; t.textContent=msg; document.body.appendChild(t); setTimeout(function(){ t.style.transition='opacity .4s'; t.style.opacity='0'; setTimeout(function(){ t.remove(); },450); },4200); }
    F.communitySync=function(){ if(!LIVE()) return Promise.resolve(); return capi('me').then(function(){ return capi('lbsync'); }).catch(function(){}); };
    F.openMemberByNick=function(nick){ if(!LIVE()||!nick) return;
      capi('find',{nickname:nick}).then(function(j){
        if(j.self){ F.showView('community'); return; }
        var m=j.member; if(!m||!m.mid) throw Object.assign(new Error('NOT_FOUND'),{code:'NOT_FOUND'});
        if(blocked(m.mid)) return;
        CM.extra=CM.extra||{}; var x=member(m.mid); if(!x){ x={id:m.mid}; CM.extra[m.mid]=x; }
        Object.assign(x,{name:m.nickname,country:m.country||'',flag:flagOf(m.country),bio:m.bio||'',av:m.av||null,sub:!!m.sub,seen:m.seen||null,since:m.since||null,following:!!m.following,followsYou:!!m.follows_you,followers:m.followers||0,followingCount:m.following_count||0,posts:m.posts||0,gain:x.gain==null?null:x.gain});
        F.showView('community'); setTimeout(function(){ openPeek(m.mid); },80);
      }).catch(function(e){ cmToast((e&&e.code)==='NOT_FOUND'?tr2('This member has no Community profile yet.'):cerr(e)); });
    };
    el('pkX').addEventListener('click',closePeek);
    el('cPeek').addEventListener('click',function(e){ if(e.target===this) closePeek(); });
    el('pkStats').addEventListener('click',function(e){ if(!e.target.closest('.pk-posts')||!pkId) return; var x=member(pkId); closePeek(); F.feedScope(pkId, x?x.name:''); });
    el('pkSegAbout').addEventListener('click',function(){ pkSeg('about'); });
    el('pkSegPosts').addEventListener('click',function(){ if(el('pkAbout').hidden&&pkId){ var x=member(pkId); closePeek(); F.feedScope(pkId, x?x.name:''); return; } pkSeg('posts'); });
    el('pkAbout').addEventListener('click',function(e){
      var b=e.target.closest('#pkStaff'); if(!b) return;
      var mail=b.getAttribute('data-mail')||''; closePeek();
      F.showView('staff'); if(F.staffLookup&&mail) setTimeout(function(){ F.staffLookup(mail); },260);
    });
    el('pkMore').addEventListener('click',function(){ var m=el('pkMenu'); m.hidden=!m.hidden; });
    el('pkMenu').addEventListener('click',function(e){ var b=e.target.closest('[data-pk]'); if(!b||!pkId) return; var id=pkId; closePeek(); if(b.dataset.pk==='report') openReport(id); else doBlock(id); });
    el('pkFollow').addEventListener('click',function(){ var x=member(pkId); if(!x) return; x.following=!x.following; x.followers=Math.max(0,(x.followers||0)+(x.following?1:-1)); renderPeek(); renderMembers(); renderOverview(); if(LIVE()) capi(x.following?'follow':'unfollow',{mid:x.id}).then(function(){ liveLoad(true); }).catch(function(){}); });
    el('pkMsg').addEventListener('click',function(){ var id=pkId, x=member(id); if(!x) return; closePeek(); openThread=id; CM.reply=null; showReply();
      if(!T.some(function(t){return t.id===id;})) T.unshift({id:id,msgs:[],name:x.name,pending:true});
      showTab('messages'); renderChat(); loadThread(id); setTimeout(function(){ el('cChatInput').focus(); },50); });
    el('cChatLog').addEventListener('click',function(e){ var b=e.target.closest('[data-retry]'); if(!b) return; var th=T.filter(function(t){return t.id===openThread;})[0]; if(!th) return; var m=th.msgs.filter(function(x){ return x.failed&&String(x.lt)===b.dataset.retry; })[0]; if(m&&m.retry){ m.failed=false; m.sending=true; renderChat(); m.retry(); } });
    el('cChatForm').addEventListener('submit',function(e){
      e.preventDefault();
      var v=el('cChatInput').value.trim(); if(!v||!openThread)return;
      var th=T.filter(function(t){return t.id===openThread;})[0];
      if(LIVE()){ var ce=el('cChatErr'), inp=el('cChatInput'), rp=CM.reply&&CM.reply.t, tid=openThread;
        var lm={from:'me', text:v.replace(/[<>]/g,''), t:'', sending:true, lt:Date.now()}; if(rp){ var rq0=msgByT(rp); if(rq0) lm.reply={from:rq0.from,text:rq0.text,t:rq0.t}; }
        th.msgs.push(lm); inp.value=''; CM.tyAt=0; CM.reply=null; showReply(); if(ce) ce.hidden=true; renderChat(); inp.focus();
        var go=function(){ lm.sending=true; lm.failed=false; capi('send',{mid:tid,text:v,reply:rp||undefined}).then(function(j){ var i=th.msgs.indexOf(lm); if(i!==-1) th.msgs[i]=j.message; else th.msgs.push(j.message); th.pending=false; if(openThread===tid) renderChat(); liveLoad(false); })
          .catch(function(e){ var c=e&&e.code, hard=c&&!/^HTTP_5|FAILED|TIMEOUT|ABORT|NETWORK/i.test(c); lm.sending=false; if(hard){ var i=th.msgs.indexOf(lm); if(i!==-1) th.msgs.splice(i,1); if(!inp.value) inp.value=v; } else { lm.failed=true; lm.retry=go; } if(openThread===tid) renderChat(); if(ce){ ce.textContent=cerr(e); ce.hidden=false; } }); };
        go(); return; }
      var lm={from:'me', text:v.replace(/[<>]/g,''), t:new Date().toISOString()}; if(CM.reply){ var rq=msgByT(CM.reply.t); if(rq) lm.reply={from:rq.from,text:rq.text,t:rq.t}; CM.reply=null; showReply(); } th.msgs.push(lm);
      el('cChatInput').value=''; renderChat();
    });

    function syncToggle(){
      var t=el('cVisToggle');
      t.setAttribute('aria-checked', P.visible?'true':'false');
    }
    (function(){ var cs=el('cCountrySel'); if(!cs) return; var CC='AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PS PA PG PY PE PH PL PT PR QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW'.split(' ');
      var L=CC.map(function(c){ return [c,countryName(c)]; }).sort(function(a,b){ return String(a[1]).localeCompare(String(b[1])); });
      cs.innerHTML='<option value="">'+esc(tr2('Choose your country'))+'</option>'+L.map(function(x){ return '<option value="'+x[0]+'">'+flagTxt(x[0])+' '+esc(x[1])+'</option>'; }).join(''); cs.value=P.country||''; })();
    F.countryCombo=function(sel){ if(!sel||sel.dataset.combo) return; sel.dataset.combo='1';
      var fold=function(x){ return String(x||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase(); };
      var en=function(c){ try{ return new Intl.DisplayNames(['en'],{type:'region'}).of(c); }catch(e){ return c; } };
      var opts=[].slice.call(sel.options).filter(function(o){ return o.value; }).map(function(o){ var nm=countryName(o.value); return {c:o.value,label:o.textContent,f:fold(nm),e:fold(en(o.value))}; });
      var w=document.createElement('div'); w.className='cc-box'; sel.parentNode.insertBefore(w,sel); w.appendChild(sel); sel.classList.add('cc-native'); sel.tabIndex=-1; sel.setAttribute('aria-hidden','true');
      var inp=document.createElement('input'); inp.type='text'; inp.className='cc-in'; inp.autocomplete='off'; inp.spellcheck=false; inp.setAttribute('role','combobox'); inp.setAttribute('aria-expanded','false'); inp.placeholder=tr2('Type your country');
      if(sel.id){ var lb=document.querySelector('label[for="'+sel.id+'"]'); if(lb){ inp.id=sel.id+'Q'; lb.htmlFor=inp.id; } }
      var list=document.createElement('div'); list.className='cc-list'; list.setAttribute('role','listbox'); list.hidden=true;
      w.insertBefore(inp,sel); w.appendChild(list);
      var hi=0, shown=[];
      function show(){ var o=opts.filter(function(x){ return x.c===sel.value; })[0]; inp.value=o?o.label:''; }
      function draw(){ var q=fold(inp.value.trim()); shown=!q?opts:opts.filter(function(x){ return x.f.indexOf(q)!==-1||x.e.indexOf(q)!==-1||x.c.toLowerCase()===q; }).sort(function(a,b){ var sa=(a.f.indexOf(q)===0||a.e.indexOf(q)===0)?0:1, sb=(b.f.indexOf(q)===0||b.e.indexOf(q)===0)?0:1; return sa-sb; });
        hi=Math.min(hi,Math.max(0,shown.length-1));
        list.innerHTML=shown.length?shown.map(function(x,i){ return '<div role="option" class="cc-o'+(i===hi?' on':'')+(x.c===sel.value?' sel':'')+'" data-c="'+x.c+'">'+esc(x.label)+'</div>'; }).join(''):'<div class="cc-none">'+esc(tr2('No country found'))+'</div>';
        var on=list.querySelector('.cc-o.on'); if(on&&on.scrollIntoView) on.scrollIntoView({block:'nearest'}); }
      function open(){ if(!list.hidden) return; list.hidden=false; inp.setAttribute('aria-expanded','true'); hi=0; inp.value=''; draw(); }
      function close(){ list.hidden=true; inp.setAttribute('aria-expanded','false'); show(); }
      function pick(c){ desc.set.call(sel,c); sel.dispatchEvent(new Event('change',{bubbles:true})); close(); inp.blur(); }
      var desc=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');
      Object.defineProperty(sel,'value',{configurable:true,get:function(){ return desc.get.call(sel); },set:function(v){ desc.set.call(sel,v); if(list.hidden) show(); }});
      inp.addEventListener('focus',open); inp.addEventListener('click',open);
      inp.addEventListener('input',function(){ if(list.hidden){ list.hidden=false; inp.setAttribute('aria-expanded','true'); } hi=0; draw(); });
      inp.addEventListener('keydown',function(e){ if(e.key==='ArrowDown'||e.key==='ArrowUp'){ e.preventDefault(); if(list.hidden) open(); hi=Math.max(0,Math.min(shown.length-1,hi+(e.key==='ArrowDown'?1:-1))); draw(); }
        else if(e.key==='Enter'){ e.preventDefault(); if(shown[hi]) pick(shown[hi].c); } else if(e.key==='Escape'){ close(); inp.blur(); } });
      list.addEventListener('mousedown',function(e){ e.preventDefault(); var o=e.target.closest('[data-c]'); if(o) pick(o.dataset.c); });
      inp.addEventListener('blur',function(){ setTimeout(function(){ if(document.activeElement!==inp) close(); },120); });
      show();
    };
    (function(){ var form=el('kycName'); if(!form) return;
      if(F.kycOn==null) F.kycOn=true;
      var K={p:null,sel:{},loaded:false,who:null}, TIER={CONSERVATIVE:'Conservative',BALANCED:'Balanced',GROWTH:'Growth'}, LOC={'10':'CONSERVATIVE','25':'BALANCED','35':'GROWTH'};
      var api=function(path,o){ return F.remote.api(path,o); };
      el('kycCountry').innerHTML=el('cCountrySel').innerHTML;
      if(F.countryCombo){ F.countryCombo(el('cCountrySel')); F.countryCombo(el('kycCountry')); }
      function filled(){ var n=0; if(el('kycName').value.trim()) n++; if(el('kycCountry').value) n++; ['goal','experience','drawdown_comfort'].forEach(function(k){ if(K.sel[k]!=null&&K.sel[k]!=='') n++; }); return n; }
      function paint(){
        var n=filled(); el('kycCount').textContent=n+'/5'; el('kycArc').style.strokeDashoffset=String(119.4*(1-n/5));
        var qs=document.querySelectorAll('.kyc-q'); [el('kycName').value.trim(),el('kycCountry').value,K.sel.goal,K.sel.experience,K.sel.drawdown_comfort].forEach(function(v,i){ if(qs[i]) qs[i].classList.toggle('ok',v!=null&&v!==''); });
        document.querySelectorAll('.kyc-tiles').forEach(function(g){ var k=g.dataset.k; g.querySelectorAll('button').forEach(function(b){ var on=String(K.sel[k])===b.dataset.v; b.classList.toggle('on',on); b.setAttribute('aria-pressed',on?'true':'false'); }); });
        var dc=K.sel.drawdown_comfort, t=(K.p&&K.p.suggested_tier&&String(K.p.drawdown_comfort)===String(dc))?K.p.suggested_tier:LOC[String(dc)];
        el('kycHint').hidden=!t; if(t) el('kycTier').textContent=tr2(TIER[t]||t);
        var done=!!(K.p&&(K.p.kyc_completed||K.p.completed_at));
        el('kycDone').hidden=!done; if(done&&K.p.completed_at){ try{ el('kycDoneAt').textContent=new Date(K.p.completed_at).toLocaleDateString(document.documentElement.lang||undefined,{day:'numeric',month:'long',year:'numeric'}); }catch(e){} }
        badge(done);
      }
      function badge(done){ var live=LIVE()&&F.kycOn; document.querySelectorAll('.app-nav-item[data-view="kyc"]').forEach(function(n){ n.hidden=!F.kycOn; }); el('kycDot').hidden=!!done; el('kycOk').hidden=!done;
        var ban=el('kycBan'), last=0; try{ last=+localStorage.getItem('ftm_kyc_ban')||0; }catch(e){}
        if(ban) ban.hidden=!(live&&K.loaded&&!done&&Date.now()-last>7*864e5); }
      F.myCountry=function(){ return (K.p&&K.p.country)||''; };
      F.myName=function(){ return (K.p&&K.p.full_name_saved&&K.p.full_name)||(K.p&&K.p.full_name)||''; };
      function fill(p){ K.p=p||{}; K.sel={goal:K.p.goal||null,experience:K.p.experience||null,drawdown_comfort:K.p.drawdown_comfort!=null?String(K.p.drawdown_comfort):null};
        if(document.activeElement!==el('kycName')) el('kycName').value=K.p.full_name||(F.session&&F.session.name)||'';
        el('kycCountry').value=K.p.country?String(K.p.country).toUpperCase():''; paint(); }
      function load(force){ if(!LIVE()||!F.remote.api) { paint(); return Promise.resolve(); } var who=F.session&&F.session.email; if(!force&&K.loaded&&K.who===who) return Promise.resolve();
        K.who=who; if(F.auth&&F.auth.getMeta) F.auth.getMeta().then(function(m){ var bi=el('kycBirthday'); if(bi&&document.activeElement!==bi) bi.value=/^\d{4}-\d{2}-\d{2}$/.test(m.birthday||'')?m.birthday:''; }); return api('/kyc-profile').then(function(j){ K.loaded=true; fill((j&&j.profile)||{}); }).catch(function(){ paint(); }); }
      F.kycLoad=load;
      document.querySelectorAll('.kyc-tiles').forEach(function(g){ g.addEventListener('click',function(e){ var b=e.target.closest('button'); if(!b) return; K.sel[g.dataset.k]=b.dataset.v; el('kycMsg').hidden=true; paint(); }); });
      el('kycName').addEventListener('input',function(){ el('kycMsg').hidden=true; paint(); }); el('kycCountry').addEventListener('change',function(){ el('kycMsg').hidden=true; paint(); });
      var KERR={UNAUTHENTICATED:'Your session has expired. Log in again and retry.',ENGINE_UNREACHABLE:'FTM cannot reach its engine right now. Your answers are not saved yet.',NOT_FOUND:'FTM has no profile for this account yet. Talk to FTM support and we will open it.',BAD_RESPONSE:'Connection hiccup. Check your signal and try again.',VALIDATION_FAILED:'Please check your answers and try again.',RATE_LIMIT:'You have saved several times just now. Please try again in a minute.'};
      var KSTAT={401:'UNAUTHENTICATED',404:'NOT_FOUND',422:'VALIDATION_FAILED',429:'RATE_LIMIT',502:'ENGINE_UNREACHABLE',503:'ENGINE_UNREACHABLE',504:'ENGINE_UNREACHABLE'};
      function kerr(e){ var c=(e&&e.code)||'', st=e&&e.status;
        if(!KERR[c] && KSTAT[st]) c=KSTAT[st];
        if(!KERR[c]){ try{ navigator.sendBeacon('/api/v1/client-log', JSON.stringify({ev:'kyc_error', reason:String((e&&e.code)||'FAILED')+' '+String(st||''), live:true, at:new Date().toISOString()})); }catch(x){}
          return tr2('Something went wrong. Please try again.'); }
        return tr2(KERR[c]); }
      el('kycSave').addEventListener('click',function(){ var msg=el('kycMsg'), btn=this, say=function(t,bad){ msg.textContent=t; msg.style.color=bad?'#c81e2b':'#1f8a5b'; msg.hidden=false; };
        if(!LIVE()||!F.remote.api){ say(tr2('Log in to save your answers.'),true); return; }
        var b={}, nm=el('kycName').value.trim(), cc=el('kycCountry').value, prev=K.p||{};
        if(nm) b.full_name=nm; else if(prev.full_name_saved) b.full_name=null;
        if(cc) b.country=cc; else if(prev.country) b.country=null;
        ['goal','experience'].forEach(function(k){ if(K.sel[k]) b[k]=K.sel[k]; });
        if(K.sel.drawdown_comfort) b.drawdown_comfort=+K.sel.drawdown_comfort;
        btn.disabled=true;
        var bdv=(el('kycBirthday')||{}).value||''; if(F.auth&&F.auth.saveMeta&&(/^\d{4}-\d{2}-\d{2}$/.test(bdv)||bdv==='')) F.auth.saveMeta({birthday:bdv||null});
        api('/kyc-profile',{method:'PUT',body:b}).then(function(j){ btn.disabled=false; K.loaded=true; if(j&&j.profile) fill(j.profile); else return load(true);
            var n=filled(); say(n===5?tr2('Thank you. Your KYC is complete.'):tr2('Saved. You can finish the rest any time.'));
            if(F.renderBoard) setTimeout(F.renderBoard,300); })
          .catch(function(e){ btn.disabled=false; say(kerr(e),true); });
      });
      el('kycBanGo').addEventListener('click',function(){ F.showView('kyc'); });
      el('kycBanX').addEventListener('click',function(){ try{ localStorage.setItem('ftm_kyc_ban',String(Date.now())); }catch(e){} el('kycBan').hidden=true; });
      var nav=document.querySelector('.app-nav-item[data-view="kyc"]'); if(nav) nav.addEventListener('click',function(){ load(true); });
      F.kycPaint=paint; paint(); setInterval(function(){ if(F.kycOn&&LIVE()&&(!K.loaded||K.who!==(F.session&&F.session.email))) load(); },2500);
    })();
    (function(){
      var cur={}, seen=null, who=null, MONO={metrics:1,perf:1,calendar:1,sessions:1};
      function key(){ return 'ftm_nav_seen_'+(F.session&&F.session.email||''); }
      function loadSeen(){ who=F.session&&F.session.email; try{ seen=JSON.parse(localStorage.getItem(key())||'{}')||{}; }catch(e){ seen={}; } }
      function save(){ try{ localStorage.setItem(key(),JSON.stringify(seen)); }catch(e){} }
      function acct(){ var v=F.viewedAccount&&F.viewedAccount(); return v?String(v.id||v.number||''):''; }
      function newest(){ var L=F.data.closed||[], m=0; for(var i=0;i<L.length;i++){ var t=+new Date(L[i].closeTime)||0; if(t>m) m=t; } return m; }
      function active(){ var on=document.querySelector('#appView .app-nav-item.is-on'); return on?on.dataset.view:''; }
      function shown(){ var a=document.getElementById('appView'); return !!(a&&!a.hidden&&a.getClientRects().length&&!document.hidden); }
      function k(v){ return MONO[v]?v+':'+acct():v; }
      F.navSignal=function(v,sig){ if(sig==null||sig==='') return; cur[k(v)]=sig; paint(); };
      function paint(){
        if(!LIVE()){ document.querySelectorAll('#appView .app-nav-item.has-new').forEach(function(n){ n.classList.remove('has-new'); }); return; }
        if(seen===null||who!==(F.session&&F.session.email)) loadSeen();
        var t=newest(); if(t||(F.data.accounts||[]).length) ['metrics','perf','calendar','sessions'].forEach(function(v){ cur[k(v)]=t; });
        var A=F.data.accounts||[]; if(A.length) cur.accounts=A.map(function(a){ return [a.id||a.number,a.status||a.display_status||'',a.active?1:0].join('/'); }).join('|');
        var act=active(), vis=shown(), dirty=false;
        Object.keys(cur).forEach(function(kk){ var v=kk.split(':')[0];
          if(seen[kk]===undefined || (vis&&act===v)){ if(seen[kk]!==cur[kk]){ seen[kk]=cur[kk]; dirty=true; } } });
        if(dirty) save();
        document.querySelectorAll('#appView .app-nav-item[data-view]').forEach(function(n){ var v=n.dataset.view, kk=k(v), c=cur[kk], s0=seen[kk];
          var news=c!==undefined&&s0!==undefined&&(MONO[v]?(+c>+s0):(c!==s0)); n.classList.toggle('has-new',!!news&&!(vis&&act===v)); });
      }
      F.navPaint=paint;
      document.querySelectorAll('#appView .app-nav-item').forEach(function(b){ b.addEventListener('click',function(){ setTimeout(paint,0); }); });
      document.addEventListener('visibilitychange',function(){ if(!document.hidden) paint(); });
      setInterval(paint,2000);
      function bg(){ if(!LIVE()||document.hidden) return;
        Promise.all([capi('threads'),capi('me')]).then(function(r){ var th=(r[0].threads||[]).filter(function(t){ return t.from==='them'; }).map(function(t){ return t.mid+'@'+t.t; }).sort().join('|'); F.navSignal('community',th+'#'+(r[1].followers||0)+'#'+(r[1].notif_unread||0)); if(F.notifBadge) F.notifBadge(r[1].notif_unread||0); if(r[1].mid){ CM.mid=r[1].mid; CM.em=(F.session&&F.session.email)||''; P.av=(r[1].profile&&r[1].profile.av)||null; if(!P.handle&&r[1].profile) P.handle=r[1].profile.nickname||''; sbAv(); } }).catch(function(){});
        if(F.remote&&F.remote.api) F.remote.api('/leaderboard?board=SINCE_CONNECT').then(function(j){ var R=(j&&(j.entries||j.rows||j.leaderboard))||[]; F.navSignal('board',R.map(function(e){ return (e.rank==null?'-':e.rank)+e.nickname; }).join('|')); }).catch(function(){}); }
      F.navCheck=bg;       setTimeout(bg,4000); setInterval(bg,30000);
    })();
    (function(){ var f=el('cAvFile'), msg=el('cAvMsg'), del=el('cAvDel'); if(!f) return;
      var say=function(t,bad){ msg.textContent=t; msg.style.color=bad?'#c81e2b':'#1f8a5b'; msg.hidden=!t; };
      f.addEventListener('change',function(){ var file=f.files&&f.files[0]; f.value=''; if(!file) return; if(!LIVE()){ say(tr2('Log in to change your photo.'),true); return; } if(!P.handle){ say(tr2('Save your community profile first (My profile).'),true); return; }
        say(''); F.photoEdit(file,{circle:true,size:400}).then(function(c){ if(!c) return; say(tr2('Uploading…')); var q=0.88, d=c.toDataURL('image/jpeg',q); while(d.length>380000&&q>0.5){ q-=0.08; d=c.toDataURL('image/jpeg',q); }
          capi('avatar',{image:d}).then(function(j){ P.av=j.av; sbAv(); say(tr2('Photo updated.')); renderOverview(); liveLoad(true); }).catch(function(e){ say(cerr(e),true); }); }).catch(function(){ say(tr2('That file is not a picture we can read.'),true); }); });
      del.addEventListener('click',function(){ if(!LIVE()||!P.av) return; capi('avatar',{remove:true}).then(function(){ P.av=null; sbAv(); say(tr2('Photo removed.')); renderOverview(); liveLoad(true); }).catch(function(e){ say(cerr(e),true); }); }); })();
    (function(){ var q=el('cSearch'); if(q) q.addEventListener('input',function(){ renderMembers(); }); })();
    el('cName').value=P.handle;
    el('cBio').value=P.bio;
    syncToggle();
    el('cVisToggle').addEventListener('click',function(){
      P.visible=!P.visible; syncToggle(); renderOverview();
      if(LIVE() && P.handle) capi('save',{nickname:P.handle, bio:P.bio||'', country:P.country||'', visible:P.visible}).then(function(){ liveLoad(true); }).catch(function(e){ var sv=el('cSaved'); sv.textContent=cerr(e); sv.style.color='#c81e2b'; sv.hidden=false; });
      if(F.renderBoard)F.renderBoard();
    });
    el('cSave').addEventListener('click',function(){
      if(LIVE()){ var sv=el('cSaved'), btn=this; btn.disabled=true; sv.textContent=tr2('Saving…'); sv.style.color='#5b6378'; sv.hidden=false;
        var ctry=(el('cCountrySel')||{}).value||''; P.country=ctry; P.flag=flagOf(ctry);
        capi('save',{nickname:el('cName').value.trim(), bio:el('cBio').value.trim(), country:ctry, visible:P.visible, risk:(el('cRisk')||{}).value||'', link:((el('cLink')||{}).value||'').trim(), reach:((el('cReach')||{}).value||'').trim()}).then(function(j){ btn.disabled=false; P.handle=j.profile.nickname; P.bio=j.profile.bio; sv.textContent=tr2('Saved.'); sv.style.color='#1f8a5b'; sv.hidden=false; renderOverview(); liveLoad(true); setTimeout(function(){ sv.hidden=true; },2600); })
          .catch(function(e){ btn.disabled=false; sv.textContent=cerr(e); sv.style.color='#c81e2b'; sv.hidden=false; });
        return; }
      P.handle=el('cName').value.trim()||P.handle;
      P.bio=el('cBio').value.trim();
      renderOverview(); el('cSaved').hidden=false;
      setTimeout(function(){ el('cSaved').hidden=true; },2600);
    });

    var mpId=null;
    function slug(n){ return n.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); }
    function renderMember(){
      var x=member(mpId); if(!x)return;
      var b=F.boardEntry ? F.boardEntry(x.name) : null;
      el('mpAvatar').innerHTML=avatarIn(x); el('mpAvatar').classList.toggle('has-img',!!x.av);
      el('mpName').textContent=x.name;
      el('mpName').innerHTML=esc(x.name)+(x.flag?'<span class="lb-flag">'+x.flag+'</span>':''); el('mpCountry').textContent=x.country?countryName(x.country):'';
      el('mpBio').textContent=x.bio || 'This member has not written anything about themselves yet.';
      var f=el('mpFollow'); f.textContent=x.following?'Following':'Follow'; f.className='follow'+(x.following?' on':'');
      var rows=[];
      if(b){
        rows.push(['Leaderboard rank','#'+b.rank+' of '+b.total]);
        rows.push(['Gain', (b.entry.gain>=0?'+':'')+b.entry.gain.toFixed(2)+'%']);
        rows.push(['Account size', fmtMoney(b.entry.size)]);
        rows.push(['Equity', fmtMoney(b.entry.equity)]);
      } else if(x.gain!=null){
        rows.push(['Gain', (x.gain>=0?'+':'')+x.gain.toFixed(2)+'%']);
      }
      el('mpStats').innerHTML = rows.length
        ? rows.map(function(r){ return '<div><dt>'+r[0]+'</dt><dd>'+r[1]+'</dd></div>'; }).join('')
        : '<p class="hint">No account figures to show yet.</p>';
    }
    function fmtMoney(n){ return F.moneyIn(Math.round(n),0,F.data.account.currency); }
    F.openMemberProfile=function(name){
      if(name==='You'){ F.showView('community'); showTab('profile'); return; }
      var x=null;
      for(var i=0;i<M.length;i++){ if(M[i].name===name){ x=M[i]; break; } }
      if(!x){
        var row=null; (F.data.leaderboard||[]).forEach(function(r){ if(r.name===name) row=r; });
        if(!row) return;
        x={id:slug(name), name:name, flag:row.flag, country:row.country, bio:'', gain:null, following:false};
        M.push(x);
      }
      if(blocked(x.id)) return;
      mpId=x.id;
      F.showView('community');
      showTab('member');
    };
    el('mpBack').addEventListener('click',function(){ F.showView('board'); });
    el('mpFollow').addEventListener('click',function(){
      var x=member(mpId); if(!x)return; x.following=!x.following; renderMember(); renderOverview();
    });
    el('mpMsg').addEventListener('click',function(){
      if(!mpId)return; openThread=mpId;
      if(!T.some(function(t){return t.id===openThread;})) T.push({id:openThread,msgs:[]});
      showTab('messages'); renderChat();
    });

    function showTab(name){ if(typeof LIVE==='function' && LIVE() && typeof liveLoad==='function' && (arguments[0]==='discover'||arguments[0]==='messages'||arguments[0]==='overview')) setTimeout(function(){ liveLoad(true); },0);
      document.querySelectorAll('.ctab').forEach(function(t){ t.hidden = t.dataset.tab!==name; });
      document.querySelectorAll('#cTabs button').forEach(function(b){ b.classList.toggle('is-on', b.dataset.tab===name); });
      if(name==='overview')renderOverview();
      if(name==='feed'&&F.feedLoad)F.feedLoad(true);
      if(name==='notifs'&&F.notifsLoad)F.notifsLoad(true);
      if(name==='discover')renderMembers();
      if(name==='ads'&&F.adsLoad)F.adsLoad();
      if(name==='messages')renderChat();
      if(name==='profile')renderBlocked();
      if(name==='member')renderMember();
    }
    el('cTabs').addEventListener('click',function(e){
      var b=e.target.closest('button'); if(b){ F._cmTab=b.dataset.tab; showTab(b.dataset.tab); }
    });

    F.renderCommunity=function(){ showTab(F._cmTab||'overview'); };
    document.querySelectorAll('.app-nav-item[data-view="community"]').forEach(function(b){
      b.addEventListener('click',function(){ F._cmTab='overview'; showTab('overview'); });
    });
  })();

  (function(){
    var F=window.FTM, tf=document.getElementById('curveTF');
    if(!F||!tf)return;
    tf.addEventListener('click',function(e){
      var b=e.target.closest('button'); if(!b)return;
      this.querySelectorAll('button').forEach(function(x){x.classList.remove('is-on');});
      b.classList.add('is-on');
      F.curveRange=b.dataset.r;
      F.curveZoomLevel=0;
      F.render();
    });
  })();

  (function(){
    var h=document.getElementById('appHome'); if(!h)return;
    h.addEventListener('click',function(e){
      e.preventDefault();
      var app=document.getElementById('appView'); if(app)app.hidden=true;
      document.body.style.overflow='';
      try{ sessionStorage.removeItem('ftm_in_app'); sessionStorage.removeItem('ftm_view'); sessionStorage.removeItem('ftm_staff_tab'); }catch(e2){}
      window.scrollTo({top:0,behavior:'instant'});
      if(history.replaceState)history.replaceState(null,'',location.pathname+location.search);
    });
  })();

  (function(){
    var input=document.getElementById('appBroker'), list=document.getElementById('bkList'), hint=document.getElementById('bkHint');
    if(!input||!list)return;

    var SERVERS=[
      'Deriv-Demo','Deriv-Server','Deriv-Server-02','DerivBVI-Server','DerivSVG-Server','DerivSVG-Server-02','DerivVU-Server','DerivVU-Server-02','DerivVU-Server-03','Exness-MT5Real','Exness-MT5Real2','Exness-MT5Real3','Exness-MT5Trial','FPMarketsKE-Demo','FPMarketsKE-Demo2','FPMarketsKE-Live','FPMarketsKE-Live2','FPMarketsLtd-Demo2','FPMarketsLtd-Live2','FTMO-Demo','FTMO-Server','FTMO-Server2','FTMO-Server3','FTMO-Server4','FTMO-Server5','Fundedelite-Server','FundedNext-Server','FundedNext-Server 2','FundedNext-Server 3','FundedTraderMarkets-Server','FundedTradingPlus-Live','GoatFunded-Server','GoldenFortuneDerivatives-Server','HFMarketsGlobal-Demo','HFMarketsGlobal-Live1','ICDX-Demo','ICDX-Live','ICMarketsEU-Demo','ICMarketsEU-MT5-5','ICMarketsInternational-Demo','ICMarketsInternational-MT5','ICMarketsInternational-MT5-2','ICMarketsInternational-MT5-4','KudoFunded-Server','MetaQuotes-Demo','Pepperstone-Demo','Pepperstone-MT5-Live01','PPDExchange-Demo','PPDExchange-Live','RoboForex-ECN','RoboForex-Pro','Tickmill-Demo','Tickmill-Live','VantageMarkets-Demo','VantageMarkets-Live'
    ].sort(function(a,b){ return a.toLowerCase()<b.toLowerCase()?-1:1; });
    var chosen='', hl=-1, items=[];

    function esc(t){ return t.replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
    function mark(name,q){
      if(!q)return esc(name);
      var i=name.toLowerCase().indexOf(q.toLowerCase());
      return i<0?esc(name):esc(name.slice(0,i))+'<mark>'+esc(name.slice(i,i+q.length))+'</mark>'+esc(name.slice(i+q.length));
    }
    function build(q){
      q=(q||'').trim(); var ql=q.toLowerCase(), html='';
      items=SERVERS.filter(function(n){ return !ql || n.toLowerCase().indexOf(ql)!==-1; }).map(function(n){ return {name:n}; });
      items.forEach(function(it,i){
        html+='<li class="opt srv'+(it.name===chosen?' sel':'')+'" role="option" data-i="'+i+'" aria-selected="'+(it.name===chosen)+'">'+mark(it.name,q)+'</li>';
      });
      var exact=SERVERS.some(function(n){return n.toLowerCase()===ql;});
      if(q && !exact){
        items.push({name:q, custom:true});
        html+='<li class="opt custom" role="option" data-i="'+(items.length-1)+'">Use server “'+esc(q)+'”</li>';
      }
      if(!items.length) html='<li class="none">Type your server name exactly as your broker gave it.</li>';
      list.innerHTML=html; hl=-1;
      var sel=list.querySelector('.sel'); if(sel) sel.scrollIntoView({block:'nearest'});
    }
    function open(){
      build(input.value===chosen?'':input.value); list.hidden=false; input.setAttribute('aria-expanded','true');
      var sel=list.querySelector('.sel');
      if(sel){ list.scrollTop = sel.offsetTop - list.clientHeight/2 + sel.offsetHeight/2; }
    }
    function adopt(){ var q=input.value.trim(); if(!q||q===chosen) return; var hit=SERVERS.filter(function(n){return n.toLowerCase()===q.toLowerCase();})[0]; items=[{name:hit||q, custom:!hit}]; pick(0); }
    function close(){ list.hidden=true; input.setAttribute('aria-expanded','false'); if(!input.value.trim())input.value=chosen; }
    input.addEventListener('blur',function(){ setTimeout(function(){ if(document.activeElement!==input) adopt(); },150); });
    input.addEventListener('change',adopt);
    function pick(i){
      var it=items[i]; if(!it)return;
      chosen=it.name; input.value=it.name; close();
      hint.textContent = it.custom
        ? 'We will check that “'+it.name+'” is a live MT5 server before FTM MACHINE connects.'
        : (/demo|trial/i.test(it.name) ? 'This is a demo server. FTM MACHINE will trade with virtual money on it.' : 'Server selected. Make sure your account number belongs to this server.');
    }
    function highlight(n){
      var opts=list.querySelectorAll('.opt'); if(!opts.length)return;
      hl=(n+opts.length)%opts.length;
      opts.forEach(function(o,k){ o.classList.toggle('hl',k===hl); });
      opts[hl].scrollIntoView({block:'nearest'});
    }
    input.addEventListener('focus',function(){ input.select(); open(); });
    input.addEventListener('click',function(){ if(list.hidden)open(); });
    input.addEventListener('input',function(){ build(input.value); list.hidden=false; });
    input.addEventListener('keydown',function(e){
      if(list.hidden && (e.key==='ArrowDown'||e.key==='Enter')){ open(); e.preventDefault(); return; }
      if(e.key==='ArrowDown'){ highlight(hl+1); e.preventDefault(); }
      else if(e.key==='ArrowUp'){ highlight(hl-1); e.preventDefault(); }
      else if(e.key==='Enter'){ var o=list.querySelectorAll('.opt')[hl<0?0:hl]; if(o)pick(+o.dataset.i); e.preventDefault(); }
      else if(e.key==='Escape'){ input.value=chosen; close(); }
    });
    list.addEventListener('mousedown',function(e){ var o=e.target.closest('.opt'); if(o){ e.preventDefault(); pick(+o.dataset.i); } });
    document.addEventListener('click',function(e){ if(!e.target.closest('#bkBox'))close(); });
    window.FTM=window.FTM||{}; window.FTM.server=function(){ if(!chosen && input.value.trim()) adopt(); return chosen || input.value.trim(); };
  })();

  (function(){
    var F=window.FTM=window.FTM||{};
    var $=function(id){return document.getElementById(id);};

    var INVEST_URL='https://buy.stripe.com/5kA7uka0Y4t27zWbIN';
    document.querySelectorAll('.js-invest').forEach(function(a){ if(INVEST_URL){ a.href=INVEST_URL; } });

    var RULE={lockMonths:13, share:0.5, withdrawPct:0.2, years:5, currency:'EUR'};
    F.rule=RULE;

    function t(x){ return (window.I18NE&&I18NE.t)?I18NE.t(x):x; }
    function esc(x){ return String(x==null?'':x).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
    function eur(n,dp){ var v=F.nfmt(window.FTM_NUMLOCALE||'en-GB',dp||0).format(Math.abs(n)); return (n<0?'-':'')+v+'€'; }
    function pct(n,d){ return (n>0?'+':'')+n.toFixed(d===undefined?2:d)+'%'; }
    function fmt(d){ return d.toLocaleDateString((window.FTM_LOCALE||'en-GB'),{day:'numeric',month:'long',year:'numeric'}); }
    function fmtS(d){ return d.toLocaleDateString((window.FTM_LOCALE||'en-GB'),{day:'numeric',month:'short',year:'numeric'}); }

    function eligibleOn(joinDate){ return new Date(joinDate.getFullYear(), joinDate.getMonth()+RULE.lockMonths+1, 1); }
    F.eligibleOn=eligibleOn;

    (function seed(){
      function build(seed){
        var v=seed, out=[], idx=100, t=new Date(2025,0,2).getTime(), end=Date.now();
        function rnd(){ v=(v*1103515245+12345)%2147483648; return v/2147483648; }
        while(t<=end){
          var dow=new Date(t).getDay();
          if(dow!==0 && dow!==6){
            var z=(rnd()+rnd()+rnd()+rnd()-2)/0.58;
            idx*=1+0.00068+0.0058*z;
            out.push({t:t, v:idx});
          }
          t+=864e5;
        }
        return out;
      }
      function at(series,time){ var r=series[0]; for(var i=0;i<series.length;i++){ if(series[i].t<=time)r=series[i]; else break; } return r.v; }
      var pool=null;
      for(var sd=1; sd<400 && !pool; sd++){
        var ser=build(sd), a=at(ser,new Date(2025,5,12).getTime()), b=at(ser,new Date(2026,7,1).getTime());
        var r=b/a-1, peak=0, dd=0;
        ser.forEach(function(p){ if(p.v>peak)peak=p.v; dd=Math.max(dd,(peak-p.v)/peak); });
        if(r>0.30 && r<0.46 && dd<0.13 && ser[ser.length-1].v>at(ser,new Date(2026,0,20).getTime())*1.02) pool=ser;
      }
      F.invest={
        pool:pool||build(7),
        sample:[
          {id:'INV-1042', amount:5000, joined:'2025-06-12'},
          {id:'INV-1187', amount:3000, joined:'2026-01-20'}
        ],
        investments:[],
        withdrawals:[]
      };
    })();

    function valueAt(time,mode){
      var s=F.invest.pool, r=s[0].v;
      if(mode==='after'){ for(var i=0;i<s.length;i++){ if(s[i].t>=time)return s[i].v; } return s[s.length-1].v; }
      for(var j=0;j<s.length;j++){ if(s[j].t<=time)r=s[j].v; else break; }
      return r;
    }
    F.whoseData=function(){ try{ var se=F.session; return (se&&se.email)?String(se.email).toLowerCase():''; }catch(e){ return ''; } };
    F.forget=function(fn){ if(typeof fn==='function') (F._forget=F._forget||[]).push(fn); };
    F.forgetAll=function(){ (F._forget||[]).forEach(function(fn){ try{ fn(); }catch(e){} });
      try{ if(F.invest){ F.invest.live=null; F.invest.investments=[]; F.invest._loaded=false; F._ivSample=null; } }catch(e){} };
    F.incomeMine=function(inc,conv){
      if(!inc) return null;
      var cv=conv||function(v){ return v; }, miss=false, got=false;
      function sum(o){ var t=0; Object.keys(o||{}).forEach(function(c){ var v=cv(+o[c]||0,c); if(v==null) miss=true; else { t+=v; got=true; } }); return t; }
      var took=sum(inc.inCur||inc.byCur), cost=sum(inc.costCur);
      if(miss&&!got) return null;
      var SP=inc.split||[], hasSP=SP.length>0, pct=function(k){ var r=SP.filter(function(s){ return s.key===k; })[0]; return r?+r.pct||0:0; };
      var g=+inc.groupPct||0, sl=+inc.slicePct||0, rev=Math.round(took*100)/100;
      var runPct=hasSP?pct('expenditure'):null, holdersPct=hasSP?pct('principal')+pct('public'):null;
      var PS=(inc.parts&&inc.parts.length)?inc.parts:[{groupPct:g,slicePct:sl}];
      var partPct=Math.round(PS.reduce(function(a,q){ return a+(+q.groupPct||0)*(+q.slicePct||0); },0))/100;
      var pot=Math.round(PS.reduce(function(a,q){ return a+rev*(+q.groupPct||0); },0))/100, mine=Math.round(rev*partPct)/100;
      return {took:took,rev:rev,cost:cost,profit:Math.max(0,Math.round((took-cost)*100)/100),
        run:runPct==null?null:Math.round(rev*runPct)/100, runPct:runPct,
        holders:holdersPct==null?null:Math.round(rev*holdersPct)/100, holdersPct:holdersPct,
        pot:pot,mine:mine,pct:g,slice:sl,part:partPct,parts:PS,
        at:inc.at,from:inc.from,to:inc.to,payments:inc.payments,first:inc.first,short:miss};
    };
    F.investMetrics=function(list){
      var IL=(list&&typeof list.length==='number')?list:F.invest.investments;
      var now=Date.now(), rows=IL.map(function(inv){
        var j=new Date(inv.joined+'T00:00:00'), el=eligibleOn(j), end=now;
        var start=valueAt(j.getTime(),'after'), stop=valueAt(end,'before');
        var ret=(stop/start-1)*100;
        var share=Math.max(0,ret)/100*RULE.share*inv.amount;
        var endOn=new Date(j.getFullYear()+RULE.years, j.getMonth(), j.getDate());
        if(inv.server){ if(inv.eligibleFrom) el=new Date(inv.eligibleFrom+'T00:00:00'); if(inv.endsOn) endOn=new Date(inv.endsOn+'T00:00:00');
          if(inv.returnPct!=null) ret=inv.returnPct; if(inv.profit!=null) share=inv.profit; }
        var windows=[0,12,24,36].map(function(k){ return new Date(el.getFullYear(), el.getMonth()+k, el.getDate()); });
        var openW=windows.filter(function(w){ var e=new Date(w.getFullYear()+1, w.getMonth(), w.getDate()); return now>=w.getTime() && now<e.getTime(); })[0]||null;
        var nextWindow=windows.filter(function(w){ return w.getTime()>now; })[0]||null;
        if(inv.server && inv.nextOn){ var nd=new Date(inv.nextOn+'T00:00:00'); nextWindow = nd.getTime()>now ? nd : null; }
        else if(inv.server && !inv.withdrawable && openW) nextWindow=windows.filter(function(w){ return w.getTime()>now; })[0]||null;
        var eligible=now>=el.getTime();
        var payable = inv.server&&inv.valueNow!=null ? inv.valueNow : (ret>=0 ? inv.amount+share : inv.amount*(1+ret/100));
        var unlocked=windows.filter(function(w){ return w.getTime()<=now; }).length;
        var withdrawable = inv.server ? (inv.withdrawable||0) : Math.max(0,share)*(1-Math.pow(1-RULE.withdrawPct,unlocked));
        return {id:inv.id, amount:inv.amount, joined:j, eligibleOn:el, endOn:endOn, ret:ret, share:share, payable:payable, eligible:eligible, withdrawable:withdrawable, windows:windows, nextWindow:nextWindow, openWindow:openW, server:!!inv.server, status:inv.status||null, pending:inv.pending||[],
                daysLeft:Math.max(0,Math.ceil((el.getTime()-now)/864e5)),
                progress:Math.min(1,(now-j.getTime())/(el.getTime()-j.getTime()))};
      });
      var withdrawn=F.invest.withdrawals.reduce(function(a,w){return a+w.amount;},0);

      var eligibleTotal=rows.filter(function(r){return r.eligible;}).reduce(function(a,r){return a+r.payable;},0);
      var total=rows.reduce(function(a,r){return a+r.amount;},0);
      var accrued=rows.reduce(function(a,r){return a+r.share;},0);
      var first=rows.length?rows.reduce(function(a,r){return r.joined<a.joined?r:a;}):null;
      var poolNow=F.invest.pool[F.invest.pool.length-1].v;
      var sinceFirst=first?(poolNow/valueAt(first.joined.getTime(),'after')-1)*100:0;
      var next=rows.filter(function(r){return r.nextWindow;}).sort(function(a,b){return a.nextWindow-b.nextWindow;})[0];
      if(next) next={eligibleOn:next.nextWindow, row:next};
      var live=rows.some(function(r){return r.server;});
      var avail=rows.reduce(function(a,r){return a+r.withdrawable;},0); if(!live) avail=Math.max(0,avail-withdrawn);
      return {rows:rows,total:total,accrued:accrued,available:avail,withdrawn:withdrawn,live:live,
              eligibleTotal:eligibleTotal,sinceFirst:sinceFirst,next:next,first:first};
    };

    var RANGES=[['1M',1],['3M',3],['6M',6],['1Y',12],['All',0]];
    var charts={};
    function chartHTML(k){
      return '<div class="tf" id="'+k+'TF">'+RANGES.map(function(r,i){return '<button data-m="'+r[1]+'"'+(i===RANGES.length-1?' class="is-on"':'')+'>'+r[0]+'</button>';}).join('')+'</div>'+
        '<div class="cv-wrap"><svg class="app-chart" id="'+k+'Svg" viewBox="0 0 600 190" preserveAspectRatio="none" aria-hidden="true"></svg><div class="cv-tip" id="'+k+'Tip" hidden></div></div>'+
        '<div class="app-legend cv-legend"><span id="'+k+'From">&mdash;</span><span class="cv-read idle" id="'+k+'Read">Hover or touch the chart for an exact date</span><span id="'+k+'To">&mdash;</span></div>';
    }
    function drawChart(k){
      var st=charts[k], svg=$(k+'Svg'); if(!svg)return;
      var all=F.invest.pool, data=all;
      if(st.m){ var d=new Date(); d.setMonth(d.getMonth()-st.m); var from=d.getTime(), idx=0;
        for(var i=0;i<all.length;i++){ if(all[i].t<from)idx=i; else break; }
        data=all.slice(idx); }
      var lo=Infinity,hi=-Infinity; data.forEach(function(p){ if(p.v<lo)lo=p.v; if(p.v>hi)hi=p.v; });
      var span=(hi-lo)||1, W=600,H=190,pad=14, n=data.length;
      var pts=data.map(function(p,i){ return [ +(i*(W/Math.max(n-1,1))).toFixed(2), +(H-pad-((p.v-lo)/span)*(H-pad*2)).toFixed(2) ]; });
      var line=pts.map(function(q){return q.join(',');}).join(' ');
      var area='M'+pts.map(function(q){return q.join(' ');}).join(' L ')+' L '+W+' '+H+' L 0 '+H+' Z';
      var marks='';
      F.invest.investments.forEach(function(inv){
        var jt=new Date(inv.joined+'T00:00:00').getTime();
        if(jt<data[0].t||jt>data[n-1].t)return;
        var best=0,bd=Infinity; for(var m=0;m<n;m++){ var dd=Math.abs(data[m].t-jt); if(dd<bd){bd=dd;best=m;} }
        marks+='<circle cx="'+pts[best][0]+'" cy="'+pts[best][1]+'" r="5" fill="#D4AF37" stroke="#0B1440" stroke-width="2"/>';
      });
      var last=pts[n-1], gid=k+'G';
      svg.innerHTML='<defs><linearGradient id="'+gid+'" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#D4AF37" stop-opacity=".38"/><stop offset="1" stop-color="#D4AF37" stop-opacity="0"/></linearGradient></defs>'+
        '<g stroke="rgba(11,20,64,.07)" stroke-width="1"><line x1="0" y1="48" x2="600" y2="48"/><line x1="0" y1="95" x2="600" y2="95"/><line x1="0" y1="142" x2="600" y2="142"/></g>'+
        '<path d="'+area+'" fill="url(#'+gid+')"/><polyline fill="none" stroke="#D4AF37" stroke-width="3" stroke-linejoin="round" points="'+line+'"/>'+marks+
        '<circle cx="'+last[0]+'" cy="'+last[1]+'" r="4" fill="#D4AF37"/>'+
        '<line id="'+k+'Line" x1="0" y1="0" x2="0" y2="190" stroke="#0B1440" stroke-width="1" stroke-dasharray="3 3" opacity=".55" visibility="hidden"/>'+
        '<circle id="'+k+'Dot" r="5" fill="#fff" stroke="#D4AF37" stroke-width="3" visibility="hidden"/>';
      var f=function(t){return new Date(t).toLocaleDateString((window.FTM_LOCALE||'en-GB'),{month:'short',year:'numeric'});};
      $(k+'From').textContent=f(data[0].t); $(k+'To').textContent=f(data[n-1].t);
      st.pts=pts; st.data=data;
      var rd=$(k+'Read'); rd.textContent='Hover or touch the chart for an exact date'; rd.className='cv-read idle';
    }
    function wireChart(k){
      var svg=$(k+'Svg'), tip=$(k+'Tip'), wrap=svg.parentElement, st=charts[k];
      function hide(){ tip.hidden=true; var l=$(k+'Line'),d=$(k+'Dot'); if(l)l.setAttribute('visibility','hidden'); if(d)d.setAttribute('visibility','hidden');
        var rd=$(k+'Read'); rd.textContent='Hover or touch the chart for an exact date'; rd.className='cv-read idle'; }
      function move(cx){
        if(!st.pts||!st.pts.length)return;
        var r=svg.getBoundingClientRect(), vx=(cx-r.left)/r.width*600, best=0, bd=1e9;
        for(var i=0;i<st.pts.length;i++){ var d=Math.abs(st.pts[i][0]-vx); if(d<bd){bd=d;best=i;} }
        var p=st.pts[best], pt=st.data[best], l=$(k+'Line'), dot=$(k+'Dot');
        l.setAttribute('x1',p[0]); l.setAttribute('x2',p[0]); l.setAttribute('visibility','visible');
        dot.setAttribute('cx',p[0]); dot.setAttribute('cy',p[1]); dot.setAttribute('visibility','visible');
        var date=new Date(pt.t).toLocaleDateString((window.FTM_LOCALE||'en-GB'),{weekday:'short',day:'numeric',month:'short',year:'numeric'});
        var growth=pt.v-100;
        tip.innerHTML='<span>'+date+'</span><b>'+pct(growth)+'</b><span>account growth since launch</span>';
        tip.hidden=false;
        var px=p[0]/600*r.width, py=p[1]/190*r.height, tw=tip.offsetWidth, left=Math.max(tw/2+4,Math.min(r.width-tw/2-4,px));
        tip.style.left=left+'px'; tip.style.top=py+'px';
        var rd=$(k+'Read'); rd.textContent=date+' · '+pct(growth); rd.className='cv-read';
      }
      wrap.addEventListener('pointermove',function(e){move(e.clientX);});
      wrap.addEventListener('pointerdown',function(e){move(e.clientX);});
      wrap.addEventListener('pointerleave',hide);
      wrap.addEventListener('touchmove',function(e){ if(e.touches[0]){ move(e.touches[0].clientX); e.preventDefault(); } },{passive:false});
      wrap.addEventListener('touchend',function(){ setTimeout(hide,1800); });
      $(k+'TF').addEventListener('click',function(e){
        var b=e.target.closest('button'); if(!b)return;
        this.querySelectorAll('button').forEach(function(x){x.classList.remove('is-on');});
        b.classList.add('is-on'); st.m=+b.dataset.m; drawChart(k);
      });
    }
    ['ivc1','ivc2'].forEach(function(k,i){
      $('ivChartHost'+(i+1)).innerHTML=chartHTML(k);
      charts[k]={m:0}; wireChart(k);
    });

    function renderOverview(m){
      $('ivTotal').textContent=eur(m.total);
      $('ivRet').textContent=pct(m.sinceFirst);
      $('ivRet').className=m.sinceFirst>=0?'val-up':'val-down';
      $('ivAccr').textContent=eur(m.accrued);
      $('ivAccrSub').textContent='50% of the profit the FTM account makes on your capital';
      $('ivAvail').textContent=eur(m.available);
      var elig=m.rows.filter(function(r){return r.eligible;});
      var eligDep=elig.reduce(function(a,r){return a+r.amount;},0), eligShare=elig.reduce(function(a,r){return a+r.share;},0);
      $('ivAvailSub').textContent = m.available>0
        ? '20% of your profit share'
        : (m.next ? t('Next unlock: {}').replace('{}',fmtS(m.next.eligibleOn)) : t('Nothing to withdraw yet'));

      $('ivTimeline').innerHTML=m.rows.map(function(r){
        var now=Date.now(), span=r.endOn-r.joined, prog=Math.max(0,Math.min(1,(now-r.joined)/span));
        var mks=r.windows.map(function(w){ return '<em class="tl-mk'+(w<=now?' past':'')+'" style="left:'+Math.max(0,Math.min(100,(w-r.joined)/span*100)).toFixed(1)+'%"></em>'; }).join('');
        var status=r.status==='PENDING_FUNDING'?'<span class="st lock">'+t('Waiting for your deposit')+'</span>':(r.withdrawable>0?'<span class="st ok">'+t('Available to withdraw')+'</span>':(r.nextWindow?'<span class="st lock">'+t('Next unlock: {}').replace('{}',fmtS(r.nextWindow))+'</span>':'<span class="st ok">'+t('Paid out at the end of year 5')+'</span>'));
        return '<div class="tl-row"><div class="tl-top"><span><b>'+esc(r.id)+'</b> · '+eur(r.amount)+'</span>'+status+'</div>'+
          '<div class="tl-bar'+(r.eligible?' done':'')+'"><i style="width:'+(prog*100).toFixed(1)+'%"></i>'+mks+'</div>'+
          '<div class="tl-steps"><span><b>'+t('Start')+'</b>'+fmtS(r.joined)+'</span><span><b>'+t('Unlock dates')+'</b>'+r.windows.map(function(w){return fmtS(w);}).join(' · ')+'</span><span><b>'+t('End of year 5')+'</b>'+t('Capital + all remaining profit share')+' · '+fmtS(r.endOn)+'</span></div></div>';
      }).join('');

      var r=m.rows[0];
      if(r){
        $('ivExplain').textContent=t('Your capital stays invested for 5 years. You receive 50% of the profit the FTM account makes on it. In months 13, 25, 37 and 49, 20% of your profit share unlocks each time. Unlocked amounts stay available: take them whenever you like. At the end of year 5 you receive your capital and all remaining profit share.');
      }
    }
    function renderPerformance(){
      var s=F.invest.pool, months=[], cur=null;
      s.forEach(function(p){
        var d=new Date(p.t), k=d.getFullYear()*100+d.getMonth();
        if(!cur||cur.k!==k){ cur={k:k,y:d.getFullYear(),m:d.getMonth(),last:p.v}; months.push(cur); } else cur.last=p.v;
      });
      var prev=100, rows=months.map(function(m){ var r=(m.last/prev-1)*100; prev=m.last; return {y:m.y,m:m.m,ret:r,cum:m.last-100}; }).reverse();
      var names=['January','February','March','April','May','June','July','August','September','October','November','December'];
      $('ivMonths').innerHTML='<thead><tr><th>Month</th><th>Return</th><th>Growth since launch</th></tr></thead><tbody>'+
        rows.map(function(r){ return '<tr><td><b>'+names[r.m]+' '+r.y+'</b></td><td class="'+(r.ret>=0?'pl-up':'pl-down')+'">'+pct(r.ret,2)+'</td><td>'+pct(r.cum)+'</td></tr>'; }).join('')+'</tbody>';
    }
    function renderTable(m){
      $('ivTable').innerHTML='<thead><tr><th>'+t('Investment')+'</th><th>'+t('Started')+'</th><th>'+t('Capital')+'</th><th>'+t('Account return')+'</th><th>'+t('Your profit share')+'</th><th>'+t('Withdrawable now')+'</th><th>'+t('Next unlock')+'</th><th>'+t('Capital back')+'</th></tr></thead><tbody>'+
        m.rows.map(function(r){
          return '<tr><td><b>'+esc(r.id)+'</b></td><td>'+fmtS(r.joined)+'</td><td>'+eur(r.amount)+'</td>'+
            '<td class="'+(r.ret>=0?'pl-up':'pl-down')+'">'+pct(r.ret)+'</td><td>'+eur(r.share,2)+'</td><td><b>'+eur(r.withdrawable,2)+'</b></td>'+
            '<td>'+(r.withdrawable>0?'<span class="pill-ok">'+t('Open now')+'</span>':(r.nextWindow?fmtS(r.nextWindow):'—'))+'</td><td>'+fmtS(r.endOn)+'</td></tr>';
        }).join('')+
        '<tr><td><b>'+t('Total')+'</b></td><td></td><td><b>'+eur(m.total)+'</b></td><td></td><td><b>'+eur(m.accrued,2)+'</b></td><td><b>'+eur(m.available,2)+'</b></td><td></td><td></td></tr></tbody>';
    }
    function renderWithdraw(m){
      $('ivWAvail').textContent=eur(m.available,2);
      var h=F.invest.withdrawals.slice();
      if(m.live){ h=[]; m.rows.forEach(function(r){ (r.pending||[]).forEach(function(p){ if(p.kind==='WITHDRAWAL') h.push({t:Date.parse(p.requested_at)||Date.now(),amount:parseFloat(p.amount)||0,status:t('Waiting for FTM')}); }); }); h.sort(function(a,b){return a.t-b.t;}); }
      $('ivWHist').innerHTML= h.length
        ? '<thead><tr><th>Requested</th><th>Amount</th><th>Status</th></tr></thead><tbody>'+h.slice().reverse().map(function(w){
            return '<tr><td>'+fmtS(new Date(w.t))+'</td><td>'+eur(w.amount,2)+'</td><td><span class="pill-pend">'+w.status+'</span></td></tr>'; }).join('')+'</tbody>'
        : '<tbody><tr><td style="color:var(--muted)">No withdrawals yet.</td></tr></tbody>';
    }
    function header(view,m){
      var META={overview:['Overview','How your investment is doing.',I('ov')],performance:['Performance','How the FTM account has grown.',I('pf')],
                investments:['My investments','Every deposit and its dates.',I('in')],withdraw:['Withdraw','Take out the profit share that has unlocked.',I('wd')]};
      function I(k){ var b=document.querySelector('.iv-item[data-iv="'+{ov:'overview',pf:'performance','in':'investments',wd:'withdraw'}[k]+'"] svg'); return b?b.outerHTML:''; }
      var x=META[view]; $('ivCrumb').textContent=x[0]; $('ivTitle').textContent=x[0]; $('ivSub').textContent=x[1]; $('ivIcon').innerHTML=x[2];
      $('ivHdrInv').textContent=eur(m.total);
      $('ivHdrNext').textContent=m.available>0?t('Open now'):(m.next?fmtS(m.next.eligibleOn):(m.rows.length?t('End of year 5'):'—'));
    }

    var current='overview';
    function show(view){
      current=view;
      document.querySelectorAll('.iv-view').forEach(function(v){ v.hidden=v.dataset.iv!==view; });
      document.querySelectorAll('.iv-item').forEach(function(b){ b.classList.toggle('is-on',b.dataset.iv===view); });
      F.renderInvest();
      var a=document.getElementById('invView'); if(a)a.scrollTop=0;
    }
    F.renderInvest=function(){
      var m=F.investMetrics();
      header(current,m); renderOverview(m); renderPerformance(); renderTable(m); renderWithdraw(m);
      drawChart('ivc1'); drawChart('ivc2');
    };
    document.querySelectorAll('.iv-item').forEach(function(b){ b.addEventListener('click',function(){ show(b.dataset.iv); }); });

    (function(){ var sec=document.querySelector('.iv-view[data-iv="withdraw"]'); if(!sec||!window.MutationObserver) return; var done=false;
      new MutationObserver(function(){ if(sec.hidden||done||!(F.auth&&F.auth.getAccessToken&&F.session)) return; done=true;
        F.auth.getAccessToken().then(function(tk){ return fetch('/api/v1/affiliate',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+tk},body:JSON.stringify({action:'wallet'})}); }).then(function(r){ return r.json(); }).then(function(j){ var w=j&&j.wallet; if(w&&!$('ivWAddr').value){ $('ivWNet').value=w.network; $('ivWAddr').value=w.address; } }).catch(function(){ done=false; }); }).observe(sec,{attributes:true,attributeFilter:['hidden']}); })();
    ['ivWAmt','ivWAddr','ivWNet'].forEach(function(id){ var e=$(id); if(e) e.addEventListener('input',function(){ e.classList.remove('is-bad'); if(id==='ivWNet') $('ivWAddr').classList.remove('is-bad'); var mm=$('ivWMsg'); if(mm&&mm.classList.contains('bad')) mm.hidden=true; }); });
    $('ivWBtn').addEventListener('click',function(){
      var btn=this, m=F.investMetrics(), msg=$('ivWMsg'), amtEl=$('ivWAmt'), adEl=$('ivWAddr'), amt=parseFloat(amtEl.value), wNet=$('ivWNet').value, wAd=adEl.value.trim();
      var say=function(text,kind){ msg.hidden=false; msg.className='hint wd-msg '+(kind||''); msg.textContent=text; try{ msg.scrollIntoView({block:'nearest',behavior:'smooth'}); }catch(e){} };
      var bad=function(el,text){ [amtEl,adEl].forEach(function(e){ e.classList.remove('is-bad'); }); if(el){ el.classList.add('is-bad'); try{ el.focus({preventScroll:true}); }catch(e){} } say(text,'bad'); btn._ok=false; };
      [amtEl,adEl].forEach(function(e){ e.classList.remove('is-bad'); });
      if(!wAd) return bad(adEl,t('Enter your wallet address.'));
      if(!(F.walletOk&&F.walletOk(wNet,wAd))) return bad(adEl,t('This is not a valid address for the chosen network.'));
      if(!(amt>0)) return bad(amtEl,t('Enter the amount you want to withdraw.'));
      if(!(m.available>0)) return bad(amtEl,t('Insufficient funds. Nothing can be withdrawn yet.')+(m.next&&m.next.eligibleOn?' '+t('Your next allowance unlocks on {}.').replace('{}',fmt(m.next.eligibleOn)):''));
      if(amt>m.available+0.001) return bad(amtEl,t('Insufficient funds. You can withdraw up to {} right now.').replace('{}',eur(m.available,2)));
      if(!btn._ok&&F.warnFirst){ F.warnFirst('withdraw',function(){ btn._ok=true; btn.click(); }); return; } btn._ok=false;
      if(m.live){
        var row=m.rows.filter(function(r){return r.withdrawable+0.001>=amt;})[0];
        if(!row) return bad(amtEl,t('Insufficient funds. You can withdraw up to {} right now.').replace('{}',eur(Math.max.apply(null,m.rows.map(function(r){ return r.withdrawable||0; }).concat([0])),2)));
        btn.disabled=true; say(t('Sending your request…'));
        var rid; try{ rid=crypto.randomUUID(); }catch(e){ rid='w'+Date.now(); }
        var note=function(c){ return F.auth.getAccessToken().then(function(tk){ return fetch('/api/v1/affiliate',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+tk},body:JSON.stringify({action:'withdraw_note',amount:amt,network:wNet,address:wAd,device:F.deviceId?F.deviceId():'',code:c||undefined})}).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if(!r.ok||j.ok===false) throw Object.assign(new Error(j.error||'FAILED'),{code:j.error,left:j.left}); return j; }); }); }); };
        note(null).then(function(){ return 'go'; },function(eN){ if(!(F.needsCode&&F.needsCode(eN))) return 'go';
          return F.withCode(note).then(function(){ return 'go'; },function(xN){ return xN&&xN.code==='CANCELLED'?'stop':'go'; }); })
          .then(function(step){ if(step==='stop'){ btn.disabled=false; say(''); return; }
        F.remote.requestInvestmentWithdrawal(row.id, amt, rid).then(function(){
          btn.disabled=false; amtEl.value=''; say(t('Request received. FTM confirms it and pays it to you.'),'ok');
          F.remote.fetchInvestments().then(function(list){ F.invest.live=list; F.invest.investments=list; F.renderInvest(); }).catch(function(){});
        }).catch(function(e){ btn.disabled=false; say(F.why?F.why(e,'Your request could not be sent. Please try again.'):t('Your request could not be sent. Please try again.'),'bad'); });
        });
        return;
      }
      F.invest.withdrawals.push({t:Date.now(),amount:Math.round(amt*100)/100,status:t('Pending')});
      amtEl.value='';
      say(t('Preview only. In your live client area this request goes to FTM.'),'ok');
      F.renderInvest();
    });

    F.openArea=function(p){

      try{ sessionStorage.setItem('ftm_in_app','1'); }catch(e){}
      try{ localStorage.setItem('ftm_app_seen',String(Date.now())); }catch(e){}
      var A=$('appView'), I=$('invView'), s=F.session||{email:'',products:[p]};
      var who=s.name||'FTM Trades'; $('appEmail').textContent=who; $('invEmail').textContent=who; $('sbEmail').textContent=who;

      ['prodSwitchA','prodSwitchB'].forEach(function(id){
        var el=$(id); el.hidden=false;
        el.querySelectorAll('button').forEach(function(b){ b.classList.toggle('on',b.dataset.p===p); });
      });
      var has=s.products.indexOf(p)!==-1, free=!s.products.length;
      A.hidden=p!=='auto'; I.hidden=p!=='invest';

      if(free && F.emptyLiveData && !F._liveLoaded){ if(!F._sample)F._sample=F.data; F.data=F.emptyLiveData(); }
      else if(F._sample && !(window.FTM.auth&&window.FTM.auth.ready())){ F.data=F._sample; F._sample=null; }
      A.classList.toggle('free', p==='auto' && !has);
      if(has && F.showPlan) F.showPlan();
      $('freeBar').hidden=!(p==='auto' && !has);
      has=has||(p==='auto');
      A.classList.toggle('noprod', p==='auto' && !has);
      I.classList.remove('noprod');
      $('noprodA').hidden=!(p==='auto' && !has);
      $('noprodB').hidden=true;
      if(p==='invest'){
        var live=!!(window.FTM.auth&&window.FTM.auth.ready()&&F.session);
        if(!F._ivSample) F._ivSample=F.invest.sample;
        F.invest.investments = (!has||live) ? (F.invest.live||[]) : F._ivSample;
        $('ivEmpty').hidden = F.invest.investments.length>0;
        document.querySelectorAll('#invView .iv-sample').forEach(function(e){ e.hidden=live; });
        if(live && has && F.remote && F.remote.fetchInvestments && !F.invest._loaded){ F.invest._loaded=true;
          F.remote.fetchInvestments().then(function(list){ F.invest.live=list; F.invest.investments=list; $('ivEmpty').hidden=list.length>0; if(F.renderInvest)F.renderInvest(); }).catch(function(){}); }
        has=true;
      }
      document.body.style.overflow='hidden';
      if(p==='invest'){ if(has){ current='overview'; show('overview'); } }
      else if(has && F.render){ F.render();
        if(F.header){ var onI=document.querySelector('.app-nav-item.is-on'); F.header(onI?onI.dataset.view:'metrics'); }
        if(F.redrawAllViews)F.redrawAllViews(); }
      if(p==='auto' && F.showView && !A.querySelector('.app-view:not([hidden])')) F.showView('metrics');
    };
    function toPlans(e){
      e.preventDefault(); $('appView').hidden=true; document.body.style.overflow='';
      try{ sessionStorage.removeItem('ftm_in_app'); sessionStorage.removeItem('ftm_view'); sessionStorage.removeItem('ftm_staff_tab'); }catch(e2){}
      var t=document.getElementById((this&&this.hasAttribute&&this.hasAttribute('data-go-invest'))?'invest':'pricing')||document.getElementById('pricing'); document.documentElement.style.scrollBehavior='auto';
      var stop=false, quit=function(){ stop=true; }, go=function(){ if(stop) return; document.documentElement.style.scrollBehavior='auto'; window.scrollTo(0,t.getBoundingClientRect().top+window.scrollY-70); document.documentElement.style.scrollBehavior=''; };
      go(); requestAnimationFrame(go); [120,300,600,1000,1600].forEach(function(ms){ setTimeout(go,ms); }); setTimeout(function(){ window.removeEventListener('wheel',quit); window.removeEventListener('touchstart',quit); },1700);
      window.addEventListener('wheel',quit,{passive:true,once:true}); window.addEventListener('touchstart',quit,{passive:true,once:true});
    }
    document.querySelectorAll('.js-free-plans,[data-go-invest]').forEach(function(a){ a.addEventListener('click',toPlans); });
    ['appConnect','acctAdd'].forEach(function(id){
      $(id).addEventListener('click',function(e){
        if(!$('appView').classList.contains('free'))return;
        e.preventDefault(); e.stopImmediatePropagation();
        alert('Linking a trading account is for subscribers. Upgrade to a plan to let FTM MACHINE trade for you.');
      },true);
    });
    document.querySelectorAll('.prod-switch button').forEach(function(b){ b.addEventListener('click',function(){ F.openArea(b.dataset.p); }); });
    $('npAutoBtn').addEventListener('click',function(e){
      e.preventDefault(); $('appView').hidden=true; document.body.style.overflow='';
      try{ sessionStorage.removeItem('ftm_in_app'); sessionStorage.removeItem('ftm_view'); sessionStorage.removeItem('ftm_staff_tab'); }catch(e2){}
      var t=document.getElementById('pricing'); document.documentElement.style.scrollBehavior='auto';
      window.scrollTo(0,t.getBoundingClientRect().top+window.scrollY-70); document.documentElement.style.scrollBehavior='';
    });
    $('invLogout').addEventListener('click',function(){ $('invView').hidden=true; document.body.style.overflow=''; });
    $('invHome').addEventListener('click',function(e){
      e.preventDefault(); $('invView').hidden=true; document.body.style.overflow='';
      window.scrollTo({top:0,behavior:'instant'});
    });

    (function(){
      var amt=$('ivcAmt'), ret=$('ivcRet'), join=$('ivcJoin'), yrs=$('ivcYears'); if(!amt)return;
      var n=new Date(); join.value=n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0');
      function calc(){
        var a=(function(el){if(el.dataset.exact)return +el.dataset.exact;var lo=+el.dataset.lo,hi=+el.dataset.hi,v=lo*Math.pow(hi/lo,+el.value/1000),q=Math.pow(10,Math.max(2,Math.floor(Math.log10(v))-1));return Math.min(hi,Math.max(lo,Math.round(v/q)*q))})(amt), ry=+ret.value, Y=+yrs.value, r=Math.round((Math.pow(1+ry/100,Y)-1)*1000)/10, parts=(join.value||join.defaultValue||'').split('-');
        var y=+parts[0]||n.getFullYear(), mo=(+parts[1]||n.getMonth()+1)-1;
        var el=new Date(y, mo+RULE.lockMonths+1, 1), endD=new Date(y, mo+12*Y, 1);
        var r13=Math.max(0,(Math.pow(1+ry/100,13/12)-1)*100), first=a*r13/100*RULE.share*RULE.withdrawPct;
        var sharePct=Math.max(0,r)*RULE.share, profit=a*sharePct/100;

        var payable = r>=0 ? a+profit : a*(1+r/100);
        $('ivcAmtO').textContent=eur(a); $('ivcRetO').textContent=pct(ry,0).replace('+',''); $('ivcYearsO').textContent=Y;
        $('ivcElig').textContent=fmt(el); $('ivcEnd').textContent=fmt(endD); $('ivcFirst').textContent=eur(first);
        $('ivcPct').textContent=sharePct.toFixed(1)+'%';
        $('ivcEur').textContent=eur(payable); $('ivcYear').textContent=(window.I18NE&&I18NE.t?I18NE.t('Paid at the end of year {}: capital + profit share'):'Paid at the end of year {}: capital + profit share').replace('{}',Y);
        $('ivcBreak').textContent = r>=0
          ? eur(a)+' capital + '+eur(profit)+' profit share'
          : 'Your deposit after a '+Math.abs(r)+'% loss';
        var T=function(x){ return (window.I18NE&&I18NE.t)?I18NE.t(x):x; }, tl=$('ivcTl');
        if(tl){
          var steps=[[T('Month {}').replace('{}',1),T('You join')]];
          [13,25,37,49].forEach(function(m){ if(m<12*Y) steps.push([T('Month {}').replace('{}',m),T('20% unlocks')]); });
          steps.push([T('End of year {}').replace('{}',Y),T('Capital + the rest')]);
          tl.textContent=''; steps.forEach(function(s,i){ var li=document.createElement('li'); if(i===steps.length-1) li.className='end'; var b=document.createElement('b'), sp=document.createElement('span'); b.textContent=s[0]; sp.textContent=s[1]; li.appendChild(b); li.appendChild(sp); tl.appendChild(li); });
          tl.hidden=!(r>0);
        }
        $('ivcNote').textContent = r>0
          ? 'Unlocked amounts stay available until you take them.'
          : 'Your capital is at risk. If the account is down over your period there is no profit share, and you get back less than you invested.';
      }
      [amt,ret,join,yrs].forEach(function(i){ i.addEventListener('input',calc); });
      calc();
    })();
  })();

  (function(){
    var box=document.getElementById('lcx'); if(!box)return;
    var YRS=[2020,2021,2022,2023,2024,2025,2026];
    var PR=[{y:[218.05, 191.22, 95.97, 638.56, 151.56, 116.68, 81.34],ret:'+132,410%',dd:'-32.73%',tr:'8,572',by:'+638.56%'},{y:[122.21, 115.3, 60.17, 481.57, 283.46, 188.24, 92.88],ret:'+94,909%',dd:'-22.64%',tr:'8,572',by:'+481.57%'},{y:[50.36, 49.82, 29.78, 160.0, 109.63, 148.84, 150.83],ret:'+9,846%',dd:'-11.71%',tr:'8,568',by:'+160.00%'}];
    var MAX=638.56, RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
    var $=function(i){return document.getElementById(i);}, bars=$('lcxBars'), tip=$('lcxTip'), ch=$('lcxChart');
    var p=0, shown=false, timer=null, user=false, lang=document.documentElement.lang||'en';
    var h=''; YRS.forEach(function(y,k){ h+='<div class="lcx-b'+(k===YRS.length-1?' now':'')+'" data-i="'+k+'"><div class="lcx-bw"><span class="lcx-bv"></span><i></i></div><em>'+y+'</em></div>'; });
    bars.innerHTML=h;
    var cols=Array.prototype.slice.call(bars.children);
    function pct(v,d){ return '+'+window.FTM.nfmt(lang,d).format(v)+'%'; }
    function paint(grow){
      lang=document.documentElement.lang||'en';
      cols.forEach(function(c,k){ var v=PR[p].y[k], w=c.firstChild, i=w.lastChild, room=Math.max(20,w.clientHeight-20);
        i.style.transitionDelay=(grow&&!RM?k*90:0)+'ms'; i.style.height=(shown?Math.max(4,v/MAX*room):0)+'px';
        w.firstChild.textContent=pct(Math.round(v),0); });
      box.classList.toggle('bars-on',shown);
    }
    function digits(el,str){
      el.setAttribute('aria-label',str);
      var sh=str.replace(/\d/g,'0');
      if(el._sh!==sh){ var h=''; for(var i=0;i<str.length;i++){ var c=str[i]; if(/\d/.test(c)){ var col=''; for(var k=0;k<10;k++) col+='<span>'+k+'</span>'; h+='<span class="od" aria-hidden="true"><span class="od-c">'+col+'</span></span>'; } else h+='<span class="od-s'+(c==='+'||c==='%'?' g':'')+'" aria-hidden="true">'+c+'</span>'; }
        el.innerHTML=h; el._sh=sh; }
      var cs=el.querySelectorAll('.od-c'), j=0;
      for(var i=0;i<str.length;i++){ if(/\d/.test(str[i])){ var c2=cs[j]; c2.style.transitionDelay=(RM?0:(cs.length-1-j)*45)+'ms'; c2.style.transform='translateY('+(-10*(+str[i]))+'%)'; j++; } }
    }
    function zero(el,str){ digits(el,str.replace(/\d/g,'0')); }
    function nums(){ var q=PR[p]; digits($('lcRet'),q.ret); digits($('lcDD'),q.dd); digits($('lcTr'),q.tr); digits($('lcBY'),q.by); }
    function set(i,auto){
      p=i; box.dataset.p=i;
      box.querySelectorAll('.lcx-seg button').forEach(function(b){ b.setAttribute('aria-selected',String(+b.dataset.p===i)); });
      nums(); paint(false); hide();
      box.classList.remove('cycling'); void box.offsetWidth; if(auto&&!user&&!RM) box.classList.add('cycling');
    }
    function loop(){ clearInterval(timer); if(user||RM) return; box.classList.add('cycling'); timer=setInterval(function(){ set((p+1)%3,true); },6000); }
    box.querySelectorAll('.lcx-seg button').forEach(function(b){ b.addEventListener('click',function(){ user=true; clearInterval(timer); set(+b.dataset.p,false); }); });
    function show(ev){
      var c=ev.target.closest&&ev.target.closest('.lcx-b'); if(!c){ var r=ch.getBoundingClientRect(); c=cols[Math.max(0,Math.min(cols.length-1,Math.floor((ev.clientX-r.left)/r.width*cols.length)))]; }
      var k=+c.dataset.i; lang=document.documentElement.lang||'en';
      tip.innerHTML=pct(PR[p].y[k],2)+'<small>'+YRS[k]+(k===YRS.length-1?' · '+((window.FTM_I18N&&FTM_I18N.t)?FTM_I18N.t('YTD'):'YTD'):'')+'</small>'; tip.hidden=false;
      var cr=c.getBoundingClientRect(), r2=ch.getBoundingClientRect(), x=(cr.left+cr.width/2-r2.left)/r2.width*100;
      var tx=x>70?'-100%':(x<30?'0%':'-50%'), lx=x>70?(cr.right-r2.left)/r2.width*100:(x<30?(cr.left-r2.left)/r2.width*100:x);
      tip.style.left=lx+'%'; tip.style.transform='translate('+tx+',-100%)'; tip.style.top=(c.querySelector('i').getBoundingClientRect().top-r2.top-24)+'px';
      cols.forEach(function(o){ o.classList.toggle('hov',o===c); });
    }
    function hide(){ tip.hidden=true; cols.forEach(function(o){ o.classList.remove('hov'); }); }
    ch.addEventListener('pointermove',show); ch.addEventListener('pointerdown',show);
    var ht=0; ch.addEventListener('pointerleave',function(e){ if(e.pointerType==='mouse') hide(); }); ch.addEventListener('pointerup',function(e){ clearTimeout(ht); if(e.pointerType!=='mouse') ht=setTimeout(hide,2600); });
    document.addEventListener('pointerdown',function(e){ if(!ch.contains(e.target)) hide(); },{passive:true});
    window.addEventListener('resize',function(){ if(shown) paint(false); });
    paint(false);
    ['lcRet','lcDD','lcTr','lcBY'].forEach(function(id,k){ zero($(id),[PR[0].ret,PR[0].dd,PR[0].tr,PR[0].by][k]); });
    function start(){ if(shown) return; shown=true; requestAnimationFrame(function(){ nums(); paint(true); loop(); }); }
    if('IntersectionObserver' in window){
      var io=new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ start(); if(!user&&!timer) loop(); } else { clearInterval(timer); timer=null; box.classList.remove('cycling'); } }); },{threshold:.35});
      io.observe(box);
    } else start();
  })();

  (function(){
    var sl=document.querySelectorAll('.am-slide'), bars=document.querySelectorAll('.am-bars i'); if(!sl.length)return; var i=0;
    function go(n){ sl.forEach(function(x,k){x.classList.toggle('on',k===n);}); bars.forEach(function(b,k){b.classList.remove('on');b.classList.toggle('done',k<n); if(k===n){void b.offsetWidth;b.classList.add('on');}}); }
    setInterval(function(){ var ov=document.getElementById('authOverlay'); if(ov&&ov.hidden)return; i=(i+1)%sl.length; go(i); },4000);
  })();

  (function(){
    var ov=document.getElementById('gsOverlay'); if(!ov)return;
    var lastFocus=null;
    function open(){
      lastFocus=document.activeElement;
      var menu=document.getElementById('mobileMenu'); if(menu)menu.classList.remove('open');
      ov.hidden=false; ov.scrollTop=0; document.body.style.overflow='hidden'; ov.classList.add('gs-still'); ov.addEventListener('mousemove',function mv(){ ov.classList.remove('gs-still'); ov.removeEventListener('mousemove',mv); });
      gsEq(); setTimeout(gsEq,80);
      var first=ov.querySelector('.gs-card'); if(first)setTimeout(function(){try{first.focus({preventScroll:true});}catch(e){first.focus();} ov.scrollTop=0;},40);
    }
    function gsEq(){ var bs=ov.querySelectorAll('.gs-buy'), m=0; bs.forEach(function(x){ x.style.minWidth=''; }); if(ov.hidden||innerWidth<=700) return; bs.forEach(function(x){ m=Math.max(m,x.getBoundingClientRect().width); }); bs.forEach(function(x){ x.style.minWidth=Math.ceil(m)+'px'; }); }
    addEventListener('resize',function(){ if(!ov.hidden) gsEq(); });
    function close(){
      ov.hidden=true; document.body.style.overflow='';
      if(lastFocus&&lastFocus.focus)lastFocus.focus();
    }
    document.querySelectorAll('.js-start').forEach(function(b){ b.addEventListener('click',function(e){ e.preventDefault(); open(); }); });
    document.getElementById('gsClose').addEventListener('click',close);
    document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&!ov.hidden)close(); });
    function intoArea(k){
      var F=window.FTM||{}, signed=!!(F.session&&F.session.email);
      if(signed){
        if(k==='invest'){ if(F.openArea) F.openArea('invest'); return; }
        if(F.openArea) F.openArea('auto');
        if(k!=='auto'&&F.showView) setTimeout(function(){ F.showView(k); },220);
        return;
      }
      try{ sessionStorage.setItem('ftm_open',k); }catch(e){}
      if(window.FTM_openSignup){ window.FTM_openSignup(); return; }
      var l=document.querySelector('.nav-right .js-login')||document.querySelector('.js-login');
      if(l) l.click();
    }
    ov.querySelectorAll('.gs-card').forEach(function(c){
      c.addEventListener('click',function(e){
        e.preventDefault();
        var pick=e.target.closest&&(e.target.closest('[data-buy]')?'auto':e.target.closest('[data-buy-invest]')?'invest':null);
        if(pick){ ov.hidden=true; document.body.style.overflow=''; lastFocus=null; intoArea(pick); return; }
        var via=e.target.closest&&(e.target.closest('[data-buy-aff]')?document.querySelector('#partner a[href="#affiliate"]'):null);
        if(via){ ov.hidden=true; document.body.style.overflow=''; lastFocus=null; via.click(); return; }
        var target=document.querySelector(c.getAttribute('href'));
        ov.hidden=true; document.body.style.overflow=''; lastFocus=null;
        if(target){
          document.documentElement.style.scrollBehavior='auto';
          var top=target.getBoundingClientRect().top+window.scrollY-70;
          window.scrollTo(0,top);
          document.documentElement.style.scrollBehavior='';
        }
      });
    });

    var gl=ov.querySelector('.gs-login'); if(gl)gl.addEventListener('click',function(){ ov.hidden=true; });
    ov.querySelectorAll('.js-signup').forEach(function(x){ x.addEventListener('click',function(){ ov.hidden=true; }); });
  })();

  (function(){
    document.querySelectorAll('.js-plans').forEach(function(b){
      b.addEventListener('click',function(e){
        e.preventDefault();
        var t=document.getElementById('pricing'); if(!t)return;
        document.documentElement.style.scrollBehavior='auto';
        window.scrollTo(0,t.getBoundingClientRect().top+window.scrollY-70);
        document.documentElement.style.scrollBehavior='';
      });
    });
  })();

  (function(){
    var line=document.getElementById('ivPlanLine');
    if(line){
      var F=window.FTM||{};
      var isLive = !!(F.remote && F.remote.ready());
      if(isLive){
        line.textContent='Subscription details will appear here once your plan is linked to your account.';
      } else {
        var planStart=(F.invest&&F.invest.planStart)?new Date(F.invest.planStart):new Date(2026,8,16);
        var years=(F.invest&&F.invest.planYears)||5, bonus=(F.invest&&F.invest.planBonusMonths)||4;
        var end=new Date(planStart.getFullYear()+years, planStart.getMonth()+bonus, planStart.getDate());
        var months=Math.max(0,Math.round((end-planStart)/(30.44*864e5)));
        var now=Date.now();
        var left=Math.max(0,Math.ceil((end-now)/864e5));
        line.textContent=years+' Years plan, active until '+
          end.toLocaleDateString((window.FTM_LOCALE||'en-GB'),{day:'numeric',month:'long',year:'numeric'})+
          '. '+months+' months connected'+(left?', '+left+' days remaining.':'. Expired.');
      }
    }
  })();

  (function(){
    function sync(){
      var pend=[];
      document.querySelectorAll('.app').forEach(function(app){
        var bar=app.querySelector('.app-bar');
        if(bar) pend.push([app, Math.round(bar.getBoundingClientRect().height)+'px']);
      });
      pend.forEach(function(p){
        if(p[0].style.getPropertyValue('--barH')!==p[1]) p[0].style.setProperty('--barH', p[1]);
      });
    }
    sync();
    addEventListener('resize',sync);
    addEventListener('orientationchange',sync);
    if(window.ResizeObserver){
      var ro=new ResizeObserver(sync);
      document.querySelectorAll('.app-bar').forEach(function(b){ ro.observe(b); });
    }
    var F=window.FTM;
    if(F&&F.openArea){
      var orig=F.openArea;
      F.openArea=function(p){ orig(p); sync(); setTimeout(function(){ if(F.navIntoView) F.navIntoView(false); },60); };
    }
  })();

  (function(){
    var el=document.getElementById('stepProfit'); if(!el)return;
    if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    var base=56, v=base;
    setInterval(function(){
      v+=(Math.random()-0.5)*0.6;
      if(v<base-0.8)v=base-0.8;
      if(v>base+0.8)v=base+0.8;
      el.textContent='+'+v.toFixed(1)+'%';
      el.classList.add('tick');
      setTimeout(function(){ el.classList.remove('tick'); },260);
    },1600);
  })();

  (function(){
    var view=document.getElementById('paidView'); if(!view)return;
    var COPY={
      'auto':{lead:'Thank you. Your FTM MACHINE subscription is active and your client area is being set up.',
              step:'<b>Log in and link your trading account</b><p>Sign in to your client area and connect the MT5 account FTM MACHINE should trade on.</p>'},
      'invest':{lead:'Thank you. Your deposit has been received and your investor client area is being set up.',
              step:'<b>Log in and follow your investment</b><p>Sign in to see how the FTM account is performing and when your profit share becomes available.</p>'}
    };
    function show(kind){
      var c=COPY[kind];
      if(c){ document.getElementById('paidLead').textContent=c.lead; document.getElementById('paidStep3').innerHTML=c.step; }
      var sid=new URLSearchParams(location.search).get('session_id');
      if(sid){
        var ref=document.getElementById('paidRef');
        ref.innerHTML='Your reference: <b>'+sid.slice(-10).replace(/[^A-Za-z0-9]/g,'')+'</b>';
        ref.hidden=false;
      }
      view.hidden=false;
      document.body.style.overflow='hidden';
      window.scrollTo(0,0);
    }
    function close(){
      view.hidden=true; document.body.style.overflow='';
      if(history.replaceState)history.replaceState(null,'',location.pathname);
    }
    document.getElementById('paidHome').addEventListener('click',function(e){ e.preventDefault(); close(); });
    view.querySelector('.js-login').addEventListener('click',close);
    function activate(kind){
      var A=window.FTM&&window.FTM.auth; if(!(A&&A.ready&&A.ready()&&A.restoreSession)) return show(kind);
      A.restoreSession().then(function(r){
        if(!r) return show(kind);
        show(kind);
        var lead=document.getElementById('paidLead'), base=lead.textContent, tries=0;
        var t=function(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; };
        lead.textContent=t('Payment received. Activating your plan…');
        var want=kind||'auto';
        (function poll(){
          A.restoreSession().then(function(r2){
            if(r2 && r2.products && r2.products.indexOf(want)>-1){
              close(); window.FTM.session={email:r2.email,products:r2.products,name:r2.name||''};
              var l=document.querySelector('.js-login'); if(l) l.click();
            } else if(++tries<20) setTimeout(poll,3000);
            else lead.textContent=base;
          }).catch(function(){ if(++tries<20) setTimeout(poll,3000); else lead.textContent=base; });
        })();
      }).catch(function(){ show(kind); });
    }
    var h=(location.hash||'').toLowerCase();
    if(h==='#paid-auto')activate('auto');
    else if(h==='#paid-invest')activate('invest');
    else if(h==='#paid')activate('');
  })();

  (function(){
    var R=document.documentElement, last=null, vids=null;
    function outside(){
      if(vids) return vids;
      vids=[].slice.call(document.querySelectorAll('#top video'));
      return vids;
    }
    function sync(){
      var a=document.getElementById('appView'), i=document.getElementById('invView');
      var on=!!((a&&!a.hidden)||(i&&!i.hidden));
      if(on===last) return;
      last=on;
      R.classList.toggle('ftm-in-app',on);
      outside().forEach(function(v){
        try{ if(on){ if(!v.paused){ v.dataset.ftmRan='1'; v.pause(); } } else if(v.dataset.ftmRan){ delete v.dataset.ftmRan; var q=v.play(); if(q&&q.catch) q.catch(function(){}); } }catch(e){}
      });
    }
    function watch(){
      ['appView','invView'].forEach(function(id){
        var el=document.getElementById(id); if(!el) return;
        new MutationObserver(sync).observe(el,{attributes:true,attributeFilter:['hidden']});
      });
      sync();
    }
    if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',watch); else watch();
  })();
