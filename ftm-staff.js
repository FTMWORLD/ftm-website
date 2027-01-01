(function(){
  var MAINT='Service update: last night our broker partner\'s servers were briefly down for maintenance, and copying paused for a few accounts for a short time.\n\nEverything is restored. Copying runs again, open trades were managed throughout, and start dates, figures and leaderboard places are unchanged.\n\nWe have also improved FTM for every account: when a broker is in maintenance, FTM now keeps retrying and no longer pauses copying. There is nothing you need to do.';
  var TPL={
    connect:{subject:'Connect your trading account to start FTM MACHINE',title:'One step left: connect your account',text:'Your FTM plan is active, but no trading account is connected yet, so FTM MACHINE cannot trade for you.\n\nOpen your client area, go to Accounts and press Add account. It takes about two minutes, and FTM confirms the connection on screen.\n\nIf anything is unclear, just reply to this email and we help you.',button:'Connect my account',link:'https://www.ftmwealthnation.com/?open=accounts'},
    renew:{subject:'Your FTM plan ends soon',title:'Keep FTM MACHINE trading for you',text:'Your FTM plan ends soon. Renew now so copying continues without a pause.\n\nYour figures, history and leaderboard place stay exactly as they are.',button:'Renew my plan',link:'https://www.ftmwealthnation.com/?open=accounts'},
    welcome:{subject:'Welcome to FTM',title:'Welcome to FTM',text:'Thank you for joining FTM. Your client area is ready.\n\nIf you need anything, just reply to this email.',button:'Open my client area',link:'https://www.ftmwealthnation.com/'}
  };
  var who=null, nav=null, view=null, D=null, FX=null, SEAT=null, SEATED=false, tab=(function(){ var t=null; try{ t=sessionStorage.getItem('ftm_staff_tab'); }catch(e){} return /^[a-z]{3,12}$/.test(t||'')?t:'board'; })(), acctFilter='', acctStatus='', ROLE='staff', PERMS=[]; function CAN(p){ return ROLE==='owner'||PERMS.indexOf(p)!==-1; }
  function F(){ return window.FTM||{}; }
  function dl(blob,name){ return F().saveFile(blob,name); }
  function esc(x){ return String(x==null?'':x).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function $(s){ return view.querySelector(s); }
  function tok(){ var f=F(); return Promise.resolve(f.auth&&f.auth.getAccessToken?f.auth.getAccessToken():null); }
  function devId(){ var f=window.FTM||{}; try{ return f.deviceId?f.deviceId():''; }catch(e){ return ''; } }
  function send(url,body){ return tok().then(function(t){ if(!t) throw new Error('NO_SESSION'); var ac=window.AbortController?new AbortController():null; if(ac) setTimeout(function(){ ac.abort(); },70000);
    return fetch(url,{method:'POST',signal:ac?ac.signal:undefined,headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify(Object.assign({device:devId()},body))}).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if(!r.ok||!j.ok){ var e=new Error(j.detail||j.error||('HTTP '+r.status)); e.code=j.error||('HTTP_'+r.status); e.what=j.what||''; e.left=j.left; throw e; } return j; }); }); }); }
  function codeBox(msg){ return new Promise(function(res){
    var w=document.createElement('div'); w.className='stf-code';
    w.innerHTML='<div class="stf-code-c" role="dialog" aria-modal="true" aria-label="Confirm it is you"><h3>Confirm it is you</h3><p></p><input type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" aria-label="Six-digit code"><div class="stf-code-b"><button type="button" class="btn btn-sm btn-gold" data-go>Confirm</button><button type="button" class="btn btn-sm btn-dark" data-no>Cancel</button></div></div>';
    w.querySelector('p').textContent=msg; document.body.appendChild(w);
    var inp=w.querySelector('input'); setTimeout(function(){ try{ inp.focus(); }catch(e){} },30);
    function done(v){ try{ w.parentNode.removeChild(w); }catch(e){} res(v); }
    w.addEventListener('click',function(e){ if(e.target===w||(e.target.closest&&e.target.closest('[data-no]'))) return done(null); if(e.target.closest&&e.target.closest('[data-go]')) return done(inp.value.replace(/\D/g,'')); });
    inp.addEventListener('keydown',function(e){ if(e.key==='Enter'){ e.preventDefault(); done(inp.value.replace(/\D/g,'')); } if(e.key==='Escape') done(null); });
  }); }
  function post(url,body){ return send(url,body).catch(function(e){
    if(e.code!=='CODE_SENT'&&e.code!=='CODE_WRONG'&&e.code!=='CODE_EXPIRED') throw e;
    var msg=e.code==='CODE_WRONG'?('That code is wrong. Type it again'+(e.left?' ('+e.left+' tries left).':'.'))
      :e.code==='CODE_EXPIRED'?'That code had run out. FTM has emailed you a new one.'
      :'FTM has emailed you a six-digit code'+(e.what?' to '+e.what:'')+'. Type it to go on.';
    return codeBox(msg).then(function(c){ if(!c){ var x=new Error('Nothing was changed.'); x.code='CANCELLED'; throw x; } return post(url,Object.assign({},body,{device:devId(),code:c})); }); }); }
  function S(b){ return post('/api/v1/staff',b); }
  function PDS(box,def){ return '<select class="pd-sel" data-pd="'+box+'"'+(def?' data-def="'+def+'"':'')+' aria-label="Period"></select>'; }
  function PR(box,def){ var f=F(); return f.pdRange&&f.pdGet?f.pdRange(f.pdGet(box,def)):null; }
  function PL(box,def){ var f=F(), k=f.pdGet?f.pdGet(box,def):'all', o=(f.PD||[]).filter(function(x){ return x[0]===k; })[0]; return o?o[1]:'All time'; }
  function inP(r,t){ t=typeof t==='number'?t:Date.parse(t); return !r||(t>=r[0]&&(r[1]==null||t<r[1])); }
  function pdWire(root,boxes,fn){ var f=F(); if(!f.pdFill) return; f.pdFill(root); boxes.forEach(function(b){ if(f.pdHook) f.pdHook(b,fn); }); }
  function sumCur(L){ var o={}; L.forEach(function(p){ o[p.currency]=(o[p.currency]||0)+(+p.amount||0); }); return Object.keys(o).map(function(c){ return m2(o[c],c); }).join(' + ')||'EUR 0.00'; }
  function C(b){ return post('/api/v1/community',Object.assign({action:'staff'},b)); }
  function n0(v){ return (+v||0).toLocaleString('en-US'); }
  function m2(v,c){ var n=+v||0; return (c?c+' ':'')+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); }
  function when(iso){ if(!iso) return '—'; var d=new Date(iso); if(isNaN(d)) return '—'; return d.toLocaleString([], {day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}); }
  function ago(iso){ if(!iso) return 'never'; var s=(Date.now()-Date.parse(iso))/1000; if(s<90) return 'just now'; if(s<5400) return Math.round(s/60)+' min ago'; if(s<172800) return Math.round(s/3600)+' h ago'; return Math.round(s/86400)+' days ago'; }
  function toEUR(amount,cur){ if(!FX||!FX.rates) return null; var r=FX.rates, c=String(cur||'').toUpperCase(); if(!r[c]||!r.EUR) return null; return amount/r[c]*r.EUR; }
  function say(msg,bad){
    try{
      var t=document.createElement('div'); t.className='ftm-toast'; t.setAttribute('role','status');
      t.textContent=String(msg==null?'':msg).replace(/<[^>]*>/g,'').trim();
      if(!t.textContent) return;
      if(bad) t.style.background='#8a1721';
      document.body.appendChild(t);
      setTimeout(function(){ t.style.transition='opacity .4s'; t.style.opacity='0';
        setTimeout(function(){ if(t.parentNode) t.parentNode.removeChild(t); },450); },bad?6500:4200);
    }catch(e){}
  }
  function flash(el,msg,bad){ if(el){ el.className='stf-out'+(bad?' bad':''); el.innerHTML=msg; }
    if(bad||/^\s*\u2713/.test(String(msg==null?'':msg).replace(/<[^>]*>/g,''))) say(msg,bad); }
  function remove(){ var wasOn=!!(view&&!view.hidden); if(nav) nav.remove(); if(view) view.remove(); nav=view=null; D=null; if(wasOn&&F().showView) F().showView('metrics'); }
  var TABS=[['board','Board','Overview'],['jobs','Jobs'],['problems','Problems'],['customers','Customers','People'],['accounts','Accounts'],['prop','FTM prop'],['aff','Affiliates'],['earnday','Earn daily'],['messages','Messages','Communication'],['finance','Finance','Company'],['services','Services'],['shareholders','Shares'],['team','Team'],['health','Health','System'],['tech','Technicals'],['activity','Activity']];
  var TICON={board:'<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 4v4h6V4z"/>',jobs:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',problems:'<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',customers:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.3-4.3"/>',accounts:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',prop:'<path d="M12 3l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.4 7.2 17.9l.9-5.4L4.2 8.7l5.4-.8z"/><path d="M8 21h8"/>',aff:'<circle cx="9" cy="8" r="3.4"/><path d="M3 20a6 6 0 0 1 12 0M16.5 5.2a3.4 3.4 0 0 1 0 6.6M17 20a6 6 0 0 0-2.2-4.6"/>',messages:'<path d="M4 5h16v11H8l-4 4z"/>',letter:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',shareholders:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M14.5 14.2c3.5-.6 6.5 1.9 6.5 5.8"/>',finance:'<path d="M12 2v20M17 6.5C17 4.6 14.8 3.5 12 3.5S7 4.6 7 6.8c0 4.7 10 2.6 10 7.4 0 2.2-2.2 3.3-5 3.3s-5-1.1-5-3"/>',services:'<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>',team:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',earnday:'<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 15.4 6.8 18.1l1-5.8L3.5 8.2l5.9-.9z"/>',health:'<path d="M3 12h4l3-7 4 14 3-7h4"/>',tech:'<path d="M14.7 6.3a4 4 0 0 0 5 5L15 16l-3 3-3-3 4.7-4.7a4 4 0 0 1-5-5z"/><path d="M6 18h.01"/>',activity:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'};
  function foldCards(root,openRe){ if(!root) return; [].slice.call(root.querySelectorAll('.app-card.stf-card')).forEach(function(c){ if(c.closest('.stf-fold')||c.classList.contains('stf-chc')) return; var h=c.querySelector('.stf-ttl h3')||(c.firstElementChild&&c.firstElementChild.tagName==='H3'?c.firstElementChild:null); if(!h) return;
      var t=h.textContent, d=document.createElement('details'); d.className='stf-fold'; if(openRe&&openRe.test(t)) d.open=true; d.innerHTML='<summary><span class="stf-ft"></span><i class="stf-fc" aria-hidden="true"></i></summary><div class="stf-fb"></div>'; d.querySelector('.stf-ft').textContent=t;
      var ttl=h.parentNode.classList&&h.parentNode.classList.contains('stf-ttl')?h.parentNode:null; h.remove(); if(ttl&&!ttl.children.length) ttl.remove(); c.parentNode.insertBefore(d,c); d.lastChild.appendChild(c); }); }
  function fold(title,count,body,open,cls){ return '<details class="stf-fold'+(cls?' '+cls:'')+'"'+(open?' open':'')+'><summary><span class="stf-ft">'+title+'</span>'+(count!=null?'<span class="stf-fn">'+count+'</span>':'')+'<i class="stf-fc" aria-hidden="true"></i></summary><div class="stf-fb">'+body+'</div></details>'; }
  function build(){
    var host=document.querySelector('#appView .app-nav'), content=document.querySelector('#appView .app-content'); if(!host||!content||nav) return;
    nav=document.createElement('button'); nav.type='button'; nav.className='app-nav-item nav-staff'; nav.dataset.view='staff'; nav.setAttribute('translate','no');
    nav.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 15.4 6.8 18.1l1-5.8L3.5 8.2l5.9-.9z"/></svg><span>FTM staff</span>';
    var kyc=host.querySelector('.nav-kyc'); if(kyc) host.insertBefore(nav, host.querySelector('.nav-earn') || kyc); else host.appendChild(nav);
    nav.addEventListener('click',function(){ F().showView('staff'); go(tab); });
    view=document.createElement('section'); view.className='app-view stf'; view.dataset.view='staff'; view.hidden=true; view.setAttribute('translate','no');
    var tabs=TABS.filter(function(t){ if(t[0]==='shareholders') return CAN('shares')||CAN('shares_view'); if(t[0]==='finance') return CAN('finance'); return true; });
    view.innerHTML='<div class="app-main stf-main"><div class="stf-bar"><button type="button" class="stf-menu" id="stfMenu" aria-expanded="false" aria-controls="stfTabs"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg><span id="stfMenuT">Board</span><i class="stf-fc" aria-hidden="true"></i></button>'+
      '<nav class="stf-tabs" id="stfTabs" role="tablist" aria-label="Staff sections">'+tabs.map(function(t){ return '<button type="button" role="tab" data-t="'+t[0]+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(TICON[t[0]]||'')+'</svg><span>'+t[1]+'</span>'+'<em class="stf-dot" data-dot="'+t[0]+'" hidden aria-label="Needs attention"></em>'+'</button>'; }).join('')+'</nav>'+
      '<span class="stf-badge"><i class="stf-live"></i>'+(ROLE==='owner'?'Owner':ROLE==='support'?'Support':'Staff')+'</span></div>'+
      '<div class="stf-shell">'+
      '<div class="stf-panes">'+['board','jobs','problems','accounts','prop','customers','messages','letter','finance','services','shareholders','health','tech','activity','aff','earnday','team'].map(function(k,i){ return '<div class="stf-pane" data-p="'+k+'"'+(i?' hidden':'')+'></div>'; }).join('')+'</div></div></div>';
    content.appendChild(view);
    view.addEventListener('click',onClick);
    view.addEventListener('change',function(e){ var g=e.target.closest&&e.target.closest('[data-grow]'); if(g){ GRO[g.dataset.grow]=g.value; render(); }
      var fi=e.target.closest&&e.target.closest('[data-face]'); if(fi&&fi.files&&fi.files[0]) seatFace(fi.dataset.face,fi.files[0],fi); });
    view.querySelector('#stfMenu').addEventListener('click',function(){ var bar=view.querySelector('.stf-bar'), op=!bar.classList.contains('open'); bar.classList.toggle('open',op); this.setAttribute('aria-expanded',op?'true':'false'); });
    glide(view.querySelector('.stf-tabs'));
    buildCustomers(); buildMessages(); buildLetter();
    foldCards(pane('messages'),/^Message a group$/); foldCards(pane('letter'),/^never$/);
    (function(){ var lp=pane('letter'), mp=pane('messages'); if(!lp||!mp) return; lp.hidden=false; lp.removeAttribute('data-p'); lp.className='stf-sub';
      var h=document.createElement('p'); h.className='stf-note stf-sub-h'; h.textContent='The monthly letter is a message too: the site writes it on the 1st and sends it on the 2nd.';
      lp.insertBefore(h,lp.firstChild); mp.appendChild(lp); })();
  }
  function glide(el){ if(!el||!window.requestAnimationFrame||(window.matchMedia&&window.matchMedia('(prefers-reduced-motion:reduce)').matches)) return;
    var hold=Date.now()+1200, dir=1, last=0, want=null, pos=null, SPEED=0.028, REST=1500;
    var pause=function(ms){ hold=Math.max(hold,Date.now()+ms); };
    el.addEventListener('mouseenter',function(){ hold=Infinity; }); el.addEventListener('mouseleave',function(){ hold=Date.now()+900; });
    el.addEventListener('focusin',function(){ hold=Infinity; }); el.addEventListener('focusout',function(){ hold=Date.now()+900; });
    el.addEventListener('touchstart',function(){ hold=Infinity; },{passive:true}); el.addEventListener('touchend',function(){ hold=Date.now()+3000; },{passive:true});
    el.addEventListener('scroll',function(){ if(want!=null&&Math.abs(el.scrollLeft-want)>1.5){ want=null; if(hold!==Infinity) pause(3000); } },{passive:true});
    (function tick(t){ requestAnimationFrame(tick); var dt=Math.min(48,t-last); last=t; if(!el.offsetParent||el.offsetHeight>el.offsetWidth) return; var max=el.scrollWidth-el.clientWidth; if(max<6||Date.now()<hold) return;
      if(pos==null||want==null) pos=el.scrollLeft; pos+=dir*dt*SPEED; if(pos>=max){ pos=max; dir=-1; pause(REST); } else if(pos<=0){ pos=0; dir=1; pause(REST); } want=Math.round(pos); el.scrollLeft=want; })(0); }
  function go(t){ if(t==='letter') t='messages'; tab=t; try{ sessionStorage.setItem('ftm_staff_tab',t); }catch(e){} view.querySelectorAll('.stf-tabs button').forEach(function(b){ b.classList.toggle('on',b.dataset.t===t); b.setAttribute('aria-selected',b.dataset.t===t?'true':'false'); if(b.dataset.t===t){ var ml=view.querySelector('#stfMenuT'); if(ml) ml.textContent=b.querySelector('span').textContent; } }); var bar=view.querySelector('.stf-bar'); if(bar){ bar.classList.remove('open'); view.querySelector('#stfMenu').setAttribute('aria-expanded','false'); }
    view.querySelectorAll('.stf-pane').forEach(function(p){ p.hidden=p.dataset.p!==t; });
    if(t==='board'||t==='problems'||t==='accounts'){ if(!D) load(false); else render(); }
    if(t==='health') health(); if(t==='tech') techLoad(); if(t==='activity') activity(); if(t==='aff') affLoad(); if(t==='earnday') edLoad(); if(t==='team') teamLoad(); if(t==='services') svcLoad(); if(t==='finance') bfLoad(); if(t==='prop') propLoad(); if(t==='shareholders') shLoad(); if(t==='jobs') jobsLoad();
 }
  function pane(n){ return view.querySelector('.stf-pane[data-p="'+n+'"]'); }
  function done(msg,bad){
    var t=document.getElementById('stfToast');
    if(!t){ t=document.createElement('div'); t.id='stfToast'; t.className='stf-toast'; t.setAttribute('role','status'); t.setAttribute('aria-live','polite'); document.body.appendChild(t); }
    t.className='stf-toast'+(bad?' is-bad':'')+' is-on';
    t.innerHTML='<i aria-hidden="true">'+(bad?'!':'\u2713')+'</i><span>'+esc(msg||'Saved.')+'</span>';
    clearTimeout(t._t); t._t=setTimeout(function(){ t.className='stf-toast'+(bad?' is-bad':''); },3200);
  }
  function load(force){
    ['board','problems','accounts'].forEach(function(n){ if(!D) pane(n).innerHTML='<div class="app-card stf-card"><p class="stf-note">Reading every connected account from the engine… This takes a few seconds.</p></div>'; });
    var fx=FX?Promise.resolve(FX):fetch('/api/v1/fx').then(function(r){ return r.json(); }).catch(function(){ return null; });
    seatsLoad(); return Promise.all([S({op:'dashboard',force:!!force}),fx]).then(function(r){ D=r[0]; FX=r[1]; render(); })
      .catch(function(e){ ['board','problems','accounts'].forEach(function(n){ pane(n).innerHTML='<div class="app-card stf-card"><p class="stf-note bad">Could not load ('+esc(e.code||e.message)+'). <button type="button" class="btn btn-sm btn-dark" data-a="reload">Try again</button></p></div>'; }); });
  }
  function bars(obj,total){ var k=Object.keys(obj||{}).sort(function(a,b){ return obj[b]-obj[a]; }); if(!k.length) return '<p class="stf-note">No data yet.</p>';
    var mx=Math.max.apply(null,k.map(function(x){ return obj[x]; }));
    return '<div class="stf-bars">'+k.map(function(x){ var pc=total?Math.round(obj[x]/total*100):0; return '<div class="stf-bar" data-tip="'+esc(x+': '+obj[x]+(total?' ('+pc+'%)':''))+'"><span>'+esc(x)+'</span><i style="--w:'+(obj[x]/mx*100).toFixed(1)+'%"></i><b>'+n0(obj[x])+'</b></div>'; }).join('')+'</div>'; }
  function flagOf(cc){ return /^[A-Z]{2}$/.test(cc)?cc.replace(/./g,function(c){ return String.fromCodePoint(127397+c.charCodeAt(0)); }):''; }
  function cName(cc){ try{ return new Intl.DisplayNames([],{type:'region'}).of(cc)||cc; }catch(e){ return cc; } }
  var SRC={ig:'Instagram',fb:'Facebook',tt:'TikTok',yt:'YouTube',li:'LinkedIn',tg:'Telegram',wa:'WhatsApp',x:'X',aff:'Affiliate link',direct:'Came straight to the site'};
  var GRO={who:'all',show:'total'};
  var GWHO=[['all','Everyone'],['p','Paying members'],['f','No subscription yet'],['i','Investors'],['o','With an account']];
  function growCard(){
    var EV=D.ev;
    if(!EV) return '<div class="app-card stf-card"><div class="stf-ttl"><h3>Growth, last 30 days</h3></div>'+growBars(D.days||[],null)+'</div>';
    var who=GRO.who, P=PR('ssig','month');
    var U=EV.users.filter(function(u){ return u[0]&&(who==='all'||u[3]===who); }).slice().sort(function(a,b){ return a[0]-b[0]; });
    var t1=P&&P[1]?P[1]:Date.now(), t0=P?P[0]:(U.length?U[0][0]:t1-30*864e5);
    var span=Math.max(t1-t0,864e5), st=span<=62*864e5?'d':(span<=420*864e5?'w':'m');
    var B=[], c=new Date(t0); c.setHours(0,0,0,0);
    if(st==='w') c.setDate(c.getDate()-((c.getDay()+6)%7)); if(st==='m') c.setDate(1);
    while(c.getTime()<t1&&B.length<400){ var a=c.getTime(); if(st==='d') c.setDate(c.getDate()+1); else if(st==='w') c.setDate(c.getDate()+7); else c.setMonth(c.getMonth()+1); B.push({a:a,z:Math.min(c.getTime(),t1),d:new Date(a).toISOString(),signups:0,st:st}); }
    if(!B.length) B.push({a:t0,z:t1,d:new Date(t0).toISOString(),signups:0,st:st});
    var before=0; U.forEach(function(u){ if(u[0]<B[0].a) before++; else B.forEach(function(b){ if(u[0]>=b.a&&u[0]<b.z) b.signups++; }); });
    var run=before; B.forEach(function(b){ run+=b.signups; b.total=run; });
    var inPer=B.reduce(function(t,b){ return t+b.signups; },0), nowTot=run;
    var pStart=t0-span, was=U.filter(function(u){ return u[0]>=pStart&&u[0]<t0; }).length;
    var days=Math.max(1,Math.round(span/864e5)), best=B.slice().sort(function(a,b){ return b.signups-a.signups; })[0];
    var gro=before>0?Math.round(inPer/before*1000)/10:null, vs=was>0?Math.round((inPer-was)/was*1000)/10:null;
    var lb=function(b){ var x=new Date(b.d); return b.st==='m'?x.toLocaleDateString([], {month:'short',year:'numeric'}):(b.st==='w'?'Week of '+x.toLocaleDateString([], {day:'numeric',month:'short'}):x.toLocaleDateString([], {day:'numeric',month:'short'})); };
    var figs=[['Members now',n0(nowTot),who==='all'?'everyone with an FTM login':esc((GWHO.filter(function(x){ return x[0]===who; })[0]||['','']) [1]).toLowerCase()],
      ['New in this period','+'+n0(inPer),(inPer/days).toFixed(days>60?2:1)+' a day'],
      ['Growth',gro==null?'—':'+'+gro+'%',gro==null?'the first members':'on the '+n0(before)+' before it'],
      ['Against the period before',vs==null?'—':(vs>=0?'+':'')+vs+'%',n0(was)+' then · '+n0(inPer)+' now']];
    return '<div class="app-card stf-card"><div class="stf-ttl gro-ttl"><h3>Growth <small>'+n0(nowTot)+'</small></h3>'
      +'<select class="pd-sel" data-grow="who" aria-label="Who">'+GWHO.map(function(x){ return '<option value="'+x[0]+'"'+(who===x[0]?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select>'
      +PDS('ssig','month')+'</div>'
      +'<div class="stf-tiles stf-t4 gro-figs">'+figs.map(function(f){ return '<div><b class="fz-nw">'+f[1]+'</b><span>'+f[0]+'</span><small>'+f[2]+'</small></div>'; }).join('')+'</div>'
      +growLine(B,lb)+growBars(B,lb)
      +'<div class="stf-axis"><span>'+esc(lb(B[0]))+'</span><span>'+esc(P&&P[1]?lb(B[B.length-1]):'today')+'</span></div>'
      +'<p class="stf-note">The line is every FTM login there has ever been, climbing day by day. The bars under it are the new members in each '+(st==='m'?'month':st==='w'?'week':'day')+'. Hover or tap any point for its figures.'+(best&&best.signups?' Best '+(st==='m'?'month':st==='w'?'week':'day')+': '+esc(lb(best))+' with '+best.signups+'.':'')+'</p></div>';
  }
  function growLine(B,lb){
    if(!B.length||!B[0].total&&!B[B.length-1].total) return '';
    var W=1000, H=220, lo=Math.min.apply(null,B.map(function(b){ return b.total; })), hi=Math.max.apply(null,B.map(function(b){ return b.total; }));
    var pad=Math.max(1,(hi-lo)*0.12), y0=Math.max(0,lo-pad), y1=hi+pad, n=B.length;
    var X=function(i){ return n===1?W/2:i/(n-1)*W; }, Y=function(v){ return H-(v-y0)/((y1-y0)||1)*H; };
    var pts=B.map(function(b,i){ return X(i)+','+Y(b.total).toFixed(1); });
    var grid=[0,0.5,1].map(function(f){ return '<line x1="0" y1="'+(f*H).toFixed(1)+'" x2="'+W+'" y2="'+(f*H).toFixed(1)+'"/>'; }).join('');
    var yl=[0,0.5,1].map(function(f){ return '<span>'+n0(Math.round(y0+(y1-y0)*(1-f)))+'</span>'; }).join('');
    var dots=B.map(function(b,i){ return '<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(b.total).toFixed(1)+'" r="9" data-tip="'+esc(lb(b)+': '+n0(b.total)+' members'+(b.signups?', +'+b.signups+' new':', none new'))+'"/>'; }).join('');
    return '<div class="gro-line"><svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" role="img" aria-label="FTM members over time">'
      +'<defs><linearGradient id="groFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D4AF37" stop-opacity=".42"/><stop offset="1" stop-color="#D4AF37" stop-opacity="0"/></linearGradient></defs>'
      +'<g class="gro-grid">'+grid+'</g>'
      +'<path class="gro-area" d="M0,'+H+' L'+pts.join(' L')+' L'+W+','+H+' Z"/>'
      +'<polyline class="gro-stroke" points="'+pts.join(' ')+'"/>'
      +'<g class="gro-dots">'+dots+'</g></svg><div class="gro-y" aria-hidden="true">'+yl+'</div></div>';
  }
  function growBars(B,lb){
    if(!B.length) return '';
    var mx=Math.max.apply(null,B.map(function(b){ return Math.max(b.signups||0,1); }));
    return '<div class="stf-chart gro-bars">'+B.map(function(b){ var h=Math.round((b.signups||0)/mx*100);
      return '<div class="stf-col" data-tip="'+esc((lb?lb(b):String(b.d||'').slice(0,10))+': '+(b.signups||0)+' new member'+((b.signups||0)===1?'':'s'))+'"><i style="height:'+Math.max(h,2)+'%"></i></div>'; }).join('')+'</div>';
  }
  function geoCard(){
    var EV=D.ev, G=D.geo; if(!EV||!G) return '';
    var P=PR('sgeo'), rows={}, seen=0;
    var row=function(cc){ return rows[cc]=rows[cc]||{cc:cc,people:0,paying:0,investors:0,affiliates:0}; };
    EV.users.forEach(function(u){ if(!inP(P,u[0])) return; if(!u[4]) return; seen++; var r=row(u[4]); r.people++; if(u[3]==='p') r.paying++; if(u[3]==='i') r.investors++; });
    (EV.affs||[]).forEach(function(a){ if(!inP(P,a[0])||!a[1]) return; row(a[1]).affiliates++; });
    var inPer=EV.users.filter(function(u){ return inP(P,u[0]); }).length+(EV.affs||[]).filter(function(a){ return inP(P,a[0]); }).length;
    var L=Object.keys(rows).map(function(cc){ return rows[cc]; }).sort(function(a,b){ return (b.people+b.affiliates)-(a.people+a.affiliates)||cName(a.cc).localeCompare(cName(b.cc)); });
    var tot=L.reduce(function(t,r){ return t+r.people+r.affiliates; },0), top=L[0];
    var known=seen+(EV.affs||[]).filter(function(a){ return inP(P,a[0])&&a[1]; }).length;
    var src=G.by_source||{};
    var ch={};
    EV.users.forEach(function(u){ if(!inP(P,u[0])||!u[4]) return; (ch[u[4]]=ch[u[4]]||{})[u[2]||'direct']=((ch[u[4]]||{})[u[2]||'direct']||0)+1; });
    (EV.affs||[]).forEach(function(a){ if(!inP(P,a[0])||!a[1]) return; (ch[a[1]]=ch[a[1]]||{}).aff=((ch[a[1]]||{}).aff||0)+1; });
    var find=L.length?'<h4 class="stf-sub">Where to find them</h4><ul class="stf-find">'+L.slice(0,8).map(function(r){
      var c=ch[r.cc]||{}, k=Object.keys(c).sort(function(a,b){ return c[b]-c[a]; }).slice(0,4);
      return '<li><b>'+esc(cName(r.cc))+' '+flagOf(r.cc)+'</b><span>'+(k.length?k.map(function(x){ return esc(SRC[x]||x)+' '+n0(c[x]); }).join(' · '):'no link recorded')+'</span></li>'; }).join('')+'</ul>':'';
    return '<div class="app-card stf-card"><div class="stf-ttl"><h3>Where FTM is growing</h3>'+PDS('sgeo')+'</div>'+
      '<div class="stf-tiles stf-t3"><div><b>'+n0(L.length)+'</b><span>Countries</span></div>'+
        '<div><b class="fz-nw">'+(top?esc(cName(top.cc)+' '+flagOf(top.cc)):'—')+'</b><span>Largest</span></div>'+
        '<div><b>'+n0(L.reduce(function(t,r){ return t+r.affiliates; },0))+'</b><span>Affiliates placed</span></div></div>'+
      (L.length?'<div class="app-scroll"><table class="stf-tbl stf-wrap"><thead><tr><th>Country</th><th>People</th><th>Paying</th><th class="hp">Investors</th><th>Affiliates</th><th class="hp">Share</th></tr></thead><tbody>'+
        L.map(function(r){ var sh=tot?Math.round((r.people+r.affiliates)/tot*100):0;
          return '<tr><td><b>'+esc(cName(r.cc))+'</b> '+flagOf(r.cc)+'</td><td>'+n0(r.people)+'</td><td>'+n0(r.paying)+'</td><td class="hp">'+n0(r.investors)+'</td><td>'+n0(r.affiliates)+'</td><td class="hp">'+sh+'%</td></tr>'; }).join('')+
        '</tbody></table></div>'+find:'<p class="stf-note">Nobody in this period has a country on record yet.</p>')+
      '<p class="stf-note">'+n0(known)+' of '+n0(inPer)+' people who joined in this period have a country on record'+
        (G.total?' · all time '+n0(G.known)+' of '+n0(G.total)+' members and '+n0(G.affiliates_known)+' of '+n0(G.affiliates_total)+' affiliates':'')+'. '+
        'Taken from: '+([['kyc','Know Your Customer'],['community','their Community profile'],['signup','where they signed up']].filter(function(x){ return src[x[0]]; }).map(function(x){ return n0(src[x[0]])+' '+x[1]; }).join(', ')||'nothing yet')+
        '. The country of the person who signed up is only kept from 11 December 2026, so members from before it show one only if they gave us one.</p></div>';
  }
  function stayCard(){
    var EV=D.ev; if(!EV||!EV.users.length) return '';
    var now=Date.now(), day=864e5, M={}, mk=function(t){ var d=new Date(t); return d.getUTCFullYear()+'-'+('0'+(d.getUTCMonth()+1)).slice(-2); };
    EV.users.forEach(function(u){ if(!u[0]) return; var k=mk(u[0]), m=M[k]=M[k]||{k:k,n:0,pay:0,back:0,never:0};
      m.n++; if(u[3]==='p'||u[3]==='i') m.pay++; if(u[1]&&now-u[1]<30*day) m.back++; if(!u[1]||u[1]-u[0]<60e3) m.never++; });
    var K=Object.keys(M).sort().slice(-12).reverse();
    var old=EV.users.filter(function(u){ return u[0]&&now-u[0]>30*day; }), back=old.filter(function(u){ return u[1]&&now-u[1]<30*day; });
    var never=EV.users.filter(function(u){ return !u[1]||u[1]-u[0]<60e3; }), pay=EV.users.filter(function(u){ return u[3]==='p'||u[3]==='i'; });
    var MN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    var mName=function(k){ var a=k.split('-'); return MN[+a[1]-1]+' '+a[0]; };
    return '<div class="app-card stf-card"><div class="stf-ttl"><h3>Do they stay?</h3></div>'+
      '<div class="stf-tiles stf-t3"><div><b>'+(old.length?Math.round(back.length/old.length*100):0)+'%</b><span>Still open FTM a month after joining</span></div>'+
        '<div><b>'+(EV.users.length?Math.round(pay.length/EV.users.length*100):0)+'%</b><span>Of everyone who joined now pay</span></div>'+
        '<div><b>'+n0(never.length)+'</b><span>Never came back after signing up</span></div></div>'+
      '<div class="app-scroll"><table class="stf-tbl stf-wrap"><thead><tr><th>Joined in</th><th>People</th><th>Pay today</th><th class="hp">Pay rate</th><th>Opened FTM in 30 days</th><th class="hp">Never returned</th></tr></thead><tbody>'+
      K.map(function(k){ var m=M[k];
        return '<tr><td><b>'+esc(mName(k))+'</b></td><td>'+n0(m.n)+'</td><td>'+n0(m.pay)+'</td><td class="hp">'+(m.n?Math.round(m.pay/m.n*100):0)+'%</td><td>'+n0(m.back)+'</td><td class="hp">'+n0(m.never)+'</td></tr>'; }).join('')+
      '</tbody></table></div>'+
      '<p class="stf-note">Each month follows the people who joined then, up to today. "Pay today" counts them on a plan or investing now, whenever they started paying.</p></div>';
  }
  function foundCard(){
    var EV=D.ev; if(!EV) return '';
    var P=PR('sfound'), NAME=SRC;
    var U=EV.users.filter(function(u){ return inP(P,u[0]); }), o={}, pay={};
    U.forEach(function(u){ var k=NAME[u[2]]||u[2]; o[k]=(o[k]||0)+1; if(u[3]==='p'||u[3]==='i') pay[k]=(pay[k]||0)+1; });
    var K=Object.keys(o).sort(function(a,b){ return o[b]-o[a]; });
    return '<div class="app-card stf-card"><div class="stf-ttl"><h3>How they found us</h3>'+PDS('sfound')+'</div>'+
      (K.length?bars(o,U.length)+
        '<h4 class="stf-sub">Of them, how many pay</h4><div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Came from</th><th>Sign-ups</th><th>Paying</th><th>Of them</th></tr></thead><tbody>'+
        K.map(function(k){ var p=pay[k]||0; return '<tr><td><b>'+esc(k)+'</b></td><td>'+n0(o[k])+'</td><td>'+n0(p)+'</td><td>'+(o[k]?Math.round(p/o[k]*1000)/10:0)+'%</td></tr>'; }).join('')+
        '</tbody></table></div>':'<p class="stf-note">No sign-ups in this period.</p>')+'</div>';
  }
  var PROPN=0;
  function marks(n){ n=+n||0; if(nav) nav.classList.toggle('has-alert',n+PROPN>0);
    var d=view&&view.querySelector('.stf-dot[data-dot="problems"]'); if(d){ d.hidden=!n; d.setAttribute('aria-label',n+' thing'+(n===1?'':'s')+' need attention'); }
    var e=view&&view.querySelector('.stf-dot[data-dot="prop"]'); if(e){ e.hidden=!PROPN; e.setAttribute('aria-label',PROPN+' prop account'+(PROPN===1?'':'s')+' need'+(PROPN===1?'s':'')+' attention'); } }
  function propMark(j){ PROPN=(j&&j.needs&&+j.needs.total)||0; marks(D&&D.problems?D.problems.length:0); }
  function render(){
    if(!D||!view) return; var s=D.stats, pb=D.problems||[];
    marks(pb.length);
    var eurTot=0, eurOk=true, ccy=Object.keys(D.money||{});
    ccy.forEach(function(c){ var v=toEUR(D.money[c].equity,c); if(v==null) eurOk=false; else eurTot+=v; });
    var rev=D.payments, rP=PR('spay','month'), payL=rev&&rev.list?rev.list.filter(function(p){ return inP(rP,p.at); }):null, revM=rev?(payL?sumCur(payL):(Object.keys(rev.mtd).map(function(c){ return m2(rev.mtd[c],c); }).join(' + ')||'EUR 0.00')):'Stripe key not set';
    var EV=D.ev||null, fP=PR('sfig'), U=EV?EV.users.filter(function(u){ return inP(fP,u[0]); }):null, nK=function(k){ return U.filter(function(u){ return u[3]===k; }).length; };
    var hero=[['Paying customers',n0(s.paying),s.conversion+'% of '+n0(s.customers)+' logins'],['Money under copy',ccy.length?(eurOk?'≈ EUR '+m2(eurTot):ccy.map(function(c){ return m2(D.money[c].equity,c); }).join(' · ')):'—',n0(s.accounts)+' accounts · '+ccy.length+' currenc'+(ccy.length===1?'y':'ies')+(eurOk&&ccy.length?' · equity':'')],['Revenue · '+PL('spay','month'),revM,rev?(payL?payL.length+' payments':rev.count30+' payments in 30 days'):'Add STRIPE_SECRET_KEY in Vercel'],['Trading now',n0(s.trading),n0(s.open_positions)+' open positions']];
    var tilesP=U?[['Sign-ups',U.length],['Of them still free',nK('f')],['Of them now paying',nK('p')],['Of them investors',nK('i')],['Last login in this period',EV.users.filter(function(u){ return u[1]&&inP(fP,u[1]); }).length],['Posts',EV.posts.filter(function(t){ return inP(fP,t); }).length]]:null;
    var tilesN=[['Online now',s.online],['Paying with an account',s.paying_with_account],['Paying, no account yet',s.no_account],['Real accounts',s.real],['Demo accounts',s.demo],['Accounts need attention',s.attention],['Community members',s.community]];
    var tiles=[['Logins',s.customers],['No subscriptions',s.free],['Investors',s.investors],['Paying with an account',s.paying_with_account],['New today',s.new_1d],['New 7 days',s.new_7d],['New 30 days',s.new_30d],['Paying, no account yet',s.no_account],['Active today',s.active_1d],['Active 7 days',s.active_7d],['Online now',s.online],['Posts 7 days',s.posts_7d],['Real accounts',s.real],['Demo accounts',s.demo],['Accounts need attention',s.attention],['Community members',s.community]];
    pane('board').innerHTML=
      '<div class="stf-upd"><span><i class="stf-live"></i>Updated '+esc(ago(D.at))+' · engine read in '+((D.crawl_ms||0)/1000).toFixed(1)+' s</span><button type="button" class="btn btn-sm btn-dark" data-a="refresh">Refresh now</button></div>'+
      '<div class="stf-hero">'+hero.map(function(h){ return '<div><span>'+esc(h[0])+'</span><b class="fz-nw">'+esc(h[1])+'</b><small>'+esc(h[2])+'</small></div>'; }).join('')+'</div>'+
      growCard()+
      seatsCard()+
      '<div class="app-card stf-card"><div class="stf-ttl"><h3>Company figures</h3>'+(EV?PDS('sfig'):'')+'</div><div class="stf-tiles">'+(tilesP||tiles).map(function(x){ return '<div><b>'+n0(x[1])+'</b><span>'+esc(x[0])+'</span></div>'; }).join('')+'</div>'+
        (tilesP?'<h4 class="stf-sub">Right now</h4><div class="stf-tiles">'+tilesN.map(function(x){ return '<div><b>'+n0(x[1])+'</b><span>'+esc(x[0])+'</span></div>'; }).join('')+'</div>':'')+'</div>'+
      geoCard()+foundCard()+stayCard()+
      '<div class="stf-3"><div class="app-card stf-card"><h3>Account status</h3>'+bars(D.by_status,s.accounts)+'</div><div class="app-card stf-card"><h3>Risk profile</h3>'+bars(D.by_tier,s.accounts)+'</div><div class="app-card stf-card"><h3>Broker</h3>'+bars(D.by_broker,s.accounts)+'</div></div>'+
      '<div class="app-card stf-card"><div class="stf-ttl"><h3>Money under copy by currency</h3></div><div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Currency</th><th>Accounts</th><th>Balance</th><th>Equity</th><th>Floating</th></tr></thead><tbody>'+
        (ccy.length?ccy.map(function(c){ var m=D.money[c]; return '<tr><td><b>'+esc(c)+'</b></td><td>'+n0(m.accounts)+'</td><td>'+m2(m.balance)+'</td><td>'+m2(m.equity)+'</td><td class="'+(m.floating>=0?'pl-up':'pl-down')+'">'+m2(m.floating)+'</td></tr>'; }).join(''):'<tr><td colspan="5">No connected accounts yet.</td></tr>')+'</tbody></table></div></div>'+
      (rev&&payL?'<div class="app-card stf-card"><div class="stf-ttl"><h3>Payments</h3>'+PDS('spay','month')+'</div><div class="stf-tiles stf-t3"><div><b class="fz-nw">'+esc(revM)+'</b><span>Revenue</span></div><div><b>'+n0(payL.length)+'</b><span>Payments</span></div><div><b>'+n0(payL.filter(function(p,i,A){ return A.map(function(q){ return String(q.email||'').toLowerCase(); }).indexOf(String(p.email||'').toLowerCase())===i; }).length)+'</b><span>Paying customers</span></div></div>'+
        '<h4 class="stf-sub">Plans sold</h4>'+bars(payL.reduce(function(o,p){ o[p.plan]=(o[p.plan]||0)+1; return o; },{}),0)+
        '<h4 class="stf-sub">Payments in this period</h4><div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Date</th><th>Customer</th><th>Plan</th><th>Amount</th></tr></thead><tbody>'+(payL.length?'':'<tr><td colspan="4">No payments in this period.</td></tr>')+payL.slice(0,50).map(function(p){ return '<tr><td>'+esc(when(p.at))+'</td><td><button type="button" class="stf-lnk" data-a="open" data-q="'+esc(p.email)+'">'+esc(p.email)+'</button></td><td>'+esc(p.plan)+'</td><td>'+m2(p.amount,p.currency)+'</td></tr>'; }).join('')+'</tbody></table></div></div>':'')+
      (rev&&!payL?'<div class="app-card stf-card"><div class="stf-ttl"><h3>Payments</h3></div><div class="stf-tiles stf-t3"><div><b>'+esc(revM)+'</b><span>This month</span></div><div><b>'+esc(Object.keys(rev.d30).map(function(c){ return m2(rev.d30[c],c); }).join(' + ')||'0')+'</b><span>Last 30 days</span></div><div><b>'+esc(Object.keys(rev.d90).map(function(c){ return m2(rev.d90[c],c); }).join(' + ')||'0')+'</b><span>Last 90 days</span></div></div>'+
        '<h4 class="stf-sub">Plans sold (90 days)</h4>'+bars(rev.plans,0)+
        '<h4 class="stf-sub">Latest payments</h4><div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Date</th><th>Customer</th><th>Plan</th><th>Amount</th></tr></thead><tbody>'+rev.recent.map(function(p){ return '<tr><td>'+esc(when(p.at))+'</td><td><button type="button" class="stf-lnk" data-a="open" data-q="'+esc(p.email)+'">'+esc(p.email)+'</button></td><td>'+esc(p.plan)+'</td><td>'+m2(p.amount,p.currency)+'</td></tr>'; }).join('')+'</tbody></table></div></div>':'');
    pdWire(pane('board'),['ssig','sfig','sgeo','sfound','spay'],render);
    renderProblems(); renderAccounts();
    if(F().fitNums) try{ F().fitNums(view); }catch(e){}
  }
  var FIX={email_topup:['Send upgrade email (2,000)','email_topup'],password_email:['Send create-password email','password_email'],repair_plan:['Repair plan','repair_plan'],email_connect:['Email: connect your account','tpl:connect'],email_renew:['Email: renewal reminder','tpl:renew'],lookup:['Open customer','open']};
  function renderProblems(){
    var pb=D.problems||[];
    pane('problems').innerHTML='<div class="app-card stf-card"><div class="stf-ttl"><h3>Problems to solve</h3><button type="button" class="btn btn-sm btn-dark" data-a="refresh">Check again</button></div><p class="stf-note">Found automatically in every paying customer, their accounts and their plan. Engine problems go to FTM ENGINE; everything else can be fixed here.</p>'+
      (pb.length?'<div class="stf-pbs">'+pb.map(function(p){ var f=FIX[p.fix]||FIX.lookup; return '<div class="stf-pb s'+p.sev+'"><div><b>'+esc(p.title)+'</b><span>'+esc(p.email)+(p.detail?' · '+esc(p.detail):'')+'</span></div><div class="stf-pba">'+
        (p.fix!=='lookup'?'<button type="button" class="btn btn-sm btn-gold" data-a="fix" data-f="'+esc(f[1])+'" data-uid="'+esc(p.uid)+'" data-email="'+esc(p.email)+'">'+esc(f[0])+'</button>':'')+'<button type="button" class="btn btn-sm btn-dark" data-a="open" data-q="'+esc(p.email)+'">Open customer</button></div><div class="stf-out" hidden></div></div>'; }).join('')+'</div>':'<p class="stf-note">Nothing needs attention right now.</p>')+'</div>';
  }
  var freeFilter='';
  function freeCard(){ var all=D.free||[], q=freeFilter.toLowerCase(), F=all.filter(function(u){ return !q||[u.email,u.name].join(' ').toLowerCase().indexOf(q)!==-1; }), d=function(x){ return x?new Date(x).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'—'; };
    return '<div class="app-card stf-card stf-free"><div class="stf-ttl"><h3>No subscriptions <small>'+F.length+' of '+all.length+'</small></h3><button type="button" class="btn btn-sm btn-dark" data-a="csvfree">Download CSV</button></div>'+
      '<div class="stf-filt"><input type="search" id="stfFF" placeholder="Search email or name…" value="'+esc(freeFilter)+'"></div>'+
      '<div class="app-scroll"><table class="stf-tbl stf-fr"><thead><tr><th>Email</th><th>Name</th><th>Joined</th><th>Last login</th></tr></thead><tbody>'+
      (F.length?F.slice(0,500).map(function(u){ return '<tr data-a="open" data-q="'+esc(u.email)+'"><td><b>'+esc(u.email)+'</b>'+(u.confirmed?'':'<small>Email not confirmed</small>')+'</td><td>'+esc(u.name||'—')+'</td><td>'+esc(d(u.joined))+'</td><td>'+esc(d(u.last))+'</td></tr>'; }).join('')+(F.length>500?'<tr><td colspan="4">Showing the newest 500. Search to find others, or download the CSV.</td></tr>':''):'<tr><td colspan="4">No free accounts match.</td></tr>')+'</tbody></table></div></div>'; }
  function csvFree(){ var rows=[['email','name','joined','last_login','email_confirmed']].concat((D.free||[]).map(function(u){ return [u.email,u.name,u.joined,u.last,u.confirmed?'yes':'no']; }));
    var txt=rows.map(function(r){ return r.map(function(v){ v=v==null?'':String(v); return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v; }).join(','); }).join('\n');
    dl(new Blob([txt],{type:'text/csv'}),'ftm-free-accounts-'+new Date().toISOString().slice(0,10)+'.csv'); }
  function renderAccounts(){
    var A=(D.accounts||[]).filter(function(a){ var q=acctFilter.toLowerCase(); return (!acctStatus||a.status===acctStatus)&&(!q||[a.email,a.number,a.broker,a.server,a.status,a.tier].join(' ').toLowerCase().indexOf(q)!==-1); });
    var st=Object.keys(D.by_status||{});
    pane('accounts').innerHTML='<div class="app-card stf-card"><div class="stf-ttl"><h3>Connected accounts <small>'+A.length+' of '+(D.accounts||[]).length+'</small></h3><button type="button" class="btn btn-sm btn-dark" data-a="csv">Download CSV</button></div>'+
      '<div class="stf-filt"><input type="search" id="stfAF" placeholder="Search email, account, broker…" value="'+esc(acctFilter)+'"><select id="stfAS"><option value="">Every status</option>'+st.map(function(x){ return '<option'+(x===acctStatus?' selected':'')+'>'+esc(x)+'</option>'; }).join('')+'</select></div>'+
      '<div class="app-scroll"><table class="stf-tbl stf-acc"><thead><tr><th>Customer</th><th>Account</th><th>Status</th><th>Balance</th><th>Equity</th><th>Floating</th><th>Open</th><th>Risk</th></tr></thead><tbody>'+
      (A.length?A.map(function(a){ return '<tr data-a="open" data-q="'+esc(a.email)+'"><td><b>'+esc(a.email)+'</b></td><td>'+esc(a.number||'—')+'<small>'+esc([a.broker,a.mode].filter(Boolean).join(' · '))+'</small></td><td><span class="stf-st '+(a.status==='ACTIVE'?'ok':(a.status==='PAUSED'?'mid':'bad'))+'">'+esc(a.status||'—')+'</span></td><td>'+m2(a.balance,a.currency)+'</td><td>'+m2(a.equity,a.currency)+'</td><td class="'+(a.floating>=0?'pl-up':'pl-down')+'">'+m2(a.floating)+'</td><td>'+n0(a.open)+'</td><td>'+esc(a.tier||'—')+'</td></tr>'; }).join(''):'<tr><td colspan="8">No accounts match.</td></tr>')+'</tbody></table></div></div>'+freeCard();
    var ff=$('#stfFF'); if(ff) ff.addEventListener('input',function(){ freeFilter=ff.value; var pos=ff.selectionStart; renderAccounts(); var n=$('#stfFF'); n.focus(); try{ n.setSelectionRange(pos,pos); }catch(e){} });
    var af=$('#stfAF'); af.addEventListener('input',function(){ acctFilter=af.value; var pos=af.selectionStart; renderAccounts(); var n=$('#stfAF'); n.focus(); try{ n.setSelectionRange(pos,pos); }catch(e){} });
    $('#stfAS').addEventListener('change',function(e){ acctStatus=e.target.value; renderAccounts(); });
  }
  function csv(){ var rows=[['email','account','broker','server','mode','currency','status','reason','balance','equity','floating','open_positions','risk_profile','last_validated']].concat((D.accounts||[]).map(function(a){ return [a.email,a.number,a.broker,a.server,a.mode,a.currency,a.status,a.reason,a.balance,a.equity,a.floating,a.open,a.tier,a.validated]; }));
    var txt=rows.map(function(r){ return r.map(function(v){ v=v==null?'':String(v); return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v; }).join(','); }).join('\n');
    dl(new Blob([txt],{type:'text/csv'}),'ftm-accounts-'+new Date().toISOString().slice(0,10)+'.csv'); }
  function buildCustomers(){
    pane('customers').innerHTML='<div class="app-card stf-card"><div class="stf-ttl"><h3>Find a customer</h3></div><p class="stf-note">Email, account number, client ID (FTM-…) or nickname.</p>'+
      '<form class="stf-filt" id="stfFind"><input type="search" id="stfQ" placeholder="tanaya@example.com · 101875056 · FTM-0DDE-4EC966 · Tanaya" autocomplete="off"><button type="submit" class="btn btn-gold">Find</button></form></div><div id="stfCust"></div>';
    pane('customers').querySelector('#stfFind').addEventListener('submit',function(e){ e.preventDefault(); lookup($('#stfQ').value); });
  }
  function lookup(q){ q=String(q||'').trim(); if(!q) return; go('customers'); $('#stfQ').value=q; var box=$('#stfCust'); box.innerHTML='<div class="app-card stf-card"><p class="stf-note">Looking up…</p></div>';
    S({op:'lookup',q:q}).then(function(j){ renderCustomer(j.customer); }).catch(function(e){ box.innerHTML='<div class="app-card stf-card"><p class="stf-note bad">'+(e.code==='NOT_FOUND'?'No customer found for “'+esc(q)+'”. Account numbers and client IDs are found after the Board has loaded once.':'Could not look up ('+esc(e.code||e.message)+').')+'</p></div>'; }); }
  function kv(rows){ return '<dl class="stf-kv">'+rows.map(function(r){ return '<dt>'+esc(r[0])+'</dt><dd>'+(r[2]?r[1]:esc(r[1]==null||r[1]===''?'—':r[1]))+'</dd>'; }).join('')+'</dl>'; }
  function rows(list){ return '<div class="stf-rows">'+list.map(function(r){ return '<div><span>'+esc(r[0])+'</span><b>'+(r[2]?r[1]:esc(r[1]==null||r[1]===''?'—':r[1]))+'</b></div>'; }).join('')+'</div>'; }
  var FIXES=[['Access',[['reset_email','Send password reset','A link to choose a new password'],['login_email','Send login code','A 6-digit code and a one-tap login link'],['password_email','Send create-password link','For customers who never set a password'],['confirm_email','Mark email confirmed','When the confirmation email never arrived'],['signout_all','Sign out every device','After a lost phone or a "This wasn\'t me"',1]]],
    ['Plan',[['repair_plan','Check payment & repair plan','Looks for a Stripe payment from this email'],['email_topup','Send upgrade email (2,000)','For an account below 2,000: why and how to top up']]],
    ['Notifications',[['push_test','Send test notification','Checks the phone receives FTM notifications'],['push_clear','Reset phone notifications','The phone asks again at the next login',1]]]];
  function coMoney(v,cur){ return v==null?'—':m2(v,cur||'EUR'); }
  function coShares(q){
    if(!q) return '<p class="stf-note">Not a shareholder. An owner can make this person one on the right.</p>';
    if(q.error) return '<p class="stf-note bad">Could not read the shares ('+esc(q.error)+').</p>';
    var r=[['Share of FTM',(q.share!=null?q.share+'%':'—')],['Value at today\u2019s price',coMoney(q.value,q.price&&q.price.cur)+(q.price?' <small>'+esc(q.price.year)+'</small>':''),1],
      ['Dividend earned',coMoney(q.dividend)],['Paid out',coMoney(q.paid_out)],['Still with FTM',q.dividend==null?'—':coMoney(Math.max(0,Math.round((q.dividend-(q.paid_out||0))*100)/100))],
      ['Put in',q.invested?coMoney(q.invested):(q.lost?coMoney(q.lost):'—')],['Shareholder since',q.since||'—'],['Certificate',q.serial||'—'],['Their part of every euro',q.revPct!=null?q.revPct+'%':'—']];
    var g=(q.parts||[]).map(function(x){ return '<div><span>'+esc(x.name)+'</span><b>'+esc(x.own+'% of FTM')+'<small>'+esc(x.slicePct+'% of a pot of '+x.groupPct+'%')+'</small></b></div>'; }).join('');
    var gate=q.gate&&!q.gate.open?'<p class="stf-note">Dividends open at '+n0(q.gate.need)+' '+esc(q.gate.cur)+' of '+esc(q.gate.name||'income')+'. FTM is at '+coMoney(q.gate.have)+'.</p>':'';
    return '<div class="stf-rows">'+g+'</div>'+rows(r)+gate;
  }
  function coTeam(t){
    if(!t) return '<p class="stf-note">Not on the FTM team.</p>';
    if(t.error) return '<p class="stf-note bad">Could not read the team row ('+esc(t.error)+').</p>';
    var j=t.job||null, p=t.pay||null;
    var r=[['On the team',t.role+(t.fixed?' · fixed':'')],['Job',j?(j.title||j.kind):'no contract on record'],['Kind of contract',j?j.kind:'—'],
      ['Started',j&&j.started?j.started:'—'],['Runs for',j&&j.months?j.months+' months':(j?'open-ended':'—')],['Ends',j&&j.ends?j.ends:'—'],['Where it stands',j?j.status:'—']];
    if(p) r=r.concat([['Salary',p.salary?m2(p.salary.amount,p.salary.cur)+' a '+p.salary.cycle:'not set yet'],['Earned so far',p.salary?m2(p.due,p.cur):'—'],['Paid so far',m2(p.paid,p.cur)],['FTM still owes',p.salary?m2(p.owed,p.cur):'—']]);
    return rows(r)+(j&&j.notes?'<p class="stf-note">'+esc(j.notes)+'</p>':'');
  }
  function coEarn(x){
    if(!x) return '<p class="stf-note">Has not taken a place in Subscribe and earn.</p>';
    if(x.error) return '<p class="stf-note bad">Could not read Subscribe and earn ('+esc(x.error)+').</p>';
    return rows([['Place',x.status||'open'],['Stars',n0(x.stars)+' of '+n0(x.possible)],['Days worked',n0(x.days)],['Earned',coMoney(x.earned)],['Paid',coMoney(x.paid)],['Waiting',coMoney(x.owed)],['Since',x.since||'—']]);
  }
  function coAff(a){
    if(!a) return '<p class="stf-note">Not an FTM affiliate.</p>';
    if(a.error) return '<p class="stf-note bad">Could not read the affiliate record ('+esc(a.error)+').</p>';
    return rows([['Code',a.code],['Where it stands',a.status+(a.master?' · master':'')],['People who pay',a.members==null?'—':n0(a.members)],['Sign-ups',a.signups==null?'—':n0(a.signups)],['Earned',coMoney(a.earned,a.cur)],['Ready to pay',coMoney(a.ready,a.cur)],['Paid',coMoney(a.paid,a.cur)]]);
  }
  function coOut(o){
    if(!o) return '<p class="stf-note">Has never asked for money out.</p>';
    if(o.error) return '<p class="stf-note bad">Could not read the requests ('+esc(o.error)+').</p>';
    return rows([['Waiting',coMoney(o.open)],['Paid',coMoney(o.paid)],['Refused',coMoney(o.refused)],['Requests',n0(o.count)]])+
      '<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Asked</th><th>Amount</th><th>To</th><th>State</th></tr></thead><tbody>'+
      (o.list||[]).map(function(r){ return '<tr><td>'+esc(when(r.at))+'</td><td>'+m2(r.amount)+'</td><td>'+esc(r.network||'—')+'</td><td><span class="stf-st '+(r.state==='paid'?'ok':r.state==='refused'?'bad':'mid')+'">'+esc(r.state)+'</span></td></tr>'; }).join('')+'</tbody></table></div>';
  }
  function coProp(p){
    if(!p) return '<p class="stf-note">No FTM prop account.</p>';
    if(p.error) return '<p class="stf-note bad">Could not read FTM prop ('+esc(p.error)+').</p>';
    return '<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Taken</th><th>Size</th><th>Payment</th><th>Where it stands</th></tr></thead><tbody>'+
      (p.orders||[]).map(function(o){ return '<tr><td>'+esc(when(o.at))+'</td><td>'+esc(o.size||'—')+'</td><td>'+esc(o.paid||'—')+'</td><td>'+esc(o.stage||'—')+'</td></tr>'; }).join('')+'</tbody></table></div>'+
      ((p.requests||[]).length?rows((p.requests||[]).map(function(r){ return [r.kind+' · '+esc(r.account||''),r.state+(r.amount?' · '+m2(r.amount,r.cur):'')]; })):'');
  }
  function companyCards(c){
    var co=c.company||{}, can=c.can||{};
    var seat=(co.seats||[]).length?'<div class="app-card stf-card"><div class="stf-ttl"><h3>Seat on the board</h3></div>'+rows((co.seats||[]).map(function(s){ return [s.title,s.unit||'—']; }))+'</div>':'';
    return '<div class="app-card stf-card"><div class="stf-ttl"><h3>Shares in FTM</h3></div>'+coShares(co.shares)+'</div>'+seat+
      '<div class="app-card stf-card"><div class="stf-ttl"><h3>Work for FTM</h3></div>'+coTeam(co.team)+'</div>'+
      '<div class="app-card stf-card"><div class="stf-ttl"><h3>Subscribe and earn</h3></div>'+coEarn(co.earn)+'</div>'+
      '<div class="app-card stf-card"><div class="stf-ttl"><h3>FTM affiliate</h3></div>'+coAff(co.aff)+'</div>'+
      '<div class="app-card stf-card"><div class="stf-ttl"><h3>FTM prop</h3></div>'+coProp(co.prop)+'</div>'+
      '<div class="app-card stf-card"><div class="stf-ttl"><h3>Money taken out</h3></div>'+coOut(co.payouts)+'</div>';
  }
  var MKROWS=[];
  function makeCards(c){
    if(!(c.can&&c.can.owner)) return '';
    var co=c.company||{}, sh=(co.shares&&co.shares.rows&&co.shares.rows[0])||null, t=co.team||{}, j=(t&&t.job)||{}, p=(t&&t.pay&&t.pay.salary)||null;
    MKROWS=(co.shares&&co.shares.rows)||[];
    var g=sh?sh.group:'public';
    var opt=function(v,l,cur){ return '<option value="'+v+'"'+(cur===v?' selected':'')+'>'+l+'</option>'; };
    return '<div class="app-card stf-card stf-make"><div class="stf-ttl"><h3>Make this person</h3></div>'+
      '<p class="stf-note">Only you can change these. FTM asks for the six-digit code, and every change stays in the record.</p>'+
      '<h4 class="stf-sub">Shares in FTM</h4><div class="stf-mini" data-f="shares">'+
        '<label>Group<select data-k="group">'+opt('principal','Principal shareholder',g)+opt('public','Public shareholder',g)+opt('early','Founding member',g)+'</select></label>'+
        '<label data-only="share">Share of FTM (%)<input data-k="share" type="number" step="0.01" min="0" max="100" value="'+esc(sh&&sh.share!=null?sh.share:'')+'"></label>'+
        '<label data-only="lost">What they put in<input data-k="lost" type="number" step="0.01" min="0" value="'+esc(sh&&sh.lost!=null?sh.lost:'')+'"></label>'+
        '<label data-only="lost">Currency<select data-k="lostCur">'+['EUR','USD','GBP','NGN'].map(function(x){ return opt(x,x,(sh&&sh.lostCur)||'EUR'); }).join('')+'</select></label>'+
        '<label>Shareholder since<input data-k="since" type="month" value="'+esc(sh&&sh.since?String(sh.since).slice(0,7):'')+'"></label>'+
        '<label>What they do for FTM<input data-k="role" maxlength="60" value="'+esc(sh&&sh.role||'')+'"></label>'+
        '<div class="stf-two"><button type="button" class="btn btn-sm btn-gold" data-a="shset">Save the shares</button><button type="button" class="btn btn-sm btn-dark" data-a="shdel"'+(sh?'':' hidden')+'>Take off the list</button></div><div class="stf-out"></div></div>'+
      '<h4 class="stf-sub">On the FTM team</h4><div class="stf-mini" data-f="role">'+
        '<label>Role<select data-k="role">'+opt('none','Not staff',t.on_list?'':'none')+opt('support','Support',t.role)+opt('staff','Member of staff',t.role)+opt('owner','Owner',t.role)+'</select></label>'+
        '<button type="button" class="btn btn-sm btn-gold" data-a="roleset">Save the role</button><div class="stf-out"></div></div>'+
      '<h4 class="stf-sub">Their job</h4><div class="stf-mini" data-f="job">'+
        '<label>Job title<input data-k="title" maxlength="80" value="'+esc(j.title||'')+'"></label>'+
        '<label>Kind<select data-k="kind">'+['employee','contractor','intern','advisor','volunteer'].map(function(x){ return opt(x,x.charAt(0).toUpperCase()+x.slice(1),j.kind||'contractor'); }).join('')+'</select></label>'+
        '<label>Started<input data-k="started" type="date" value="'+esc(j.started||'')+'"></label>'+
        '<label>Runs for (months)<input data-k="months" type="number" min="1" max="600" value="'+esc(j.months!=null?j.months:'')+'"></label>'+
        '<label>Where it stands<select data-k="status">'+['active','notice','paused','ended'].map(function(x){ return opt(x,x.charAt(0).toUpperCase()+x.slice(1),j.status||'active'); }).join('')+'</select></label>'+
        '<button type="button" class="btn btn-sm btn-gold" data-a="jobset">Save the job</button><div class="stf-out"></div></div>'+
      '<h4 class="stf-sub">What FTM pays them</h4><div class="stf-mini" data-f="pay">'+
        '<label>Amount<input data-k="amount" type="number" step="0.01" min="0" value="'+esc(p&&p.amount!=null?p.amount:'')+'"></label>'+
        '<label>Currency<select data-k="cur">'+['EUR','USD','GBP','NGN'].map(function(x){ return opt(x,x,(p&&p.cur)||'EUR'); }).join('')+'</select></label>'+
        '<label>Every<select data-k="cycle">'+[['month','Month'],['week','Week'],['year','Year'],['once','Once']].map(function(x){ return opt(x[0],x[1],(p&&p.cycle)||'month'); }).join('')+'</select></label>'+
        '<button type="button" class="btn btn-sm btn-gold" data-a="payset">Save the pay</button><div class="stf-out"></div></div>'+
      '</div>';
  }
  function renderCustomer(c){
    var box=$('#stfCust'), b=c.billing||{}, acc=Array.isArray(c.accounts)?c.accounts:[], own=acc.filter(function(a){ return !a.view_only; });
    var eq={}; own.forEach(function(a){ var k=a.currency||'?'; eq[k]=(eq[k]||0)+a.equity; });
    var plan=b.error?'engine: '+b.error:(b.status||'—')+(b.lifetime?' · Lifetime':b.period_end?' · until '+new Date(b.period_end).toLocaleDateString([], {day:'numeric',month:'short',year:'numeric'}):'');
    var facts=[['Customer since',new Date(c.created).toLocaleDateString([], {day:'numeric',month:'short',year:'numeric'})],['Last login',ago(c.last_login)],['Plan',plan],['Accounts',String(own.length)],['Equity',Object.keys(eq).map(function(k){ return m2(eq[k],k); }).join(' · ')||'—']];
    var fixes=FIXES.slice(); if(c.community) fixes.push(['Community',[c.community.visible?['community_hide','Hide Community profile','For reports or abuse',1]:['community_show','Show Community profile','Makes the profile visible again']]]);
    var dev=c.devices.length?c.devices.map(function(d){ return esc(d.name)+(d.place?' · '+esc(d.place):'')+' <small>'+esc(ago(d.last))+'</small>'; }).join('<br>'):'none';
    box.innerHTML='<div class="stf-cust" data-uid="'+esc(c.uid)+'" data-email="'+esc(c.email)+'">'+
      '<div class="app-card stf-card stf-chc"><div class="stf-ch"><span class="stf-av">'+esc((c.name||c.email||'?').charAt(0).toUpperCase())+'</span><div><b>'+esc(c.name||c.email)+'</b><span>'+esc(c.email)+(c.client_id?' · '+esc(c.client_id):'')+'</span></div>'+
        '<div class="stf-tags"><span class="stf-st '+(c.products.length?'ok':'mid')+'">'+esc(c.products.length?c.products.map(function(p){ return p==='auto'?'Auto Trading':p==='invest'?'Investment':p; }).join(' + '):'Free')+'</span><span class="stf-st '+(c.confirmed?'ok':'bad')+'">'+(c.confirmed?'Email confirmed':'Email not confirmed')+'</span></div></div>'+
        '<div class="stf-facts">'+facts.map(function(f){ return '<div><span>'+esc(f[0])+'</span><b>'+esc(f[1])+'</b></div>'; }).join('')+'</div></div>'+
      '<div class="stf-cgrid"><div class="stf-cmain">'+
        '<div class="app-card stf-card"><div class="stf-ttl"><h3>Trading accounts</h3></div>'+(c.accounts&&c.accounts.error?'<p class="stf-note bad">Engine: '+esc(c.accounts.error)+'</p>':(acc.length?'<div class="stf-accs">'+acc.map(function(a){ return '<div class="stf-acct"><div class="stf-ah"><div><b>'+esc(a.view_only?'FTM master':(a.number||'—'))+'</b><small>'+esc(a.view_only?'View only':[a.broker,a.mode].filter(Boolean).join(' · '))+'</small></div><span class="stf-st '+(a.status==='ACTIVE'?'ok':(a.status==='PAUSED'?'mid':'bad'))+'">'+esc(a.status||'—')+'</span></div>'+
          rows([['Server',a.server],['Balance',m2(a.balance,a.currency)],['Equity',m2(a.equity,a.currency)],['Floating',m2(a.floating,a.currency)],['Open trades',String(a.open)],['Risk profile',a.tier],['Status detail',[a.text,a.reason,a.vdelay].filter(Boolean).join(' · ')],['Last checked',when(a.validated)]])+
          '<button type="button" class="btn btn-sm btn-dark" data-a="astats" data-id="'+esc(a.id)+'">Full statistics</button><div class="stf-astats" hidden></div>'+(ROLE!=='support'?'<button type="button" class="btn btn-sm btn-dark" data-a="xtrades" data-id="'+esc(a.id)+'">Export trades (CSV)</button>':'')+'</div>'; }).join('')+'</div>':'<p class="stf-note">No trading account connected yet.</p>'))+'</div>'+
        '<div class="app-card stf-card"><div class="stf-ttl"><h3>Payments</h3></div>'+(c.payments==null?'<p class="stf-note">Stripe is not connected.</p>':(c.payments.length?'<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Date</th><th>Amount</th><th>Status</th></tr></thead><tbody>'+c.payments.map(function(p){ return '<tr><td>'+esc(when(p.at))+'</td><td>'+m2(p.amount,p.currency)+'</td><td><span class="stf-st '+(p.paid==='paid'?'ok':'mid')+'">'+esc(p.paid==='paid'?'Paid':(p.paid||p.status))+'</span></td></tr>'; }).join('')+'</tbody></table></div>':'<p class="stf-note">No payments from this email.</p>'))+'</div>'+
        '<div class="app-card stf-card"><div class="stf-ttl"><h3>Profile</h3></div>'+rows([['Name (KYC)',c.kyc&&c.kyc.full_name],['Country (KYC)',c.kyc&&c.kyc.country],['Goal (KYC)',c.kyc&&c.kyc.goal],['Community',c.community?c.community.nickname+(c.community.visible?' · visible':' · hidden'):'no profile'],['Leaderboard',c.leaderboard?(c.leaderboard.nickname||'—')+(c.leaderboard.opted_in?' · shown':' · not shown'):'—'],['Phone notifications',c.push.devices+' device'+(c.push.devices===1?'':'s')+((Object.keys(c.push.prefs||{}).filter(function(k){ return !c.push.prefs[k]; }).length)?' · off: '+Object.keys(c.push.prefs).filter(function(k){ return !c.push.prefs[k]; }).join(', '):'')],['Known devices',dev,1],['Signed out remotely',c.signed_out_at?when(c.signed_out_at):'no'],['Customer since',when(c.created)],['Last login',when(c.last_login)]])+'</div>'+
      companyCards(c)+
      '</div><div class="stf-cside">'+
        '<div class="app-card stf-card"><div class="stf-ttl"><h3>Fix it</h3></div>'+fixes.map(function(g){ return '<h4 class="stf-sub">'+esc(g[0])+'</h4><div class="stf-fixes">'+g[1].map(function(f){ return '<button type="button" class="stf-fix'+(f[3]?' warn':'')+'" data-a="act" data-do="'+f[0]+'"><b>'+esc(f[1])+'</b><span>'+esc(f[2])+'</span></button>'; }).join('')+'</div>'; }).join('')+'<div class="stf-out" id="stfActOut"></div></div>'+
        '<div class="app-card stf-card"><div class="stf-ttl"><h3>Email this customer</h3></div><div class="stf-mini"><select data-k="tpl"><option value="">Own message</option><option value="connect">Connect your account</option><option value="renew">Renewal reminder</option><option value="welcome">Welcome</option></select><input data-k="subject" placeholder="Subject" maxlength="120"><input data-k="title" placeholder="Headline" maxlength="80"><textarea data-k="text" rows="5" placeholder="Message"></textarea><input data-k="button" placeholder="Button text (optional)" maxlength="40"><input data-k="link" placeholder="https://www.ftmwealthnation.com/…" maxlength="300"><button type="button" class="btn btn-gold" data-a="mail1">Send email</button><div class="stf-out"></div></div></div>'+
        makeCards(c)+
      '</div></div></div>';
    foldCards(box.querySelector('.stf-cust'),/^(Trading accounts|Fix it)$/);
    makeGroup(box);
    var sel=box.querySelector('.stf-mini select'); sel.addEventListener('change',function(){ var t=TPL[sel.value]; if(!t) return; ['subject','title','text','button','link'].forEach(function(k){ box.querySelector('.stf-mini [data-k="'+k+'"]').value=t[k]||''; }); });
    box.scrollIntoView({block:'start',behavior:'smooth'});
  }
  function makeDo(a,btn,cust){
    var mini=btn.closest('.stf-mini'), out=mini.querySelector('.stf-out'), email=cust.dataset.email, v={};
    [].slice.call(mini.querySelectorAll('[data-k]')).forEach(function(el){ v[el.dataset.k]=el.value; });
    var body=null, ask='';
    if(a==='shset'){ body=Object.assign({op:'person_shares',email:email},v); ask='Save these shares for '+email+'?'; }
    else if(a==='shdel'){ var row=MKROWS.filter(function(x){ return x.group===v.group; })[0]||null; if(!row){ flash(out,'There is no row in that group to take off.',true); return; }
      body={op:'person_shares',email:email,remove:1,id:row.id}; ask='Take '+email+' off the '+(row.groupName||row.group)+'?'; }
    else if(a==='roleset'){ var r=v.role; body=r==='none'?{op:'team_remove',email:email}:{op:'team_add',email:email,role:r}; ask=r==='none'?'Take '+email+' off the FTM team?':'Make '+email+' '+r+'?'; }
    else if(a==='jobset'){ body=Object.assign({op:'team_job',email:email},v); ask='Save this job for '+email+'?'; }
    else if(a==='payset'){ body=Object.assign({op:'team_pay',email:email},v); ask='Save what FTM pays '+email+'?'; }
    if(!body) return;
    if(!window.confirm(ask)) return;
    btn.disabled=true; flash(out,'Saving…');
    S(body).then(function(j){ flash(out,'✓ '+esc(j.message||'Saved.')); done(j.message||'Saved.'); btn.disabled=false; lookup(email); })
      .catch(function(e){ btn.disabled=false; var m=e.code==='NOT_FOUND'?'This person is not on the FTM team yet. Save the role first, then the job and the pay.':e.code==='SHARE_NEEDED'?'Type the share of FTM as a percentage.':e.code==='AMOUNT_NEEDED'?'Type what they put in.':e.code==='EMAIL_INVALID'?'This login has no usable email address.':e.code==='OWNERS_ONLY'?'Only an owner can change this.':e.code==='NOT_A_SHAREHOLDER'?'This person is not on the shareholders list.':e.code==='CANCELLED'?'Nothing was changed.':('Not saved ('+(e.code||e.message)+').');
        flash(out,esc(m),true); done(m,true); });
  }
  function makeGroup(box){
    var f=box&&box.querySelector('[data-f="shares"]'); if(!f) return;
    var g=f.querySelector('[data-k="group"]'), del=f.querySelector('[data-a="shdel"]');
    function fld(k){ return f.querySelector('[data-k="'+k+'"]'); }
    function show(fill){
      var early=g.value==='early';
      [].slice.call(f.querySelectorAll('[data-only]')).forEach(function(l){ l.hidden=(l.dataset.only==='lost')!==early; });
      var row=MKROWS.filter(function(x){ return x.group===g.value; })[0]||null;
      if(fill){ fld('share').value=row&&row.share!=null?row.share:''; fld('lost').value=row&&row.lost!=null?row.lost:'';
        fld('lostCur').value=(row&&row.lostCur)||'EUR'; fld('since').value=row&&row.since?String(row.since).slice(0,7):'';
        fld('role').value=(row&&row.role)||''; }
      if(del) del.hidden=!row;
    }
    g.addEventListener('change',function(){ show(true); }); show(false);
  }
  var ACT_CONFIRM={signout_all:'Sign this customer out on every device?',push_clear:'Remove every phone from notifications for this customer?',community_hide:'Hide this Community profile?',repair_plan:'Check Stripe for a payment and add the plan if one is found?',confirm_email:'Mark this email as confirmed?'};
  function act(uid,what,out,extra){ if(ACT_CONFIRM[what]&&!window.confirm(ACT_CONFIRM[what])) return Promise.resolve();
    out.hidden=false; flash(out,'Working…'); return S(Object.assign({op:'act',uid:uid,do:what},extra||{})).then(function(j){ flash(out,'✓ '+esc(j.message)); }).catch(function(e){ flash(out,'Not done ('+esc(e.code||e.message)+').',true); }); }
  function tableCard(){
    var P='M50 30C38 16 24 16 24 30C24 44 38 44 50 30C62 16 76 16 76 30C76 44 62 44 50 30Z';
    return '<div class="stf-table"><div class="stf-tb-ic"><svg viewBox="0 0 100 60" aria-hidden="true">'+
      '<path class="tb-a" d="M50 30C38 16 24 16 24 30C24 44 38 44 50 30"/>'+
      '<path class="tb-b" d="M50 30C62 16 76 16 76 30C76 44 62 44 50 30"/>'+
      '<path class="tb-run" d="'+P+'"/></svg></div>'+
      '<div class="stf-tb-tx"><small>The table · seat 7</small><b>FTM and Claude</b>'+
      '<em><span>FTM brings the values and the norms.</span><span>Claude brings the design and the engineering.</span>'+
      '<span>The six chairs sit on it.</span></em></div></div>';
  }
  function seatsLoad(){ if(SEAT) return; S({op:'seats_get'}).then(function(j){ if(j&&j.seats&&j.seats.length){ SEAT=j.seats; if(D) render(); } }).catch(function(){}); }
  function initials(n){
    var p=String(n||'').trim().split(/\s+/).filter(Boolean);
    return p.length?((p[0][0]||'')+(p.length>1?p[p.length-1][0]:'')).toUpperCase():'FTM';
  }
  function face(x){
    var nm=x.name||'';
    return '<span class="stf-face">'+(x.pic
      ? '<img src="'+esc(x.pic)+'" alt="'+esc(nm||x.title)+'" loading="lazy" width="58" height="58">'
      : '<span>'+esc(initials(nm))+'</span>')+'</span>';
  }
  function shrink(file,px){ return new Promise(function(done,fail){
    var fr=new FileReader();
    fr.onerror=function(){ fail(new Error('UNREADABLE')); };
    fr.onload=function(){ var im=new Image();
      im.onerror=function(){ fail(new Error('NOT_A_PHOTO')); };
      im.onload=function(){ var w=im.naturalWidth, h=im.naturalHeight, side=Math.min(w,h);
        var cv=document.createElement('canvas'); cv.width=cv.height=px;
        var cx=cv.getContext('2d'); cx.imageSmoothingQuality='high';
        cx.drawImage(im,(w-side)/2,(h-side)/2,side,side,0,0,px,px);
        done(cv.toDataURL('image/jpeg',0.86)); };
      im.src=fr.result; };
    fr.readAsDataURL(file); }); }
  function seatFace(id,file,input){
    var out=pane('board').querySelector('[data-faceout="'+id+'"]');
    if(out){ out.hidden=false; flash(out,'Reading the photo…'); }
    shrink(file,320).then(function(data){
      if(out) flash(out,'Putting it up…');
      return S({op:'seat_photo',seat:id,data:data});
    }).then(function(j){ SEAT=(j&&j.seats)||SEAT; if(input) input.value=''; render(); })
      .catch(function(e){ if(input) input.value='';
        var m={NOT_A_PHOTO:'That file is not a photo.',PHOTO_TOO_BIG:'That photo is too large.',UNREADABLE:'That file could not be read.',OWNERS_ONLY:'Only an owner can change the board.',NO_SUCH_SEAT:'That seat is gone. Reload the page.'};
        if(out){ out.hidden=false; flash(out,m[e.code||e.message]||('Not saved ('+(e.code||e.message)+').'),true); } });
  }
  function seatsCard(){
    var L=SEAT||[]; if(!L.length) return '';
    var mine=CAN('shares');
    var body=(SEATED&&mine)
      ? L.map(function(x,i){ return '<div class="stf-seatf"><b>'+esc(x.short||x.title)+'</b>'+
          '<input data-sx="'+i+'" data-sk="name" maxlength="80" placeholder="Name of the person" value="'+esc(x.name||'')+'">'+
          '<input data-sx="'+i+'" data-sk="unit" maxlength="80" placeholder="What this seat carries" value="'+esc(x.unit||'')+'">'+
          '<input data-sx="'+i+'" data-sk="candidates" maxlength="200" placeholder="Possible names" value="'+esc(x.candidates||'')+'">'+
          '<input data-sx="'+i+'" data-sk="memoriam" maxlength="120" placeholder="In memory of (name, year)" value="'+esc(x.memoriam||'')+'">'+
          '<input data-sx="'+i+'" data-sk="email" type="email" maxlength="160" placeholder="Their FTM email" value="'+esc(x.email||'')+'">'+
          '<div class="stf-seatp">'+face(x)+
            '<label class="stf-pick">'+(x.picFrom==='own'?'Change their face':'Put their face up')+'<input type="file" accept="image/*" data-face="'+esc(x.id||'')+'"></label>'+
            (x.picFrom==='own'?'<button type="button" class="btn btn-sm btn-dark" data-a="face-clear" data-seat="'+esc(x.id||'')+'">Take it off</button>':'')+
            '<em>'+(x.picFrom==='own'?'A photo put up here.':x.picFrom==='community'?'Their FTM Community photo.':'No photo yet. Put one up, or they add one in FTM Community.')+'</em>'+
            '<span class="stf-out" data-faceout="'+esc(x.id||'')+'" hidden></span></div></div>'; }).join('')+
        '<div class="stf-ltfa"><button type="button" class="btn btn-sm btn-gold" data-a="seats-save">Save the board</button>'+
        '<button type="button" class="btn btn-sm btn-dark" data-a="seats-cancel">Cancel</button><span class="stf-out" id="seatOut" hidden></span></div>'
      : '<div class="stf-seats">'+L.map(function(x){ var nm=x.name||'';
          return '<div class="stf-seat'+(nm?'':' is-open')+'"><div class="stf-seat-t"><small>'+esc(x.title)+'</small>'+
            '<b>'+esc(nm||'Not named yet')+'</b>'+
            (!nm&&x.candidates?'<u>'+esc(x.candidates)+'</u>':'')+
            (x.memoriam?'<s>'+esc(x.memoriam)+'</s>':'')+
            (x.unit?'<em>'+esc(x.unit)+'</em>':'')+'</div>'+
            '<div class="stf-seat-r"><i>'+esc(x.short||'')+'</i>'+face(x)+'</div></div>'; }).join('')+'</div>'+tableCard();
    var open=L.filter(function(x){ return !x.name; }).length;
    return '<div class="app-card stf-card"><div class="stf-ttl"><h3>Company board</h3>'+
      (mine&&!SEATED?'<button type="button" class="btn btn-sm btn-dark" data-a="seats-edit">Edit the board</button>':'')+'</div>'+body+
      (!SEATED?'<p class="stf-note">Six chairs and one table. Seven.'+(open?' '+(['','One','Two','Three','Four','Five','Six'][open]||open)+' chair'+(open===1?'':'s')+' still to be named.':'')+'</p>':'')+'</div>';
  }
  function onClick(e){
    var t=e.target.closest('[data-a],[data-t]'); if(!t||!view.contains(t)) return;
    if(t.closest('.stf-tabs')){ go(t.dataset.t); return; }
    var a=t.dataset.a;
    if(a==='tab'){ go(t.dataset.t); return; }
    if(a==='refresh'||a==='reload'){ t.disabled=true; load(true).then(function(){ t.disabled=false; }); return; }
    if(a==='seats-edit'){ SEATED=true; render(); return; }
    if(a==='seats-cancel'){ SEATED=false; render(); return; }
    if(a==='pl-sabinus'){ fillLetter(LETTERS.sabinus); return; }
    if(a==='pl-send'){ sendLetter(); return; }
    if(a==='face-clear'){ var fid=t.dataset.seat, fo=pane('board').querySelector('[data-faceout="'+fid+'"]');
      t.disabled=true; if(fo){ fo.hidden=false; flash(fo,'Taking it off…'); }
      S({op:'seat_photo_clear',seat:fid}).then(function(j){ SEAT=(j&&j.seats)||SEAT; render(); })
        .catch(function(er){ t.disabled=false; if(fo) flash(fo,'Not done ('+(er.code||er.message)+').',true); });
      return; }
    if(a==='seats-save'){ var sPane=pane('board'), sRows=(SEAT||[]).map(function(x){ var r=Object.assign({},x); delete r.pic; delete r.picFrom; return r; });
      sPane.querySelectorAll('[data-sx]').forEach(function(el){ var r=sRows[+el.dataset.sx]; if(r) r[el.dataset.sk]=el.value; });
      t.disabled=true; var so=sPane.querySelector('#seatOut');
      S({op:'seats_save',seats:sRows}).then(function(j){ SEAT=(j&&j.seats)||sRows; SEATED=false; render(); })
        .catch(function(er){ t.disabled=false; if(so){ so.hidden=false; so.textContent='Could not save ('+(er.code||er.message)+').'; so.className='stf-out bad'; } });
      return; }
    if(a==='csv'){ csv(); return; }
    if(a==='csvfree'){ csvFree(); return; }
    if(a==='open'){ lookup(t.dataset.q); return; }
    if(a==='fix'){ var f=t.dataset.f, out=t.closest('.stf-pb').querySelector('.stf-out');
      if(f.indexOf('tpl:')===0){ var T=TPL[f.slice(4)]; if(!window.confirm('Send "'+T.subject+'" to '+t.dataset.email+'?')) return; out.hidden=false; flash(out,'Sending…'); S(Object.assign({op:'act',uid:t.dataset.uid,do:'email'},T)).then(function(j){ flash(out,'✓ '+esc(j.message)); }).catch(function(x){ flash(out,'Not sent ('+esc(x.code||x.message)+').',true); }); return; }
      act(t.dataset.uid,f,out); return; }
    var cust=t.closest('.stf-cust');
    if(a==='act'&&cust){ act(cust.dataset.uid,t.dataset.do,$('#stfActOut')); return; }
    if(a==='xtrades'&&cust){ var ob=$('#stfActOut')||t; t.disabled=true; var lbl=t.textContent; t.textContent='Reading the full history…';
      S({op:'export_trades',uid:cust.dataset.uid,account_id:t.dataset.id}).then(function(j){ var K=['position','open_time','close_time','symbol','side','volume','open_price','close_price','sl','tp','comment','magic','commission','swap','net_profit','balance_at_open','balance_after_close','close_reason','closed_by','copied_by_ftm'];
        var q=function(v){ v=v==null?'':String(v); return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v; }, csv=K.join(',')+'\n'+j.rows.map(function(r){ return K.map(function(k){ return q(r[k]); }).join(','); }).join('\n');
        dl(new Blob([csv],{type:'text/csv'}),'ftm-trades-'+String(j.account.number||(j.account.master?'master':'account')).replace(/[^\w-]/g,'')+'-'+new Date().toISOString().slice(0,10)+'.csv');
        t.disabled=false; t.textContent=lbl+' ✓ '+j.rows.length; })
        .catch(function(e){ t.disabled=false; t.textContent=lbl; if(ob&&ob.classList&&ob.classList.contains('stf-out')) flash(ob,'Export failed ('+esc(e.code||e.message)+').',true); else window.alert('Export failed ('+(e.code||e.message)+').'); }); return; }
    if(a==='astats'&&cust){ var bx=t.nextElementSibling; if(!bx.hidden){ bx.hidden=true; return; } bx.hidden=false; bx.innerHTML='<p class="stf-note">Loading…</p>';
      S({op:'account_stats',uid:cust.dataset.uid,account_id:t.dataset.id}).then(function(j){ var k=Object.keys(j.stats||{}); bx.innerHTML=k.length?rows(k.map(function(x){ var v=j.stats[x]; return [x.replace(/_/g,' '),typeof v==='number'?(Math.round(v*100)/100).toLocaleString('en-US'):v]; })):'<p class="stf-note">No statistics yet.</p>'; }).catch(function(x){ bx.innerHTML='<p class="stf-note bad">Engine: '+esc(x.code||x.message)+'</p>'; }); return; }
    if((a==='shset'||a==='shdel'||a==='roleset'||a==='jobset'||a==='payset')&&cust){ makeDo(a,t,cust); return; }
    if(a==='mail1'&&cust){ var m=t.closest('.stf-mini'), o=m.querySelector('.stf-out'), v={}; ['subject','title','text','button','link'].forEach(function(k){ v[k]=m.querySelector('[data-k="'+k+'"]').value.trim(); });
      if(!v.subject||!v.title||!v.text){ flash(o,'Fill in subject, headline and message.',true); return; } if(!window.confirm('Send this email to '+cust.dataset.email+'?')) return;
      flash(o,'Sending…'); S(Object.assign({op:'act',uid:cust.dataset.uid,do:'email'},v)).then(function(j){ flash(o,'✓ '+esc(j.message)); }).catch(function(x){ flash(o,'Not sent ('+esc(x.code||x.message)+').',true); }); return; }
  }
  var LETTERS={ sabinus:{ to:'icheazunwena@gmail.com', name:'Azunwena Gift (Iche Wealth Empire)', subject:'A proposal for Sabinus: one sketch, and a five-year FTM MACHINE account in his name', title:'A proposal for Sabinus', button:'Open the FTM performance page', link:'https://www.ftmwealthnation.com/performance.html', text:'Dear Mr Azunwena,\n\nI am Gospel C Ubaka, founder of FTM Wealth Nation. I am writing to you about a partnership with Sabinus, and I will be brief and concrete.\n\n**What FTM is**\nFTM MACHINE is our own trading engine. It takes positions in five markets \u2014 US Tech 100, gold, USD/JPY, Hong Kong 50 and bitcoin \u2014 from one account, automatically, while the account holder is at work or asleep. There are no signals to follow and nothing to do by hand.\n\n**What it has done**\nSeven years of real market ticks, January 2020 to November 2026. Seven profit years out of seven. Our Growth profile returned an average of 95% to 183% a year, and every rolling twelve-month window in those seven years closed in profit. Every trade FTM MACHINE takes is published on our website, open to anyone, with no sign-in. We publish the loss days too. We are a financial company, not a signal group and not a betting product.\n\n**Why Sabinus**\nHis audience is the Nigeria we built this for: people working long hours who want their money to work the same hours. He already plays the character the whole country knows as an investor, and we would be the first real engine behind the joke. We think he is the one person in Nigeria who can make this understood in ninety seconds, by people no advertisement reaches.\n\n**What we propose**\nOne sketch for FTM, in his own voice and his own humour. We would not hand him a script. In return:\n\n1. A five-year FTM MACHINE subscription in his name, granted in full, on the account size he chooses, from the day he says yes. Not a trial and not a demo: the same engine our paying members run, for five years.\n2. His account opened and running before the sketch goes out, so that everything he says about FTM he has seen with his own eyes.\n3. An open conversation about a longer partnership as FTM grows, on terms his team sets out. We would rather have him early and for a long time than once.\n\nWe are a young company and we say so plainly. We have no interest in borrowing his name for a campaign and disappearing. We are building something that has to still be here in 2030, and we would like him in it from the beginning.\n\nIf this is worth twenty minutes, tell me the day and I will make myself available at whatever hour suits him. If any part of this needs checking first, please check it: the performance page is open, every figure in this letter is on it, and I will answer any question your team puts to me.\n\nWith respect,\n\nGospel C Ubaka\nFounder, FTM Wealth Nation' } };
  function buildMessages(){
    pane('messages').innerHTML=
      '<div class="app-card stf-card"><div class="stf-ttl"><h3>Message a group</h3></div><p class="stf-note">Email or phone notification to a whole group of customers, in the FTM design. Sent in batches; keep this page open until it says Done.</p>'+
        '<div class="stf-two"><label>Who<select id="stfSeg"><option value="paying">Paying customers</option><option value="no_account">Paying, no account connected</option><option value="attention">Accounts that need attention</option><option value="small">An account below 2,000</option><option value="free">No subscriptions</option><option value="everyone">Everyone</option></select></label><label>How<select id="stfCh"><option value="email">Email</option><option value="push">Phone notification</option></select></label></div>'+
        '<p class="stf-note" id="stfCount">…</p>'+
        '<div id="stfBE"><label>Start from<select id="stfBT"><option value="">Empty</option><option value="topup">Upgrade to 2,000 (designed email, for “An account below 2,000”)</option><option value="maint">Maintenance update</option><option value="connect">Connect your account</option><option value="renew">Renewal reminder</option></select></label><label>Subject<input id="stfBSub" maxlength="120"></label><label>Headline<input id="stfBTit" maxlength="80"></label><label>Message (empty line = new paragraph)<textarea id="stfBTxt" rows="6"></textarea></label><div class="stf-two"><label>Button text (optional)<input id="stfBBtn" maxlength="40"></label><label>Button link<input id="stfBLnk" maxlength="300" placeholder="https://www.ftmwealthnation.com/"></label></div></div>'+
        '<div id="stfBP" hidden><label>Title<input id="stfPT" maxlength="80"></label><label>Text<input id="stfPB" maxlength="160"></label></div>'+
        '<div class="stf-act"><button type="button" class="btn btn-gold" id="stfBGo">Send to the group</button></div><div class="stf-out" id="stfBOut"></div><div class="stf-prog" id="stfProg" hidden><i></i></div></div>'+
      '<div class="app-card stf-card"><div class="stf-ttl"><h3>Email listed customers</h3></div><p class="stf-note">Up to 50 addresses (their FTM login email).</p>'+
        '<label>Email<select id="stfTpl"><option value="copying_resumed">Copying resumed: broker maintenance</option><option value="copying_resumed_other">Copying resumed: other cause</option><option value="custom">Your own message</option></select></label>'+
        '<label>Customers (one email per line, up to 50)<textarea id="stfTo" rows="3" placeholder="name@example.com"></textarea></label>'+
        '<div id="stfRes"><label>Account number (optional)<input id="stfAcct" maxlength="24" inputmode="numeric"></label></div>'+
        '<div id="stfCus" hidden><label>Subject<input id="stfSub" maxlength="120"></label><label>Headline<input id="stfTit" maxlength="80"></label><label>Message (empty line = new paragraph)<textarea id="stfTxt" rows="6"></textarea></label>'+
        '<div class="stf-two"><label>Button text (optional)<input id="stfBtn" maxlength="40" placeholder="Open my dashboard"></label><label>Button link<input id="stfLnk" maxlength="300" placeholder="https://www.ftmwealthnation.com/"></label></div></div>'+
        '<div class="stf-act"><button type="button" class="btn btn-gold" id="stfSend">Send email</button></div><div class="stf-out" id="stfMailOut"></div></div>'+
      '<div class="app-card stf-card"><div class="stf-ttl"><h3>Write to a partner</h3><button type="button" class="btn btn-sm btn-dark" data-a="pl-sabinus">Take the Sabinus letter</button></div>'+
        '<p class="stf-note">A letter from FTM to someone who is not a member: an influencer, a partner, a company. It goes out from ftm@ftmwealthnation.com in the FTM design, and it is kept in the permanent record.</p>'+
        '<div class="stf-two"><label>Their email<input id="stfPlTo" type="email" maxlength="160" placeholder="name@example.com"></label><label>Their name (optional)<input id="stfPlName" maxlength="90"></label></div>'+
        '<label>Subject<input id="stfPlSub" maxlength="160"></label>'+
        '<label>Headline in the gold band<input id="stfPlTit" maxlength="90"></label>'+
        '<label>The letter (empty line = new paragraph, **a line on its own** = a sub-heading, 1. 2. 3. = a list)<textarea id="stfPlTxt" rows="12"></textarea></label>'+
        '<div class="stf-two"><label>Button text (optional)<input id="stfPlBtn" maxlength="48"></label><label>Button link<input id="stfPlLnk" maxlength="300" placeholder="https://www.ftmwealthnation.com/"></label></div>'+
        '<label>Reply to (optional)<input id="stfPlRe" type="email" maxlength="160" placeholder="your own address"></label>'+
        '<div class="stf-act"><button type="button" class="btn btn-gold" data-a="pl-send">Send the letter</button></div><div class="stf-out" id="stfPlOut"></div>'+
        '<div id="stfPlList" class="stf-note"></div></div>'+
      '<div class="app-card stf-card"><div class="stf-ttl"><h3>Post on FTM news</h3><button type="button" class="btn btn-sm btn-dark" id="stfFill">Use the maintenance update</button></div><p class="stf-note">Appears in Community as an official FTM post with the gold tick.</p>'+
        '<textarea id="stfPost" rows="6" maxlength="2000" placeholder="Write the update for all members…"></textarea>'+
        '<label class="stf-chk"><input type="checkbox" id="stfPin"> Pin to the top of the feed</label>'+
        '<div class="stf-act"><button type="button" class="btn btn-gold" id="stfPostBtn">Post</button></div><div class="stf-out" id="stfPostOut"></div></div>';
    var p=pane('messages');
    var tpl=p.querySelector('#stfTpl'); tpl.addEventListener('change',function(){ var c=tpl.value==='custom'; p.querySelector('#stfCus').hidden=!c; p.querySelector('#stfRes').hidden=c; });
    p.querySelector('#stfFill').addEventListener('click',function(){ p.querySelector('#stfPost').value=MAINT; });
    C({op:'letters_get'}).then(function(j){ showLetters(j.letters); }).catch(function(){});
    p.querySelector('#stfSend').addEventListener('click',sendMail);
    p.querySelector('#stfPostBtn').addEventListener('click',postNews);
    var seg=p.querySelector('#stfSeg'), ch=p.querySelector('#stfCh');
    function cnt(){ p.querySelector('#stfBE').hidden=ch.value!=='email'; p.querySelector('#stfBP').hidden=ch.value!=='push'; var c=p.querySelector('#stfCount'); c.textContent='Counting…';
      S({op:'broadcast',segment:seg.value,channel:ch.value,dry:true}).then(function(j){ c.textContent=j.count+' customer'+(j.count===1?'':'s')+' in this group.'; }).catch(function(e){ c.textContent='Could not count ('+(e.code||e.message)+').'; }); }
    seg.addEventListener('change',cnt); ch.addEventListener('change',cnt);
    view.querySelector('.stf-tabs [data-t="messages"]').addEventListener('click',function(){ if(!p.dataset.n){ p.dataset.n=1; cnt(); } });
    function tplMode(){ var on=p.querySelector('#stfBT').value==='topup'; ['#stfBSub','#stfBTit','#stfBTxt','#stfBBtn','#stfBLnk'].forEach(function(id){ p.querySelector(id).closest('label').hidden=on; }); var n=p.querySelector('#stfTopNote'); if(!n){ n=document.createElement('p'); n.className='stf-note'; n.id='stfTopNote'; p.querySelector('#stfBE').appendChild(n); } n.hidden=!on; n.textContent='The designed FTM email “Get the full FTM strategy: why we recommend 2,000 or more”, with each customer\'s own account number and balance. Each customer gets it at most once in 30 days.'; if(on&&seg.value!=='small'){ seg.value='small'; cnt(); } }
    p.querySelector('#stfBT').addEventListener('change',tplMode);
    p.querySelector('#stfBT').addEventListener('change',function(e){ var v=e.target.value, T=v==='maint'?{subject:'FTM service update: everything is restored',title:'Everything is restored',text:MAINT.replace(/^Service update: /,''),button:'Open my dashboard',link:'https://www.ftmwealthnation.com/?open=perf'}:TPL[v]; if(!T) return;
      p.querySelector('#stfBSub').value=T.subject; p.querySelector('#stfBTit').value=T.title; p.querySelector('#stfBTxt').value=T.text; p.querySelector('#stfBBtn').value=T.button||''; p.querySelector('#stfBLnk').value=T.link||''; });
    p.querySelector('#stfBGo').addEventListener('click',function(){
      var out=p.querySelector('#stfBOut'), prog=p.querySelector('#stfProg'), btn=this, b={op:'broadcast',segment:seg.value,channel:ch.value};
      if(ch.value==='email'&&p.querySelector('#stfBT').value==='topup'){ if(seg.value!=='small'){ flash(out,'The upgrade email is only for “An account below 2,000”.',true); return; } b.template='topup2000'; }
      else if(ch.value==='email'){ b.subject=p.querySelector('#stfBSub').value.trim(); b.title=p.querySelector('#stfBTit').value.trim(); b.text=p.querySelector('#stfBTxt').value.trim(); b.button=p.querySelector('#stfBBtn').value.trim(); b.link=p.querySelector('#stfBLnk').value.trim(); if(!b.subject||!b.title||!b.text){ flash(out,'Fill in subject, headline and message.',true); return; } }
      else { b.title=p.querySelector('#stfPT').value.trim(); b.body=p.querySelector('#stfPB').value.trim(); if(!b.title||!b.body){ flash(out,'Fill in title and text.',true); return; } }
      if(!window.confirm('Send this '+(ch.value==='email'?'email':'notification')+' to the group “'+seg.options[seg.selectedIndex].text+'”? '+p.querySelector('#stfCount').textContent)) return;
      btn.disabled=true; prog.hidden=false; flash(out,'Sending…');
      (function step(){ S(b).then(function(j){ b.id=j.id; var done=j.total-j.left; prog.firstChild.style.width=(j.total?done/j.total*100:100)+'%';
          flash(out,(j.left?'Sending… ':'✓ Done. ')+j.sent+' sent'+(j.failed?', '+j.failed+' failed':'')+(j.skipped?', '+j.skipped+' already had it':'')+' · '+done+' of '+j.total+' handled.');
          if(j.left) step(); else { btn.disabled=false; } })
        .catch(function(e){ btn.disabled=false; flash(out,'Stopped ('+esc(e.code||e.message)+'). Press Send again to continue where it stopped.',true); }); })();
    });
  }
  var LT={cur:null,figs:null,langs:null};
  function ymList(){ var d=new Date(), out=[]; for(var i=0;i<13;i++){ var x=new Date(d.getFullYear(),d.getMonth()-i,1); out.push(x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')); } return out; }
  function ymName(ym){ var a=ym.split('-'); return new Date(+a[0],+a[1]-1,1).toLocaleDateString('en-GB',{month:'long',year:'numeric'}); }
  function pc(v){ if(v==null||!isFinite(v)) return '—'; return (v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(2)+'%'; }
  function buildLetter(){
    var p=pane('letter'), last=new Date(new Date().getFullYear(),new Date().getMonth()-1,1), def=last.getFullYear()+'-'+String(last.getMonth()+1).padStart(2,'0');
    p.innerHTML='<div class="stf-lt">'+
      '<div class="stf-ltm"><div class="app-card stf-card"><div class="stf-ttl"><h3>Letter from FTM</h3><button type="button" class="btn btn-sm btn-dark" id="ltNew">New letter</button></div>'+
        '<p class="stf-note">Written and sent automatically every month: on the 1st the site writes last month\'s letter from the engine\'s figures and the month\'s changes, and owners get a preview; on the 2nd at 09:00 UTC it goes to every member in their own language. Until then you can change it here or hold it.</p><div class="stf-ltsch" id="ltSch" hidden></div>'+
        '<div class="stf-two"><label>Month<select id="ltMonth">'+ymList().map(function(m){ return '<option value="'+m+'"'+(m===def?' selected':'')+'>'+esc(ymName(m))+'</option>'; }).join('')+'</select></label><label>Figures from<select id="ltAcct"></select></label></div>'+
        '<div class="stf-ltf" id="ltFigs"><div><b>—</b><span>This month</span></div><div><b>—</b><span>Since 1 January</span></div><div><b>—</b><span>Trades</span></div><div><b>—</b><span>Winning trades</span></div></div>'+
        '<div class="stf-ltfa"><button type="button" class="btn btn-sm btn-gold" id="ltRead">Read the figures from the engine</button><span class="stf-note" id="ltFigNote">Same calculation as every dashboard: the engine\'s closed trades, time-weighted.</span></div>'+
        '<label>Headline<input id="ltTitle" maxlength="90" placeholder="October: steady month, one improvement"></label>'+
        '<label>A word to members<textarea id="ltIntro" rows="4" maxlength="2500" placeholder="Two or three sentences: how the month went, in plain words."></textarea></label>'+
        '<label>What FTM MACHINE did<textarea id="ltDid" rows="4" maxlength="2500"></textarea></label>'+
        '<label>What changed and why<textarea id="ltChanged" rows="4" maxlength="2500" placeholder="Every change to FTM MACHINE or the site this month, and the reason."></textarea></label>'+
        '<label>What comes next<textarea id="ltNext" rows="3" maxlength="2500"></textarea></label>'+
        '<label>Signed<input id="ltSign" maxlength="60" placeholder="Gospel"></label>'+
        '<div class="stf-act stf-acts"><button type="button" class="btn btn-dark" id="ltDraft">Write a first draft from the figures</button><button type="button" class="btn btn-gold" id="ltSave">Save</button></div><div class="stf-out" id="ltOut"></div></div></div>'+
      '<div class="stf-lts"><div class="app-card stf-card"><div class="stf-ttl"><h3>Preview</h3><select id="ltPL" aria-label="Preview language"><option value="en">English</option></select></div><div class="stf-ltp"><iframe id="ltFrame" title="Letter preview" sandbox=""></iframe></div><p class="stf-note" id="ltPN">Save to see the preview.</p></div>'+
        '<div class="app-card stf-card"><div class="stf-ttl"><h3>Send</h3></div><label>To<select id="ltSeg"><option value="paying">Paying members</option><option value="everyone">Everyone with an FTM login</option><option value="free">No subscriptions</option></select></label>'+
        '<div id="ltLangs" class="stf-ltl"><p class="stf-note">Save first.</p></div>'+
        '<label class="stf-chk"><input type="checkbox" id="ltPost" checked> Also post it on FTM news in Community</label><label class="stf-chk"><input type="checkbox" id="ltPush" checked> Phone notification to members who allowed them</label>'+
        '<div class="stf-act stf-acts"><button type="button" class="btn btn-dark" id="ltTr">Translate</button><button type="button" class="btn btn-gold" id="ltSend">Send the letter</button></div><div class="stf-out" id="ltSOut"></div><div class="stf-prog" id="ltProg" hidden><i></i></div></div>'+
        '<div class="app-card stf-card"><div class="stf-ttl"><h3>Letters</h3><button type="button" class="btn btn-sm btn-dark" id="ltAuto">Write last month\'s now</button></div><div id="ltList"><p class="stf-note">Loading…</p></div></div></div></div>';
    function q(s){ return p.querySelector(s); }
    function accts(){ var A=(F().data&&F().data.accounts)||[], sel=q('#ltAcct'), was=sel.value; sel.innerHTML=A.length?A.slice().sort(function(a,b){ return (b.isMaster?1:0)-(a.isMaster?1:0); }).map(function(a){ return '<option value="'+esc(a.number)+'">'+esc((a.isMaster?'FTM master account':'Account')+' '+(a.number||''))+'</option>'; }).join(''):'<option value="">No account loaded</option>'; if(was) sel.value=was; }
    accts(); var ltTab=view.querySelector('.stf-tabs [data-t="messages"]'); if(ltTab) ltTab.addEventListener('click',function(){ accts(); if(!p.dataset.n){ p.dataset.n=1; list(); } });
    function fill(L){ LT.cur=L; LT.figs=L?L.figs:null; LT.langs=null; q('#ltMonth').value=L?L.month:def; ['title','intro','did','changed','next','sign'].forEach(function(k){ q('#lt'+k.charAt(0).toUpperCase()+k.slice(1)).value=L?(L[k]||''):''; });
      if(!L) q('#ltSign').value=((F().session&&F().session.name)||'').split(' ')[0]||'';
      sched(L); showFigs(); var sent=L&&L.status==='sent'; ['#ltSave','#ltDraft','#ltRead','#ltSend','#ltTr'].forEach(function(s){ q(s).disabled=!!sent; });
      flash(q('#ltOut'),sent?'This letter was sent on '+esc(when(L.sent.finished||L.sent.started))+' to '+L.sent.sent+' members. Start a new letter to write another.':'');
      preview(); langs(); }
    function sched(L){ var b=q('#ltSch'); if(!L||L.status==='sent'||!(L.status==='scheduled'||L.status==='sending'||L.held)){ b.hidden=true; return; } b.hidden=false;
      b.className='stf-ltsch'+(L.held?' held':''); b.innerHTML='<div><b>'+(L.held?'On hold':(L.status==='sending'?'Sending now':'Goes out automatically'))+'</b><span>'+(L.held?'It will not be sent until you release it.':(L.status==='sending'?(L.sent?L.sent.sent:0)+' sent so far.':esc(when(L.send_at))+' to every member, each in their own language.'))+'</span></div><button type="button" class="btn btn-sm '+(L.held?'btn-gold':'btn-dark')+'" id="ltHold">'+(L.held?'Release':'Hold')+'</button>';
      q('#ltHold').addEventListener('click',function(){ var h=!L.held; if(h&&!window.confirm('Hold this letter? It will not go out until you release it.')) return; S({op:'letter_hold',id:L.id,hold:h}).then(function(j){ LT.cur=j.letter; sched(j.letter); list(); }).catch(function(e){ flash(q('#ltOut'),'Not changed ('+esc(e.code||e.message)+').',true); }); }); }
    function showFigs(){ var f=LT.figs||{}; var v=[pc(f.month_pct),pc(f.ytd_pct),f.trades!=null?String(f.trades):'—',f.win_pct!=null?Math.round(f.win_pct)+'%':'—'];
      q('#ltFigs').querySelectorAll('b').forEach(function(b,i){ b.textContent=v[i]; b.className=(i<2&&f[i?'ytd_pct':'month_pct']>0)?'up':(i<2&&f[i?'ytd_pct':'month_pct']<0)?'dn':''; });
      if(f.at) q('#ltFigNote').textContent='Read from the engine '+when(f.at)+(f.account?' · account '+f.account:'')+'. Same calculation as every dashboard.'; }
    function body(){ var b={op:'letter_save',month:q('#ltMonth').value,figs:LT.figs||{}}; if(LT.cur) b.id=LT.cur.id; ['title','intro','did','changed','next','sign'].forEach(function(k){ b[k]=q('#lt'+k.charAt(0).toUpperCase()+k.slice(1)).value.trim(); }); return b; }
    function save(){ var b=body(), o=q('#ltOut'); if(!b.title||!b.intro){ flash(o,'Write the headline and the word to members first.',true); return Promise.reject(new Error('INCOMPLETE')); }
      flash(o,'Saving…'); return S(b).then(function(j){ LT.cur=j.letter; flash(o,'✓ Saved.'); preview(); langs(); list(); return j.letter; }).catch(function(e){ if(e.message!=='INCOMPLETE') flash(o,'Not saved ('+esc(e.code||e.message)+').',true); throw e; }); }
    function preview(){ var fr=q('#ltFrame'), n=q('#ltPN'); if(!LT.cur){ fr.srcdoc=''; n.textContent='Save to see the preview.'; return; }
      S({op:'letter_preview',id:LT.cur.id,lang:q('#ltPL').value}).then(function(j){ fr.srcdoc='<!doctype html><meta charset="utf-8"><body style="margin:0">'+j.html; n.textContent='Subject: '+j.subject+(j.ready?'':' · Not translated yet: shown in English.'); }).catch(function(e){ n.textContent='Preview failed ('+(e.code||e.message)+').'; }); }
    function langs(){ var box=q('#ltLangs'); if(!LT.cur){ box.innerHTML='<p class="stf-note">Save first.</p>'; return Promise.resolve(); } box.innerHTML='<p class="stf-note">Reading the members\' languages…</p>';
      return S({op:'letter_langs',id:LT.cur.id,segment:q('#ltSeg').value}).then(function(j){ LT.langs=j.langs; var pl=q('#ltPL'), was=pl.value;
        pl.innerHTML=j.langs.concat(j.langs.some(function(l){ return l.lang==='en'; })?[]:[{lang:'en',name:'English'}]).map(function(l){ return '<option value="'+esc(l.lang)+'">'+esc(l.name)+'</option>'; }).join(''); pl.value=was||'en'; if(!pl.value) pl.value='en';
        box.innerHTML='<p class="stf-note">'+j.total+' member'+(j.total===1?'':'s')+' in '+j.langs.length+' language'+(j.langs.length===1?'':'s')+'.</p><div class="stf-ltc">'+j.langs.map(function(l){ return '<span class="'+(l.ready?'ok':'')+'" data-tip="'+esc(l.members+' member'+(l.members===1?'':'s')+(l.ready?', ready':', not translated yet'))+'">'+esc(l.name)+' <b>'+l.members+'</b></span>'; }).join('')+'</div>'; })
        .catch(function(e){ box.innerHTML='<p class="stf-note bad">Could not read ('+esc(e.code||e.message)+').</p>'; }); }
    function translateAll(){ var todo=(LT.langs||[]).filter(function(l){ return !l.ready; }), o=q('#ltSOut'), prog=q('#ltProg'), i=0;
      if(!todo.length){ flash(o,'✓ Every language is ready.'); return Promise.resolve(true); }
      prog.hidden=false; return new Promise(function(res){ (function step(){ if(i>=todo.length){ flash(o,'✓ Translated into '+todo.length+' language'+(todo.length===1?'':'s')+'.'); langs().then(function(){ res(true); }); return; }
        var l=todo[i]; flash(o,'Translating '+(i+1)+' of '+todo.length+': '+esc(l.name)+'…'); prog.firstChild.style.width=(i/todo.length*100)+'%';
        S({op:'letter_translate',id:LT.cur.id,lang:l.lang}).then(function(){ i++; step(); }).catch(function(e){ flash(o,'Translation into '+esc(l.name)+' failed ('+esc(e.code||e.message)+'). Members in that language get it in English unless you try again.',true); res(false); }); })(); }); }
    function plain(L){ var f=L.figs||{}, t=['Letter from FTM · '+ymName(L.month),'',L.title,'',L.intro];
      if(f.month_pct!=null) t.push('','FTM master account: '+pc(f.month_pct)+' this month, '+pc(f.ytd_pct)+' since 1 January'+(f.trades!=null?', '+f.trades+' trades':'')+(f.win_pct!=null?', '+Math.round(f.win_pct)+'% winning trades':'')+'.');
      [['What FTM MACHINE did',L.did],['What changed and why',L.changed],['What comes next',L.next]].forEach(function(s){ if(s[1]) t.push('',s[0],s[1]); }); t.push('',L.sign||'FTM'); return t.join('\n').slice(0,2000); }
    function send(){ var o=q('#ltSOut'), prog=q('#ltProg'), btn=q('#ltSend'), seg=q('#ltSeg');
      save().then(function(L){ return langs().then(function(){ var miss=(LT.langs||[]).filter(function(l){ return !l.ready; }); return miss.length?translateAll():true; }).then(function(){ return L; }); }).then(function(L){
        var miss=(LT.langs||[]).filter(function(l){ return !l.ready; });
        if(!window.confirm('Send “'+L.title+'” ('+ymName(L.month)+') to '+seg.options[seg.selectedIndex].text.toLowerCase()+'?'+(miss.length?' '+miss.length+' language(s) are not translated and get English.':'')+' Each member gets it once.')) return;
        btn.disabled=true; prog.hidden=false; var b={op:'letter_send',id:L.id,segment:seg.value};
        (function step(){ S(b).then(function(j){ var done=j.total-j.left; prog.firstChild.style.width=(j.total?done/j.total*100:100)+'%';
            flash(o,(j.left?'Sending… ':'✓ Sent. ')+j.sent+' sent'+(j.failed?', '+j.failed+' failed':'')+' · '+done+' of '+j.total+' handled.');
            if(j.left) return step();
            var extra=[];
            if(q('#ltPost').checked) extra.push(C({op:'post',text:plain(L)}).then(function(){ return 'posted on FTM news'; }).catch(function(){ return 'FTM news post failed'; }));
            if(q('#ltPush').checked) extra.push(new Promise(function(res){ var pb={op:'broadcast',segment:seg.value,channel:'push',title:'Letter from FTM',body:'This month’s letter from FTM is in your inbox.'}; (function ps(){ S(pb).then(function(x){ pb.id=x.id; if(x.left) ps(); else res(x.sent+' phone notification'+(x.sent===1?'':'s')); }).catch(function(){ res('phone notifications failed'); }); })(); }));
            Promise.all(extra).then(function(r){ btn.disabled=false; flash(o,'✓ Sent. '+j.sent+' email'+(j.sent===1?'':'s')+(j.failed?', '+j.failed+' failed':'')+(r.length?' · '+esc(r.join(' · ')):'')+'.'); list(); fill(Object.assign({},L,{sent:{sent:j.sent,finished:new Date().toISOString()}})); }); })
          .catch(function(e){ btn.disabled=false; flash(o,'Stopped ('+esc(e.code||e.message)+'). Press Send again: it continues where it stopped, and nobody gets it twice.',true); }); })();
      }).catch(function(){}); }
    function list(){ var box=q('#ltList'); S({op:'letter_list'}).then(function(j){ box.innerHTML=j.items.length?'<div class="stf-ltx">'+j.items.map(function(x){ return '<button type="button" data-id="'+esc(x.id)+'"><b>'+esc(ymName(x.month))+'</b><span>'+esc(x.title)+'</span><em class="stf-st '+(x.status==='sent'?'':(x.held?'bad':'mid'))+'">'+esc(x.status==='sent'?'sent'+(x.sent?' · '+x.sent.sent:''):(x.held?'on hold':(x.status==='scheduled'&&x.send_at?'sends '+new Date(x.send_at).toLocaleDateString('en-GB',{day:'numeric',month:'short'}):x.status)))+'</em></button>'; }).join('')+'</div>':'<p class="stf-note">No letters yet. The first one starts the archive.</p>'; })
      .catch(function(e){ box.innerHTML='<p class="stf-note bad">Could not load ('+esc(e.code||e.message)+').</p>'; }); }
    function readFigs(){ var o=q('#ltOut'), btn=q('#ltRead'), f=F(), num=q('#ltAcct').value, ym=q('#ltMonth').value.split('-');
      if(!num||!f.viewAccount||!f.metrics){ flash(o,'No trading account is loaded in this login yet. Open the Dashboard once, then try again.',true); return; }
      var before=f.viewNum||null, t0=Date.now(); btn.disabled=true; flash(o,'Reading the account\'s full history from the engine…');
      var ready=function(){ var v=f.viewedAccount&&f.viewedAccount(); return v&&String(v.number)===String(num)&&!f.refreshing&&f.es&&f.es()&&(f.data.closed||[]).length; };
      if(!(f.viewedAccount()&&String(f.viewedAccount().number)===String(num))) f.viewAccount(num);
      (function wait(){ if(!ready()){ if(Date.now()-t0>45000){ btn.disabled=false; flash(o,'The engine did not send this account\'s figures in time. Try again in a minute.',true); if(String(before||'')!==String(num)) f.viewAccount(before); return; } return setTimeout(wait,400); }
        try{ var M=f.metrics(), a=new Date(+ym[0],+ym[1]-1,1).getTime(), z=new Date(+ym[0],+ym[1],1).getTime(), y0=new Date(+ym[0],0,1).getTime();
          var inM=(f.data.closed||[]).filter(function(t){ return t.closeTime>=a&&t.closeTime<z&&t.pl!=null; }), wins=inM.filter(function(t){ return t.pl>0; }).length;
          LT.figs={month_pct:+M.seg(a,z).pct.toFixed(4),ytd_pct:+M.seg(y0,z).pct.toFixed(4),trades:inM.length,win_pct:inM.length?wins/inM.length*100:null,account:String(num),at:new Date().toISOString()};
          showFigs(); flash(o,'✓ Figures read. Save to keep them.'); }
        catch(e){ flash(o,'Could not calculate ('+esc(e.message)+').',true); }
        btn.disabled=false; if(String(before||'')!==String(num)) f.viewAccount(before); })(); }
    function draft(){ var f=LT.figs, mn=ymName(q('#ltMonth').value).split(' ')[0]; if(!f||f.month_pct==null){ flash(q('#ltOut'),'Read the figures first.',true); return; }
      var d=q('#ltDid'); if(d.value.trim()&&!window.confirm('Replace what you wrote under “What FTM MACHINE did”?')) return;
      d.value='In '+mn+' FTM MACHINE closed '+f.trades+' trade'+(f.trades===1?'':'s')+' on the FTM master account'+(f.win_pct!=null?', and '+Math.round(f.win_pct)+'% of them closed in profit':'')+'. The month ended at '+pc(f.month_pct)+', and the account stands at '+pc(f.ytd_pct)+' since 1 January.\n\nEvery member\'s own month is in their Calendar, calculated the same way.';
      if(!q('#ltTitle').value.trim()) q('#ltTitle').value=mn+': '+(f.month_pct>=0?'a month in profit':'a month in the red, and what it means'); }
    q('#ltNew').addEventListener('click',function(){ fill(null); });
    q('#ltAuto').addEventListener('click',function(){ var o=q('#ltOut'), btn=this; if(!window.confirm('Write last month\'s letter now? It is then sent automatically tomorrow at 09:00 UTC unless you hold it.')) return; btn.disabled=true; flash(o,'Reading the engine and writing the letter… about 30 seconds.');
      S({op:'letter_auto'}).then(function(j){ btn.disabled=false; fill(j.letter); list(); flash(o,'✓ Written. Owners got a preview by email.'); }).catch(function(e){ btn.disabled=false; flash(o,e.code==='ALREADY_EXISTS'?'Last month\'s letter already exists: open it from the list.':'Not written ('+esc(e.code||e.message)+').',true); }); });
    q('#ltRead').addEventListener('click',readFigs); q('#ltDraft').addEventListener('click',draft);
    q('#ltSave').addEventListener('click',function(){ save().catch(function(){}); });
    q('#ltPL').addEventListener('change',preview); q('#ltSeg').addEventListener('change',langs);
    q('#ltTr').addEventListener('click',function(){ if(!LT.cur){ flash(q('#ltSOut'),'Save first.',true); return; } save().then(function(){ return translateAll(); }).then(function(){ preview(); }).catch(function(){}); });
    q('#ltSend').addEventListener('click',send);
    q('#ltList').addEventListener('click',function(e){ var b=e.target.closest('[data-id]'); if(!b) return; S({op:'letter_get',id:b.dataset.id}).then(function(j){ fill(j.letter); window.scrollTo({top:view.offsetTop,behavior:'smooth'}); }); });
    q('#ltMonth').addEventListener('change',function(){ LT.figs=null; showFigs(); q('#ltFigNote').textContent='Read the figures for this month.'; });
  }
  function letterFields(){
    var p=pane('messages');
    return { to:p.querySelector('#stfPlTo'), name:p.querySelector('#stfPlName'), subject:p.querySelector('#stfPlSub'),
      title:p.querySelector('#stfPlTit'), text:p.querySelector('#stfPlTxt'), button:p.querySelector('#stfPlBtn'),
      link:p.querySelector('#stfPlLnk'), replyTo:p.querySelector('#stfPlRe'), out:p.querySelector('#stfPlOut') };
  }
  function fillLetter(d){
    var f=letterFields(); if(!f.to||!d) return;
    ['to','name','subject','title','text','button','link'].forEach(function(k){ if(f[k]) f[k].value=d[k]||''; });
    flash(f.out,'The letter is ready. Read it, change anything you want, then send it.');
    f.text.scrollTop=0;
  }
  function sendLetter(){
    var f=letterFields(), out=f.out;
    var b={op:'partner_mail',to:(f.to.value||'').trim(),name:f.name.value.trim(),subject:f.subject.value.trim(),
      title:f.title.value.trim(),text:f.text.value.trim(),button:f.button.value.trim(),link:f.link.value.trim(),
      replyTo:f.replyTo.value.trim()};
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.to)){ flash(out,'Write the address you are sending it to.',true); return; }
    if(!b.subject||!b.title||!b.text){ flash(out,'A letter needs a subject, a headline and its words.',true); return; }
    if(!window.confirm('Send this letter to '+b.to+' from FTM?')) return;
    flash(out,'Sending…');
    C(b).then(function(j){ f.text.value=''; f.subject.value=''; f.title.value=''; f.to.value='';
      flash(out,'Sent to '+esc(b.to)+'.'); showLetters(j.letters); })
      .catch(function(e){ flash(out,letterWhy(e.code||e.message),true); });
  }
  function letterWhy(c){
    if(c==='BAD_ADDRESS') return 'That is not an email address FTM can write to. Check it and send again.';
    if(c==='LETTER_INCOMPLETE') return 'A letter needs a subject, a headline and its words.';
    if(c==='MAILER_REFUSED') return 'Our mailer would not take it, so nothing was sent. Try again in a minute; if it still refuses, the mail key needs looking at in Health.';
    if(c==='OWNERS_ONLY') return 'Only an owner can write to a partner in FTM\u2019s name.';
    if(c==='STEP2') return 'Enter the six-digit code to send it.';
    return 'Not sent ('+esc(c)+'). Nothing went out.';
  }
  function showLetters(list){
    var el=pane('messages').querySelector('#stfPlList'); if(!el) return;
    if(!list||!list.length){ el.innerHTML=''; return; }
    el.innerHTML='<b>Letters FTM has sent</b><ul>'+list.slice(0,12).map(function(x){
      return '<li>'+esc((x.at||'').slice(0,10))+' \u00b7 '+esc(x.to||'')+' \u00b7 '+esc(x.subject||'')+'</li>'; }).join('')+'</ul>';
  }
  function sendMail(){
    var p=pane('messages'), v=p.querySelector('#stfTpl').value, to=p.querySelector('#stfTo').value.split(/[\s,;]+/).filter(function(x){ return /@/.test(x); }), out=p.querySelector('#stfMailOut');
    if(!to.length){ flash(out,'Add at least one customer email.',true); return; }
    var b={op:'email',emails:to,template:v==='custom'?'custom':'copying_resumed',cause:v==='copying_resumed_other'?'other':'broker_maintenance',account:p.querySelector('#stfAcct').value.trim()};
    if(v==='custom'){ b.subject=p.querySelector('#stfSub').value.trim(); b.title=p.querySelector('#stfTit').value.trim(); b.text=p.querySelector('#stfTxt').value.trim(); b.button=p.querySelector('#stfBtn').value.trim(); b.link=p.querySelector('#stfLnk').value.trim();
      if(!b.subject||!b.title||!b.text){ flash(out,'Fill in subject, headline and message.',true); return; } }
    if(!window.confirm('Send this email to '+to.length+' customer'+(to.length>1?'s':'')+'?')) return;
    var btn=p.querySelector('#stfSend'); btn.disabled=true; flash(out,'Sending…');
    C(b).then(function(j){ btn.disabled=false; flash(out,'<ul>'+j.results.map(function(r){ return '<li class="'+(r.status==='sent'?'ok':'bad')+'"><b>'+esc(r.email)+'</b> '+esc(r.status)+'</li>'; }).join('')+'</ul>'); })
      .catch(function(e){ btn.disabled=false; flash(out,'Not sent ('+esc(e.code||e.message)+').',true); });
  }
  function postNews(){
    var p=pane('messages'), t=p.querySelector('#stfPost').value.trim(), out=p.querySelector('#stfPostOut'); if(!t){ flash(out,'Write the post first.',true); return; }
    if(!window.confirm('Post this on FTM news for all members?')) return;
    var btn=p.querySelector('#stfPostBtn'); btn.disabled=true; flash(out,'Posting…');
    C({op:'post',text:t,pin:p.querySelector('#stfPin').checked}).then(function(){ btn.disabled=false; p.querySelector('#stfPost').value=''; flash(out,'Posted. <a href="#" id="stfSee">Open it in Community</a>');
      p.querySelector('#stfSee').addEventListener('click',function(e){ e.preventDefault(); F().showView('community'); if(F().feedLoad) F().feedLoad(true); }); })
      .catch(function(e){ btn.disabled=false; flash(out,'Not posted ('+esc(e.code||e.message)+').',true); });
  }
  function health(){ var p=pane('health'); p.innerHTML='<div class="app-card stf-card"><div class="stf-ttl"><h3>Service health</h3><button type="button" class="btn btn-sm btn-dark" id="stfHR">Check again</button></div><div id="stfH"><p class="stf-note">Checking every service…</p></div></div>';
    p.querySelector('#stfHR').addEventListener('click',health);
    fetch('/api/v1/status',{cache:'no-store'}).then(function(r){ return r.json(); }).then(function(j){ var L=j.checks||j.services||[];
      p.querySelector('#stfH').innerHTML='<div class="stf-hl">'+L.map(function(c){ return '<div class="'+(c.ok?'ok':'bad')+'"><i></i><b>'+esc(c.name)+'</b><span>'+esc(c.ok?(c.detail||'ok'):(c.detail||'not answering'))+'</span><small>'+esc(c.ms!=null?c.ms+' ms':'')+'</small></div>'; }).join('')+'</div>'; })
      .catch(function(){ p.querySelector('#stfH').innerHTML='<p class="stf-note bad">The status check did not answer.</p>'; }); }
  var ACTJ=null;
  var RECJ=null;
  var RKIND=[['','Everything'],['visit','Visits'],['member','Members'],['staff','Staff'],['change','Changes']];
  var RNAME={visit:'Visit',member:'Member',staff:'Staff',change:'Change',system:'System'};
  function dayKey(t){ return new Date(t).toISOString().slice(0,10); }
  function activity(){ var p=pane('activity');
    p.innerHTML='<div class="app-card stf-card"><div class="stf-ttl"><h3>Activity</h3>'+PDS('sact','week')+'</div>'
      +'<p class="stf-note">Everything that happened on FTM: every visit, everything members did, everything staff did, and every change. Nothing here is ever removed.</p>'
      +'<div class="stf-filt"><select id="recK" class="pd-sel" aria-label="What to show">'+RKIND.map(function(k){ return '<option value="'+k[0]+'">'+k[1]+'</option>'; }).join('')+'</select>'
      +'<input id="recQ" type="search" placeholder="A person, a page, a change" aria-label="Search the record">'
      +'<button type="button" class="btn btn-dark" id="recGo">Show</button></div>'
      +'<div id="stfL"><p class="stf-note">Loading…</p></div></div>';
    pdWire(p,['sact'],recLoad);
    p.querySelector('#recGo').addEventListener('click',function(){ recLoad(); });
    p.querySelector('#recK').addEventListener('change',function(){ recLoad(); });
    p.querySelector('#recQ').addEventListener('keydown',function(e){ if(e.key==='Enter'){ e.preventDefault(); recLoad(); } });
    recLoad(); }
  function recLoad(){ var p=pane('activity'), box=p.querySelector('#stfL'); if(!box) return;
    var r=PR('sact','week'), from=(r&&r[0])?dayKey(r[0]):'all', to=(r&&r[1])?dayKey(Math.min(Date.now(),r[1]-1)):dayKey(Date.now());
    var kind=(p.querySelector('#recK')||{}).value||'', q=(p.querySelector('#recQ')||{}).value||'';
    box.innerHTML='<p class="stf-note">Reading the record…</p>';
    S({op:'rec',from:from,to:to,kind:kind,q:q}).then(recDraw)
      .catch(function(e){ box.innerHTML='<p class="stf-note bad">Could not read the record ('+esc(e.code||e.message)+').</p>'; }); }
  function recWho(x){ if(x.kind!=='visit') return esc(x.who||'—');
    var f=x.from||{}; return '<span class="stf-tag">Visitor '+esc(String(x.who||'').slice(0,6))+'</span>'+(f.country?' '+esc(f.country):'')+(f.device?' · '+esc(f.device):''); }
  function recDraw(j){ RECJ=j; var p=pane('activity'), box=p.querySelector('#stfL'); if(!box) return;
    var tip=function(t){ return ' data-tip="'+esc(t)+'"'; };
    var s=j.summary||{}, K=s.kinds||{}, days=s.days||[], hrs=s.hours||[];
    var hero=[['Visitors',n0(s.visitors||0),'different people'],['Members',n0(K.member||0),'things members did'],
              ['Staff',n0(K.staff||0),'things staff did'],['Changes',n0(K.change||0),'kept for good']];
    var mxd=Math.max.apply(null,days.map(function(d){ return d.all; }).concat([1]));
    var bars=days.length?'<div class="stf-sbars">'+days.map(function(d){ var h=Math.max(4,Math.round(d.all/mxd*100));
      return '<div'+tip(d.day+': '+n0(d.all)+' in all · '+n0(d.visit)+' visits · '+n0(d.member)+' members · '+n0(d.staff)+' staff · '+n0(d.change)+' changes')
        +'><i style="height:'+h+'%"></i><span>'+esc(d.day.slice(5))+'</span></div>'; }).join('')+'</div>':'';
    var mxh=Math.max.apply(null,hrs.concat([1]));
    var hours=hrs.length?'<div class="stf-hrs">'+hrs.map(function(v,i){ var h=Math.max(3,Math.round(v/mxh*100));
      return '<div'+tip((i<10?'0':'')+i+':00 UTC: '+n0(v))+'><i style="height:'+h+'%"></i><span>'+(i%3===0?((i<10?'0':'')+i):'')+'</span></div>'; }).join('')+'</div>':'';
    var people=(s.people||[]).length?'<div class="stf-fl">'+(s.people||[]).map(function(x){ return '<span class="stf-tag">'+esc(x.who)+' · '+n0(x.n)+'</span>'; }).join('')+'</div>':'';
    var rows=(j.items||[]).map(function(x){
      var what=esc(String(x.what||'').replace(/_/g,' ')), det=esc(x.detail||'');
      if(x.was!=null||x.now!=null) det=(det?det+' — ':'')+'<i>was:</i> '+esc(x.was||'nothing')+' <i>now:</i> '+esc(x.now||'nothing');
      return '<tr class="rec-'+esc(x.kind)+'"><td>'+esc(when(x.at))+'</td><td><span class="stf-tag '+(x.kind==='change'?'ok':'')+'">'+esc(RNAME[x.kind]||x.kind)+'</span></td>'
        +'<td>'+recWho(x)+'</td><td>'+what+'</td><td>'+esc(x.target||'')+'</td><td>'+det+'</td></tr>'; }).join('');
    box.innerHTML='<div class="stf-hero">'+hero.map(function(h){ return '<div><span>'+esc(h[0])+'</span><b>'+h[1]+'</b><small>'+esc(h[2])+'</small></div>'; }).join('')+'</div>'
      +'<p class="stf-note">'+n0(j.total||0)+' entries from '+esc(j.from)+' to '+esc(j.to)+'.'+((j.total||0)>(j.items||[]).length?' The '+n0((j.items||[]).length)+' newest are listed.':'')+'</p>'
      +(bars?'<h4 class="stf-h4">Every day</h4>'+bars:'')
      +(hours?'<h4 class="stf-h4">Every hour of the day</h4>'+hours:'')
      +(people?'<h4 class="stf-h4">Who did the most</h4>'+people:'')
      +(rows?'<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>When</th><th>Kind</th><th>Who</th><th>What</th><th>Where</th><th>Detail</th></tr></thead><tbody>'+rows+'</tbody></table></div>'
            :'<p class="stf-note">Nothing in this period yet.</p>'); }
  var ROLES={owner:'Owner: everything, and manages the team',staff:'Staff: every tool',support:'Support: customers, problems and one-to-one help; no group sends, posts, payments or team'};
  function affLoad(){ var p=pane('aff'); p.innerHTML='<div class="app-card stf-card"><p class="stf-note">Loading affiliates…</p></div>';
    S({op:'aff_list'}).then(affDraw).catch(function(e){ p.innerHTML='<div class="app-card stf-card"><p class="stf-note bad">Could not load ('+esc(e.code||e.message)+').</p></div>'; }); }
  var AFJ=null;
  function affDraw(j){ var p=pane('aff'); if(j) AFJ=j; else j=AFJ; if(!j) return; { var L=j.affiliates||[], m=function(v){ return '€'+(+v||0).toFixed(2); };
      var aP=PR('saff'), dayIn=function(dk){ return inP(aP,Date.parse(dk)); }, sumA=function(f){ return L.reduce(function(t,a){ return t+f(a); },0); };
      var kV=sumA(function(a){ return Object.keys(a.clickDays||{}).filter(dayIn).reduce(function(t,k){ return t+a.clickDays[k]; },0); }), kS=sumA(function(a){ return (a.signupDates||[]).filter(function(d){ return inP(aP,d); }).length; }),
        kE=sumA(function(a){ return (a.com||[]).filter(function(r){ return inP(aP,r.at); }).reduce(function(t,r){ return t+(+r.c||0); },0); }), kP=sumA(function(a){ return (a.com||[]).filter(function(r){ return r.paidOut&&inP(aP,r.paidOut); }).reduce(function(t,r){ return t+(+r.c||0); },0); }),
        kA=L.filter(function(a){ return a.applied&&inP(aP,a.applied); }).length;
      var pend=L.filter(function(a){ return a.status==='pending'; }), act=L.filter(function(a){ return a.status==='approved'; }), rev=L.filter(function(a){ return a.status==='revoked'||a.status==='rejected'; }), owed=act.reduce(function(t,a){ return t+(a.payable||0); },0);
      var row=function(a){ var po=a.payout&&a.payout.address?'USDT '+esc(a.payout.network||'')+' <code>'+esc(a.payout.address)+'</code>':'<em>no USDT wallet yet</em>';
        return '<details class="stf-afr" data-code="'+esc(a.code)+'" data-q="'+esc((a.name+' '+a.code+' '+a.email+' '+(a.country||'')).toLowerCase())+'"><summary><span class="stf-afn"><b>'+esc(a.name)+'</b><small>'+esc(a.code)+' · '+esc(a.email)+'</small></span>'+(a.master?'<span class="stf-tag stf-master">★ Master</span>':'')+(a.status==='approved'?'<span class="stf-afs">'+n0(a.paying)+' paying · '+m(a.payable)+'</span>':'<span class="stf-tag'+(a.status==='pending'?' warn':'')+'">'+esc(a.status)+'</span>')+'<i class="stf-fc" aria-hidden="true"></i></summary><div class="stf-row stf-aff"><div><span class="stf-tag">'+esc(a.code)+'</span> <span class="stf-tag'+(a.status==='approved'?' ok':a.status==='pending'?' warn':'')+'">'+esc(a.status)+'</span>'+(a.master?' <span class="stf-tag stf-master">★ Master affiliate · '+(a.rate||20)+'%</span>':'')+'<br><small>'+esc(a.email)+(a.country?' · '+esc(a.country):'')+'</small>'
          +(a.status==='pending'?'<br><small>Shares FTM on: '+esc(a.channel||'-')+' · Audience: '+esc(a.audience||'-')+(a.message?'<br>'+esc(a.message):'')+'</small>':'')
          +(a.status==='approved'?'<br><small>'+n0(a.clicks)+' link visits · '+n0(a.signups)+' sign-ups · '+n0(a.paying)+' paying customers'+(a.master?(a.masterBy==='auto'?' · master since '+esc(String(a.masterAt||'').slice(0,10))+' (reached '+j.masterAt+')':' · made master by staff'):' · '+Math.max(0,j.masterAt-(a.paying||0))+' more to become master')+' · pending '+m(a.pending)+' · payable '+m(a.payable)+' · paid in USDT '+m(a.paid)+(a.invested?' · invested in FTM '+m(a.invested):'')+'<br>Payout: '+po+'</small>':'')
          +(a.status==='revoked'||a.status==='rejected'?'<br><small>'+esc(a.status)+(a.revoked?' on '+esc(String(a.revoked).slice(0,10)):'')+' · paid in USDT '+m(a.paid)+(a.payable?' · still payable '+m(a.payable):'')+'</small>':'')
          +(a.promoError?'<br><small class="bad">Stripe 5% code not created: '+esc(a.promoError)+'</small>':'')+'</div><div class="stf-acts">'
          +(a.status==='pending'?'<button type="button" class="btn btn-sm btn-red" data-aff="aff_approve">Approve</button> <button type="button" class="btn btn-sm btn-dark" data-aff="aff_reject">Reject</button>':'')
          +(a.status==='approved'?(!CAN('aff_master')?'':a.master?'<button type="button" class="btn btn-sm btn-dark" data-aff="aff_unmaster">Remove master</button> ':'<button type="button" class="btn btn-sm btn-gold" data-aff="aff_master">Make master affiliate ('+j.masterRate+'%)</button> '):'')
          +(a.status==='approved'&&a.promoError?'<button type="button" class="btn btn-sm btn-dark" data-aff="aff_promo">Create Stripe code again</button> ':'')+(a.status==='approved'&&a.payable>=j.minPayout?'<button type="button" class="btn btn-sm btn-red" data-aff="aff_paid">Mark '+m(a.payable)+' paid in USDT</button> ':'')
          +(a.status==='approved'?'<button type="button" class="btn btn-sm btn-outline" data-aff="aff_revoke">Revoke</button>':'')+(a.status==='revoked'||a.status==='rejected'?'<button type="button" class="btn btn-sm btn-dark" data-aff="aff_restore">Restore</button>':'')+'</div></div></details>'; };
      var PG=25, list=function(k,arr,empty){ return arr.length?'<div class="stf-filt"><input type="search" class="stf-afq" data-l="'+k+'" placeholder="Search name, code, email or country" aria-label="Search"></div><div class="stf-afl" data-l="'+k+'">'+arr.map(row).join('')+'</div><button type="button" class="stf-more" data-more="'+k+'" hidden></button>':'<p class="stf-note">'+empty+'</p>'; };
      p.innerHTML='<div class="app-card stf-card"><h3>Affiliates</h3><p class="stf-note">Applications are approved automatically; revoke anyone here. 10% of every subscription payment of the customers each affiliate brings (Master affiliates 20%: automatic at '+j.masterAt+' paying customers, or press “Make master affiliate”); paid in USDT, or invested in FTM if the affiliate chooses; customers get 5% off their first payment with the code. A commission becomes payable 30 days after the payment; pay monthly from €'+j.minPayout+', then press “Mark paid”.</p>'
        +'<div class="stf-kpis"><div><b>'+pend.length+'</b><span>applications waiting</span></div><div><b>'+act.length+'</b><span>active affiliates</span></div><div><b>'+act.filter(function(a){ return a.master; }).length+'</b><span>master affiliates</span></div><div><b>'+m(owed)+'</b><span>payable now</span></div></div>'
        +'<div class="stf-ttl" style="margin-top:14px"><h3>In this period</h3>'+PDS('saff')+'</div><div class="stf-kpis"><div><b>'+n0(kA)+'</b><span>applications</span></div><div><b>'+n0(kV)+'</b><span>link visits</span></div><div><b>'+n0(kS)+'</b><span>sign-ups</span></div><div><b>'+m(kE)+'</b><span>commission earned</span></div><div><b>'+m(kP)+'</b><span>paid out</span></div></div></div>'
        +fold('Applications waiting',pend.length,list('p',pend,'No applications waiting.'),pend.length>0)
        +fold('Active affiliates',act.length,list('a',act,'No active affiliates yet.'),act.length>0&&act.length<=PG)
        +(rev.length?fold('Revoked or rejected',rev.length,list('r',rev,''),false):'');
      var page=function(k){ var box=p.querySelector('.stf-afl[data-l="'+k+'"]'); if(!box) return; var q=(p.querySelector('.stf-afq[data-l="'+k+'"]')||{}).value||'', lim=+(box.dataset.lim||PG), seen=0, hit=0; q=q.trim().toLowerCase();
        [].forEach.call(box.children,function(r){ var ok=!q||r.dataset.q.indexOf(q)!==-1; if(ok) hit++; r.hidden=!ok||seen>=lim; if(ok&&seen<lim) seen++; });
        var mb=p.querySelector('[data-more="'+k+'"]'); if(mb){ mb.hidden=hit<=seen; mb.textContent='Show '+Math.min(PG,hit-seen)+' more ('+(hit-seen)+' left)'; } };
      ['p','a','r'].forEach(page);
      p.querySelectorAll('.stf-afq').forEach(function(i){ i.addEventListener('input',function(){ var b=p.querySelector('.stf-afl[data-l="'+i.dataset.l+'"]'); b.dataset.lim=PG; page(i.dataset.l); }); });
      p.querySelectorAll('[data-more]').forEach(function(b){ b.addEventListener('click',function(){ var x=p.querySelector('.stf-afl[data-l="'+b.dataset.more+'"]'); x.dataset.lim=(+(x.dataset.lim||PG))+PG; page(b.dataset.more); }); });
      if(!p._affOn){ p._affOn=1; p.addEventListener('click',function(e){ var b=e.target.closest('[data-aff]'); if(!b) return; var code=b.closest('[data-code]').dataset.code; b.disabled=true;
        if(b.dataset.aff==='aff_unmaster'&&!confirm('Remove Master affiliate? New commissions go back to 10%.')){ b.disabled=false; return; }
        if(b.dataset.aff==='aff_revoke'&&!confirm('Revoke this affiliate? Their link and code stop working and they earn no new commission.')){ b.disabled=false; return; }
        var tx=null; if(b.dataset.aff==='aff_paid'){ tx=prompt('Paid in USDT. Paste the transaction hash (optional):',''); if(tx===null){ b.disabled=false; return; } }
        S({op:b.dataset.aff,code:code,tx:tx}).then(function(r){ if(r&&r.mailError) alertNote('Approved, but the email could not be sent: '+r.mailError); affLoad(); }).catch(function(er){ b.disabled=false; b.textContent='Failed: '+(er.code||er.message); }); }); }
      pdWire(p,['saff'],function(){ affDraw(); }); } }
  function alertNote(t){ var p=pane('aff'), n=document.createElement('p'); n.className='stf-note bad'; n.textContent=t; p.prepend(n); }
  var JOB_LINKS={tp:'https://www.trustpilot.com/evaluate/ftmwealthnation.com',ig:'https://www.instagram.com/ftm_wealth_nation',fb:'https://www.facebook.com/1317460198120687',tt:'https://www.tiktok.com/@ftm_wealth_nation',yt:'https://www.youtube.com/channel/UCZGQ7Mx-qpDOF-JF6St1qOQ',li:'https://www.linkedin.com/in/ftm-wealth-nation-14a6b5451',tg:'https://t.me/FTMstrategy',x:'https://x.com/ftmwealthnation',site:'https://www.ftmwealthnation.com'};
  var JOBS=[
    ['Anyone on the team','Jobs every staff member can do, any day. Start here when you do not know what to do.',[
      ['Daily','Share today\'s posts','Repost the 9:30, 1 p.m. and 6 p.m. videos to your own Instagram and Facebook stories, WhatsApp status and groups. Use the link ftmwealthnation.com/?start=wa so we can see the sign-ups you bring.',['ig','fb','tt']],
      ['Daily','Like, comment and save our posts','Within the first hour of each post: like it, save it, and write a real comment or answer the A/B vote. Early activity makes Instagram, TikTok and Facebook show the post to more people.',['ig','tt','fb','yt','li']],
      ['Daily','Answer comments and messages','Reply to every comment and direct message on our pages within a few hours: short, friendly, no promises of profit. Questions about accounts or money go to Customer support (Messages in this console).',['ig','fb','tt','yt']],
      ['Weekly','Invite real members to review us on Trustpilot','Send the review link to members who use FTM and ask for an honest review. Never write a review yourself, never review for someone else, and never offer money, gifts or discounts for a review: Trustpilot removes those and can flag our page.',['tp']],
      ['Weekly','Bring 5 people to follow our pages','Ask friends, family and contacts to follow FTM on Instagram, TikTok, Facebook, YouTube, LinkedIn and Telegram, and to turn on notifications. Real people only: never buy followers or use fake accounts.',['ig','tt','fb','yt','li','tg']],
      ['Weekly','Test the website like a new person','Open ftmwealthnation.com on your phone and on a laptop: sign up, log in, open each menu, press the buttons, change the language. Write down anything slow, broken, unclear or ugly, with a screenshot, and send it in Messages.',['site']],
      ['Weekly','Bring one idea','Suggest one idea that could bring more members: a video topic, a question people ask, something a competitor does better. Write it in one or two lines.',[]]]],
    ['Social media and community','For the person who runs our pages and the Community.',[
      ['Daily','Check every post went out','At 9:40, 1:10 p.m. and 6:15 p.m. check Instagram, Facebook, TikTok, YouTube, LinkedIn and Telegram. If a post is missing or wrong, tell the owner at once.',['ig','fb','tt','yt','li','tg']],
      ['Daily','Pin the vote and reply first','Make sure the A/B vote is the first comment and reply to the first comments quickly to start the conversation.',['ig','fb','tt']],
      ['Daily','Keep the Community friendly','Read new posts in Community, welcome new members, answer simple questions, and hide or report spam or abuse.',['site']],
      ['Weekly','Find people to work with','Find 5 creators or pages in money, side income and lifestyle that could become FTM affiliates or Instagram collaborators, and send their names to the owner.',['ig','tt']],
      ['Weekly','Report what worked','Note the best and the weakest post of the week (views, saves, shares, sign-ups) and one reason why.',[]]]],
    ['Customer support','For the person who answers members.',[
      ['Daily','Clear the Problems list','Open Problems in this console and fix what you can with the buttons (password link, login code, connect-your-account email). Ask the owner about anything about money.',[]],
      ['Daily','Answer messages within a few hours','Reply in the member\'s language, short and kind, with the next step. Never promise profit, refunds or guarantees.',[]],
      ['Weekly','Help members who are stuck','Find members who paid but have no account connected, or whose account needs attention, and help them step by step.',[]],
      ['Weekly','Collect questions people ask','Write down the questions members ask most so we can answer them on the website and in videos.',[]]]],
    ['Growth and partners','For the person who brings new members and affiliates.',[
      ['Daily','Reach out to 5 people','Tell 5 new people what FTM does (in person, WhatsApp, LinkedIn) and send them the website link. No pressure, no promises.',['site','li']],
      ['Weekly','Grow the affiliate programme','Invite people with an audience to become FTM affiliates (10% of every subscription they bring) and help new affiliates share their link.',['site']],
      ['Weekly','Get reviews and mentions','Ask happy members to share their experience on Trustpilot and on their own pages, honestly and without rewards.',['tp']]]],
    ['Website and quality','For the person who checks the site and the client area.',[
      ['Daily','Check the site works','Open the website and the client area on a phone and a laptop: login, dashboard figures, calendar, community. Report anything broken with a screenshot.',['site']],
      ['Weekly','Check every language','Switch the site to 3 different languages and look for English text that was not translated or text that does not fit.',['site']],
      ['Weekly','Compare with the best','Look at one big finance site (Revolut, eToro, Binance…) and write one thing they do better than FTM.',[]]]]];
  function jobsLoad(){ var p=pane('jobs'); if(p.dataset.done) return; p.dataset.done=1;
    var lk={tp:'Trustpilot',ig:'Instagram',fb:'Facebook',tt:'TikTok',yt:'YouTube',li:'LinkedIn',tg:'Telegram',x:'X',site:'Website'};
    p.innerHTML='<p class="stf-note">What to do at FTM, by position. Anyone can take any job from the first list. Real people only, honest words only: no fake reviews, no bought followers, no promises of profit.</p>'
      +JOBS.map(function(g,gi){ return fold(esc(g[0]),g[2].length,'<p class="stf-note">'+esc(g[1])+'</p>'+g[2].map(function(j){ return '<details class="stf-afr stf-job"><summary><span class="stf-job-f '+j[0].toLowerCase()+'">'+esc(j[0])+'</span><span class="stf-afn"><b>'+esc(j[1])+'</b></span><i class="stf-fc" aria-hidden="true"></i></summary><div class="stf-fin-ed"><p class="stf-job-d">'+esc(j[2])+'</p>'+(j[3].length?'<div class="stf-job-l">'+j[3].map(function(k){ return '<a class="stf-tag" href="'+JOB_LINKS[k]+'" target="_blank" rel="noopener">'+lk[k]+' ↗</a>'; }).join('')+'</div>':'')+'</div></details>'; }).join(''),gi===0); }).join(''); }
  var FIN=null, FGRP={mandatory:['Mandatory','FTM stops without these'],important:['Important','Growth: work, videos, posting, ads'],optional:['Optional','Later, when it pays off']}, FKIND=[['sub','Subscriptions'],['ads','Advertising'],['salary','Salaries'],['other','Other costs']], FCYC={month:'month',year:'year',week:'week',day:'day',once:'one-off'};
  function finMonthly(x,hi){ var v=hi&&x.max!=null?Math.max(x.max,x.amount||0):x.amount; if(v==null||x.status==='ended'||x.status==='paused') return 0; return ({month:1,year:1/12,week:52/12,day:365/12,once:0})[x.cycle]*v; }
  function finEur(v,cur){ if(!v) return 0; if(cur==='EUR') return v; var e=toEUR(v,cur); return e==null?v:e; }
  function finPaid(x,a,b,hi){ var v=hi&&x.max!=null?Math.max(x.max,x.amount||0):x.amount; if(v==null||!x.since||x.status==='planned') return 0; var s0=Date.parse(x.since+'T00:00:00'), e0=x.until?Date.parse(x.until+'T23:59:59'):(x.status==='active'?Date.now():s0);
    if(x.cycle==='once') return (s0>=(a||-Infinity)&&s0<(b||Infinity))?finEur(v,x.cur):0; var lo=Math.max(s0,a==null?-Infinity:a), up=Math.min(e0,b==null?Infinity:b); if(up<=lo) return 0;
    return finEur(({month:1,year:1/12,week:52/12,day:365/12})[x.cycle]*v,x.cur)*(up-lo)/(365.25/12*864e5); }
  function finPeriod(L){ var r=PR('sfin','month'), a=r?r[0]:null, b=r?r[1]:null, eur=function(v){ return '€'+Math.round(+v||0).toLocaleString('en-US'); }, lo=0, hi=0, top=null;
    L.forEach(function(x){ var p1=finPaid(x,a,b), p2=finPaid(x,a,b,true); lo+=p1; hi+=p2; if(p2>0&&(!top||p2>top[1])) top=[x.name,p2]; });
    var ran=L.filter(function(x){ return finPaid(x,a,b,true)>0; }).length;
    return '<div class="app-card stf-card"><div class="stf-ttl"><h3>Paid in this period</h3>'+PDS('sfin','month')+'</div><div class="stf-tiles stf-t3"><div><b>'+(Math.round(lo)===Math.round(hi)?eur(lo):eur(lo)+' – '+eur(hi))+'</b><span>Costs</span></div><div><b>'+n0(ran)+'</b><span>Costs that ran</span></div><div><b>'+(top?eur(top[1]):'—')+'</b><span>'+(top?esc(top[0]):'Biggest cost')+'</span></div></div>'
      +'<p class="stf-note">Every cost counts on its own: one without a start date of its own counts from the day it entered the books, so no period is ever empty.</p></div>'; }
  function finSum(arr){ var lo=0,hi=0; arr.forEach(function(x){ lo+=finEur(finMonthly(x),x.cur); hi+=finEur(finMonthly(x,true),x.cur); }); return [lo,hi]; }
  var REV=null, RSP=null, POUT=null, PAYMSG=null;
  function bfLoad(force){ var p=pane('finance'); if(!p) return; if(force) PAYMSG=null; if(!REV) p.innerHTML='<div class="app-card stf-card"><p class="stf-note">Reading every payment that entered FTM…</p></div>';
    var fx=FX?Promise.resolve(FX):fetch('/api/v1/fx').then(function(r){ return r.json(); }).catch(function(){ return null; });
    Promise.all([S({op:'fin_rev',force:!!force}),FIN?Promise.resolve(FIN):S({op:'fin_get'}),fx,S({op:'payout_list'})['catch'](function(){ return null; })]).then(function(r){ REV=r[0]; RSP=r[0].split||[]; FIN=r[1]; FX=r[2]; POUT=r[3]; bfRender(); })
      .catch(function(e){ p.innerHTML='<div class="app-card stf-card"><p class="stf-note bad">Could not load ('+esc(e.code||e.message)+').</p></div>'; }); }
  function bfEur(v){ return '€'+Math.round(+v||0).toLocaleString('en-US'); }
  function bfMonth(iso){ return new Date(iso+'-01T00:00:00').toLocaleDateString([], {month:'short',year:'numeric'}); }
  function bfDay(iso){ var d=new Date(iso); return isNaN(d)?'—':d.toLocaleDateString([], {day:'numeric',month:'short',year:'numeric'}); }
  function bfRender(){ var p=pane('finance'); if(!p) return;
    var r=PR('sfinb','year'), a=r?r[0]:null, b=r?r[1]:null, L=REV&&REV.list, S6=RSP&&RSP.length?RSP:[];
    if(!L){ p.innerHTML='<div class="app-card stf-card"><div class="stf-ttl"><h3>FTM Finance</h3></div><p class="stf-note bad">FTM cannot read its payments yet'+(REV&&REV.reason==='NO_STRIPE_KEY'?': the Stripe key is missing from this site’s settings.':'.')+'</p></div>'; return; }
    var inP=function(x){ var t=Date.parse(x.at); return t>=(a==null?-Infinity:a)&&t<(b==null?Infinity:b); };
    var P1=L.filter(inP), rev=0, all=0; P1.forEach(function(x){ rev+=finEur(x.amount,x.currency); }); L.forEach(function(x){ all+=finEur(x.amount,x.currency); });
    var items=(FIN&&FIN.items)||[], spent=0; items.forEach(function(x){ spent+=finPaid(x,a,b); });
    var allow=rev*0.3, left=rev-spent, first=L.length?L[L.length-1].at:null;
    var tip=function(t){ return ' data-tip="'+esc(t)+'"'; };
    var bars=function(){ var m={}, keys=[]; L.forEach(function(x){ if(!inP(x)) return; var k=String(x.at).slice(0,7); if(m[k]==null){ m[k]=0; keys.push(k); } m[k]+=finEur(x.amount,x.currency); });
      if(!keys.length) return '<p class="stf-note">No payment entered FTM in this period.</p>';
      keys.sort(); var mx=Math.max.apply(null,keys.map(function(k){ return m[k]; }))||1;
      return '<div class="stf-sbars">'+keys.map(function(k){ var h=Math.max(4,Math.round(m[k]/mx*100));
        return '<div'+tip(bfMonth(k)+': '+bfEur(m[k]))+'><i style="height:'+h+'%"></i><span>'+bfMonth(k).replace(' ',' ')+'</span></div>'; }).join('')+'</div>'; };
    var rows=S6.map(function(s){ var v=rev*s.pct/100;
      return '<div class="stf-sp"'+tip(s.name+': '+s.pct+'% of '+bfEur(rev)+' = '+bfEur(v))+'><span class="stf-spn"><b>'+esc(s.name)+'</b><small>'+esc(s.what)+'</small></span><span class="stf-spb"><i class="k-'+s.key+'" style="width:'+s.pct+'%"></i></span><span class="stf-spv"><b>'+bfEur(v)+'</b><small>'+s.pct+'%</small></span></div>'; }).join('');
    var ring=S6.map(function(s){ return '<i class="k-'+s.key+'" style="flex:'+s.pct+'"'+tip(s.name+' '+s.pct+'%')+'></i>'; }).join('');
    var sum6=S6.reduce(function(n,s){ return n+s.pct; },0);
    var over=spent-allow, pc=allow>0?Math.min(100,Math.round(spent/allow*100)):0;
    var noAmt=items.filter(function(x){ return x.amount==null&&x.status!=='ended'; }).length;
    p.innerHTML='<div class="stf-hero"><div><span>Money in</span><b>'+bfEur(rev)+'</b><small>'+n0(P1.length)+' payment'+(P1.length===1?'':'s')+' in this period</small></div>'
      +'<div><span>Cost of running FTM</span><b>'+bfEur(spent)+'</b><small>every cost on the FTM Services list, counted for the days it ran in this period</small></div>'
      +'<div><span>Left after costs</span><b>'+bfEur(left)+'</b><small>money in minus the cost of running FTM</small></div>'
      +'<div><span>Since the first payment</span><b>'+bfEur(all)+'</b><small>'+(first?'from '+esc(bfDay(first)):'every payment FTM ever took')+'</small></div></div>'
      +'<p class="stf-note">Money in is read from Stripe each time this page opens. The cost of running FTM is worked out from the FTM Services list by date, so both move on their own as the days pass'+(noAmt?'; '+noAmt+' of '+n0(items.length)+' cost lines still have no amount and count as nothing until you fill them in':'')+'.</p>'
      +bfOwes()+bfProp()
      +'<div class="app-card stf-card"><div class="stf-ttl"><h3>Allocation of funds</h3>'+PDS('sfinb','year')+'</div>'
      +'<div class="stf-spring" aria-hidden="true">'+ring+'</div>'+rows
      +'<p class="stf-note">Since the first payment: '+S6.map(function(s){ return esc(s.name)+' '+bfEur(all*s.pct/100); }).join(' · ')+'.</p>'
      +'<p class="stf-note'+(sum6===100?'':' bad')+'">The rule the board set on 14 December 2026: '+S6.map(function(s){ return s.pct+'% '+esc(s.name); }).join(' · ')+'.'+(sum6===100?' Together they are the whole payment.':' These shares make '+sum6+', not 100 — tell the board.')+'</p></div>'
      +'<div class="app-card stf-card"><div class="stf-ttl"><h3>Cost of running FTM: what the rule allows</h3></div>'
      +'<div class="stf-tiles stf-t3"><div><b>'+bfEur(allow)+'</b><span>Allowed (30%)</span></div><div><b>'+bfEur(spent)+'</b><span>Paid</span></div><div><b>'+(over>0?'+'+bfEur(over):bfEur(-over))+'</b><span>'+(over>0?'Over the rule':'Still free')+'</span></div></div>'
      +'<div class="stf-prog"'+tip(bfEur(spent)+' of the '+bfEur(allow)+' the rule allows')+'><i style="width:'+pc+'%'+(over>0?';background:#E5323E':'')+'"></i></div>'
      +'<p class="stf-note">Costs come from FTM Services, each one counted for the days it ran inside this period.</p></div>'
      +'<div class="app-card stf-card"><div class="stf-ttl"><h3>Money in, month by month</h3></div>'+bars()+'</div>'
      +fold('Payments in this period',P1.length,'<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Date</th><th>Plan</th><th>Paid</th><th>In EUR</th><th>Through</th></tr></thead><tbody>'
        +(P1.length?P1.slice(0,200).map(function(x){ return '<tr><td>'+esc(bfDay(x.at))+'</td><td>'+esc(x.plan||'—')+'</td><td>'+esc(x.currency)+' '+n0(Math.round(x.amount))+'</td><td>'+bfEur(finEur(x.amount,x.currency))+'</td><td>'+esc(x.via)+'</td></tr>'; }).join(''):'<tr><td colspan="5">Nothing in this period.</td></tr>')
        +'</tbody></table></div>'+(P1.length>200?'<p class="stf-note">The 200 most recent are shown.</p>':''),false)
      +bfAsked()+bfOwed()
      +'<div class="stf-fin-bar"><button type="button" class="btn btn-sm btn-outline" id="bfRe">Read the payments again</button><span class="stf-note">Read '+esc(when(REV.at))+'. Everything is in EUR at today’s rate.</span></div>';
    pdWire(p,['sfinb','sfpay','sfowe'],function(){ bfRender(); });
    if(!p._bfOn){ p._bfOn=1; p.addEventListener('click',function(e){
      var pb=e.target.closest&&e.target.closest('[data-pay]');
      if(pb) return bfPaySet(pb);
      var wb=e.target.closest&&e.target.closest('[data-wdp]');
      if(wb) return bfOwedPaid(wb);
      var cb=e.target.closest&&e.target.closest('[data-propset]');
      if(cb) return bfPropSet(cb);
      if(e.target.id==='bfBankSave') return bfBankSave(e.target);
      if(e.target.id==='bfTeam') return go('team');
      if(e.target.id!=='bfRe') return; e.target.disabled=true; e.target.textContent='Reading…'; bfLoad(true); }); } }
  function bfE2(v){ return '\u20AC'+(Math.round((+v||0)*100)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); }
  function bfOwes(){
    if(!POUT||!POUT.ok) return '';
    var head='<div class="stf-ttl"><h3>What FTM has to pay</h3></div>';
    var O=POUT.owes;
    if(!O) return '<div class="app-card stf-card">'+head+'<p class="stf-note bad">FTM could not read what it owes just now. Read the payments again below.</p></div>';
    var G=O.gates||{}, K=O.kinds||[];
    var held=function(k){ return !!(k.gate&&G[k.gate]&&!G[k.gate].open); };
    var row=function(k){
      return '<tr><td><b>'+esc(k.name)+'</b><small>'+esc(k.what)+'</small></td>'
        +'<td><b>'+(k.owed==null?'\u2014':bfE2(k.owed))+'</b>'+(held(k)&&k.owed>0?'<small>held until FTM grows</small>':'')+'</td>'
        +'<td>'+(k.paid==null?'\u2014':bfE2(k.paid))+'</td>'
        +'<td>'+n0(k.people||0)+'</td><td>'+n0(k.waiting||0)+'</td>'
        +'<td>'+esc(k.where||'')+'</td></tr>';
    };
    var ed=K.filter(function(k){ return k.k==='earnday'; })[0]||{};
    var edRows=(O.earn&&O.earn.rows)||[];
    var edTbl='<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Member</th><th>Stars</th><th>Earned</th><th>Paid</th><th>Owed</th></tr></thead><tbody>'
      +(edRows.length?edRows.slice(0,200).map(function(x){
          return '<tr><td><b>'+esc(x.name||x.email)+'</b><small>'+esc(x.email)+(x.status!=='active'?' \u00b7 '+esc(x.status):'')+'</small></td>'
            +'<td>'+n0(x.stars||0)+'</td><td>'+bfE2(x.earned)+'</td><td>'+bfE2(x.paid)+'</td><td><b>'+bfE2(x.owed)+'</b></td></tr>'; }).join('')
        :'<tr><td colspan="5">Nobody has earned on Earn daily yet.</td></tr>')+'</tbody></table></div>';
    var shRows=(O.shares&&O.shares.rows)||[];
    var shTbl='<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Shareholder</th><th>Of every euro in</th><th>Earned</th><th>Paid</th><th>Owed</th></tr></thead><tbody>'
      +(shRows.length?shRows.slice(0,200).map(function(x){
          return '<tr><td><b>'+esc(x.name||x.email)+'</b><small>'+esc(x.email)+'</small></td>'
            +'<td>'+(Math.round((+x.pct||0)*1000)/1000)+'%</td><td>'+bfE2(x.earned)+'</td><td>'+bfE2(x.paid)+'</td><td><b>'+bfE2(x.owed)+'</b></td></tr>'; }).join('')
        :'<tr><td colspan="5">No shareholder has an FTM login on their row yet.</td></tr>')+'</tbody></table></div>';
    var unl=(O.shares&&O.shares.unlinked)||0;
    return '<div class="app-card stf-card">'+head
      +'<div class="stf-tiles stf-t4"><div><b>'+bfE2(O.total||0)+'</b><span>Owed right now</span></div>'
      +'<div><b>'+bfE2(O.payable||0)+'</b><span>Payable today</span></div>'
      +'<div><b>'+bfE2(O.held||0)+'</b><span>Held until FTM grows</span></div>'
      +'<div><b>'+bfE2(O.paid||0)+'</b><span>Paid out in total</span></div></div>'
      +'<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>What FTM owes</th><th>Owed</th><th>Paid</th><th>People</th><th>Waiting</th><th>Settled in</th></tr></thead><tbody>'
      +K.map(row).join('')+'</tbody></table></div>'
      +'<p class="stf-note">Every figure is read from the same record the member\u2019s own page reads, so the two can never disagree. A member asking to be paid is not money on top of this: it is a slice of these kinds they have already asked for \u2014 '
      +bfE2((O.asked&&O.asked.amount)||0)+' in '+n0((O.asked&&O.asked.count)||0)+' request'+(((O.asked&&O.asked.count)||0)===1?'':'s')+' waiting, below.</p>'
      +fold('Earn daily, member by member \u00b7 '+bfE2(ed.owed||0),edRows.length,edTbl
        +'<p class="stf-note">FTM puts up the same amount every day and shares it between every star earned that day'+(ed.pot!=null?' ('+bfE2(ed.pot)+' a day)':'')+'. A week is paid the following Saturday at 18:00.</p>',false)
      +fold('Dividends, shareholder by shareholder \u00b7 '+bfE2((O.shares&&O.shares.owed)||0),shRows.length,shTbl
        +'<p class="stf-note">Each person\u2019s class share of every euro FTM took in, less what FTM already paid them.'
        +(unl?' '+n0(unl)+' shareholder row'+(unl===1?' has':'s have')+' no email yet, so nobody can be paid on '+(unl===1?'it':'them')+' \u2014 add it in Shares.':'')+'</p>',false)
      +bfGate('dividends')+'</div>';
  }
  var PROP=null, PROPMSG=null;
  function propSizes(){ var m={}; ((PROP&&PROP.sizes)||[]).forEach(function(z){ m[z.k]=(+z.size).toLocaleString('en-US'); });
    return new Proxy(m,{get:function(t,k){ if(k in t) return t[k]; return isFinite(+k)?(+k*1000).toLocaleString('en-US'):k; }}); }
  function propLoad(force){ var p=pane('prop'); if(!p) return; if(force) PROPMSG=null;
    if(!PROP) p.innerHTML='<div class="app-card stf-card"><p class="stf-note">Reading every prop order…</p></div>';
    S({op:'prop_list'}).then(function(j){ PROP=j; propMark(j); propRender(); })
      ['catch'](function(e){ p.innerHTML='<div class="app-card stf-card"><p class="stf-note bad">Could not load ('+esc(e.code||e.message)+').</p></div>'; }); }
  function propShow(p){ var f=p.querySelector('.stf-open')||(PROPMSG&&p.querySelector('#propOut')); if(f&&f.scrollIntoView){ try{ f.scrollIntoView({block:'center',behavior:'smooth'}); }catch(e){ f.scrollIntoView(); } var i=f.querySelector&&f.querySelector('input:not([disabled])'); if(i&&window.innerWidth>900) try{ i.focus({preventScroll:true}); }catch(e){} } }
  function propRender(){ var p=pane('prop'); if(!p||!PROP) return;
    var SZ=propSizes(), ST={cons:'Conservative',bal:'Balanced',grow:'Growth'};
    var VIA={stripe:'Card',transfer:'Transfer',usdt:'USDT',btc:'Bitcoin',staff:'Linked by staff'};
    var PD={'await':'Waiting for the transfer',claimed:'Says they paid',confirmed:'Paid',refused:'Refused'};
    var STG={paid:'Paid, not yet bought',buying:'FTM is buying it',live:'Trading'};
    var O=PROP.orders||[], R=PROP.requests||[], N=PROP.needs||{}, can=!!PROP.canLink;
    var C=PROP.crypto||{}, CO=C.orders||[], CU=C.unmatched||[], SW=PROP.sweep||null;
    var cwait=CO.filter(function(x){ return x.status==='open'||x.status==='partial'; }), cgone=CO.filter(function(x){ return cwait.indexOf(x)===-1; });
    var todo=O.filter(function(x){ return (x.paid==='await'||x.paid==='claimed')||(x.paid==='confirmed'&&x.stage!=='live'); });
    var live=O.filter(function(x){ return x.stage==='live'; });
    var rest=O.filter(function(x){ return todo.indexOf(x)===-1&&live.indexOf(x)===-1; });
    var tiles='<div class="stf-tiles stf-t4"><div><b>'+n0(N.toConfirm||0)+'</b><span>payments to confirm</span></div>'
      +'<div><b>'+n0(N.toLink||0)+'</b><span>paid, waiting for the account</span></div>'
      +'<div><b>'+n0(live.length)+'</b><span>accounts trading</span></div>'
      +'<div><b>'+n0(N.asks||0)+'</b><span>members asking to stop or take out</span></div></div>';
    var who=function(x){ return '<b>'+esc(x.email)+'</b>'+(x.payer?'<br><small>'+esc(x.payer)+'</small>':'')+(x.country?'<br><small>'+esc(x.country)+'</small>':''); };
    var what=function(x){ return esc(SZ[x.size]||x.size)+' · '+esc(ST[x.style]||x.style)+'<br><small>'+bfCur(x.fee,x.cur||'EUR')+' by '+esc(VIA[x.via||'stripe']||x.via)+(x.ref?' · '+esc(x.ref):'')+'</small>'; };
    var when=function(x){ return esc(bfDay(x.at))+(x.linkedAt?'<br><small>linked '+esc(bfDay(x.linkedAt))+'</small>':x.stageAt&&x.stage!=='paid'?'<br><small>'+esc(bfDay(x.stageAt))+'</small>':''); };
    var state=function(x){ var wait=x.paid==='await'||x.paid==='claimed';
      if(wait) return '<span class="stf-pill warn">'+esc(PD[x.paid])+'</span>';
      if(x.paid==='refused') return '<span class="stf-pill">Refused</span>';
      return '<span class="stf-pill'+(x.stage==='live'?' ok':' warn')+'">'+esc(STG[x.stage]||x.stage)+'</span>'
        +(x.account?'<br><small>account '+esc(x.account)+(x.engineProp&&x.engineProp!=='ok'?' · engine: '+esc(x.engineProp):'')+'</small>':''); };
    var act=function(x){ if(!can) return '<small>Only finance may act</small>';
      var wait=x.paid==='await'||x.paid==='claimed';
      if(wait) return '<button type="button" class="btn btn-sm btn-gold" data-propset="confirmed" data-propid="'+esc(x.id)+'">Money is in</button> <button type="button" class="btn btn-sm btn-dark" data-propset="refused" data-propid="'+esc(x.id)+'">Refuse</button>';
      if(x.paid==='confirmed'&&x.stage==='paid') return '<button type="button" class="btn btn-sm" data-propstage="buying" data-propid="'+esc(x.id)+'">FTM is buying it</button> <button type="button" class="btn btn-sm btn-gold" data-proplink="'+esc(x.id)+'">Link the account</button>';
      if(x.paid==='confirmed'&&x.stage==='buying') return '<button type="button" class="btn btn-sm btn-gold" data-proplink="'+esc(x.id)+'">Link the account</button>';
      return ''; };
    var CST={open:'Waiting on the chain',partial:'Part of it arrived',expired:'Expired (48 h, nothing arrived)',refused:'Refused'};
    var crow=function(x){ var pr=x.prop||{}, amt=String(x.amount)+' '+esc(x.label||'USDT');
      var w='<td>'+esc(bfDay(x.at))+'</td><td><b>'+esc(x.email)+'</b>'+(x.name?'<br><small>'+esc(x.name)+'</small>':'')+'</td>'
        +'<td>'+esc(SZ[pr.size]||pr.size||'?')+' · '+esc(ST[pr.style]||pr.style||'')+'<br><small>'+bfCur(x.eur,'EUR')+' = '+amt+' expected'+(+x.received>0?' · '+x.received+' '+esc(x.label||'')+' arrived':'')+'</small></td>'
        +'<td><span class="stf-pill'+(x.status==='open'||x.status==='partial'?' warn':'')+'">'+esc(CST[x.status]||x.status)+'</span><br><small>'+esc(x.label||'USDT')+' on '+esc(x.network||'')+'</small></td>'
        +'<td>'+(!can?'<small>Only finance may act</small>':(x.status==='open'||x.status==='partial'||x.status==='expired')
          ?'<button type="button" class="btn btn-sm btn-gold" data-cpaid="'+esc(x.id)+'">Money is in</button> '+(x.status!=='expired'?'<button type="button" class="btn btn-sm btn-dark" data-crefuse="'+esc(x.id)+'">Refuse</button>':''):'')+'</td>';
      return '<tr data-crow="'+esc(x.id)+'"'+(CPAY===x.id?' class="stf-rowon"':'')+'>'+w+'</tr>'; };
    var table=function(list,empty,clist){ clist=clist||[]; return '<div class="app-scroll"><table class="stf-tbl stf-wrap"><thead><tr><th>Taken</th><th>Member</th><th>Account</th><th>State</th><th>Action</th></tr></thead><tbody>'
      +(list.length||clist.length?clist.map(crow).join('')+list.map(function(x){ return '<tr data-proprow="'+esc(x.id)+'"><td>'+when(x)+'</td><td>'+who(x)+'</td><td>'+what(x)+'</td><td>'+state(x)+'</td><td>'+act(x)+'</td></tr>'
        ; }).join(''):'<tr><td colspan="5">'+empty+'</td></tr>')+'</tbody></table></div>'
      +(function(){ var c=CPAY&&clist.filter(function(x){ return x.id===CPAY; })[0], l=PROPLINK&&list.filter(function(x){ return x.id===PROPLINK; })[0];
          return (c?'<div class="stf-open" data-openfor="'+esc(c.id)+'"><p class="stf-note"><b>'+esc(c.email)+'</b> · '+esc(String(c.amount))+' '+esc(c.label||'USDT')+'</p>'+cryptoForm(c)+'</div>':'')
            +(l?'<div class="stf-open" data-openfor="'+esc(l.id)+'"><p class="stf-note"><b>'+esc(l.email)+'</b> · '+esc(SZ[l.size]||l.size||'')+'</p>'+propLinkForm(l)+'</div>':''); })(); };
    var chain=function(){ var L=C.last||null, at=L&&L.at?new Date(L.at):null, t=at&&!isNaN(at)?at.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):'never';
      var bad=(SW&&SW.error)||(C.error)||(L&&(L.log||[]).filter(function(l){ return /chain|no address/.test(l); }).join('; '))||'';
      return '<p class="stf-note'+(bad?' bad':'')+'" id="propChain">Chain check '+esc(t)+(L?' · '+n0(L.open)+' open · '+n0(L.matched)+' matched':'')+(bad?' · '+esc(bad):' · the explorer answered')
        +' <button type="button" class="btn btn-sm" data-cchk>Check the chain now</button></p>'; };
    var cunm=function(){ var opts=cwait.map(function(x){ return '<option value="'+esc(x.id)+'">'+esc(x.email)+' · '+esc(String(x.amount))+' '+esc(x.label||'')+'</option>'; }).join('');
      return '<div class="app-scroll"><table class="stf-tbl stf-wrap"><thead><tr><th>Arrived</th><th>Amount</th><th>Transaction</th><th>Action</th></tr></thead><tbody>'
        +(CU.length?CU.map(function(u){ var lab=(u.coin==='btc'?'BTC':'USDT'); return '<tr data-unm="'+esc(u.tx)+'"><td>'+esc(bfDay(u.at))+'</td><td><b>'+esc(String(u.amount))+' '+lab+'</b></td><td><small>'+esc(String(u.tx).slice(0,14))+'\u2026</small></td>'
            +'<td>'+(can&&cwait.length?'<select data-usel="'+esc(u.tx)+'">'+opts+'</select> <button type="button" class="btn btn-sm btn-gold" data-cattach="'+esc(u.tx)+'">Attach to this order</button>':can?'<small>No order is waiting; the member creates one on their prop page, then attach it here.</small>':'<small>Only finance may act</small>')+'</td></tr>'; }).join('')
          :'<tr><td colspan="4">Every coin that arrived met its order.</td></tr>')+'</tbody></table></div>'; };
    var reqs='<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Asked</th><th>Member</th><th>Wants</th><th>Amount</th><th>State</th></tr></thead><tbody>'
      +(R.length?R.map(function(x){ return '<tr><td>'+esc(bfDay(x.at))+'</td><td>'+esc(x.email)+'</td><td>'+esc(x.kind==='stop'?'Stop the trading':'Take money out')+'</td>'
          +'<td>'+(x.amount==null?'—':bfCur(x.amount,x.cur||'EUR'))+'</td><td>'+esc(x.state==='open'?'Waiting':x.state==='done'?'Done '+bfDay(x.doneAt):'Refused')+'</td></tr>'; }).join('')
        :'<tr><td colspan="5">No member has asked FTM for anything on a prop account.</td></tr>')+'</tbody></table></div>';
    p.innerHTML='<div class="stf-head"><h2>FTM prop</h2><p>A member pays, FTM buys the account at the firm, and here it is linked to that member in FTM MACHINE. From that second every trade and every figure is theirs, read live from the account.</p></div>'
      +'<div class="app-card stf-card">'+tiles+chain()+(PROPMSG?'<p class="stf-note'+(PROPMSG[1]==='bad'?' bad':' ok')+'" id="propOut">'+PROPMSG[0]+'</p>':'')+'</div>'
      +'<div class="app-card stf-card"><div class="stf-ttl"><h3>Needs a person at FTM</h3><span class="stf-fn">'+(todo.length+cwait.length)+'</span></div>'+table(todo,'Nothing is waiting. Every paid account is trading.',cwait)
      +'<p class="stf-note">A crypto order waits here until the chain matches it by itself (every 10 minutes and each time this tab opens). When the coin is in the wallet and the row still says waiting, tap Money is in: paste the transaction id and the chain proves it, or confirm by hand.</p></div>'
      +fold('Crypto received without an order',CU.length,cunm(),!!CU.length)
      +'<div class="app-card stf-card"><div class="stf-ttl"><h3>Link an account to a member</h3></div>'
      +'<p class="stf-note">For an account bought outside an order, or a normal account FTM connects for a member: the engine trades it from the moment it is linked, as that member. Prop tells the engine to trade the prop plan; normal is the member\u2019s own plan.</p>'
      +(can?propLinkForm(null):'<p class="stf-note">Only someone who may change finance can link an account.</p>')+'</div>'
      +'<div class="app-card stf-card"><div class="stf-ttl"><h3>Accounts trading</h3><span class="stf-fn">'+live.length+'</span></div>'+table(live,'No prop account is trading yet.')+'</div>'
      +fold('Every other order',rest.length+cgone.length,table(rest,'None.',cgone),false)
      +fold('What members asked FTM to do',R.length,reqs,!!N.asks)
      +'<p class="stf-note">Where FTM takes a transfer (the euro and naira accounts) is on Finance. A member is emailed when the payment is in and again when the account is linked; both are in the record.</p>';
    propShow(p);
    if(!p._prOn){ p._prOn=1;
      p.addEventListener('click',function(e){
        var lk=e.target.closest&&e.target.closest('[data-proplink]'); if(lk){ PROPLINK=lk.dataset.proplink||null; propRender(); return; }
        var sg=e.target.closest&&e.target.closest('[data-propstage]'); if(sg){ propStage(sg); return; }
        var cb=e.target.closest&&e.target.closest('[data-propset]'); if(cb){ bfPropSet(cb); return; }
        var cp=e.target.closest&&e.target.closest('[data-cpaid]'); if(cp){ CPAY=(CPAY===cp.dataset.cpaid)?null:(cp.dataset.cpaid||null); propRender(); return; }
        var cr=e.target.closest&&e.target.closest('[data-crefuse]'); if(cr){ cryptoRefuse(cr); return; }
        var ca=e.target.closest&&e.target.closest('[data-cattach]'); if(ca){ cryptoAttach(ca); return; }
        var ck=e.target.closest&&e.target.closest('[data-cchk]'); if(ck){ ck.disabled=true; PROPMSG=null; propLoad(true); return; } });
      p.addEventListener('submit',function(e){ var f=e.target.closest&&e.target.closest('form.stf-linkform'); if(f){ e.preventDefault(); propLinkSend(f); return; }
        var c=e.target.closest&&e.target.closest('form.stf-cform'); if(c){ e.preventDefault(); cryptoPaidSend(c); } }); } }
  var PROPLINK=null, CPAY=null;
  function cryptoForm(x){
    return '<form class="stf-cform" data-cid="'+esc(x.id)+'" autocomplete="off"><div class="stf-edl">'
      +'<label><span>Transaction id (optional)</span><input type="text" data-cf="tx" placeholder="paste it from the wallet or the explorer" autocomplete="off"></label>'
      +'<label><span>Note (optional)</span><input type="text" data-cf="note" placeholder="e.g. seen in the wallet, sent on another network" autocomplete="off"></label>'
      +'</div><div class="stf-fin-bar"><button type="submit" class="btn btn-sm btn-gold">Confirm: the money is in</button><button type="button" class="btn btn-sm" data-cpaid="'+esc(x.id)+'">Close</button><span class="stf-out" data-cout></span></div>'
      +'<p class="stf-note">With a transaction id the chain proves the payment. Without one, FTM takes your word that '+esc(String(x.amount))+' '+esc(x.label||'')+' is in the wallet. Either way the order is written as paid, the member is emailed that the account is on the way, and the act is in the record under your name.</p></form>'; }
  function cryptoPaidSend(form){
    var g=function(n){ var e=form.querySelector('[data-cf="'+n+'"]'); return e?e.value.trim():''; }, out=form.querySelector('[data-cout]'), btn=form.querySelector('button[type="submit"]');
    var tx=g('tx').replace(/\s/g,''); if(tx&&!/^(0x)?[0-9a-f]{64}$/i.test(tx)){ out.className='stf-out bad'; out.textContent='A transaction id is 64 characters; paste the whole of it, or leave it empty to confirm by hand.'; return; }
    btn.disabled=true; out.className='stf-out'; out.textContent='Saving\u2026';
    S({op:'crypto_paid',id:form.dataset.cid,tx:tx||undefined,note:g('note')||undefined}).then(function(j){
      CPAY=null; say('\u2713 Saved.'); if(PROP&&PROP.crypto&&PROP.crypto.orders&&!j.partial) PROP.crypto.orders=PROP.crypto.orders.filter(function(o){ return o.id!==form.dataset.cid; });
      PROPMSG=j.partial?['Only part of the amount is in that transaction ('+j.order.received+' '+j.order.label+' of '+j.order.amount+'). The order stays open for the rest; confirm by hand if that is all that will come.','bad']
        :['\u2713 Payment confirmed'+(tx?' on the chain':' by hand')+'. The member has been emailed that the account is on the way; now buy it and link it below.'+(j.grant&&j.grant.error?' (Writing the order said: '+j.grant.error+')':''),'ok'];
      propRender(); propLoad(); })
      ['catch'](function(e){ btn.disabled=false; out.className='stf-out bad';
        out.textContent={TX:'That is not a transaction id (64 characters).',NOT_OURS:'That transaction did not pay FTM\u2019s address.',USED:'That transaction already paid another order.',TOO_OLD:'That transaction is older than the order.',UNCONFIRMED:'The chain has not confirmed that transaction yet; try again in a few minutes.',
          OWNERS_ONLY:'Only someone who may change finance can confirm a payment.',NOT_FOUND:'That order is gone; open the tab again.'}[e.code]||('Could not save ('+(e.code||e.message)+').'); }); }
  function cryptoRefuse(btn){ if(!confirm('Refuse this crypto order? The member is not given an account and can take one again.')) return; btn.disabled=true;
    S({op:'crypto_refuse',id:btn.dataset.crefuse}).then(function(){ say('\u2713 Saved.'); PROP=null; PROPMSG=['Order refused.','ok']; propLoad(); })['catch'](function(e){ btn.disabled=false; say('Could not save ('+(e.code||e.message)+').',true); }); }
  function cryptoAttach(btn){ var p=pane('prop'), sel=p&&p.querySelector('[data-usel="'+btn.dataset.cattach+'"]'); if(!sel||!sel.value) return; btn.disabled=true;
    S({op:'crypto_paid',id:sel.value,tx:btn.dataset.cattach}).then(function(j){ say('\u2713 Saved.'); PROP=null; PROPMSG=j.partial?['Attached, but it covers only part of the order ('+j.order.received+' of '+j.order.amount+' '+j.order.label+').','bad']:['\u2713 Attached. The order is paid and the member has been emailed; now buy the account and link it below.','ok']; propLoad(); })
      ['catch'](function(e){ btn.disabled=false; say('Could not attach ('+(e.code||e.message)+').',true); }); }
  function propLinkForm(x){ var id=x?x.id:'';
    var fld=function(n,lab,v,type,ph){ return '<label><span>'+esc(lab)+'</span><input type="'+(type||'text')+'" data-lf="'+n+'" value="'+esc(v||'')+'"'+(ph?' placeholder="'+esc(ph)+'"':'')+' autocomplete="off"></label>'; };
    var sel=function(n,lab,opts,v){ return '<label><span>'+esc(lab)+'</span><select data-lf="'+n+'">'+opts.map(function(o){ return '<option value="'+o[0]+'"'+(o[0]===v?' selected':'')+'>'+esc(o[1])+'</option>'; }).join('')+'</select></label>'; };
    return '<form class="stf-linkform" data-linkid="'+esc(id)+'" autocomplete="off"><div class="stf-edl">'
      +(x?'<label><span>Member</span><input type="text" value="'+esc(x.email)+'" disabled></label>':fld('email','Member\u2019s email','', 'email','name@example.com'))
      +fld('server','Server at the firm','', 'text','e.g. FirmName-Server02')+fld('login','Login (account number)','', 'text','7772222')
      +fld('password','Investor or trading password','', 'password','')
      +sel('kind','Kind',[['prop','Prop account (prop plan)'],['normal','Normal account (member\u2019s own plan)']],x?'prop':'prop')
      +sel('style','Risk profile',[['cons','Conservative'],['bal','Balanced'],['grow','Growth']],x?x.style:'grow')
      +(x?'':sel('size','Prop size',((PROP&&PROP.sizes)||[]).map(function(z){ return [z.k,propSizes()[z.k]]; }),'100'))
      +'</div><div class="stf-fin-bar"><button type="submit" class="btn btn-sm btn-gold">Link and start trading</button>'
      +(x?'<button type="button" class="btn btn-sm" data-proplink="">Close</button>':'')+'<span class="stf-out" data-lout></span></div>'
      +'<p class="stf-note">The password goes to the engine only; FTM keeps the login number. The member is emailed the moment it is linked.</p></form>'; }
  function propLinkSend(form){
    var g=function(n){ var e=form.querySelector('[data-lf="'+n+'"]'); return e?e.value:''; }, out=form.querySelector('[data-lout]'), btn=form.querySelector('button[type="submit"]');
    var id=form.dataset.linkid||'', body={op:'prop_link',id:id||undefined,email:id?undefined:g('email'),server:g('server').trim(),login:g('login').trim(),password:g('password'),kind:g('kind'),style:g('style'),size:g('size')||undefined};
    if(!/^\d{3,20}$/.test(body.login)){ flash(out,'The login is the account number at the firm: digits only.',true); return; }
    if(body.server.length<3){ flash(out,'Type the server name exactly as the firm gives it.',true); return; }
    if(body.password.length<4){ flash(out,'The password is needed: the engine cannot connect without it.',true); return; }
    if(!id&&!/@/.test(body.email)){ flash(out,'Type the member\u2019s email.',true); return; }
    btn.disabled=true; flash(out,'Linking in the engine\u2026');
    S(body).then(function(j){ PROPLINK=null; PROPMSG=['\u2713 Linked. Account '+esc(j.account&&j.account.number)+' trades for '+esc((j.order&&j.order.email)||body.email)+' as '+esc(j.account&&j.account.kind)+(j.engineProp&&j.engineProp!=='ok'?'. The engine\u2019s prop service answered: '+esc(j.engineProp)+' (the website keeps the prop mark until it is built).':'.')+' Email: '+esc(j.email||'')+'.','ok']; propRender(); propLoad(); })
      ['catch'](function(e){ btn.disabled=false; var M={OWNERS_ONLY:'Only finance may link an account.',LOGIN_NEEDED:'The login is the account number at the firm: digits only.',SERVER_NEEDED:'Type the server name exactly as the firm gives it.',PASSWORD_NEEDED:'The password is needed.',EMAIL_NEEDED:'Type the member\u2019s email.',MEMBER_NOT_FOUND:'No FTM member has that email. They create their FTM account first.',NOT_FOUND:'That order is gone. Reload the page.',ENGINE_REFUSED:'The engine refused the account'+(e.code?': '+esc(e.code):'')+(e.message&&e.message!==e.code?' \u00b7 '+esc(e.message):'')+'. Check the server, login and password with the firm.'};
        flash(out,M[e.code]||('Could not link ('+esc(e.code||e.message)+').'),true); }); }
  function propStage(btn){ btn.disabled=true; S({op:'prop_stage',id:btn.dataset.propid,stage:btn.dataset.propstage}).then(function(){ PROP=null; propLoad(); })['catch'](function(e){ btn.disabled=false; PROPMSG=['Could not save ('+esc(e.code||e.message)+').','bad']; propRender(); }); }
  function bfProp(){
    var O=POUT&&POUT.owes, P=O&&O.prop;
    if(!P) return '';
    var head='<div class="stf-ttl"><h3>FTM prop</h3><button type="button" class="btn btn-sm btn-gold" data-a="tab" data-t="prop">Open FTM prop</button></div>';
    var SZ=propSizes(), ST={cons:'Conservative',bal:'Balanced',grow:'Growth'};
    var VIA={stripe:'Card',transfer:'Transfer',usdt:'USDT',btc:'Bitcoin'};
    var PD={'await':'Waiting for the transfer',claimed:'Says they paid',confirmed:'Confirmed',refused:'Refused'};
    var ords='<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Taken</th><th>Member</th><th>Account</th><th>Profile</th><th>Paid FTM</th><th>How</th><th>Payment</th><th>Stage</th></tr></thead><tbody>'
      +((P.rows||[]).length?P.rows.map(function(x){
          var wait=x.paid==='await'||x.paid==='claimed';
          var how=esc(VIA[x.via||'stripe']||x.via||'Card')
            +(x.via==='transfer'?'<br><small>'+esc(x.country==='NG'?'naira':'euro')+(x.payer?' \u00b7 '+esc(x.payer):'')+'</small>':'')
            +(x.ref?'<br><small>'+esc(x.ref)+'</small>':'');
          var pay=esc(PD[x.paid]||x.paid)
            +((wait&&CAN('finance')&&x.id)?'<br><button type="button" class="btn btn-sm btn-gold" data-propset="confirmed" data-propid="'+esc(x.id)+'">Money is in</button> '
              +'<button type="button" class="btn btn-sm btn-dark" data-propset="refused" data-propid="'+esc(x.id)+'">Refuse</button>':'');
          return '<tr><td>'+esc(bfDay(x.at))+'</td><td>'+esc(x.email)+'</td><td>'+esc(SZ[x.size]||x.size)+'</td><td>'+esc(ST[x.style]||x.style)+'</td>'
            +'<td><b>'+bfCur(x.fee,x.cur||'EUR')+'</b></td><td>'+how+'</td><td>'+pay+'</td><td>'+esc(x.stage)+'</td></tr>'; }).join('')
        :'<tr><td colspan="8">Nobody has taken a prop account yet.</td></tr>')+'</tbody></table></div>';
    var B=P.bank||{}, E=B.eur||{}, N=B.ngn||{};
    var fld=function(id,lab,v){ return '<label><span>'+esc(lab)+'</span><input type="text" id="'+id+'" value="'+esc(v||'')+'"'+(CAN('finance')?'':' disabled')+'></label>'; };
    var bank='<div class="stf-edl">'
      +fld('bkEurBank','Euro: bank',E.bank)+fld('bkEurHolder','Euro: account name',E.holder)
      +fld('bkEurIban','Euro: IBAN',E.iban)+fld('bkEurBic','Euro: BIC',E.bic)
      +fld('bkNgnBank','Naira: bank',N.bank)+fld('bkNgnHolder','Naira: account name',N.holder)
      +fld('bkNgnAcct','Naira: account number',N.account)+fld('bkEurNote','A line for the member (euro)',E.note)
      +fld('bkNgnNote','A line for the member (naira)',N.note)+'</div>'
      +(CAN('finance')?'<div class="stf-fin-bar"><button type="button" class="btn btn-sm btn-gold" id="bfBankSave">Save the accounts</button><span class="stf-out" id="bfBankOut"></span></div>'
        :'<p class="stf-note">Only someone who may change finance can change where money arrives.</p>')
      +'<p class="stf-note">A member sees an account only when it has a name and a number. Until then the page tells them FTM will email the details, and their order is still recorded.</p>';
    var reqs='<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Asked</th><th>Member</th><th>Wants</th><th>Amount</th><th>State</th></tr></thead><tbody>'
      +((P.requests||[]).length?P.requests.map(function(x){
          return '<tr><td>'+esc(bfDay(x.at))+'</td><td>'+esc(x.email)+'</td><td>'+esc(x.kind==='stop'?'Stop the trading':'Take money out')+'</td>'
            +'<td>'+(x.amount==null?'\u2014':bfCur(x.amount,x.cur||'EUR'))+'</td><td>'+esc(x.state==='open'?'Waiting':x.state==='done'?'Done '+bfDay(x.doneAt):'Refused')+'</td></tr>'; }).join('')
        :'<tr><td colspan="5">No member has asked FTM for anything on a prop account.</td></tr>')+'</tbody></table></div>';
    return '<div class="app-card stf-card">'+head
      +'<div class="stf-tiles stf-t4"><div><b>'+n0(P.accounts||0)+'</b><span>'+(P.accounts===1?'account taken':'accounts taken')+'</span></div>'
      +'<div><b>'+bfE2(P.fees||0)+'</b><span>Members paid FTM</span></div>'
      +'<div><b>'+bfE2(P.feesWaiting||0)+'</b><span>Payment still to confirm</span></div>'
      +'<div><b>'+bfE2(P.owed||0)+'</b><span>Asked to take out</span></div></div>'
      +'<p class="stf-note">Members paid FTM is the fee on every confirmed order. '+n0(P.claimed||0)+' order'+((P.claimed||0)===1?' is':'s are')+' waiting for the payment to be confirmed'
      +(P.stops?', and '+n0(P.stops)+' member'+(P.stops===1?' has':'s have')+' asked FTM to stop the trading':'')+'. Profit on a funded account reaches the member through their Portfolio, with every other euro FTM holds for them.</p>'
      +fold('Every prop account \u00b7 '+n0(P.accounts||0),P.accounts||0,ords,false)
      +fold('Where FTM takes a transfer',(E.iban||N.account)?1:0,bank,false)
      +fold('What members asked FTM to do \u00b7 '+n0((P.requests||[]).length),(P.requests||[]).length,reqs,false)
      +'</div>';
  }
  function bfCur(v,c){ return (c==='EUR'?'\u20AC':c==='USD'?'$':c==='GBP'?'\u00A3':c+' ')+(Math.round((+v||0)*100)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); }
  function bfEurAll(o){ var t=0; Object.keys(o||{}).forEach(function(c){ t+=finEur(+o[c]||0,c); }); return t; }
  function bfAsked(){
    var head='<div class="stf-ttl"><h3>Money members asked for</h3>'+PDS('sfpay','all')+'</div>';
    if(!POUT||!POUT.ok) return '<div class="app-card stf-card">'+head+'<p class="stf-note">Only someone who may change finance can see the money members asked for.</p></div>';
    var r=PR('sfpay','all'), all=POUT.rows||[];
    var rows=all.filter(function(x){ return inP(r,Date.parse(x.at)); });
    var open=rows.filter(function(x){ return x.state==='open'; });
    var paid=all.filter(function(x){ return x.state==='paid'&&inP(r,Date.parse(x.doneAt||x.at)); });
    var no=rows.filter(function(x){ return x.state==='refused'; });
    var tot=function(L){ return L.reduce(function(a,x){ return a+(+x.amount||0); },0); };
    var last=all.filter(function(x){ return x.state==='paid'; }).slice().sort(function(x,y){ return String(y.doneAt||y.at||'')<String(x.doneAt||x.at||'')?-1:1; })[0];
    var line=function(x){
      var net=((POUT.networks||{})[x.network]||{}).name||x.network;
      return '<tr><td>'+esc(bfDay(x.at))+'</td><td>'+esc(x.email)+'</td><td><b>'+bfE2(x.amount)+'</b></td><td>'+esc(net)+'</td>'
        +'<td class="stf-wal"><code>'+esc(x.address||'')+'</code></td>'
        +'<td>'+(x.state==='open'
          ?(CAN('finance')?'<button type="button" class="btn btn-sm btn-gold" data-pay="paid" data-id="'+esc(x.id)+'">Mark paid</button> <button type="button" class="btn btn-sm btn-dark" data-pay="refused" data-id="'+esc(x.id)+'">Refuse</button>':'Waiting')
          :esc(x.state==='paid'?'Paid '+bfDay(x.doneAt):'Refused '+bfDay(x.doneAt)))+'</td></tr>';
    };
    var tbl=function(L){ return '<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Asked</th><th>Member</th><th>Amount</th><th>Pay in</th><th>Wallet</th><th></th></tr></thead><tbody>'
      +(L.length?L.map(line).join(''):'<tr><td colspan="6">Nothing in this period.</td></tr>')+'</tbody></table></div>'; };
    return '<div class="app-card stf-card">'+head
      +'<div class="stf-tiles stf-t3"><div><b>'+bfE2(POUT.waitingEur||0)+'</b><span>Waiting to be paid</span></div>'
      +'<div><b>'+bfE2(tot(paid))+'</b><span>Paid out \u00b7 '+esc(PL('sfpay','all'))+'</span></div>'
      +'<div><b>'+(last?esc(bfDay(last.doneAt||last.at)):'\u2014')+'</b><span>Last payment</span></div></div>'
      +(open.length?'<h4 class="stf-sub">Waiting now \u00b7 '+open.length+'</h4>'+tbl(open):'<p class="stf-note">Nobody is waiting for money.</p>')
      +fold('Paid',paid.length,tbl(paid.slice(0,200)),false)
      +(no.length?fold('Refused',no.length,tbl(no.slice(0,200)),false):'')
      +fold('Every request',rows.length,tbl(rows.slice(0,200)),false)
      +'<p class="stf-note">A member asks from their Portfolio. FTM sends the money to that wallet and marks it paid here, and their Portfolio stops holding it. Auto Trading money is never here: it sits at the broker.</p>'
      +'<div class="stf-out'+(PAYMSG?' '+PAYMSG[1]:'')+'" id="bfPayOut">'+(PAYMSG?esc(PAYMSG[0]):'')+'</div></div>';
  }
  function bfOwed(){
    if(!POUT||!POUT.ok) return '';
    var L=POUT.staff||[], head='<div class="stf-ttl"><h3>Pay FTM owes its people</h3>'+PDS('sfowe','all')+'<button type="button" class="btn btn-sm btn-outline" id="bfTeam">Open Team</button></div>';
    if(!L.length) return '<div class="app-card stf-card">'+head+'<p class="stf-note">FTM pays nobody a salary yet. Set one on a person\u2019s row in Team and it appears here.</p></div>';
    var r=PR('sfowe','all'), owed=bfEurAll(POUT.staffOwed);
    var mo=L.reduce(function(a,m){ var v=+m.salary.amount||0, c=m.salary.cycle;
      return a+finEur(c==='year'?v/12:c==='week'?v*52/12:c==='day'?v*365/12:c==='once'?0:v,m.salary.cur||'EUR'); },0);
    var hist=[]; L.forEach(function(m){ (m.paid||[]).forEach(function(x){ hist.push({who:m.name||m.email,x:x}); }); });
    hist=hist.filter(function(h){ return inP(r,Date.parse((h.x.date||'')+'T12:00:00Z')); })
      .sort(function(p,q){ return String(q.x.date||'')<String(p.x.date||'')?-1:1; });
    var sent=hist.reduce(function(a,h){ return a+finEur(+h.x.amount||0,h.x.cur||'EUR'); },0);
    var row=function(m){ var pd=m.last;
      return '<tr><td><b>'+esc(m.name||m.email)+'</b><small>'+esc(m.email)+(m.job&&m.job.title?' \u00b7 '+esc(m.job.title):'')+'</small></td>'
        +'<td>'+esc(m.salary.amount+' '+m.salary.cur+' a '+m.salary.cycle)+'</td>'
        +'<td>'+esc(m.since||'\u2014')+'</td><td>'+bfCur(m.due,m.cur)+'</td>'
        +'<td>'+bfCur(m.paidTotal,m.cur)+(pd?'<small>last '+esc(pd.date||'')+'</small>':'')+'</td>'
        +'<td><b>'+bfCur(m.owed,m.cur)+'</b></td>'
        +'<td>'+(m.owed>0&&CAN('finance')?'<button type="button" class="btn btn-sm btn-gold" data-wdp="'+esc(m.email)+'" data-amt="'+esc(String(m.owed))+'" data-cur="'+esc(m.cur)+'">Mark '+bfCur(m.owed,m.cur)+' paid</button>':(m.owed>0?'Waiting':'Up to date'))+'</td></tr>'; };
    return '<div class="app-card stf-card">'+head
      +'<div class="stf-tiles stf-t4"><div><b>'+bfE2(owed)+'</b><span>Owed right now</span></div>'
      +'<div><b>'+bfE2(mo)+'</b><span>Salaries per month</span></div>'
      +'<div><b>'+bfE2(sent)+'</b><span>Paid \u00b7 '+esc(PL('sfowe','all'))+'</span></div>'
      +'<div><b>'+L.length+'</b><span>'+(L.length===1?'person FTM pays':'people FTM pays')+'</span></div></div>'
      +'<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Member</th><th>FTM pays</th><th>Since</th><th>Earned</th><th>Paid</th><th>Owed</th><th></th></tr></thead><tbody>'
      +L.map(row).join('')+'</tbody></table></div>'
      +fold('Every payment FTM has made',hist.length,'<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Date</th><th>Member</th><th>Amount</th><th>Note</th></tr></thead><tbody>'
        +(hist.length?hist.slice(0,200).map(function(h){ return '<tr><td>'+esc(h.x.date||'')+'</td><td>'+esc(h.who)+'</td><td><b>'+bfCur(h.x.amount,h.x.cur||'EUR')+'</b></td><td>'+esc(h.x.note||'')+'</td></tr>'; }).join(''):'<tr><td colspan="4">Nothing in this period.</td></tr>')
        +'</tbody></table></div>',false)
      +bfGate('salaries')
      +'<p class="stf-note">Earned counts every whole pay period since the work started, the first one included. Marking it paid records the payment on that person\u2019s row in Team, and their Portfolio stops showing it as money FTM holds for them.</p></div>'; }
  function bfGate(k){
    var g=(POUT&&POUT.gates)?POUT.gates[k]:null; if(!g) return '';
    var w=k==='salaries'?'FTM staff pay starts when FTM revenue reaches ':'Dividends start when FTM income reaches ';
    return '<p class="stf-gate fz-skip'+(g.open?' is-open':'')+'"><b>'+esc(w+bfCur(g.need,g.cur))+'</b>'
      +(g.have==null?'<span>FTM cannot read its payments right now.</span>'
        :'<span>'+esc(bfCur(g.have,g.cur)+' of '+bfCur(g.need,g.cur)+(g.open?' \u00b7 open':' \u00b7 '+g.pct+'%'))+'</span>')
      +'<i class="stf-gbar"><i style="width:'+Math.max(2,Math.min(100,+g.pct||0))+'%"></i></i>'
      +'<small>Everything a member earns for themselves \u2014 Sub-Earn, affiliates, FTM prop \u2014 is never held back by this.</small></p>'; }
  function bfOwedPaid(btn){
    var out=document.getElementById('bfPayOut'), who=btn.dataset.wdp, amt=btn.dataset.amt, cur=btn.dataset.cur;
    if(!window.confirm('Record '+bfCur(amt,cur)+' paid to '+who+'? Their Portfolio stops showing it as money FTM holds for them.')) return;
    btn.disabled=true; if(out){ out.className='stf-out'; out.textContent='Saving\u2026'; }
    S({op:'team_paid',email:who,amount:amt,cur:cur,date:new Date().toISOString().slice(0,10),note:'Paid from Finance'})
      .then(function(j){ PAYMSG=['\u2713 '+(j.message||'Saved.'),'ok']; say('\u2713 '+(j.message||'Saved.')); POUT=null; bfLoad(); })
      ['catch'](function(e){ btn.disabled=false; PAYMSG=null; flash(out,'Could not save ('+esc(e.code||e.message)+').',true); }); }
  function bfPropSet(btn){
    var st=btn.dataset.propset;
    if(st==='refused'&&!confirm('Refuse this payment? The member is not given an account and can take one again.')) return;
    btn.disabled=true;
    S({op:'prop_paid',id:btn.dataset.propid,paid:st}).then(function(){ say('\u2713 Saved.'); POUT=null; PROP=null; if(tab==='prop'){ PROPMSG=[st==='confirmed'?'\u2713 Payment confirmed. The member has been emailed; now buy the account and link it.':'\u2713 Refused.',st==='confirmed'?'ok':'bad']; propLoad(); } else bfLoad(); })
      ['catch'](function(e){ btn.disabled=false; say('Could not save ('+(e.code||e.message)+').',true); });
  }
  function bfBankSave(btn){
    var g=function(id){ var n=document.getElementById(id); return n?n.value:''; };
    var out=document.getElementById('bfBankOut');
    if(btn) btn.disabled=true; if(out){ out.className='stf-out'; out.textContent='Saving\u2026'; }
    S({op:'prop_bank',bank:{eur:{bank:g('bkEurBank'),holder:g('bkEurHolder'),iban:g('bkEurIban'),bic:g('bkEurBic'),note:g('bkEurNote')},
      ngn:{bank:g('bkNgnBank'),holder:g('bkNgnHolder'),account:g('bkNgnAcct'),note:g('bkNgnNote')}}})
      .then(function(){ say('\u2713 Saved.'); POUT=null; bfLoad(); })
      ['catch'](function(e){ if(btn) btn.disabled=false; if(out){ out.className='stf-out bad'; out.textContent='Could not save ('+(e.code||e.message)+').'; } say('Could not save ('+(e.code||e.message)+').',true); });
  }
  function bfPaySet(btn){
    var out=document.getElementById('bfPayOut'), st=btn.dataset.pay;
    if(st==='refused'&&!confirm('Refuse this request? The member keeps the money with FTM and can ask again.')) return;
    btn.disabled=true; if(out){ out.className='stf-out'; out.textContent='Saving…'; }
    S({op:'payout_state',id:btn.dataset.id,state:st}).then(function(j){
      PAYMSG=['\u2713 '+(j.message||'Saved.'),'ok']; say('\u2713 '+(j.message||'Saved.')); POUT=null; bfLoad();
    })['catch'](function(e){ btn.disabled=false; PAYMSG=null; if(out){ out.className='stf-out bad'; out.textContent='Could not save ('+(e.code||e.message)+').'; } say('Could not save ('+(e.code||e.message)+').',true); });
  }
  function svcLoad(){ var p=pane('services'); if(!FIN) p.innerHTML='<div class="app-card stf-card"><p class="stf-note">Loading FTM finance…</p></div>';
    var fx=FX?Promise.resolve(FX):fetch('/api/v1/fx').then(function(r){ return r.json(); }).catch(function(){ return null; });
    Promise.all([S({op:'fin_get'}),fx]).then(function(r){ FIN=r[0]; FX=r[1]; finRender(); }).catch(function(e){ p.innerHTML='<div class="app-card stf-card"><p class="stf-note bad">Could not load ('+esc(e.code||e.message)+').</p></div>'; }); }
  var SH=null, SHO={};
  var SHF={
    holders:[['name','Name','text'],['group','Group','sel',[['principal','Principal'],['public','Public'],['early','Founding member']]],['share','Share (%)','num'],['lost','What they lost (founding members)','num'],['lostCur','Lost in','sel',[['EUR','EUR'],['USD','USD'],['GBP','GBP'],['NGN','NGN']]],['since','Since (month)','month'],['serial','S/N','text'],['email','Email','email'],['birthday','Birthday','date'],['role','Role','text'],['unit','Family or group (e.g. The Ubakas)','text'],['note','Note','text']],
    investments:[['holder','Shareholder','holder'],['date','Month','month'],['amount','Amount','num'],['cur','Currency','sel',[['EUR','EUR'],['USD','USD'],['GBP','GBP'],['NGN','NGN']]],['note','Note','text']],
    payouts:[['holder','Shareholder','holder'],['date','Month','month'],['amount','Amount','num'],['cur','Currency','sel',[['EUR','EUR'],['USD','USD'],['GBP','GBP'],['NGN','NGN']]],['kind','Kind','sel',[['dividend','Dividend'],['birthday bonus','Birthday bonus'],['payout','Payout']]],['note','Note','text']],
    prices:[['year','Year','text'],['price','Price of 1%','num'],['cur','Currency','sel',[['EUR','EUR'],['USD','USD']]],['note','Note','text']],
    rules:[['text','Rule','text']],
    events:[['title','Event','text'],['date','Date (or empty)','date'],['rule','Repeats','sel',[['','No'],['last-saturday-december','Last Saturday of December']]],['status','Status','sel',[['planned','Planned'],['decided','Decided'],['not yet decided','Not yet decided'],['done','Done']]],['note','Note','text']]
  };
  function shLoad(){ var p=pane('shareholders'); if(!SH) p.innerHTML='<div class="app-card stf-card"><p class="stf-note">Loading FTM shares…</p></div>';
    var fx=FX?Promise.resolve(FX):fetch('/api/v1/fx').then(function(r){ return r.json(); }).catch(function(){ return null; }); Promise.all([S({op:'board_get'}),fx]).then(function(r){ SH=r[0]; FX=r[1]||FX; shRender(); }).catch(function(e){ p.innerHTML='<div class="app-card stf-card"><p class="stf-note bad">Could not load ('+esc(e.code||e.message)+').</p></div>'; }); }
  function shSym(c){ return c==='USD'?'$':c==='GBP'?'£':c==='NGN'?'₦':'€'; }
  function shMoney(v,c){ return v==null?'—':shSym(c)+(+v).toLocaleString('en-US',{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2}); }
  function shWho(h,inv){ var y=String(h.since||'').slice(0,4), m=inv&&inv.length?shSum(inv):'';
    if(y&&m&&m!=='—') return esc(y)+', '+m;
    if(y) return esc(y);
    if(m&&m!=='—') return m;
    return esc(h.group==='public'?'Public shareholder':h.group==='early'?'Founding member':'Principal shareholder'); }
  function shSum(L,c){ var t={}; L.forEach(function(x){ if(x.amount!=null){ t[x.cur]=(t[x.cur]||0)+(+x.amount); } }); var k=Object.keys(t); if(!k.length) return '—'; var parts=k.map(function(c2){ return shMoney(Math.round(t[c2]*100)/100,c2); });
    if(k.length===1) return parts[0]; var eur=0, okk=true; k.forEach(function(c2){ var e=c2==='EUR'?t[c2]:toEUR(t[c2],c2); if(e==null) okk=false; else eur+=e; });
    return okk?'<span title="'+esc(parts.join(' + ')+' at today\'s rate')+'">'+shMoney(Math.round(eur),'EUR')+'</span>':parts.join(' + '); }
  function shDay(d){ if(!d) return '—'; var m=d.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/), b=d.match(/^--(\d{2})-(\d{2})$/); try{ if(m) return new Date(+m[1],+m[2]-1,+(m[3]||1)).toLocaleDateString([], m[3]?{day:'numeric',month:'short',year:'numeric'}:{month:'short',year:'numeric'}); if(b) return new Date(2000,+b[1]-1,+b[2]).toLocaleDateString([], {day:'numeric',month:'long'}); }catch(e){} return d; }
  function shLastSat(y){ var d=new Date(y,11,31); while(d.getDay()!==6) d.setDate(d.getDate()-1); return d; }
  function shInEUR(){ var m=SH&&SH.money; if(!m||!m.byCur) return null; var t=0, ok=true; Object.keys(m.byCur).forEach(function(c){ var e=c==='EUR'?m.byCur[c]:toEUR(m.byCur[c],c); if(e==null) ok=false; else t+=+e; }); return ok?t:null; }
  function shPart(h){ var inn=shInEUR(); if(inn==null||!h.pot) return null; return Math.round(inn*(+h.pot.groupPct||0)/100*(+h.pot.slicePct||0)/100*100)/100; }
  function shRoles(h){ var R=h.roles||[]; return R.length?'<span class="sh2-roles">'+R.map(function(r){ return '<span class="sh2-role">'+esc(r)+'</span>'; }).join('')+'</span>':''; }
  function shPotRow(h,po){ if(!h.pot) return '';
    var part=shPart(h), paid=0, ok=true; (po||[]).forEach(function(x){ var e=x.cur==='EUR'?+x.amount:toEUR(+x.amount,x.cur); if(e==null) ok=false; else paid+=e; });
    var left=part==null||!ok?null:Math.round((part-paid)*100)/100;
    return '<dt>Their part of the money</dt><dd>'+(part==null?'<span class="stf-note">FTM cannot read the payments right now, so this cannot be counted.</span>'
      :'<b>'+shMoney(part,'EUR')+'</b> of everything FTM has taken in<small class="sh2-pot">'+esc(h.pot.groupName)+' are given '+h.pot.groupPct+'% of every euro; '+h.pot.slicePct+'% of that is theirs'+(ok?' · paid so far '+shMoney(Math.round(paid*100)/100,'EUR')+' · '+(left>0?'still theirs '+shMoney(left,'EUR'):left<0?'paid ahead '+shMoney(-left,'EUR'):'nothing left to pay'):'')+'</small>')+'</dd>';
  }
  function shName(id){ var h=(SH.holders||[]).filter(function(x){ return x.id===id; })[0]; return h?h.name:'—'; }
  function shForm(col,x,i){ var v=function(k){ return x[k]==null?'':esc(x[k]); }, ed=CAN('shares');
    return '<div class="stf-sh-f" data-col="'+col+'" data-i="'+(i==null?'':i)+'">'+SHF[col].map(function(f){ var k=f[0], t=f[2], inp;
      if(t==='sel') inp='<select data-k="'+k+'">'+f[3].map(function(o){ return '<option value="'+o[0]+'"'+(String(x[k]==null?'':x[k])===o[0]?' selected':'')+'>'+o[1]+'</option>'; }).join('')+'</select>';
      else if(t==='holder') inp='<select data-k="'+k+'">'+(SH.holders||[]).map(function(h){ return '<option value="'+h.id+'"'+(x[k]===h.id?' selected':'')+'>'+esc(h.name)+'</option>'; }).join('')+'</select>';
      else inp='<input data-k="'+k+'" type="'+(t==='num'?'number':t==='date'?'date':t==='month'?'month':t==='email'?'email':'text')+'"'+(t==='num'?' step="0.01" inputmode="decimal"':'')+' value="'+(t==='month'?esc(String(x[k]==null?'':x[k]).slice(0,7)):t==='date'&&!/^\d{4}-\d{2}-\d{2}$/.test(x[k]||'')?(/^\d{4}-\d{2}$/.test(x[k]||'')?esc(x[k])+'-01':''):v(k))+'" maxlength="300">';
      return '<label'+(k==='note'||k==='text'?' class="w"':'')+'>'+f[1]+inp+'</label>'; }).join('')
      +'<p class="stf-note bad stf-sh-e" data-err hidden></p>'+(ed?'<div class="stf-sh-b"><button type="button" class="btn btn-sm btn-gold" data-sh="save">Save</button>'+(i!=null?'<button type="button" class="btn btn-sm btn-outline" data-sh="del">Remove</button>':'<button type="button" class="btn btn-sm btn-outline" data-sh="cancel">Cancel</button>')+'</div>':'')+'</div>'; }
  function shBad(f,msg,k){ var e=f.querySelector('[data-err]'); if(e){ e.textContent=msg||''; e.hidden=!msg; } if(msg&&k){ var q=f.querySelector('[data-k="'+k+'"]'); if(q){ try{ q.focus(); }catch(err){} } } }
  function shCheck(col,x){ var yr=new Date().getFullYear(), m=String(x.date||'').slice(0,7), a=x.amount===''?null:+x.amount;
    if(col==='holders'&&!x.name) return ['Give the shareholder a name.','name'];
    if(col==='investments'||col==='payouts'){
      if(!x.holder) return ['Choose the shareholder.','holder'];
      if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) return ['Choose the month, for example 03/2025.','date'];
      if(+m.slice(0,4)<2000||+m.slice(0,4)>yr+1) return ['The year must be between 2000 and '+(yr+1)+'.','date'];
      if(a==null||!isFinite(a)||a<=0) return ['Write the amount, for example 850.','amount'];
      x.date=m; }
    if(col==='prices'){
      if(!/^\d{4}$/.test(String(x.year||''))||+x.year<2000||+x.year>yr+5) return ['Write the year as four digits, for example 2025.','year'];
      if(x.price===''||!isFinite(+x.price)||+x.price<=0) return ['Write the price of 1%.','price']; }
    if(col==='events'&&!x.title) return ['Give the event a name.','title'];
    if(col==='rules'&&!x.text) return ['Write the rule.','text'];
    return null; }
  function shMail(h){ if(!h.email) return '— <small class="stf-tag bad">no email on this row yet</small>';
    return esc(h.email)+' <small class="stf-tag'+(h.has_login?' ok':' bad')+'">'+(h.has_login?'client area linked':'no FTM login with this email yet')+'</small>'; }
  function shAdd(col,label){ return CAN('shares')?'<button type="button" class="btn btn-sm btn-gold stf-sh-add" data-shadd="'+col+'">+ '+label+'</button><div class="stf-sh-new" data-new="'+col+'"></div>':''; }
  function shRender(){ var p=pane('shareholders'), D=SH, H=D.holders||[], I=D.investments||[], PO=D.payouts||[], PR=(D.prices||[]).slice().sort(function(a,b){ return a.year<b.year?-1:1; });
    var pri=H.filter(function(h){ return h.group!=='public'&&h.group!=='early'; }), pub=H.filter(function(h){ return h.group==='public'; }), ear=H.filter(function(h){ return h.group==='early'; });
    var DEP=(SH.departments&&SH.departments.length)?SH.departments:null;
    var dep=function(g,n){ var d=(DEP||[]).filter(function(x){ return x.group===g; })[0]; return d||{group:g,name:n,people:0,pct:0,incomePct:0,withEmail:0,linked:0}; };
    var dPri=dep('principal','Principal shareholders'), dPub=dep('public','Public shareholders'), dEar=dep('early','Founding members');
    if(!DEP){ dPri.people=pri.length; dPub.people=pub.length; dEar.people=ear.length; }
    var DEPS=[dPri,dPub,dEar], allH=(SH.shareholders!=null?SH.shareholders:DEPS.reduce(function(a,d){ return a+d.people; },0));
    var toLink=DEPS.reduce(function(a,d){ return a+Math.max(0,d.people-d.linked); },0);
    var sum=function(L){ return Math.round(L.reduce(function(a,h){ return a+(+h.share||0); },0)*100)/100; };
    var SRT=SHO.sort||'share', top=Math.max.apply(null,H.map(function(h){ return +h.share||0; }).concat([1]));
    var srt=function(L){ return L.slice().sort(function(a,b){ if(SRT==='date'){ var x=a.since||'9999', y=b.since||'9999'; return x<y?-1:x>y?1:0; } if(SRT==='name') return String(a.name).localeCompare(String(b.name)); return (+b.share||0)-(+a.share||0); }); };
    var units=[], seenU={}; pri.forEach(function(h){ if(h.unit){ if(!seenU[h.unit]){ seenU[h.unit]={unit:h.unit,members:[]}; units.push(seenU[h.unit]); } seenU[h.unit].members.push(h); } else units.push({one:h}); });
    units.forEach(function(u){ if(u.members){ u.share=Math.round(u.members.reduce(function(a,h){ return a+(+h.share||0); },0)*100)/100; u.since=u.members.map(function(h){ return h.since||'9999'; }).sort()[0]; u.name=u.unit; } else { u.share=+u.one.share||0; u.since=u.one.since||'9999'; u.name=u.one.name; } });
    units.sort(function(a,b){ if(SRT==='date') return a.since<b.since?-1:a.since>b.since?1:0; if(SRT==='name') return String(a.name).localeCompare(String(b.name)); return b.share-a.share; });
    pub=srt(pub); top=Math.max.apply(null,units.map(function(u){ return u.share; }).concat(pub.map(function(h){ return +h.share||0; })).concat([1]));
    var price=PR[PR.length-1], yr=new Date().getFullYear(), ev=(D.events||[]);
    var hrow=function(h){ var i=H.indexOf(h), inv=I.filter(function(x){ return x.holder===h.id; }), po=PO.filter(function(x){ return x.holder===h.id; });
      return '<details class="stf-shr2"><summary><span class="sh2-av">'+esc((h.name||'?').trim().charAt(0).toUpperCase())+'</span><span class="sh2-n"><b>'+esc(h.name)+'</b><small>'+shWho(h,inv)+'</small>'+shRoles(h)+'<i class="sh2-bar"><i style="width:'+Math.min(100,(+h.share||0)/(top||1)*100)+'%"></i></i></span><span class="sh2-p">'+(h.share!=null?h.share+'<small>%</small>':'—')+'</span><i class="stf-fc" aria-hidden="true"></i></summary>'
        +'<div class="stf-fin-ed"><dl class="stf-svc-d"><dt>Email</dt><dd>'+shMail(h)+'</dd><dt>Birthday</dt><dd>'+esc(shDay(h.birthday))+'</dd><dt>Invested</dt><dd>'+(inv.length?inv.map(function(x){ return esc(shDay(x.date))+': '+shMoney(x.amount,x.cur); }).join('<br>'):'—')+'</dd><dt>Paid out</dt><dd>'+(po.length?po.map(function(x){ return esc(shDay(x.date))+': '+shMoney(x.amount,x.cur)+' ('+esc(x.kind)+')'; }).join('<br>'):'—')+'</dd><dt>Does for FTM</dt><dd>'+((h.roles||[]).length?esc((h.roles||[]).join(' · ')):'—')+'</dd>'+shPotRow(h,po)+(h.note?'<dt>Note</dt><dd>'+esc(h.note)+'</dd>':'')+'</dl>'+(CAN('shares')?shForm('holders',h,i):'')+'</div></details>'; };
    var list=function(col,L,line){ return L.map(function(x){ var i=(D[col]||[]).indexOf(x); return '<details class="stf-afr stf-shr"><summary><span class="stf-afn">'+line(x)+'</span><i class="stf-fc" aria-hidden="true"></i></summary><div class="stf-fin-ed">'+shForm(col,x,i)+'</div></details>'; }).join('')||'<p class="stf-note">Nothing yet.</p>'; };
    var years={}; I.forEach(function(x){ var y=(x.date||'').slice(0,4); if(y){ (years[y]=years[y]||[]).push(x); } });
    var invYears=Object.keys(years).sort().reverse().map(function(y){ var L=years[y], ids=[]; L.forEach(function(x){ if(ids.indexOf(x.holder)===-1) ids.push(x.holder); });
      var rows=['01','02','03','04','05','06','07','08','09','10','11','12'].map(function(m){ var M=L.filter(function(x){ return (x.date||'').slice(5,7)===m; }); if(!M.length) return ''; return '<tr><td>'+new Date(2000,+m-1,1).toLocaleDateString([], {month:'short'})+'</td>'+ids.map(function(h){ return '<td>'+shSum(M.filter(function(x){ return x.holder===h; }))+'</td>'; }).join('')+'<td><b>'+shSum(M)+'</b></td></tr>'; }).join('');
      return fold('Investments '+y+' · '+shSum(L),L.length,'<div class="app-scroll"><table class="stf-tbl stf-shtbl"><thead><tr><th>Month</th>'+ids.map(function(h){ return '<th>'+esc(shName(h))+'</th>'; }).join('')+'<th>Total</th></tr></thead><tbody>'+rows+'<tr class="tot"><td>Total</td>'+ids.map(function(h){ return '<td>'+shSum(L.filter(function(x){ return x.holder===h; }))+'</td>'; }).join('')+'<td><b>'+shSum(L)+'</b></td></tr></tbody></table></div>',false); }).join('');
    var noDate=I.filter(function(x){ return !/^\d{4}-\d{2}/.test(String(x.date||'')); });
    if(noDate.length) invYears+=fold('Investments without a month · '+shSum(noDate),noDate.length,'<p class="stf-note">Open each one below and give it a month, so it joins its year.</p>'+noDate.map(function(x){ return '<div class="stf-shpl"><b>'+esc(shName(x.holder))+'</b><em>'+shMoney(x.amount,x.cur)+'</em></div>'; }).join(''),false);
    var nextMeet=ev.filter(function(e){ return e.rule==='last-saturday-december'; })[0];
    var shP=sum(pri), shPu=sum(pub), shFree=Math.round(Math.max(0,100-shP-shPu)*100)/100;
    var shSeg=function(c,v){ return v<=0?'':'<i class="'+c+'" style="width:'+v+'%" title="'+v+'%">'+(v>=12?'<em>'+v+'%</em>':'')+'</i>'; };
    var firstYr=H.map(function(h){ return String(h.since||'').slice(0,4); }).filter(Boolean).sort()[0]||'';
    p.innerHTML='<div class="shb"><div class="shb-head"><div><span>Follow The Market Ltd.</span><b>Who owns FTM</b></div>'
      +'<div class="shb-pr"><span>1% of FTM</span><b>'+(price?shSym(price.cur)+(+price.price).toLocaleString('en-US'):'—')+'</b><small>'+(price?'price set for '+esc(price.year):'add a price below')+'</small></div></div>'
      +'<div class="shb-bar">'+shSeg('s1',shP)+shSeg('s2',shPu)+shSeg('s3',shFree)+'</div>'
      +'<ul class="shb-leg"><li class="s1">Principal <b>'+shP+'%</b><small>'+pri.length+(pri.length===1?' person':' people')+'</small></li>'
      +'<li class="s2">Public <b>'+shPu+'%</b><small>'+pub.length+(pub.length===1?' share sold':' shares sold')+'</small></li>'
      +'<li class="s3">Not sold <b>'+shFree+'%</b><small>still FTM\'s</small></li></ul>'
      +(DEP?'<div class="shb-alloc"><span>Of every euro of income profit</span><ul>'+DEPS.map(function(d){ return '<li><b>'+d.incomePct+'%</b><em>'+esc(d.name)+'</em><small>'+d.people+' '+(d.people===1?'person':'people')+'</small></li>'; }).join('')+'</ul><p>Three departments, counted from this list and never typed. The principal shareholders are given 10% of every euro of income profit. The public share is 5%, and the founding members are paid out of that same 5%: they hold a tenth of it, because a founding member holds the same class of share as a public shareholder.</p>'+(toLink>0?'<p class="shb-link">'+toLink+' of the '+allH+' shareholders '+(toLink===1?'has no FTM login on their row yet':'have no FTM login on their row yet')+'. Open their row below and put the email they use for FTM on it: their own shares page follows at once.</p>':'<p class="shb-link ok">Every shareholder is linked to their FTM login, so every one of them can see their own shares page.</p>')+'</div>':'')
      +'<div class="shb-fig"><div><span>Invested</span><b>'+shSum(I)+'</b><small>'+(firstYr?'since '+esc(firstYr):'by the shareholders')+'</small></div>'
      +'<div><span>Paid out</span><b>'+shSum(PO)+'</b><small>dividends and payouts</small></div>'
      +'<div><span>Shareholders</span><b>'+allH+'</b><small>'+dPri.people+' principal · '+dPub.people+' public · '+dEar.people+' founding&nbsp;members</small></div>'
      +'<div><span>FTM at that price</span><b>'+(price?shSym(price.cur)+Math.round(+price.price*100).toLocaleString('en-US'):'—')+'</b><small>100% of the company</small></div></div></div>'
      +(function(){ var f=F(), r=f.pdRange&&f.pdGet?f.pdRange(f.pdGet('sshare')):null, dIn=function(d){ return !!d&&inP(r,Date.parse(String(d).length===7?d+'-01':d)); }, Ii=I.filter(function(x){ return dIn(x.date); }), Po=PO.filter(function(x){ return dIn(x.date); }), Nh=H.filter(function(h){ return dIn(h.since); });
        var byD=function(a,b){ return (b.date||'')<(a.date||'')?-1:1; }, line=function(x,k){ return '<div class="stf-shpl"><span>'+esc(shDay(x.date))+'</span><b>'+esc(shName(x.holder))+'</b><em>'+shMoney(x.amount,x.cur)+(k?' · '+esc(x.kind):'')+'</em>'+(x.note?'<small>'+esc(x.note)+'</small>':'')+'</div>'; };
        var det={inv:Ii.slice().sort(byD).map(function(x){ return line(x); }).join('')||'<p class="stf-note">No investment in this period.</p>', po:Po.slice().sort(byD).map(function(x){ return line(x,1); }).join('')||'<p class="stf-note">No payout in this period.</p>', nh:Nh.map(function(h){ return '<div class="stf-shpl"><span>'+esc(shDay(h.since))+'</span><b>'+esc(h.name)+'</b><em>'+(h.share!=null?h.share+'%':'—')+' · '+(h.group==='public'?'public':h.group==='early'?'founding member':'principal')+'</em></div>'; }).join('')||'<p class="stf-note">No new shareholder in this period.</p>'};
        var tile=function(k,big,lab){ return '<button type="button" class="stf-tile-b" data-shp="'+k+'" aria-expanded="false"><b>'+big+'</b><span>'+lab+'</span></button>'; };
        return '<div class="app-card stf-card"><div class="stf-ttl"><h3>In this period</h3>'+PDS('sshare')+'</div><div class="stf-tiles stf-t3">'+tile('inv',shSum(Ii),'Invested · '+Ii.length+' payment'+(Ii.length===1?'':'s'))+tile('po',shSum(Po),'Paid out · '+Po.length+' payment'+(Po.length===1?'':'s'))+tile('nh',n0(Nh.length),'New shareholder'+(Nh.length===1?'':'s'))+'</div><p class="stf-note">Money in = investments received in the period. Paid out = dividends, bonuses and payouts sent to shareholders. Tap a tile for the list.</p>'
          +'<div class="stf-shpd" id="shPd" hidden>'+Object.keys(det).map(function(k){ return '<div data-shpd="'+k+'" hidden>'+det[k]+'</div>'; }).join('')+'</div></div>'; })()
      +fold('About this list · load a file',null,'<p class="stf-note">Follow The Market Ltd. shareholders. Only owners (or someone they give the right) see and change this. Tap a person for their investments, payouts, email and birthday.'+(SH.updated?' Last changed '+esc(when(SH.updated))+(SH.by?' by '+esc(SH.by):'')+'.':'')+'</p>'
        +'<p class="stf-note"><b>Shareholder page in the client area:</b> put the person\'s FTM login email on their row (Email field). From then on their client area shows their own shares, payments, dividends and dates under FTM shares instead of the buy pop-up. A public share bought through Stripe (5,000€) is added here by itself.</p>'
        +(CAN('shares')?'<div class="stf-fin-bar"><label class="btn btn-sm btn-outline stf-sh-imp">Load from a file<input type="file" id="shImp" accept="application/json,.json" hidden></label><span class="stf-note">Loads the private shares file once (it replaces what is here).</span></div>':''),false)
      +'<div class="sh2-bar-top"><label>Sort by <select id="shSort"><option value="share"'+(SRT==='share'?' selected':'')+'>Highest share</option><option value="date"'+(SRT==='date'?' selected':'')+'>Date joined</option><option value="name"'+(SRT==='name'?' selected':'')+'>Name A–Z</option></select></label></div>'
      +fold('Principal shareholders · '+sum(pri)+'%',units.length,units.map(function(u){ if(u.one) return hrow(u.one); var mi=I.filter(function(x){ return u.members.some(function(h){ return h.id===x.holder; }); }); return '<details class="stf-shr2 sh2-unit"><summary><span class="sh2-av">'+esc(u.unit.replace(/^the\s+/i,'').charAt(0).toUpperCase())+'</span><span class="sh2-n"><b>'+esc(u.unit)+'</b><small>'+u.members.length+' people · '+shSum(mi)+' invested</small><i class="sh2-bar"><i style="width:'+Math.min(100,u.share/(top||1)*100)+'%"></i></i></span><span class="sh2-p">'+u.share+'<small>%</small></span><i class="stf-fc" aria-hidden="true"></i></summary><div class="sh2-members">'+srt(u.members).map(hrow).join('')+'</div></details>'; }).join('')+shAdd('holders','Add a shareholder'),true)
      +fold('Public shareholders · '+sum(pub)+'% sold',pub.length,pub.map(hrow).join('')||'<p class="stf-note">No public shareholders yet.</p>',true)
      +(function(){ var CL=(D.claims||[]).slice(), pend=CL.filter(function(c){ return c.status==='pending'; }), lost=ear.reduce(function(a,h){ return a+(+h.lost||0); },0);
        var sl=function(h){ if(lost>0) return +h.lost>0?Math.round(+h.lost/lost*10000)/100:0; return ear.length?Math.round(1/ear.length*10000)/100:0; };
        var early=(function(){ var S=(RSP&&RSP.length?RSP:[]).filter(function(x){ return x.key==='public'; })[0]; return S?Math.round((+S.pct||0)*10)/100:0.5; })();
        var slice=function(h){ return (Math.round(early*sl(h))/100)+'%'; };
        var row=function(h){ var i=H.indexOf(h);
          return '<details class="stf-shr2"><summary><span class="sh2-av">'+esc((h.name||'?').trim().charAt(0).toUpperCase())+'</span><span class="sh2-n"><b>'+esc(h.name)+'</b><small>'+(h.lost!=null?'lost '+shMoney(h.lost,h.lostCur||'EUR'):'no figure recorded')+(h.email?' · '+esc(h.email):'')+'</small>'+shRoles(h)+'</span><span class="sh2-p">'+slice(h)+'<small>of FTM</small></span><i class="stf-fc" aria-hidden="true"></i></summary><div class="stf-fin-ed"><dl class="stf-svc-d"><dt>Email</dt><dd>'+shMail(h)+'</dd><dt>Their part of the founding members</dt><dd><b>'+sl(h)+'%</b> of the pot the founding members share, which is '+early+'% of FTM</dd>'+shPotRow(h,PO.filter(function(x){ return x.holder===h.id; }))+'</dl>'+(CAN('shares')?shForm('holders',h,i):'')+'</div></details>'; };
        var cl=pend.map(function(c){ return '<div class="stf-shpl stf-clm"><span>'+esc(shDay(c.when))+'</span><b>'+esc(c.name||c.email)+'</b><em>'+shMoney(c.lost,c.cur)+'</em><small>'+esc(c.email)+(c.proof?' · '+esc(c.proof):'')+'</small>'+(CAN('shares')?'<span class="stf-clm-b"><button type="button" class="btn btn-sm btn-gold" data-clm="verify" data-id="'+esc(c.id)+'">Make a founding member</button><button type="button" class="btn btn-sm btn-outline" data-clm="reject" data-id="'+esc(c.id)+'">Not one of them</button></span>':'')+'</div>'; }).join('');
        return fold('Founding members · '+dEar.people+' '+(dEar.people===1?'person':'people')+' · '+dEar.incomePct+'% of every euro',ear.length+(pend.length?' · '+pend.length+' waiting':''),
          '<p class="stf-note">The third share department. The people who were with FTM in the years it failed them, and public shareholders like any other: they hold the same class of share, and they are paid out of the same 5% the public shareholders share. Together they hold a tenth of that 5%, divided by what each of them lost. Their own pages show it as soon as their FTM login email is on their row.</p>'
          +(pend.length?'<h4 class="stf-fin-g">Waiting for you<small>They told us from their client area</small></h4>'+cl:'')
          +(ear.length?ear.slice().sort(function(a,b){ return (+b.lost||0)-(+a.lost||0); }).map(row).join(''):'<p class="stf-note">Nobody yet. Add a person below, or make one of the people waiting a founding member.</p>')
          +shAdd('holders','Add a founding member'),pend.length>0); })()
      +invYears+fold('Add or change an investment',I.length,list('investments',I.slice().sort(function(a,b){ return (b.date||'')<(a.date||'')?-1:1; }),function(x){ return '<b>'+esc(shName(x.holder))+'</b><small>'+esc(shDay(x.date))+' · '+shMoney(x.amount,x.cur)+(x.note?' · '+esc(x.note):'')+'</small>'; })+shAdd('investments','Add an investment'),false)
      +fold('Payouts and dividends · '+shSum(PO),PO.length,list('payouts',PO.slice().sort(function(a,b){ return (b.date||'')<(a.date||'')?-1:1; }),function(x){ return '<b>'+esc(shName(x.holder))+'</b><small>'+esc(shDay(x.date))+' · '+shMoney(x.amount,x.cur)+' · '+esc(x.kind)+(x.note?' · '+esc(x.note):'')+'</small>'; })+shAdd('payouts','Add a payout'),false)
      +fold('Share price by year',PR.length,(function(){ var cy=String(new Date().getFullYear()), has=PR.some(function(x){ return String(x.year)===cy; });
        return (has?'':'<p class="stf-note bad">No price for '+cy+' yet. FTM sets the price of 1% for every new year, so this list is never a year behind.</p>')
          +list('prices',PR,function(x){ return '<b>'+esc(x.year)+'</b>'+(String(x.year)===cy?'<span class="stf-tag ok">this year</span>':'')+'<small>1% = '+shMoney(x.price,x.cur)+(x.note?' · '+esc(x.note):'')+'</small>'; })+shAdd('prices','Add a year'); })(),false)
      +fold('Rules',(D.rules||[]).length,list('rules',D.rules||[],function(x){ return '<b>'+esc(x.text)+'</b>'; })+shAdd('rules','Add a rule'),false)
      +fold('Events',ev.length,list('events',ev,function(x){ var d=x.rule==='last-saturday-december'?shLastSat(yr):null; return '<b>'+esc(x.title)+'</b><small>'+(x.rule==='last-saturday-december'?'Last Saturday of December (this year '+d.toLocaleDateString([], {day:'numeric',month:'short',year:'numeric'})+')':esc(shDay(x.date)))+' · '+esc(x.status)+(x.note?' · '+esc(x.note):'')+'</small>'; })+shAdd('events','Add an event'),!!nextMeet)
      +'<div class="stf-out" id="shOut"></div>';
    (function(){ var d=document.querySelector('.stf-dot[data-dot="shareholders"]'); if(!d) return; d.hidden=!toLink;
      d.setAttribute('aria-label',toLink+' shareholder'+(toLink===1?'':'s')+' with no FTM login on their row'); })();
    pdWire(p,['sshare'],function(){ shRender(); }); if(!CAN('shares')) p.insertAdjacentHTML('afterbegin','<p class="stf-note stf-ronote">You can view the shareholders. Only owners (or someone given the right to change shares) can change them.</p>');
    if(!p._shOn){ p._shOn=1;
      p.addEventListener('change',function(e){ if(e.target.id==='shSort'){ SHO.sort=e.target.value; shRender(); return; } if(e.target.id!=='shImp'||!e.target.files[0]) return; var fr=new FileReader(); fr.onload=function(){ var d; try{ d=JSON.parse(fr.result); }catch(x){ alert('That file is not a shares file.'); return; } if(!window.confirm('Replace the shares section with this file?')) return; S({op:'board_save',doc:d}).then(function(r){ SH=r; shRender(); }).catch(function(er){ alert('Could not load ('+(er.code||er.message)+').'); }); }; fr.readAsText(e.target.files[0]); });
      p.addEventListener('click',function(e){ var tb=e.target.closest('[data-shp]'); if(tb){ var on=tb.getAttribute('aria-expanded')==='true', pd=p.querySelector('#shPd'); p.querySelectorAll('[data-shp]').forEach(function(x){ x.setAttribute('aria-expanded','false'); }); if(pd){ pd.hidden=on; pd.querySelectorAll('[data-shpd]').forEach(function(d){ d.hidden=on||d.dataset.shpd!==tb.dataset.shp; }); } if(!on) tb.setAttribute('aria-expanded','true'); return; }
        var a=e.target.closest('[data-shadd]'); if(a){ var c=a.dataset.shadd, box=p.querySelector('[data-new="'+c+'"]'); box.innerHTML=shForm(c,c==='investments'||c==='payouts'?{cur:'EUR'}:c==='holders'?{group:'principal'}:{}); return; }
        var cb=e.target.closest('[data-clm]'); if(cb){ var id=cb.dataset.id, yes=cb.dataset.clm==='verify', CL=(SH.claims||[]).slice(), j=CL.map(function(x){ return x.id; }).indexOf(id); if(j===-1) return;
          var c=CL[j]; if(!window.confirm(yes?'Make '+(c.name||c.email)+' a founding member? They get their part of the founding members\' tenth from now on.':'Mark this as not one of them?')) return;
          var doc={}; Object.keys(SHF).concat(['seats','claims']).forEach(function(k){ doc[k]=(SH[k]||[]).slice(); });
          doc.claims[j]=Object.assign({},c,{status:yes?'verified':'rejected'});
          if(yes) doc.holders.push({name:c.name||c.email,group:'early',email:c.email,since:c.when,lost:c.lost,lostCur:c.cur,note:'Founding member. '+(c.proof||'')});
          cb.disabled=true; S({op:'board_save',doc:doc}).then(function(r){ SH=r; shRender(); done('Saved.'); }).catch(function(er){ cb.disabled=false; done('Could not save ('+(er.code||er.message)+').',1); }); return; }
        var b=e.target.closest('[data-sh]'); if(!b) return; var f=b.closest('.stf-sh-f'), col=f.dataset.col, i=f.dataset.i===''?-1:+f.dataset.i, doc={}; Object.keys(SHF).concat(['seats','claims']).forEach(function(k){ doc[k]=(SH[k]||[]).slice(); });
        if(b.dataset.sh==='cancel'){ f.parentNode.innerHTML=''; return; }
        if(b.dataset.sh==='del'){ if(!window.confirm('Remove this entry?')) return; doc[col].splice(i,1); }
        else { var x={}; f.querySelectorAll('[data-k]').forEach(function(q){ x[q.dataset.k]=q.value.trim(); }); var bad=shCheck(col,x); if(bad){ shBad(f,bad[0],bad[1]); return; } shBad(f,''); if(i>-1){ x.id=doc[col][i].id; doc[col][i]=x; } else doc[col].push(x); }
        b.disabled=true; S({op:'board_save',doc:doc}).then(function(r){ SH=r; shRender(); done('Saved.'); var o=pane('shareholders').querySelector('#shOut'); if(o){ o.textContent='Saved.'; o.className='stf-out ok'; } }).catch(function(er){ b.disabled=false; done('Could not save ('+(er.code||er.message)+').',1); var o=p.querySelector('#shOut'); if(o){ o.textContent='Could not save ('+(er.code||er.message)+').'; o.className='stf-out bad'; } }); }); }
  }
  function finSvc(L){ if(!L.length) return ''; var lv={critical:['mandatory','Critical'],important:['important','Important'],optional:['optional','Optional']};
    var row=function(x){ var g=lv[x.level]||lv.important; return '<details class="stf-afr stf-svc"><summary><span class="stf-fin-dot g-'+g[0]+'" aria-hidden="true"></span><span class="stf-afn"><b>'+esc(x.name)+'</b><small>'+esc(x.use)+'</small></span><span class="stf-tag'+(x.level==='critical'?' warn':'')+'">'+g[1]+'</span><span class="stf-fin-p">'+esc(x.paid?x.cost:'Free')+'</span><i class="stf-fc" aria-hidden="true"></i></summary>'
      +'<dl class="stf-svc-d"><dt>What for</dt><dd>'+esc(x.use)+'</dd><dt>Plan</dt><dd>'+esc(x.plan)+'</dd><dt>Cost</dt><dd>'+esc(x.cost)+'</dd><dt>Key or login</dt><dd>'+esc(x.key)+'</dd></dl></details>'; };
    var paid=L.filter(function(x){ return x.paid&&!x.planned; }), free=L.filter(function(x){ return !x.paid&&!x.planned; }), plan=L.filter(function(x){ return x.planned; });
    return '<h3 class="stf-svc-h">All services FTM uses <small>'+L.length+' in total · Critical = FTM stops without it</small></h3>'+fold('Services we pay for',paid.length,paid.map(row).join(''),false)+fold('Services that cost nothing',free.length,free.map(row).join(''),false)+(plan.length?fold('To set up or planned',plan.length,plan.map(row).join(''),false):''); }
  function finRender(open){ var p=pane('services'), L=FIN.items||[], eur=function(v){ return '€'+Math.round(+v||0).toLocaleString('en-US'); }, rg=function(r){ return Math.round(r[0])===Math.round(r[1])?eur(r[0]):eur(r[0])+' – '+eur(r[1]); }, today=new Date(); today.setHours(0,0,0,0);
    var act=L.filter(function(x){ return x.status==='active'; }), plan=L.filter(function(x){ return x.status==='planned'; });
    var mand=finSum(act.filter(function(x){ return x.group==='mandatory'; })), all=finSum(act), pl=finSum(plan), noAmt=L.filter(function(x){ return x.amount==null&&x.status!=='ended'; }).length;
    var nextR=L.filter(function(x){ return x.renews&&x.status==='active'; }).map(function(x){ return {x:x,t:Date.parse(x.renews+'T00:00:00')}; }).filter(function(o){ return o.t>=today.getTime(); }).sort(function(a,b){ return a.t-b.t; })[0];
    var days=function(d){ return Math.round((Date.parse(d+'T00:00:00')-today.getTime())/864e5); };
    var sym=function(c){ return c==='EUR'?'€':c==='USD'?'$':c==='GBP'?'£':c==='NGN'?'₦':c+' '; }, num=function(v){ return (+v).toLocaleString('en-US',{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2}); };
    var price=function(x){ if(x.amount==null) return '<span class="stf-fin-miss">Add amount</span>'; return sym(x.cur)+num(x.amount)+(x.max!=null&&x.max>x.amount?'\u00a0–\u00a0'+sym(x.cur)+num(x.max):'')+'<small> / '+FCYC[x.cycle]+'</small>'; };
    var row=function(x){ var dd=x.renews?days(x.renews):null, i=L.indexOf(x);
      return '<details class="stf-afr stf-finr" data-i="'+i+'"><summary><span class="stf-fin-dot g-'+x.group+'" aria-hidden="true"></span><span class="stf-afn"><b>'+esc(x.name)+'</b><small>'+esc(x.what||'')+'</small></span>'+(x.status!=='active'?'<span class="stf-tag'+(x.status==='planned'?' warn':'')+'">'+esc(x.status)+'</span>':'')
        +(dd!=null?'<span class="stf-fin-ren'+(dd<=7?' soon':'')+'">'+(dd<0?'renewed '+(-dd)+' d ago':dd===0?'renews today':'renews in '+dd+' d')+'</span>':'')+'<span class="stf-fin-p">'+price(x)+'</span><i class="stf-fc" aria-hidden="true"></i></summary>'
        +'<div class="stf-fin-ed">'+(x.note?'<p class="stf-note">'+esc(x.note)+'</p>':'')+finForm(x)+'</div></details>'; };
    var body=FKIND.map(function(k){ var arr=L.filter(function(x){ return x.kind===k[0]&&x.status!=='ended'; }), m=finSum(arr.filter(function(x){ return x.status==='active'; }));
      var inner=arr.length?['mandatory','important','optional'].map(function(g){ var a=arr.filter(function(x){ return x.group===g; }).sort(function(a,b){ return finEur(finMonthly(b,true),b.cur)-finEur(finMonthly(a,true),a.cur); }); if(!a.length) return ''; var gs=finSum(a.filter(function(x){ return x.status==='active'; }));
          return '<h4 class="stf-fin-g"><span class="stf-fin-dot g-'+g+'"></span>'+FGRP[g][0]+'<small>'+FGRP[g][1]+'</small><em>'+(gs[1]?rg(gs)+' / month':'')+'</em></h4>'+a.map(row).join(''); }).join(''):'<p class="stf-note">'+(k[0]==='salary'?'No salaries yet. Add a person when FTM pays someone.':'Nothing here yet.')+'</p>';
      return fold(k[1]+(m[1]?' · '+rg(m)+' / month':''),arr.length,inner,k[0]==='sub'||open===k[0]); }).join('');
    var ended=L.filter(function(x){ return x.status==='ended'; });
    p.innerHTML='<div class="stf-hero stf-finhero"><div><span>Mandatory per month</span><b>'+rg(mand)+'</b><small>what keeps FTM running</small></div><div><span>Everything per month</span><b>'+rg(all)+'</b><small>all active costs, now → when we grow</small></div><div><span>Per year</span><b>'+rg([all[0]*12,all[1]*12])+'</b><small>active costs × 12</small></div><div><span>Planned on top</span><b>'+rg(pl)+'</b><small>per month once started</small></div></div>'
      +finPeriod(L)
      +'<p class="stf-note">All totals in EUR (USD converted at today\'s rate). Each cost shows what FTM pays now → what it costs when FTM grows to about 1,000 members.'+'</p>'
      +(noAmt?'<div class="stf-alert"><span>'+noAmt+' cost'+(noAmt===1?' has':'s have')+' no amount yet. Open it and add what FTM pays.</span></div>':'')
      +'<div class="stf-fin-bar"><button type="button" class="btn btn-sm btn-gold" id="finAdd">+ Add a cost</button><span class="stf-note">'+(FIN.updated?'Last changed '+esc(when(FIN.updated))+(FIN.by?' by '+esc(FIN.by):''):'Prices from the FTM budget and the official price pages (25 Nov 2026). Open any line to change it.')+'</span></div><div id="finNew"></div>'
      +body+(ended.length?fold('Ended',ended.length,ended.map(row).join(''),false):'')+finSvc(FIN.services||[])+'<div class="stf-out" id="finOut"></div>'; pdWire(p,['sfin'],function(){ finRender(); }); p.classList.toggle('stf-ro',!CAN('finance')); if(!CAN('finance')) p.insertAdjacentHTML('afterbegin','<p class="stf-note stf-ronote">You can view this section. Only owners (or someone they give the right) can change it.</p>');
    if(!p._finOn){ p._finOn=1; p.addEventListener('click',function(e){ var b=e.target.closest('[data-fin]'); if(e.target.id==='finAdd'){ $('#finNew').innerHTML='<div class="stf-fold stf-fin-new"><div class="stf-fb"><h4 class="stf-fin-g">New cost</h4>'+finForm({kind:'sub',group:'important',cycle:'month',cur:'EUR',status:'active'},true)+'</div></div>'; return; } if(!b) return;
        var f=b.closest('.stf-fin-f'), i=f.dataset.i==null||f.dataset.i===''?-1:+f.dataset.i, items=FIN.items.slice(), x=null;
        if(b.dataset.fin==='cancel'){ $('#finNew').innerHTML=''; return; }
        if(b.dataset.fin==='del'){ if(!confirm('Remove "'+items[i].name+'" from the list?')) return; items.splice(i,1); }
        else { var g=function(k){ return f.querySelector('[data-k="'+k+'"]').value; }; x={id:i>=0?items[i].id:'',added:i>=0?(items[i].added||null):null,name:g('name'),what:g('what'),kind:g('kind'),group:g('group'),amount:g('amount')===''?null:g('amount'),max:g('max')===''?null:g('max'),cur:g('cur'),cycle:g('cycle'),renews:g('renews')||null,since:g('since')||null,until:g('until')||null,status:g('status'),note:g('note')};
          if(!x.name.trim()){ f.querySelector('[data-k="name"]').focus(); return; } if(i>=0) items[i]=x; else items.push(x); }
        b.disabled=true; S({op:'fin_save',items:items}).then(function(j){ FIN=j; finRender(x&&x.kind); flash($('#finOut'),'✓ Saved.'); }).catch(function(er){ b.disabled=false; flash($('#finOut'),'Not saved ('+esc(er.code||er.message)+').',true); }); }); }
  }
  function finForm(x,isNew){ var opt=function(arr,v){ return arr.map(function(o){ return '<option value="'+o[0]+'"'+(o[0]===v?' selected':'')+'>'+o[1]+'</option>'; }).join(''); }, i=isNew?'':(FIN.items||[]).indexOf(x);
    return '<div class="stf-fin-f" data-i="'+i+'"><div class="stf-two"><label>Name<input data-k="name" maxlength="80" value="'+esc(x.name||'')+'"></label><label>What it is for<input data-k="what" maxlength="160" value="'+esc(x.what||'')+'"></label></div>'
      +'<div class="stf-fin-4"><label>Now (lowest)<input data-k="amount" type="number" min="0" step="0.01" inputmode="decimal" value="'+(x.amount==null?'':x.amount)+'" placeholder="0.00"></label><label>Up to (when we grow)<input data-k="max" type="number" min="0" step="0.01" inputmode="decimal" value="'+(x.max==null?'':x.max)+'" placeholder="optional"></label><label>Currency<select data-k="cur">'+opt([['EUR','EUR €'],['USD','USD $'],['GBP','GBP £'],['NGN','NGN ₦']],x.cur)+'</select></label><label>Every<select data-k="cycle">'+opt([['month','Month'],['year','Year'],['week','Week'],['day','Day'],['once','One-off']],x.cycle)+'</select></label></div>'
      +'<div class="stf-two"><label>Started on (first payment)'+(x.since_auto?' · counted automatically from when it entered the books':'')+'<input data-k="since" type="date" value="'+esc(x.since||'')+'"></label><label>Ended on (last day paid, if ended)<input data-k="until" type="date" value="'+esc(x.until||'')+'"></label></div>'
      +'<div class="stf-fin-4"><label>Renews on<input data-k="renews" type="date" value="'+esc(x.renews||'')+'"></label><label>Section<select data-k="kind">'+opt(FKIND,x.kind)+'</select></label><label>Priority<select data-k="group">'+opt([['mandatory','Mandatory'],['important','Important'],['optional','Optional']],x.group)+'</select></label><label>Status<select data-k="status">'+opt([['active','Active (paying)'],['planned','Planned'],['paused','Paused'],['ended','Ended']],x.status)+'</select></label></div>'
      +'<label>Note<input data-k="note" maxlength="400" value="'+esc(x.note||'')+'"></label>'
      +'<div class="stf-acts"><button type="button" class="btn btn-sm btn-gold" data-fin="save">'+(isNew?'Add':'Save')+'</button>'+(isNew?'<button type="button" class="btn btn-sm btn-outline" data-fin="cancel">Cancel</button>':'<button type="button" class="btn btn-sm btn-outline" data-fin="del">Remove</button>')+'</div></div>'; }
  var EDJ=null;
  var EDA={watch:'Watched it',like:'Liked it',comment:'Commented',share:'Shared it',repost:'Reposted it'};
  function edLoad(){ var p=pane('earnday'); p.innerHTML='<div class="app-card stf-card"><p class="stf-note">Loading Earn daily…</p></div>';
    S({op:'earn_list'}).then(edDraw).catch(function(e){ p.innerHTML='<div class="app-card stf-card"><p class="stf-note bad">Could not load ('+esc(e.code||e.message)+').</p></div>'; }); }
  function edDraw(j){ var p=pane('earnday'); if(j) EDJ=j; else j=EDJ; if(!j) return;
    var m=function(v){ return '€'+(+v||0).toFixed(2); }, fin=CAN('finance');
    var P=j.people||[], NETS=j.networks||[], live=j.live||[], vids=j.today||[];
    var nm=function(k){ var n=NETS.filter(function(x){ return x.k===k; })[0]; return n?n.name:k; };
    var act=P.filter(function(x){ return x.status==='active'; }), off=P.filter(function(x){ return x.status==='paused'||x.status==='ended'; });
    var wk=Date.now()-7*864e5, nu=act.filter(function(x){ return Date.parse(x.joined||'')>=wk; }).sort(function(a,b){ return (b.joined||'')<(a.joined||'')?-1:1; });
    var owed=P.reduce(function(t,x){ return t+(+x.owed||0); },0), paid=P.reduce(function(t,x){ return t+(+x.paid||0); },0);
    var sT=act.reduce(function(t,x){ return t+(((x.today||{}).earned||[]).length); },0);
    var pot=+j.pot||0, starsT=+j.stars||0, perStar=starsT?pot/starsT:0;
    var row=function(x){
      var t=x.today||{};
      var hand=NETS.filter(function(n){ return (x.handles||{})[n.k]; }).map(function(n){ return n.name+' @'+x.handles[n.k]; }).join(' · ')||'no username given yet';
      var chans=(t.nets||[]).map(function(n){
        var tot=n.videos.reduce(function(a,v){ return a+v.steps.length; },0);
        return nm(n.net)+' '+(n.done?'star earned':(tot-n.left)+'/'+tot);
      }).join(' · ')||'nothing posted today';
      return '<details class="stf-afr" data-e="'+esc(x.email)+'" data-q="'+esc(String(x.name+' '+x.email).toLowerCase())+'"><summary><span class="stf-afn"><b>'+esc(x.name||x.email)+'</b><small>'+esc(x.email)+'</small></span>'
        +'<span class="stf-afs">'+((t.earned||[]).length)+'/'+((t.available||[]).length)+' stars today · '+m(x.owed)+'</span><i class="stf-fc" aria-hidden="true"></i></summary>'
        +'<div class="stf-row stf-aff"><div><span class="stf-tag'+(x.status==='active'?' ok':' warn')+'">'+esc(x.status)+'</span> <span class="stf-tag">'+m((x.today||{}).euros||0)+' today</span>'
        +'<br><small>'+esc(hand)+'</small>'
        +'<br><small>'+(+x.days||0)+' days worked · '+(+x.fullDays||0)+' full days · '+(+x.stars||0)+' of '+(+x.possible||0)+' stars · earned '+m(x.earned)+' · paid '+m(x.paid)+' · owed '+m(x.owed)+'</small>'
        +'<br><small>Today: '+esc(chans)+'</small>'
        +(x.note?'<br><small>'+esc(x.note)+'</small>':'')
        +'</div><div class="stf-acts">'
        +(fin&&x.status==='active'?'<button type="button" class="btn btn-sm btn-outline" data-ed="pause">Pause</button> ':'')
        +(fin&&(x.status==='paused'||x.status==='ended')?'<button type="button" class="btn btn-sm btn-gold" data-ed="open">Open again</button> ':'')
        +(fin&&+x.owed>0?'<button type="button" class="btn btn-sm btn-red" data-ed="pay">Mark '+m(x.owed)+' paid</button> ':'')
        +(fin&&x.status==='active'?'<button type="button" class="btn btn-sm btn-dark" data-ed="end">End</button>':'')
        +'</div></div></details>'; };
    var said=(j.declared||[]).map(function(s){
      var who=(P.filter(function(x){ return x.email===s.email; })[0]||{}).name||s.email;
      return '<tr data-e="'+esc(s.email)+'" data-d="'+esc(s.date)+'" data-n="'+esc(s.net)+'" data-v="'+esc(s.vid)+'" data-w="'+esc(s.step)+'"><td>'+esc(s.date)+'</td><td>'+esc(who)+'</td><td>'+esc(nm(s.net))+'</td><td>'+esc(EDA[s.step]||s.step)+'</td><td>'+esc(s.vid)+'</td><td><button type="button" class="btn btn-sm btn-dark" data-ed="reject">Not done</button></td></tr>'; }).join('');
    var pays=(j.payouts||[]).map(function(x){
      return '<tr><td>'+esc(String(x.paidAt||'').slice(0,10))+'</td><td>'+esc(x.email)+'</td><td>'+(+x.days||0)+'</td><td>'+m(x.euros)+'</td><td>'+esc(x.by||'')+'</td></tr>'; }).join('');
    var linkRows=vids.map(function(v){ var on=live.filter(function(k){ return (v.links||{})[k]; }).length;
      return '<details class="stf-afr" data-v="'+esc(v.id)+'"><summary><span class="stf-afn"><b>'+esc(String(v.at||'').slice(11,16))+' \u00b7 '+esc(v.id)+'</b><small>'+esc(String(v.text||'').slice(0,90))+'</small></span>'
        +'<span class="stf-afs">'+on+' of '+live.length+' addresses</span><i class="stf-fc" aria-hidden="true"></i></summary>'
        +'<div class="stf-row stf-aff"><div class="stf-edl">'+live.map(function(k){ return '<label>'+esc(nm(k))+'<input type="url" data-lnk="'+esc(k)+'" maxlength="300" placeholder="https://\u2026" value="'+esc((v.links||{})[k]||'')+'"'+(fin?'':' disabled')+'></label>'; }).join('')+'</div>'
        +'<div class="stf-acts">'+(fin?'<button type="button" class="btn btn-sm btn-gold" data-ed="links">Save the addresses</button>':'')+'</div></div></details>'; }).join('');
    p.innerHTML='<div class="app-card stf-card"><h3>Earn daily</h3><p class="stf-note">The paid package inside Subscribe and earn. Every channel FTM is on is worth one star a day. The member taps Watch, FTM\u2019s own post on that channel opens, they watch it to the end and like, comment, share and repost it while they are there. The star is counted by itself when they come back \u2014 nobody presses \u201cI did it\u201d. Finish every video of a channel and its star is theirs. FTM puts up one fixed amount a day; it is shared between every star earned that day, so no member can work out what a day pays. Our own feed is checked by our player; on an outside channel the watch is marked \u201csaid\u201d below and waits for a spot check.</p>'
      +'<div class="stf-kpis"><div><b>'+act.length+'</b><span>places open</span></div><div><b>'+nu.length+'</b><span>new this week</span></div><div><b>'+live.length+'</b><span>stars a day</span></div><div><b>'+vids.length+'</b><span>videos today</span></div><div><b>'+sT+'</b><span>stars won today</span></div><div><b>'+(j.declared||[]).length+'</b><span>waiting for a check</span></div><div><b>'+m(owed)+'</b><span>owed now</span></div><div><b>'+m(paid)+'</b><span>paid out</span></div>'
      +'<div><b>'+m(perStar)+'</b><span>a star right now</span></div><div><b>'+m(pot*30)+'</b><span>cost a month</span></div></div>'
      +(fin?'<div class="stf-act"><label class="stf-ck" for="stfEdPot">What FTM puts up a day</label><input type="number" id="stfEdPot" step="0.5" min="0" value="'+(pot||1)+'" aria-label="Euro FTM puts up a day"><button type="button" class="btn btn-gold" data-ed="potall">Save the amount</button></div>'+'<p class="stf-note">FTM\u2019s own figure, and no member ever sees it. Whatever stands here is shared between every star earned that day: '+m(pot)+' a day, '+starsT+' star'+(starsT===1?'':'s')+' so far today, so one star is worth '+m(perStar)+' at this moment. One member with seven stars takes the whole amount; a hundred members share the same amount. Change it whenever FTM wants to.</p>'
        +'<div class="stf-edf"><span>Channels that count (one star each):</span>'+NETS.map(function(n){ return '<label class="stf-ck"><input type="checkbox" data-live="'+esc(n.k)+'"'+(live.indexOf(n.k)!==-1?' checked':'')+'>'+esc(n.name)+'</label>'; }).join('')+'</div>'
        +'<p class="stf-note">Switch a channel on the day FTM is really there. A day FTM published nothing has no star at all: the day does not count against anybody, because nobody can watch a video that does not exist.</p>':'')
      +'</div>'
      +fold('Where our posts live',vids.length,vids.length?linkRows:'<p class="stf-note">No video has gone out today yet.</p>',false)
      +fold('New this week \u00b7 nobody waits for you',nu.length,'<p class="stf-note">A place opens the moment it is asked for. These are the people who took one in the last seven days: look at them when you have a minute, and Pause or End anyone who should not be here.</p>'
        +(nu.length?nu.map(row).join(''):'<p class="stf-note">Nobody new in the last seven days.</p>'),nu.length>0)
      +fold('Members earning',act.length,act.length?act.map(row).join(''):'<p class="stf-note">Nobody is earning daily yet.</p>',act.length>0)
      +fold('Watched on another channel, waiting for a check',(j.declared||[]).length,said?'<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Day</th><th>Member</th><th>Channel</th><th>What</th><th>Video</th><th></th></tr></thead><tbody>'+said+'</tbody></table></div>':'<p class="stf-note">Nothing waiting.</p>',false)
      +(off.length?fold('Paused or ended',off.length,off.map(row).join(''),false):'')
      +(pays?fold('Payments made',(j.payouts||[]).length,'<div class="app-scroll"><table class="stf-tbl"><thead><tr><th>Paid</th><th>Member</th><th>Days</th><th>Amount</th><th>By</th></tr></thead><tbody>'+pays+'</tbody></table></div>',false):'')
      +'<div class="stf-out" id="stfEdOut"></div>';
    if(!p._edOn){ p._edOn=1; p.addEventListener('click',function(e){
      var lv=e.target.closest('input[data-live]');
      if(lv){ var out0=p.querySelector('#stfEdOut'); lv.disabled=true; S({op:'earn_live',net:lv.dataset.live}).then(function(){ edLoad(); }).catch(function(er){ lv.disabled=false; if(out0) flash(out0,'Not done ('+esc(er.code||er.message)+').',true); }); return; }
      var b=e.target.closest('[data-ed]'); if(!b) return;
      var k=b.dataset.ed, out=p.querySelector('#stfEdOut'), bad=function(er){ b.disabled=false; if(out) flash(out,'Not done ('+esc(er.code||er.message)+').',true); };
      if(k==='potall'){ var ri=p.querySelector('#stfEdPot'); b.disabled=true; S({op:'earn_pot',pot:+ri.value}).then(function(){ edLoad(); }).catch(bad); return; }
      if(k==='links'){ var dv=b.closest('[data-v]'); b.disabled=true;
        var ins=[].slice.call(dv.querySelectorAll('input[data-lnk]'));
        (function next(i){ if(i>=ins.length){ edLoad(); return; }
          S({op:'earn_link',vid:dv.dataset.v,net:ins[i].dataset.lnk,url:ins[i].value.trim()}).then(function(){ next(i+1); }).catch(bad); })(0); return; }
      if(k==='reject'){ var r=b.closest('tr'); b.disabled=true; S({op:'earn_reject',email:r.dataset.e,date:r.dataset.d,net:r.dataset.n,vid:r.dataset.v,step:r.dataset.w}).then(function(){ edLoad(); }).catch(bad); return; }
      var d=b.closest('[data-e]'); if(!d) return;
      if(k==='pay'&&!window.confirm('Mark this payment as made? It is written into the record for good.')) return;
      if(k==='end'&&!window.confirm('End this Earn daily place? Nothing already earned is lost.')) return;
      b.disabled=true;
      if(k==='pay'){ S({op:'earn_pay',email:d.dataset.e}).then(function(){ edLoad(); }).catch(bad); return; }
      var body={op:'earn_status',email:d.dataset.e};
      var st=k==='open'?'active':k==='pause'?'paused':k==='end'?'ended':null;
      if(st) body.status=st;
      S(body).then(function(){ edLoad(); }).catch(bad);
    }); } }
  function teamLoad(){ var p=pane('team');
    p.innerHTML='<div class="app-card stf-card"><div class="stf-ttl"><h3>Add a staff member</h3></div><p class="stf-note">They get an email to create their password (or a short note if they already have an FTM login). The FTM staff menu appears when they log in. Customers never see it.</p>'+
      '<div class="stf-two"><label>Email<input id="stfTE" type="email" maxlength="120" placeholder="name@example.com"></label><label>Name (optional)<input id="stfTN" maxlength="60"></label></div>'+
      '<label>Role<select id="stfTR"><option value="support">Support</option><option value="staff">Staff</option><option value="owner">Owner</option></select></label><p class="stf-note" id="stfTRd">'+esc(ROLES.support)+'</p>'+
      '<div class="stf-act"><button type="button" class="btn btn-gold" id="stfTAdd">Add to the team</button></div><div class="stf-out" id="stfTOut"></div></div>'+
      '<div class="app-card stf-card"><div class="stf-ttl"><h3>FTM team</h3></div><div id="stfTL"><p class="stf-note">Loading…</p></div></div>';
    p.classList.toggle('stf-ro',!CAN('team')); if(!CAN('team')) p.insertAdjacentHTML('afterbegin','<p class="stf-note stf-ronote">You can view the team. Only owners (or someone they give the right) can add or change members.</p>');
    var r=p.querySelector('#stfTR'); r.addEventListener('change',function(){ p.querySelector('#stfTRd').textContent=ROLES[r.value]; });
    p.querySelector('#stfTAdd').addEventListener('click',function(){ var e=p.querySelector('#stfTE').value.trim(), out=p.querySelector('#stfTOut'), btn=this; if(!/@/.test(e)){ flash(out,'Enter their email.',true); return; }
      if(!window.confirm('Give '+e+' '+r.value+' access to the FTM staff console?')) return; btn.disabled=true; flash(out,'Adding…');
      S({op:'team_add',email:e,role:r.value,name:p.querySelector('#stfTN').value.trim()}).then(function(j){ btn.disabled=false; flash(out,'✓ '+esc(j.message)); p.querySelector('#stfTE').value=''; p.querySelector('#stfTN').value=''; teamList('✓ '+esc(j.message)); })
        .catch(function(x){ btn.disabled=false; flash(out,({FIXED_OWNER:'This address is a permanent owner.',NOT_YOURSELF:'You cannot change your own access.',EMAIL_INVALID:'That email is not valid.'}[x.code])||'Not added ('+esc(x.code||x.message)+').',true); }); });
    teamList(); }
  var JKIND=[['employee','Employee'],['contractor','Contractor'],['intern','Intern'],['advisor','Advisor'],['volunteer','Volunteer']];
  var JST=[['active','Working'],['notice','On notice'],['paused','Paused'],['ended','Ended']];
  function jobLine(j){
    if(!j||(!j.started&&!j.months&&!j.title)) return 'No contract on record';
    var out=j.months?(j.months+' months'):'Open-ended';
    if(j.started) out+=' · from '+j.started;
    if(j.ends) out+=' → '+j.ends;
    if(j.ends){ var d=Math.ceil((Date.parse(j.ends+'T12:00:00Z')-Date.now())/864e5); out+=d>0?(' · '+d+' day'+(d===1?'':'s')+' left'):' · finished'; }
    return out;
  }
  function jobCell(m,edit){
    var j=m.job||{};
    if(!edit) return '<b>'+esc(j.title||'—')+'</b><small>'+esc(jobLine(j))+'</small>';
    return '<label><input type="text" data-a="jtitle" value="'+esc(j.title||'')+'" placeholder="Job title"></label>'
      +'<label><select data-a="jkind">'+JKIND.map(function(x){ return '<option value="'+x[0]+'"'+((j.kind||'contractor')===x[0]?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select>'
      +'<select data-a="jst">'+JST.map(function(x){ return '<option value="'+x[0]+'"'+((j.status||'active')===x[0]?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select></label>'
      +'<label><input type="date" data-a="jstart" value="'+esc(j.started||'')+'"><input type="number" min="1" max="600" data-a="jmon" value="'+esc(j.months||'')+'" placeholder="months">'
      +'<button type="button" class="btn btn-sm btn-gold" data-a="jsave">Save</button></label>'
      +'<small>'+esc(jobLine(j))+'</small>';
  }
  function teamList(msg,bad){ var box=pane('team').querySelector('#stfTL');
    var RN={finance:'Change finance',team:'Manage team',shares_view:'Open shares',shares:'Change shares',aff_master:'Make master affiliates'};
    S({op:'team'}).then(function(j){ var edit=CAN('team'); var pay=!!j.pay; var hr=!!j.hr; box.innerHTML='<div class="app-scroll"><table class="stf-tbl stf-team"><thead><tr><th>Member</th><th>Role</th><th>Login</th>'+(pay?'<th>FTM pays</th>':'')+(hr?'<th>Employment</th>':'')+'<th>Rights</th><th></th></tr></thead><tbody>'+j.members.map(function(m){ var self=m.email===String(j.me).toLowerCase(), fx=m.fixed||self||!edit;
      return '<tr data-e="'+esc(m.email)+'"><td><b>'+esc(m.name||m.email)+'</b>'+(m.name?'<small>'+esc(m.email)+'</small>':'')+(m.added_by?'<small>added by '+esc(m.added_by)+'</small>':'')+'</td><td>'+(fx?'<span class="stf-st '+(m.role==='owner'?'ok':'mid')+'">'+esc(m.role)+(m.fixed?' · permanent':'')+'</span>':'<select data-a="trole">'+['support','staff','owner'].map(function(x){ return '<option'+(x===m.role?' selected':'')+'>'+x+'</option>'; }).join('')+'</select>')+'</td>'+
        '<td>'+(m.has_login?(m.confirmed?'last '+esc(ago(m.last_login)):'waiting for them to create a password'):'no login yet')+'</td>'+(pay?'<td class="stf-pay">'+(CAN('finance')?'<label><input type="number" min="0" step="1" data-a="psal" value="'+(m.salary?esc(m.salary.amount):'')+'" placeholder="0"><select data-a="pcur">'+['EUR','USD','GBP','NGN'].map(function(x){ return '<option'+((m.salary&&m.salary.cur)===x?' selected':'')+'>'+x+'</option>'; }).join('')+'</select><select data-a="pcyc">'+[['month','a month'],['year','a year'],['week','a week'],['once','one-off']].map(function(x){ return '<option value="'+x[0]+'"'+((m.salary&&m.salary.cycle)===x[0]?' selected':'')+'>'+x[1]+'</option>'; }).join('')+'</select><button type="button" class="btn btn-sm btn-gold" data-a="psave">Set</button></label>'+'<small>'+((m.paid||[]).length?'paid '+(m.paid||[]).length+' time'+((m.paid||[]).length===1?'':'s')+' · last '+esc((m.paid||[]).slice(-1)[0].date):'nothing paid yet')+'</small>'+'<label class="stf-pay-add"><input type="number" min="0" step="1" data-a="pamt" placeholder="amount paid"><input type="date" data-a="pdate"><button type="button" class="btn btn-sm btn-outline" data-a="ppaid">Record a payment</button></label>':(m.salary?esc(m.salary.amount+' '+m.salary.cur+' a '+m.salary.cycle):'—'))+'</td>':'')+(hr?'<td class="stf-job">'+jobCell(m,edit||CAN('finance'))+'</td>':'')+'<td class="stf-perms">'+(m.role==='owner'?'<small>Everything</small>':(j.perms||[]).map(function(k){ var on=(m.perms||[]).indexOf(k)!==-1; return ROLE==='owner'&&!m.fixed?'<label><input type="checkbox" data-perm="'+k+'"'+(on?' checked':'')+'> '+RN[k]+'</label>':(on?'<small>'+RN[k]+'</small>':''); }).join('')||'<small>View only</small>')+'</td><td>'+(fx?'':'<button type="button" class="btn btn-sm btn-dark" data-a="tdel">Remove</button>')+'</td></tr>'; }).join('')+'</tbody></table></div><div class="stf-out" id="stfTLOut"></div>';
      box.querySelectorAll('input[data-perm]').forEach(function(cb){ cb.addEventListener('change',function(){ var tr=cb.closest('tr'), e=tr.dataset.e, o=box.querySelector('#stfTLOut'), pp=[].map.call(tr.querySelectorAll('input[data-perm]:checked'),function(x){ return x.dataset.perm; }); S({op:'team_perms',email:e,perms:pp}).then(function(x){ flash(o,'✓ '+esc(x.message)); }).catch(function(x){ flash(o,'Not changed ('+esc(x.code||x.message)+').',true); teamList(); }); }); });
      box.querySelectorAll('select[data-a="trole"]').forEach(function(sel){ sel.addEventListener('change',function(){ var e=sel.closest('tr').dataset.e, o=box.querySelector('#stfTLOut'); S({op:'team_role',email:e,role:sel.value}).then(function(x){ flash(o,'✓ '+esc(x.message)); }).catch(function(x){ flash(o,'Not changed ('+esc(x.code||x.message)+').',true); teamList(); }); }); });
      box.querySelectorAll('[data-a="psave"]').forEach(function(b){ b.addEventListener('click',function(){ var tr=b.closest('tr'), e=tr.dataset.e, o=box.querySelector('#stfTLOut');
        b.disabled=true; S({op:'team_pay',email:e,amount:tr.querySelector('[data-a="psal"]').value,cur:tr.querySelector('[data-a="pcur"]').value,cycle:tr.querySelector('[data-a="pcyc"]').value})
          .then(function(x){ b.disabled=false; teamList('✓ '+esc(x.message)); }).catch(function(x){ b.disabled=false; flash(o,'Not changed ('+esc(x.code||x.message)+').',true); }); }); });
      box.querySelectorAll('[data-a="ppaid"]').forEach(function(b){ b.addEventListener('click',function(){ var tr=b.closest('tr'), e=tr.dataset.e, o=box.querySelector('#stfTLOut'), a=tr.querySelector('[data-a="pamt"]'), d=tr.querySelector('[data-a="pdate"]');
        if(!(+a.value>0)){ flash(o,'Write what was paid.',true); return; }
        if(!window.confirm('Record '+a.value+' '+tr.querySelector('[data-a="pcur"]').value+' paid to '+e+'?')) return;
        b.disabled=true; S({op:'team_paid',email:e,amount:a.value,cur:tr.querySelector('[data-a="pcur"]').value,date:d.value})
          .then(function(x){ b.disabled=false; teamList('✓ '+esc(x.message)); }).catch(function(x){ b.disabled=false; flash(o,'Not recorded ('+esc(x.code||x.message)+').',true); }); }); });
      box.querySelectorAll('[data-a="jsave"]').forEach(function(b){ b.addEventListener('click',function(){ var tr=b.closest('tr'), e=tr.dataset.e, o=box.querySelector('#stfTLOut');
        b.disabled=true; S({op:'team_job',email:e,title:tr.querySelector('[data-a="jtitle"]').value,kind:tr.querySelector('[data-a="jkind"]').value,status:tr.querySelector('[data-a="jst"]').value,started:tr.querySelector('[data-a="jstart"]').value,months:tr.querySelector('[data-a="jmon"]').value})
          .then(function(x){ b.disabled=false; teamList('✓ '+esc(x.message)); }).catch(function(x){ b.disabled=false; flash(o,'Not saved ('+esc(x.code||x.message)+').',true); }); }); });
      box.querySelectorAll('[data-a="tdel"]').forEach(function(b){ b.addEventListener('click',function(ev){ ev.stopPropagation(); var e=b.closest('tr').dataset.e, o=box.querySelector('#stfTLOut'); if(!window.confirm('Remove '+e+' from the FTM team? They are signed out at once.')) return; S({op:'team_remove',email:e}).then(function(x){ teamList('✓ '+esc(x.message)); }).catch(function(x){ flash(o,'Not removed ('+esc(x.code||x.message)+').',true); }); }); });
      if(msg){ var fo=box.querySelector('#stfTLOut'); if(fo){ flash(fo,msg,bad); try{ fo.scrollIntoView({block:'nearest'}); }catch(e){} } }
    }).catch(function(e){ box.innerHTML='<p class="stf-note bad">Could not load ('+esc(e.code||e.message)+').</p>'; }); }
  var RISK=[
    ['A payment of ours fails','This is what stopped the server in December. Any service FTM pays for \u2014 the hosting, the server, the database \u2014 stops the hour its card is refused, and the site goes with it.',
     'One card with money on it for every service, auto\u2011renew on everywhere, and the watchdog below emails you within the hour. Finance and services lists every service, what it costs and when it is paid.'],
    ['The domain is not renewed','ftmwealthnation.com is the company\u2019s address. If it lapses, the website, every email and every payment stop at once, and somebody else can buy the name.',
     'Auto\u2011renew at the registrar and a card that does not expire. It is the cheapest line in the whole budget and the most expensive to lose.'],
    ['Card payments are cut off','A payment company can freeze or close an account on its own \u2014 a young business, a chargeback, one wrong word in a text. Everything works, and no money comes in.',
     'FTM already takes USDT and Bitcoin beside the card, so there is a second road in. Keep the texts honest, answer every chargeback within a week.'],
    ['The master trading account is closed','FTM MACHINE copies from one master account. Without it there is nothing for customer accounts to follow.',
     'The engine keeps the strategy, not the broker: a new master can be opened and connected. Nothing is written on the site about which broker it is.'],
    ['A social account is banned','Instagram, TikTok, YouTube, Facebook and LinkedIn are not ours. One ban and a year of reach is gone overnight.',
     'What we own grows beside them: this website, the FTM Community feed, the Telegram channel and the email list. Every video also lives in our own Community and Ads tabs.'],
    ['Our emails are marked as spam','Results, six\u2011digit codes and the monthly letter stop reaching people. The site looks perfect and nobody can sign in.',
     'The sending domain is verified and the watchdog checks the mail service every hour. Never send to bought lists, never the word "free".'],
    ['One person holds every login','If the owner cannot be reached, nothing can be renewed, repaired or paid, whoever else is at work.',
     'A password manager shared with the people who need it. It is still open on your list \u2014 it is the single cheapest thing that can save the company.'],
    ['The engine\u2019s machine loses its data','One server holds FTM MACHINE, the terminals and the engine database.',
     'A daily encrypted copy goes off the machine to Backblaze, and a heartbeat every five minutes says it is alive. Ask FTM ENGINE once a month to restore a copy and prove it works.'],
    ['A key or a login leaks','Anyone holding it could sign in as a member or move money.',
     'Keys live only in Vercel and in Claude\u2019s network secrets, never in the code, which is public. Dangerous actions ask for a six\u2011digit code, and every action is in the permanent record.'],
    ['A country or a regulator objects','A rule can change in a market we sell in, and what we do today needs a licence tomorrow.',
     'The Terms, the risk line in the footer and honest figures. No promise of a result, no refund promise, and every trade published.']
  ];
  var SRCW=null, TJ=null, TQ='';
  var TROUBLE=[
    ['The website does not open','A page is blank, or it never finishes loading.',
     'Look at The site right now below. If FTM MACHINE and Supabase are green, the site itself is up and it is the visitor\u2019s own connection or an old page in their browser: ask them to close the tab and open www.ftmwealthnation.com again. If a service is red, nothing on your side can start it; FTM is told automatically and works on it.'],
    ['Figures are missing or stale','Balances, trades or the calendar show nothing, or yesterday\u2019s numbers.',
     'The figures come straight from FTM MACHINE, so when it is red here they are not FTM\u2019s to repair. Press Check again below; when it goes green the figures come back by themselves. The board page has its own Refresh, which drops the saved copy and reads every account again.'],
    ['Nobody gets our emails','A member says no letter, no password email, nothing.',
     'The mail service is one of the lines below. If it is red, mail is queued, not lost. If it is green, it is almost always the member\u2019s spam folder or a typed address: open Customers, find them, and send the password letter again.'],
    ['A payment did not arrive','Someone paid and their plan is still not active.',
     'Open Problems: a payment the engine does not know about appears there with Repair plan, which looks the payment up and puts the plan right. Crypto payments are confirmed by hand in FTM prop or Subscribe and earn.'],
    ['A word on the site is wrong','A line reads badly, or says something we no longer mean.',
     'Change it yourself in The words on the site above. It is live in English the moment you save.'],
    ['The music is wrong','Too loud, too quiet, or simply the wrong song.',
     'The music card above changes the song and how loud it plays, for every visitor, at once.'],
    ['Someone is signed in who should not be','A laptop was lost, or a team member left.',
     'Team removes a team member and signs them out at once. For a member, open Customers, find them and press Sign out everywhere.'],
    ['Something looks broken on a phone','Text runs out of its box, or a button sits alone on its own line.',
     'Send FTM a screenshot with the page and the phone. Layout lives in the site\u2019s design files, not here, and every fix is tested at 390 and 360 pixels before it goes live.']
  ];
  function tcCard(){ return '<div class="app-card stf-card"><div class="stf-ttl"><h3>The words on the site</h3><span class="stf-tag" id="tcWn">\u2014</span></div>'
    +'<p class="stf-note">Change any line the website shows. It is live in English the moment you save it. Every other language keeps the wording it has until FTM translates the new line, so no visitor is ever shown English where their own language belongs.</p>'
    +'<div class="stf-filt"><input id="tcQ" type="search" placeholder="Part of the line you want to change" aria-label="Find a line on the site"><button type="button" class="btn btn-dark" id="tcGo">Find</button></div>'
    +'<div id="tcMine"></div><div id="tcList"><p class="stf-note">Reading every line on the site\u2026</p></div><div class="stf-out" id="tcOut"></div></div>'
    +'<div class="app-card stf-card"><div class="stf-ttl"><h3>The music</h3><span class="stf-tag" id="tcMt">\u2014</span></div>'
    +'<p class="stf-note">The song follows the day. FTM knows what every day is in the world \u2014 a country\u2019s national day, Christmas, Eid, a New Year \u2014 and plays the piece that belongs to it, softly. On a day when several great things happen at once, the home page, the client area and the other pages each carry a different one. Every piece is FTM\u2019s own, so there is nothing to licence. Put up any song you like, of any size: FTM makes it small enough for the website by itself before it goes up.</p>'
    +'<div id="tcDay"></div>'
    +'<div id="tcMus"><p class="stf-note">Loading\u2026</p></div><div class="stf-out" id="tcMOut"></div>'
    +'<h4 class="tc-h">Every piece FTM has</h4><div id="tcLib"></div></div>'
    +'<div class="app-card stf-card"><div class="stf-ttl"><h3>The site right now</h3><button type="button" class="btn btn-sm btn-dark" id="tcHR">Check again</button></div><div id="tcH"><p class="stf-note">Checking every service\u2026</p></div></div>'
    +'<div class="app-card stf-card"><div class="stf-ttl"><h3>When something happens</h3><span class="stf-tag">'+TROUBLE.length+' things that can go wrong</span></div>'
    +'<p class="stf-note">What each one looks like, and what you can do about it yourself.</p>'
    +'<div class="tc-tr">'+TROUBLE.map(function(t,i){ return '<details'+(i?'':' open')+'><summary><b>'+esc(t[0])+'</b><em>'+esc(t[1])+'</em></summary><p>'+esc(t[2])+'</p></details>'; }).join('')+'</div></div>'
    +'<div class="app-card stf-card"><div class="stf-ttl"><h3>What can stop FTM</h3><span class="stf-tag" id="tcRn">'+RISK.length+'</span></div>'
    +'<p class="stf-note">Not only the server. Everything the company cannot run a day without, what it would look like, and what stands between us and it.</p>'
    +'<div class="tc-tr">'+RISK.map(function(t){ return '<details><summary><b>'+esc(t[0])+'</b><em>'+esc(t[1])+'</em></summary><p>'+esc(t[2])+'</p></details>'; }).join('')+'</div>'
    +'<h4 class="tc-h">The services FTM cannot run a day without</h4><div id="tcCrit"><p class="stf-note">Reading the list of what FTM pays for…</p></div></div>'; }
  function techLoad(){ var p=pane('tech'); if(!p) return;
    if(!p.dataset.built){ p.dataset.built='1'; p.innerHTML=tcCard();
      p.querySelector('#tcGo').addEventListener('click',function(){ TQ=p.querySelector('#tcQ').value||''; tcWords(); });
      p.querySelector('#tcQ').addEventListener('keydown',function(e){ if(e.key==='Enter'){ e.preventDefault(); TQ=this.value||''; tcWords(); } });
      p.querySelector('#tcHR').addEventListener('click',tcHealth);
      p.addEventListener('click',tcClick); }
    tcHealth();
    var need=SRCW?Promise.resolve(SRCW):fetch('/i18n/_tools/source_strings.json').then(function(r){ return r.json(); }).then(function(j){ SRCW=j.map(function(x){ return x[0]; }); return SRCW; }).catch(function(){ SRCW=[]; return SRCW; });
    Promise.all([S({op:'tech_get'}),need]).then(function(r){ TJ=r[0]; tcWords(); tcMusic(); tcCrit(); })
      .catch(function(e){ p.querySelector('#tcList').innerHTML='<p class="stf-note bad">Could not read the site settings ('+esc(e.code||e.message)+').</p>'; }); }
  function tcHealth(){ var p=pane('tech'), box=p&&p.querySelector('#tcH'); if(!box) return; box.innerHTML='<p class="stf-note">Checking every service\u2026</p>';
    fetch('/api/v1/status',{cache:'no-store'}).then(function(r){ return r.json(); }).then(function(j){ var L=j.services||j.checks||[];
      box.innerHTML='<div class="stf-hl">'+L.map(function(c){ return '<div class="'+(c.ok?'ok':'bad')+'"><i></i><b>'+esc(c.name)+'</b><span>'+esc(c.ok?(c.detail||'ok'):(c.detail||'not answering'))+'</span><small>'+esc(c.ms!=null?c.ms+' ms':'')+'</small></div>'; }).join('')+'</div>'; })
      .catch(function(){ box.innerHTML='<p class="stf-note bad">The status check did not answer.</p>'; }); }
  function tcRow(k,v){ var now=v||k;
    return '<div class="tc-w'+(v?' is-mine':'')+'" data-k="'+esc(k)+'"><div class="tc-wt">'+(v?'<s>'+esc(k)+'</s>':'')+'<b>'+esc(now)+'</b></div>'
      +'<div class="tc-wb"><button type="button" class="btn btn-sm btn-dark" data-tc="edit">Change these words</button>'+(v?'<button type="button" class="btn btn-sm btn-outline" data-tc="undo">Put the original back</button>':'')+'</div></div>'; }
  function tcWords(){ var p=pane('tech'), box=p&&p.querySelector('#tcList'); if(!box||!TJ) return;
    var W=TJ.words||{}, mine=Object.keys(W), q=TQ.trim().toLowerCase();
    p.querySelector('#tcWn').textContent=mine.length?(mine.length+' changed by you'):'nothing changed yet';
    p.querySelector('#tcMine').innerHTML=mine.length?'<h4 class="tc-h">Changed by you</h4>'+mine.map(function(k){ return tcRow(k,W[k]); }).join(''):'';
    if(!q){ box.innerHTML='<p class="stf-note">Type a few words of the line you want to change \u2014 for example <b>busy people</b> \u2014 and press Find. '+(SRCW?SRCW.length:0)+' lines of the site can be changed here.</p>'; return; }
    var hit=(SRCW||[]).filter(function(k){ return k.toLowerCase().indexOf(q)>-1; });
    if(!hit.length){ box.innerHTML='<p class="stf-note">No line on the site carries those words. Try fewer words.</p>'; return; }
    box.innerHTML='<h4 class="tc-h">'+hit.length+' line'+(hit.length===1?'':'s')+' carry those words'+(hit.length>30?' \u2014 the first 30':'')+'</h4>'
      +hit.slice(0,30).map(function(k){ return tcRow(k,W[k]); }).join(''); }
  function tcClick(e){ var t=e.target.closest&&e.target.closest('[data-tc]'); if(!t) return; var row=t.closest('.tc-w'), k=row&&row.dataset.k, p=pane('tech'), out=p.querySelector('#tcOut');
    if(t.dataset.tc==='edit'){ if(row.querySelector('textarea')) return; var cur=(TJ.words||{})[k]||k;
      var ed=document.createElement('div'); ed.className='tc-ed';
      ed.innerHTML='<textarea rows="3" aria-label="The new words"></textarea><div class="tc-wb"><button type="button" class="btn btn-sm btn-gold" data-tc="save">Save, live now</button><button type="button" class="btn btn-sm btn-outline" data-tc="cancel">Leave it</button></div>';
      ed.querySelector('textarea').value=cur; row.appendChild(ed); ed.querySelector('textarea').focus(); return; }
    if(t.dataset.tc==='cancel'){ var ed2=row.querySelector('.tc-ed'); if(ed2) ed2.remove(); return; }
    if(t.dataset.tc==='save'){ var tx=row.querySelector('textarea').value.trim(); if(!tx){ flash(out,'Write the new words first.',true); return; }
      t.disabled=true; S({op:'word_set',key:k,text:tx}).then(function(j){ TJ.words=j.words; flash(out,'\u2713 Live now in English. The other languages keep their wording until FTM translates this line.'); tcWords(); })
        .catch(function(x){ t.disabled=false; flash(out,x.code==='TAGS_DIFFER'?'Keep the bold and the links exactly as they are in the original line.':x.code==='SLOTS_DIFFER'?'Keep every {} exactly as it is \u2014 that is where a figure goes.':'Not changed ('+esc(x.code||x.message)+').',true); }); return; }
    if(t.dataset.tc==='undo'){ if(!window.confirm('Put the original words back?')) return;
      t.disabled=true; S({op:'word_clear',key:k}).then(function(j){ TJ.words=j.words; flash(out,'\u2713 The original words are back.'); tcWords(); })
        .catch(function(x){ t.disabled=false; flash(out,'Not changed ('+esc(x.code||x.message)+').',true); }); return; }
    if(t.dataset.tc==='pick'){ p.querySelector('#tcF').click(); return; }
    if(t.dataset.tc==='mode'||t.dataset.tc==='pin'){ var mo=t.dataset.tc==='pin'?'pick':t.dataset.m, id=t.dataset.id||'';
      t.disabled=true; S({op:'music_mode',mode:mo,pick:id}).then(function(j){ TJ.music=j.music;
        flash(p.querySelector('#tcMOut'),'\u2713 '+(mo==='day'?'The song follows the day again, on every page.':mo==='ftm'?'The FTM song plays on every page.':mo==='own'?'Your own song plays on every page.':'That piece plays on every page until you change it.')); tcMusic(); })
        .catch(function(x){ t.disabled=false; flash(p.querySelector('#tcMOut'),x.code==='NO_SONG_YET'?'Put a song up first.':'Not changed ('+esc(x.code||x.message)+').',true); }); return; }
    if(t.dataset.tc==='orig'){ if(!window.confirm('Play the FTM song again on every page?')) return;
      t.disabled=true; S({op:'music_clear'}).then(function(j){ TJ.music=j.music; flash(p.querySelector('#tcMOut'),'\u2713 The FTM song is back on every page.'); tcMusic(); })
        .catch(function(x){ t.disabled=false; flash(p.querySelector('#tcMOut'),'Not changed ('+esc(x.code||x.message)+').',true); }); return; }
    if(t.dataset.tc==='vol'){ var v=(+p.querySelector('#tcV').value||50)/100; t.disabled=true;
      S({op:'music_vol',vol:v}).then(function(j){ TJ.music=j.music; flash(p.querySelector('#tcMOut'),'\u2713 The song now plays at '+Math.round(j.music.vol*100)+'% on every page.'); tcMusic(); })
        .catch(function(x){ t.disabled=false; flash(p.querySelector('#tcMOut'),'Not changed ('+esc(x.code||x.message)+').',true); }); return; } }
  function tcCrit(){ var p=pane('tech'), box=p&&p.querySelector('#tcCrit'); if(!box||!TJ) return; var L=TJ.critical||[];
    p.querySelector('#tcRn').textContent=RISK.length+' ways, '+L.length+' services';
    box.innerHTML=L.length?'<div class="tc-cr">'+L.map(function(x){ return '<div><b>'+esc(x.name)+'</b><span>'+esc(x.use)+'</span></div>'; }).join('')+'</div>'
      :'<p class="stf-note">The list of what FTM pays for could not be read.</p>'; }
  var PGN={home:'The home page',app:'The client area',other:'Performance, Terms and Privacy'};
  function tcDay(){ var p=pane('tech'), box=p&&p.querySelector('#tcDay'); if(!box||!TJ) return; var d=TJ.day||{}, L=d.events||[], m=TJ.music||{};
    var head=L.length?(L.length+' thing'+(L.length===1?'':'s')+' about today'):'Nothing marked for today, so the FTM song plays';
    box.innerHTML='<div class="tc-day"><small>'+esc(d.on||'')+'</small><b>'+esc(head)+'</b>'
      +(L.length?'<div class="tc-ev">'+L.map(function(e){ return '<span>'+esc(e.t)+(e.n>1?' \u00b7 '+e.n+' countries':'')+'</span>'; }).join('')+'</div>':'')
      +'<div class="tc-pg">'+(d.pages||[]).map(function(x){ return '<div><small>'+esc(PGN[x.page]||x.page)+'</small><b>'+esc(x.song.title)+'</b>'+(x.why?'<em>'+esc(x.why)+'</em>':'')+'</div>'; }).join('')+'</div>'
      +(m.mode&&m.mode!=='day'?'<p class="tc-off">The day is switched off right now: '+esc(m.mode==='own'?'your own song is playing on every page.':m.mode==='pick'?'one piece is playing on every page.':'the FTM song is playing on every page.')+'</p>':'')
      +'</div>'; }
  function tcLib(){ var p=pane('tech'), box=p&&p.querySelector('#tcLib'); if(!box||!TJ) return; var L=(TJ.day||{}).library||[], m=TJ.music||{};
    box.innerHTML='<p class="stf-note">The anthems are played by FTM, never a recording, and only where the music itself is out of copyright. Listen to each one and tell me if any of them is not right.</p>'
      +'<div class="tc-lib">'+L.map(function(x){ var on=m.mode==='pick'&&m.pick===x.id;
      return '<div'+(on?' class="is-on"':'')+'><b>'+esc(x.title)+'</b>'+(x.note?'<small>'+esc(x.note)+'</small>':'')+'<audio controls preload="none" src="'+esc(x.src)+'"></audio>'
        +'<button type="button" class="btn btn-sm '+(on?'btn-outline':'btn-dark')+'" data-tc="pin" data-id="'+esc(x.id)+'"'+(on?' disabled':'')+'>'+(on?'Playing now':'Play this one always')+'</button></div>'; }).join('')+'</div>'; }
  var tcW=null;
  function tcMusic(){ var p=pane('tech'), box=p&&p.querySelector('#tcMus'); if(!box||!TJ) return; var m=TJ.music||{}, own=!!m.on, mode=m.mode||'day';
    var url=own?('/api/v1/site?music='+encodeURIComponent(m.v)):'/sound/site.mp3?v=3';
    p.querySelector('#tcMt').textContent=mode==='day'?'the song of the day':mode==='own'?'your own song':mode==='pick'?'one piece, always':'the FTM song';
    tcDay(); tcLib();
    box.innerHTML='<div class="tc-wb tc-4"><button type="button" class="btn btn-sm '+(mode==='day'?'btn-gold':'btn-dark')+'" data-tc="mode" data-m="day"'+(mode==='day'?' disabled':'')+'>Follow the day</button>'
      +'<button type="button" class="btn btn-sm '+(mode==='ftm'?'btn-gold':'btn-dark')+'" data-tc="mode" data-m="ftm"'+(mode==='ftm'?' disabled':'')+'>Only the FTM song</button>'
      +'<button type="button" class="btn btn-sm '+(mode==='own'?'btn-gold':'btn-dark')+'" data-tc="mode" data-m="own"'+(mode==='own'||!own?' disabled':'')+'>Only my own song</button>'
      +'<button type="button" class="btn btn-sm btn-dark" data-tc="pick">Put a different song up</button></div>'
      +'<div class="tc-mu"><div class="tc-mi"><small>'+(own?'The song you put up':'The song FTM made')+'</small><b>'+esc(own?(m.name||'A song from the owner'):'The FTM song')+'</b>'
      +'<em>'+(own?(Math.round((m.size||0)/1024)+' KB \u00b7 put up '+esc(when(m.at))):'640 KB \u00b7 made by FTM, free of any copyright')+'</em></div>'
      +'<audio controls preload="none" src="'+url+'"></audio></div>'
      +'<div class="tc-vol"><label for="tcV">How loud, for everyone</label><input id="tcV" type="range" min="5" max="100" step="5" value="'+Math.round((m.vol||0.5)*100)+'"><output id="tcVo">'+Math.round((m.vol||0.5)*100)+'%</output></div>'
      +'<div class="tc-wb tc-4"><a class="btn btn-sm btn-dark" href="'+url+'" download="ftm-website-music.mp3">Save it to this phone</a>'
      +'<a class="btn btn-sm btn-dark" href="/sound/site.mp3?v=3" download="ftm-song.mp3">Save the FTM song</a>'
      +'<button type="button" class="btn btn-sm btn-outline" data-tc="orig"'+(own?'':' disabled')+'>Take my song off</button>'
      +'<button type="button" class="btn btn-sm btn-outline" data-tc="vol">Save how loud</button></div>'
      +'<input type="file" id="tcF" accept="audio/mpeg,audio/mp4,audio/aac,audio/ogg,audio/wav,audio/*" hidden>';
    var v=box.querySelector('#tcV'); v.addEventListener('input',function(){ box.querySelector('#tcVo').textContent=this.value+'%'; });
    box.querySelector('#tcF').addEventListener('change',function(){ var f=this.files&&this.files[0], out=p.querySelector('#tcMOut'); this.value=''; if(!f) return;
      if(f.size>80*1024*1024){ flash(out,'That file is '+mb(f.size)+' MB. Please pick a song under 80 MB.',true); return; }
      var say=function(t){ flash(out,t); };
      say('Reading the song\u2026');
      tcSmall(f,say).then(function(small){
        var use=(small&&small.size&&small.size<f.size)?small:f;
        if(use.size>2.9*1024*1024){
          flash(out, small
            ? 'That song is too long for the website even made small ('+mb(use.size)+' MB). Please pick a shorter one, or a part of it.'
            : 'This browser cannot make a song smaller, and that file is '+mb(f.size)+' MB. Please pick one under 2.9 MB, or put it up from a laptop.', true);
          return;
        }
        say(small?('Putting it up\u2026 '+mb(f.size)+' MB made '+mb(use.size)+' MB'):'Putting it up\u2026');
        var fr=new FileReader();
        fr.onload=function(){ S({op:'music_set',data:String(fr.result),name:f.name}).then(function(j){ TJ.music=j.music;
            flash(out,'\u2713 It plays on every page from now on'+(small?', at '+mb(use.size)+' MB instead of '+mb(f.size)+' MB':'')+'. Listen below.'); tcMusic(); })
          .catch(function(x){ flash(out,x.code==='TOO_BIG'?'That file is too big for the website. Please pick a shorter song.':x.code==='NOT_A_SONG'?'That is not a song FTM can play. An .mp3 is safest.':'Not changed ('+esc(x.code||x.message)+').',true); }); };
        fr.onerror=function(){ flash(out,'That file could not be read.',true); };
        fr.readAsDataURL(use);
      }); }); }

  function mb(n){ return Math.round((n||0)/1024/1024*10)/10; }
  function tcWorker(){
    if(tcW) return tcW;
    var src="importScripts(location.origin+'/vendor/lamejs-1.2.1.min.js');"
      +"onmessage=function(e){var d=e.data,f=new Float32Array(d.pcm),rate=d.rate,kbps=d.kbps;"
      +"var enc=new lamejs.Mp3Encoder(1,rate,kbps),N=f.length,blk=1152,out=[],pcm=new Int16Array(blk),i=0,seen=0;"
      +"while(i<N){var n=Math.min(blk,N-i);for(var j=0;j<n;j++){var v=f[i+j];pcm[j]=v<0?Math.max(-1,v)*32768:Math.min(1,v)*32767;}"
      +"var b=enc.encodeBuffer(pcm.subarray(0,n));if(b.length)out.push(new Uint8Array(b));i+=n;"
      +"if(i-seen>rate*8){seen=i;postMessage({p:i/N});}}"
      +"var z=enc.flush();if(z.length)out.push(new Uint8Array(z));"
      +"var tot=0,k;for(k=0;k<out.length;k++)tot+=out[k].length;var all=new Uint8Array(tot),o=0;"
      +"for(k=0;k<out.length;k++){all.set(out[k],o);o+=out[k].length;}postMessage({done:all.buffer},[all.buffer]);};";
    tcW=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));
    return tcW;
  }
  function tcSmall(f,say){
    var AC=window.AudioContext||window.webkitAudioContext, OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
    if(!AC||!OC||typeof Worker!=='function'||typeof Blob!=='function') return Promise.resolve(null);
    return new Promise(function(ok,no){ var r=new FileReader(); r.onload=function(){ ok(r.result); }; r.onerror=function(){ no(new Error('read')); }; r.readAsArrayBuffer(f); })
      .then(function(buf){ var ac=new AC();
        return new Promise(function(ok,no){ ac.decodeAudioData(buf,ok,no); }).then(function(ab){ try{ac.close();}catch(e){} return ab; }); })
      .then(function(ab){
        var secs=Math.max(1,ab.duration||1), rate=secs>420?24000:32000;
        var oc=new OC(1,Math.ceil(secs*rate),rate), s=oc.createBufferSource();
        s.buffer=ab; s.connect(oc.destination); s.start();
        say('Making it small enough for the website\u2026');
        return oc.startRendering();
      })
      .then(function(mono){
        var secs=Math.max(1,mono.duration||1), lo=mono.sampleRate<32000?16:32;
        var kbps=Math.max(lo,Math.min(64,Math.round(2000*8/secs)));
        return new Promise(function(ok,no){
          var w=tcWorker();
          w.onmessage=function(e){ if(e.data&&e.data.p!=null){ say('Making it small enough for the website\u2026 '+Math.round(e.data.p*100)+'%'); return; }
            ok(new Blob([e.data.done],{type:'audio/mpeg'})); };
          w.onerror=function(){ try{ w.terminate(); }catch(x){} tcW=null; no(new Error('shrink')); };
          var pcm=new Float32Array(mono.getChannelData(0));
          w.postMessage({pcm:pcm.buffer,rate:mono.sampleRate,kbps:kbps},[pcm.buffer]);
        });
      })
      .catch(function(){ return null; });
  }

  function tick(){ var f=F(), e=f.session&&f.session.email?String(f.session.email).toLowerCase():null;
    if(e===who) return; who=e; remove(); if(!e) return;
    C({op:'check'}).then(function(j){ if(j.staff&&who===e){ ROLE=j.role||'staff'; PERMS=j.perms||[]; build(); } }).catch(function(){}); }
  setInterval(tick,2500); setTimeout(tick,600);
  function pulse(){ if(!nav||document.hidden||!F().navSignal) return; S({op:'pulse'}).then(function(j){ if(!j) return; if(j.sig) F().navSignal('staff',j.sig); if(!D&&typeof j.attention==='number') marks(j.attention); }).catch(function(){}); }
  window.FTM=window.FTM||{}; window.FTM.staffLookup=function(q){ var n=0; (function wait(){ if(view){ lookup(q); return; } if(n++<20) setTimeout(wait,150); })(); };
  setTimeout(pulse,5000); setInterval(pulse,60000);
  setInterval(function(){ if(view&&!view.hidden&&tab==='board'&&D&&Date.now()-Date.parse(D.at)>5*60e3) load(false); },60000);
})();
