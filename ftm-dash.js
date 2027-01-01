(function(){
  var F=window.FTM; if(!F||!F.render) return;
  function $(i){ return document.getElementById(i); }
  function tr(x){ return (typeof I18NE!=='undefined'&&I18NE.t)?I18NE.t(x):x; }
  function money(n,dp){ var c=F.data&&F.data.account&&F.data.account.currency; return F.moneyIn?F.moneyIn(n,dp==null?2:dp,c):String(n); }
  F.fmtSgn=function(n,dp){ return sgn(n,dp); };
  function sgn(n,dp){ n=+n; dp=dp||0; var r=+n.toFixed(dp); if(r===0 && n!==0 && dp<2){ dp=2; r=+n.toFixed(2); } return (r>0?'+':(r<0?'-':''))+money(Math.abs(r),dp); }
  function sgnShort(n){ n=+n; var c=F.data&&F.data.account&&F.data.account.currency, d=F.dispCcy||c, v=n;
    if(c&&d&&d!==c&&F.fx&&F.fx[c]&&F.fx[d]) v=n/F.fx[c]*F.fx[d];
    var A=Math.abs(v); if(!(A>=1e6)||!F.moneyIn) return sgn(n,2);
    var sc=A>=1e9?[1e9,'B']:[1e6,'M'], q=A/sc[0]; return (v>0?'+':(v<0?'-':''))+F.moneyIn(q,q>=100?0:1,d)+sc[1]; }
  function pnl(){
    var box=$('dxPnl'), card=$('ppCard'); if(!box||!card) return;
    var d=F.data||{}, va=F.viewedAccount&&F.viewedAccount();
    var m=F.metrics?F.metrics():null, E=(m&&m.plEvents)||[];
    if(!va || !E.length){ card.hidden=true; return; }
    var bal=m.balance, now=Date.now(), sod=new Date(); sod.setHours(0,0,0,0);
    var P=[['Today',sod.getTime()],['7 days',now-7*864e5],['30 days',now-30*864e5],['All time',0]];
    var R=P.map(function(p){
      var sg=m.seg(p[1]||null,null); return {l:p[0],v:sg.pl,pc:sg.pct};
    });
    var mx=Math.max.apply(null,R.map(function(r){return Math.abs(r.pc);}))||1, U=F.unitPct&&F.unitPct();
    var AR={up:'<path d="M7 17 17 7M9 7h8v8"/>',dn:'<path d="M7 7l10 10M17 9v8H9"/>',fl:'<path d="M5 12h14"/>'};
    box.innerHTML=R.map(function(r){
      var k=r.v>0?'up':(r.v<0?'dn':'fl'), w=Math.max(4,Math.round(Math.abs(r.pc)/mx*100));
      return '<div class="pp-t pp-'+k+'"><span class="pp-l">'+tr(r.l)+'</span><b class="pp-v">'+(U?(r.pc>=0?'+':'')+r.pc.toFixed(2)+'%':sgn(r.v,0))+'</b><span class="pp-c"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round">'+AR[k]+'</svg>'+(U?sgn(r.v,0):(r.pc>=0?'+':'')+r.pc.toFixed(2)+'%')+'</span><i class="pp-bar"><i style="width:'+w+'%"></i></i></div>';
    }).join('');
    card.hidden=false;
  }
  F.riskCard=function(){ riskCard(); };
  function riskCard(){
    var card=$('rkCard'); if(!card) return;
    var es=F.es?F.es():null, va=F.viewedAccount&&F.viewedAccount();
    if(!es || es.ddClosedPct==null){ card.hidden=true; return; }
    var dd=+es.ddClosedPct, prof=String((va&&va.riskTier)||(es.riskRange&&es.riskRange.profile)||'').toUpperCase().replace(/_.*$/,'');
    var BANDS={CONSERVATIVE:[10,20],BALANCED:[20,40],GROWTH:[40,null]}, bd=BANDS[prof]||null;
    if(F.pdFill) F.pdFill(card); var rkR=(F.pdRange&&F.pdGet)?F.pdRange(F.pdGet('risk')):null; if(rkR&&F.metrics){ var rkM=F.metrics(); if(rkM&&rkM.range) dd=rkM.range(rkR[0],rkR[1]).dd.pct; }
    $('rkScore').textContent=dd.toFixed(2)+'%';
    var P=function(v){ return Math.min(100,Math.max(0,v/80*100)); };
    $('rkPin').style.left=P(dd)+'%';
    var band=$('rkBand');
    if(bd){ band.hidden=false; band.style.left=P(bd[0])+'%'; band.style.width=(P(bd[1]==null?80:bd[1])-P(bd[0]))+'%'; } else band.hidden=true;
    $('rkScale').querySelectorAll('.dz-z').forEach(function(z){ z.classList.toggle('mine', !!prof && z.getAttribute('data-p')===prof); });
    var vs=!bd?'':(dd<bd[0]?'BELOW':((bd[1]!=null&&dd>bd[1])?'ABOVE':'WITHIN'));
    var vsTxt={WITHIN:'Healthy',ABOVE:'Risky',BELOW:'Very healthy'}[vs]||'';
    var el=$('rkVs'); el.textContent=vsTxt?tr(vsTxt):''; el.className='rk-vs rk-'+(vs.toLowerCase()||'none');
    card.classList.remove('rk-within','rk-above','rk-below'); if(vs) card.classList.add('rk-'+vs.toLowerCase());
    var pn={CONSERVATIVE:'Conservative',BALANCED:'Balanced',GROWTH:'Growth'}[prof]||'';
    $('rkRange').textContent=bd?(tr(pn)+' · '+bd[0]+(bd[1]!=null?'–'+bd[1]+'%':'%+')):'—';
    var rp=es.riskParts, cd=(rp&&rp.current_drawdown_pct!=null&&rp.current_drawdown_pct!=='')?Math.abs(parseFloat(rp.current_drawdown_pct)):null, nw=$('rkNow'), np=$('rkNowPin');
    if(cd!=null && isFinite(cd)){ var t1=cd<0.005?tr('Now at its highest balance'):tr('Now {}% below its highest balance').replace('{}',cd.toFixed(2));
      var t2=(cd<0.005||!bd)?'':(bd[1]!=null&&cd>bd[1]?tr('deeper than usual for this profile'):(cd>=bd[0]?tr('usual for this profile'):tr('smaller than usual for this profile')));
      $('rkNowT').textContent=t1+(t2?' · '+t2:''); nw.className='rk-now'+(t2&&bd&&bd[1]!=null&&cd>bd[1]?' deep':''); nw.hidden=false; np.style.left=P(cd)+'%'; np.hidden=false;
      np.setAttribute('data-tip',t1); }
    else { nw.hidden=true; np.hidden=true; }
    card.hidden=false;
  }
  (function(){ var tf=$("rkSpan"); if(!tf) return; tf.addEventListener('click',function(e){ var b=e.target.closest('button'); if(!b) return; tf.querySelectorAll('button').forEach(function(x){x.classList.toggle('is-on',x===b);}); F.rkRange=+b.dataset.r; riskCard(); }); })();
  (function(){ var mo=$('mtMore'), le=$('mtLess'), box=document.querySelector('#appView .metrics'); if(!mo||!le||!box) return;
    mo.addEventListener('click',function(){ box.classList.add('mt-open'); mo.hidden=true; le.hidden=false; });
    le.addEventListener('click',function(){ box.classList.remove('mt-open'); mo.hidden=false; le.hidden=true; box.scrollIntoView({block:'start',behavior:'smooth'}); }); })();
  function liveStrip(){
    var box=$('lvStrip'), L=$('lvList'); if(!box||!L) return;
    var O=((F.data&&F.data.open)||[]).filter(function(t){return t.symbol;});
    if(!O.length){ box.hidden=true; return; }
    var chips=O.map(function(t){ var pl=t.pl, up=pl!=null&&pl>=0; return '<span class="lv-c"><b>'+String(t.symbol).replace(/</g,'')+'</b><em>'+tr(String(t.dir||'').toUpperCase()==='SELL'?'Sell':'Buy')+(t.lots!=null?' · '+t.lots.toFixed(2):'')+'</em><strong class="'+(pl==null?'':(up?'up':'dn'))+'">'+(pl==null?'—':sgn(pl,2))+'</strong></span>'; }).join('');
    var tk=L.querySelector('.lv-track'); if(!tk){ L.innerHTML='<div class="lv-track"><div class="lv-set"></div><div class="lv-set" aria-hidden="true"></div></div>'; tk=L.querySelector('.lv-track'); }
    tk.children[0].innerHTML=chips; tk.children[1].innerHTML=chips; tk.style.setProperty('--lv-dur',Math.max(18,O.length*7)+'s');
    box.hidden=false;
  }
  F.liveStrip=liveStrip;
  (function(){ var b=$('lvAll'); if(b) b.addEventListener('click',function(){ var c=document.querySelector('.op-card'); if(c) c.scrollIntoView({behavior:'smooth',block:'center'}); }); })();
  function factsheet(){
    var box=$('fsGrid'), card=$('fsCard'); if(!box||!card) return;
    var m=F.metrics?F.metrics():null; if(!m||!m.seg||!(F.data&&F.data.closed&&F.data.closed.length)){ card.hidden=true; return; }
    var n=new Date(), y=n.getFullYear(), mo=n.getMonth(), T=function(d){return d.getTime();};
    var wk=T(new Date(y,mo,n.getDate()-((n.getDay()+6)%7))), ms=T(new Date(y,mo,1)), pm=T(new Date(y,mo-1,1));
    var P=function(lab,a,b,sub,gate){ return {l:lab,a:a,b:b,g:m.seg(a,b),sub:sub||null,gate:gate}; };
    var cells=[P('This week',wk,null),P('This month',ms,null),P('Last month',pm,ms,null,ms),P('YTD',T(new Date(y,0,1)),null),P('1Y',T(new Date(y-1,mo,n.getDate())),null),P('All time',null,null)];
    var months={}; (F.data.closed||[]).forEach(function(t){ if(t.closeTime){ var d=new Date(t.closeTime); months[d.getFullYear()*12+d.getMonth()]=1; } });
    var best=null, worst=null; Object.keys(months).forEach(function(k){ k=+k; var a=new Date(Math.floor(k/12),k%12,1), b=new Date(Math.floor(k/12),k%12+1,1), c=P('',T(a),T(b)); c.d=a; if(!best||c.g.pct>best.g.pct) best=c; if(!worst||c.g.pct<worst.g.pct) worst=c; });
    var ml=function(d){ return d.toLocaleDateString((window.FTM_LOCALE||undefined),{month:'short',year:'numeric'}); };
    if(best){ best.l='Best month'; best.sub=ml(best.d); cells.push(best); } if(worst){ worst=Object.assign({},worst,{l:'Worst month',sub:ml(worst.d)}); cells.push(worst); }
    var born=(m.anchor>0.005)?-Infinity:((m.curve&&m.curve.length>1)?m.curve[1].t:Infinity);
    F._fsCells=cells; setTimeout(function(){ if(F.fitStats) F.fitStats(); },0);
    var chev='<i class="fs-go" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></i>';
    box.innerHTML=cells.map(function(c,i){ var g=c.g, k=g.pct>0?'up':(g.pct<0?'dn':''); if(c.gate!=null && c.gate<=born) return '<div class="fs-c fs-off"><span>'+tr(c.l)+'</span><b>—</b><small>—</small></div>'; return '<button type="button" class="fs-c" data-fs="'+i+'"><span>'+tr(c.l)+'</span><b class="'+k+'">'+(g.pct>0?'+':'')+g.pct.toFixed(2)+'%</b><small>'+(c.sub?c.sub:sgnShort(g.pl))+'</small>'+chev+'</button>'; }).join('');
    card.hidden=false;
  }
  function fsPop(c){
    var m=F.metrics(), C=(F.data.closed||[]).map(function(t){ return {t:+new Date(t.closeTime),pl:+t.pl||0,s:t.symbol||''}; }).filter(function(x){ return x.t && (c.a==null||x.t>=c.a) && (c.b==null||x.t<c.b); }).sort(function(p,q){ return p.t-q.t; });
    var L=(window.FTM_LOCALE||undefined), dF=function(t){ return new Date(t).toLocaleDateString(L,{day:'numeric',month:'short',year:'numeric'}); };
    var a0=c.a!=null?c.a:(C.length?C[0].t:Date.now()), b0=c.b!=null?c.b-1:Date.now();
    var W=C.filter(function(x){return x.pl>0;}), Lo=C.filter(function(x){return x.pl<0;}), gw=W.reduce(function(s,x){return s+x.pl;},0), gl=-Lo.reduce(function(s,x){return s+x.pl;},0);
    var days={}; C.forEach(function(x){ var d=new Date(x.t), k=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime(); (days[k]=days[k]||{k:k,n:0,pl:0}).n++; days[k].pl+=x.pl; });
    var D=Object.keys(days).map(function(k){ var o=days[k], e=new Date(o.k); e.setDate(e.getDate()+1); o.pct=m.seg(o.k,e.getTime()).pct; return o; }).sort(function(p,q){ return p.k-q.k; });
    var bd=D.reduce(function(r,x){ return !r||x.pct>r.pct?x:r; },null), wd=D.reduce(function(r,x){ return !r||x.pct<r.pct?x:r; },null);
    var bt=C.reduce(function(r,x){ return !r||x.pl>r.pl?x:r; },null), wt=C.reduce(function(r,x){ return !r||x.pl<r.pl?x:r; },null);
    var mk={}; C.forEach(function(x){ if(x.s) mk[x.s]=(mk[x.s]||0)+1; }); var top=Object.keys(mk).sort(function(p,q){ return mk[q]-mk[p]; })[0];
    var cl=function(v){ return v>0?'up':(v<0?'dn':''); }, pc=function(v){ return (v>0?'+':'')+v.toFixed(2)+'%'; }, ds=function(t){ return new Date(t).toLocaleDateString(L,new Date(a0).getFullYear()!==new Date(b0).getFullYear()?{day:'numeric',month:'short',year:'numeric'}:{day:'numeric',month:'short'}); };
    var it=function(l,v,k,sub){ return '<div><dt>'+tr(l)+'</dt><dd class="'+(k||'')+'">'+v+(sub?'<small>'+sub+'</small>':'')+'</dd></div>'; };
    var yrs=(b0-a0)/(365.25*864e5), ann=yrs>=1?(Math.pow(1+c.g.pct/100,1/yrs)-1)*100:0;
    var g=c.g, h='<div class="fsp-head"><button type="button" class="cw-x" id="fspX" aria-label="'+tr('Close')+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button><span>'+tr(c.l)+'</span><small>'+dF(a0)+' – '+dF(b0)+'</small><div class="fsp-big"><b class="'+cl(g.pct)+'">'+pc(g.pct)+'</b><em>'+sgn(g.pl,2)+'</em></div></div><div class="fsp-body">';
    if(!C.length) h+='<div class="fsp-empty">'+tr('No closed trades in this period.')+'</div>';
    else {
      h+='<dl class="fsp-grid">'+it('Trades',String(C.length))+it('Win rate',(W.length/C.length*100).toFixed(1)+'%','',W.length+' / '+Lo.length)+it('Profit factor',gl>0?(gw/gl).toFixed(2):'∞')+
        it('Best trade',sgn(bt.pl,2),cl(bt.pl),(bt.s?bt.s+' · ':'')+ds(bt.t))+it('Worst trade',sgn(wt.pl,2),cl(wt.pl),(wt.s?wt.s+' · ':'')+ds(wt.t))+it('Average trade',sgn((gw-gl)/C.length,2),cl(gw-gl))+
        it('Best day',pc(bd.pct),cl(bd.pct),ds(bd.k))+it('Worst day',pc(wd.pct),cl(wd.pct),ds(wd.k))+it('Days traded',String(D.length),'',top?tr('Most traded')+': '+top:'')+(yrs>=1?it('Per year (average)',pc(ann),cl(ann),tr('over {} years').replace('{}',yrs.toFixed(1))):'')+'</dl>';
      var ek=function(x){ return String(x).replace(/[<&"]/g,function(c){return {'<':'&lt;','&':'&amp;','"':'&quot;'}[c];}); }, GM=m.groups?m.groups(c.a,c.b,function(t){ return t.symbol||''; }):{}, GK=Object.keys(GM).sort(function(p,q){ return GM[q].pct-GM[p].pct; });
      if(GK.length){ var gx=GK.reduce(function(r,k){ return Math.max(r,Math.abs(GM[k].pct)); },0)||1;
        h+='<div class="fsp-mk"><h4>'+tr('By market')+'</h4>'+GK.map(function(k){ var o=GM[k]; return '<div class="fsp-mr" tabindex="0" data-tip="'+ek(k)+' · '+pc(o.pct)+' · '+sgn(o.pl,2)+' · '+tr('{} trades').replace('{}',o.n)+'"><span>'+ek(k)+'</span><i><b class="'+cl(o.pct)+'" style="width:'+Math.max(2,Math.abs(o.pct)/gx*100).toFixed(1)+'%"></b></i><em class="'+cl(o.pct)+'">'+pc(o.pct)+'</em></div>'; }).join('')+'</div>'; }
      var S=D; if((b0-a0)/864e5<=62){ S=[]; for(var q=new Date(new Date(a0).getFullYear(),new Date(a0).getMonth(),new Date(a0).getDate());q.getTime()<=b0;q.setDate(q.getDate()+1)) S.push(days[q.getTime()]||{k:q.getTime(),n:0,pl:0,pct:0}); } else if(D.length>120) S=D.slice(-120);
      var mx=S.reduce(function(r,x){ return Math.max(r,Math.abs(x.pl)); },0)||1;
      h+='<div class="fsp-ch"><h4>'+tr('Daily results')+'</h4><div class="fsp-bars">'+S.map(function(x){ var hh=x.n?Math.max(2,Math.abs(x.pl)/mx*46):0; return '<i tabindex="0" data-tip="'+dF(x.k)+' · '+(x.n?sgn(x.pl,2)+' · '+pc(x.pct)+' · '+tr('{} trades').replace('{}',x.n):tr('No trades'))+'"><b class="'+(x.pl<0?'dn':'')+'" style="height:'+hh+'%;'+(x.pl<0?'top:50%':'bottom:50%')+';transform-origin:'+(x.pl<0?'top':'bottom')+'"></b></i>'; }).join('')+'</div></div>';
    }
    var upm=Math.floor((Date.now()-(F._dataAt||Date.now()))/60000);
    h+='<p class="fsp-how">'+tr('Time-weighted: deposits and withdrawals never count as profit or loss.')+' <span class="fsp-upd">'+(F._noLive?'':(upm<1?tr('Updated just now'):tr('Updated {} min ago').replace('{}',upm)))+'</span></p></div>';
    var sh=$('fsPop'); if(!sh){ sh=document.createElement('div'); sh.className='pk-sheet op-sheet'; sh.id='fsPop'; sh.hidden=true; sh.innerHTML='<div class="pk-card fsp-card" role="dialog" aria-modal="true"></div>'; document.body.appendChild(sh); sh.addEventListener('click',function(e){ if(e.target===sh||e.target.closest('#fspX')){ sh.hidden=true; document.body.classList.remove('op-lock'); } }); document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&!sh.hidden){ sh.hidden=true; document.body.classList.remove('op-lock'); } }); }
    sh.firstChild.innerHTML=h; sh.firstChild.setAttribute('aria-label',tr(c.l)); sh.hidden=false; document.body.classList.add('op-lock'); var x=$('fspX'); if(x) x.focus();
  }
  F.fsPop=fsPop;
  document.addEventListener('click',function(e){ var b=e.target.closest&&e.target.closest('#fsGrid button.fs-c'); if(!b||!F._fsCells) return; var c=F._fsCells[+b.dataset.fs]; if(c) fsPop(c); });
  var alKind='all', AL0=5, alShow=AL0;
  function activity(){
    var ul=$('alList'); if(!ul) return;
    var d=F.data||{}, rows=[], UA=F.unitPct&&F.unitPct(), MA=F.metrics&&F.metrics();
    (d.closed||[]).forEach(function(t){ if(t.closeTime) rows.push({k:'trade',pc:(t.pl!=null&&F.tradePct)?F.tradePct(t,MA):null,t:t.closeTime,title:(t.symbol||'')+' · '+(String(t.dir||'').toUpperCase()==='SELL'?tr('Sell'):tr('Buy'))+(t.label?' · '+tr(t.label):''),sub:(t.lots!=null?t.lots.toFixed(2)+' lots':''),amt:t.pl}); });
    (F.flows?F.flows():[]).forEach(function(f){ rows.push({k:f.amt>0?'in':'out',t:f.t,title:tr(f.amt>0?'Deposited':'Withdrawn'),sub:'',amt:f.amt}); });
    var esA=F.es&&F.es(); if(esA && esA.deals){ var cpos={}; (d.closed||[]).forEach(function(t){ if(t.positionRef) cpos[String(t.positionRef)]=1; }); var hasOut={}; esA.deals.forEach(function(x){ if(!x.open && x.pos) hasOut[x.pos]=1; });
      esA.deals.forEach(function(x){ if(x.open && x.pl && !(x.pos && (hasOut[x.pos]||cpos[String(x.pos)]))) rows.push({k:'trade',t:x.t,title:tr('Commission')+(x.symbol?' · '+x.symbol:''),sub:tr('Open trades'),amt:x.pl}); }); }
    ((esA&&esA.adj)||[]).forEach(function(x){ var T=String(x.type||''); rows.push({k:'adj',t:x.t,title:tr(/^DIVIDEND/.test(T)?'Dividend':(T==='TAX'?'Tax':(T==='CREDIT'?'Credit':(/^COMMISSION/.test(T)?'Commission':(T==='INTEREST'?'Interest':'Adjustment'))))),sub:'',amt:x.amt}); });
    rows.sort(function(a,b){return b.t-a.t;});
    var list=rows.filter(function(r){return alKind==='all'||r.k===alKind;});
    var IC={trade:'⇅',in:'↓',out:'↑',adj:'±'};
    var fmt=function(ts){ return new Date(ts).toLocaleString((window.FTM_LOCALE||undefined),{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}); };
    ul.innerHTML=list.length?list.slice(0,alShow).map(function(r){
      return '<li><span class="al-ic '+r.k+'">'+IC[r.k]+'</span><div><b>'+String(r.title).replace(/</g,'&lt;')+'</b><small>'+fmt(r.t)+(r.sub?' · '+r.sub:'')+'</small></div><span class="al-amt '+(r.amt>0?'up':(r.amt<0?'dn':''))+'">'+(r.amt==null?'—':((UA&&r.pc!=null)?F.pctS(r.pc):sgn(r.amt,2)))+'</span></li>';
    }).join(''):'<li class="al-empty">'+tr('No activity yet.')+'</li>';
    var xp=$('alXp'); if(xp){ xp.hidden=list.length<=AL0; $('alMore').hidden=list.length<=alShow; $('alLess').hidden=alShow<=AL0; }
  }
  var tabs=$('alTabs'); if(tabs) tabs.addEventListener('click',function(e){ var b=e.target.closest('button'); if(!b) return; tabs.querySelectorAll('button').forEach(function(x){x.classList.toggle('is-on',x===b);}); alKind=b.dataset.k; alShow=AL0; activity(); });
  var mb=$('alMore'); if(mb) mb.addEventListener('click',function(){ alShow+=20; activity(); });
  var lb=$('alLess'); if(lb) lb.addEventListener('click',function(){ alShow=AL0; activity(); var c=lb.closest('.app-card'); if(c&&c.getBoundingClientRect().top<0) c.scrollIntoView({block:'start',behavior:'smooth'}); });
  (function(){
    var tp=document.createElement('div'); tp.className='ftm-tip'; tp.setAttribute('role','tooltip'); tp.hidden=true; document.body.appendChild(tp);
    var cur=null, hT=null, sT=null;
    function place(){
      if(!cur) return; var r=cur.getBoundingClientRect(), tw=tp.offsetWidth, th=tp.offsetHeight;
      var cx=r.left+Math.min(r.width/2,160), x=Math.max(10,Math.min(window.innerWidth-tw-10,cx-tw/2)), y=r.top-th-10, below=y<70;
      if(below) y=Math.min(window.innerHeight-th-10, r.top+Math.min(r.height,56)+10);
      tp.style.left=x+'px'; tp.style.top=y+'px'; tp.style.setProperty('--ax',Math.max(14,Math.min(tw-14,cx-x))+'px'); tp.classList.toggle('below',below);
    }
    function show(el){ clearTimeout(hT); window.__tipShownAt=Date.now(); if(cur&&cur!==el) cur.classList.remove('tip-on'); cur=el; el.classList.add('tip-on'); tp.textContent=tr(el.getAttribute('data-tip')); tp.hidden=false; tp.classList.remove('in'); place(); requestAnimationFrame(function(){ tp.classList.add('in'); }); }
    function hide(now){ clearTimeout(hT); clearTimeout(sT); var go=function(){ if(cur) cur.classList.remove('tip-on'); cur=null; tp.classList.remove('in'); tp.hidden=true; }; if(now) go(); else hT=setTimeout(go,900); }
    document.addEventListener('pointerover',function(e){ if(e.pointerType!=='mouse') return; var el=e.target.closest&&e.target.closest('[data-tip]'); if(!el){ return; } if(el===cur){ clearTimeout(hT); return; } clearTimeout(sT); sT=setTimeout(function(){ show(el); },250); });
    document.addEventListener('pointerout',function(e){ if(e.pointerType!=='mouse') return; var el=e.target.closest&&e.target.closest('[data-tip]'); if(!el||(e.relatedTarget&&el.contains(e.relatedTarget))) return; clearTimeout(sT); if(el===cur) hide(true); });
    document.addEventListener('pointerdown',function(e){ if(e.pointerType==='mouse') return; var hit=document.elementFromPoint(e.clientX,e.clientY), el=(hit&&hit.closest&&hit.closest('[data-tip]'))||(e.target.closest&&e.target.closest('[data-tip]')); if(el && !e.target.closest('button,a,select,input,.cv-wrap,tr')) show(el); else if(cur) hide(true); },{passive:true});
    ['pointerup','pointercancel'].forEach(function(ev){ document.addEventListener(ev,function(e){ if(e.pointerType!=='mouse' && cur) hide(false); },{passive:true}); });
    document.addEventListener('focusin',function(e){ var el=e.target.closest&&e.target.closest('[data-tip]'); if(el && !(cur && cur!==el && el.contains(cur))) show(el); });
    document.addEventListener('focusout',function(){ if(cur) hide(true); });
    var scrollHide=function(){ if(!cur) return; if(Date.now()-(window.__tipShownAt||0)>450) hide(true); else place(); };
    var av=document.getElementById('appView'); if(av) av.addEventListener('scroll',scrollHide,{passive:true});
    window.addEventListener('scroll',scrollHide,{passive:true});
    document.querySelectorAll('[data-tip]').forEach(function(el){ if(!el.hasAttribute('tabindex')) el.setAttribute('tabindex','0'); });
  })();
  (function(){
    var sel=$('stPeriod'), btn=$('stDl'), rng=$('stRange'), iFrom=$('stFrom'), iTo=$('stTo'); if(!sel||!btn) return;
    function iso(t){ var d=new Date(t); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); }
    function day(v,add){ var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||''); return m?new Date(+m[1],+m[2]-1,+m[3]+(add||0)).getTime():null; }
    var picked=false;
    function range(){ var E=events().ev, lo=E.length?iso(E[0].t):iso(Date.now()), hi=iso(Date.now());
      if(iFrom&&iTo){ iFrom.min=iTo.min=lo; iFrom.max=iTo.max=hi; if(!picked||!iFrom.value||!iTo.value){ iFrom.value=lo; iTo.value=hi; } }
      if(rng) rng.hidden=sel.value!=='custom'; }
    sel.addEventListener('change',range);
    [iFrom,iTo].forEach(function(x){ if(x) x.addEventListener('change',function(){ picked=true; }); });
    F.stSetRange=function(f,t){ if(!/^\d{4}-\d{2}-\d{2}$/.test(f||'')||!/^\d{4}-\d{2}-\d{2}$/.test(t||'')) return false; fill(); sel.value='custom'; iFrom.value=f; iTo.value=t; picked=true; range();
      var bar=sel.closest('.st-bar'); if(bar){ bar.scrollIntoView({block:'center',behavior:'smooth'}); btn.classList.add('st-hl'); setTimeout(function(){ btn.classList.remove('st-hl'); },4500); } return true; };
    function esc(x){ return String(x==null?'':x).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
    function events(){
      var d=F.data||{}, es=F.es&&F.es(), ev=[];
      var useE=!!(es && es.deals && es.deals.length && (es.historyTotal==null || (es.rows||0)>=es.historyTotal*0.98));
      if(useE){ es.deals.forEach(function(x){ ev.push({t:x.t,s:x.seq,k:x.open?'fee':'trade',amt:x.pl,sym:x.symbol,side:x.side,lots:x.lots,pos:x.pos}); }); (es.adj||[]).forEach(function(x){ ev.push({t:x.t,s:x.seq,k:'adj',amt:x.amt,type:x.type}); }); }
      else (d.closed||[]).forEach(function(t){ if(t.closeTime&&t.pl!=null) ev.push({t:t.closeTime,k:'trade',amt:t.pl,sym:t.symbol,side:String(t.dir||'').toUpperCase(),lots:t.lots,lab:t.label}); });
      (F.flows?F.flows():[]).forEach(function(f){ ev.push({t:f.t,s:f.seq,k:f.amt>0?'in':'out',amt:f.amt}); });
      ev.sort(function(a,b){return (a.t-b.t)||((a.s||0)-(b.s||0));});
      var m=F.metrics?F.metrics():null, run=m?m.balance:0;
      for(var i=ev.length-1;i>=0;i--){ ev[i].after=run; run-=ev[i].amt; }
      return {ev:ev, start:run};
    }
    function fill(){
      var E=events().ev, seen={}, opts=['<option value="all">'+esc(tr('All time'))+'</option>'];
      var yrs={}; E.forEach(function(e){ yrs[new Date(e.t).getFullYear()]=1; }); Object.keys(yrs).sort().reverse().forEach(function(yk){ opts.push('<option value="Y'+yk+'">'+yk+'</option>'); });
      for(var i=E.length-1;i>=0;i--){ var dt=new Date(E[i].t), k=dt.getFullYear()+'-'+('0'+(dt.getMonth()+1)).slice(-2); if(seen[k]) continue; seen[k]=1; opts.push('<option value="'+k+'">'+esc(dt.toLocaleDateString((window.FTM_LOCALE||undefined),{month:'long',year:'numeric'}))+'</option>'); }
      opts.push('<option value="custom">'+esc(tr('Custom dates'))+'</option>');
      var cur=sel.value; sel.innerHTML=opts.join(''); if(cur && sel.querySelector('option[value="'+cur+'"]')) sel.value=cur; else if(opts.length>2) sel.selectedIndex=1; else sel.selectedIndex=0;
      btn.disabled=!E.length; sel.closest('.st-bar').hidden=!E.length; range();
    }
    function build(){
      var all=events(), E=all.ev, v=sel.value, a=-Infinity, b=Infinity, label=tr('All time');
      if(v.charAt(0)==='Y'){ var yy=+v.slice(1); a=new Date(yy,0,1).getTime(); b=new Date(yy+1,0,1).getTime(); label=String(yy); }
      else if(v==='custom'){ var f1=iFrom&&iFrom.value, t1=iTo&&iTo.value; if(!day(f1)) f1=E.length?iso(E[0].t):iso(Date.now()); if(!day(t1)) t1=iso(Date.now()); if(f1>t1){ var sw=f1; f1=t1; t1=sw; }
        a=day(f1); b=day(t1,1); var dl=function(t){ return new Date(t).toLocaleDateString((window.FTM_LOCALE||undefined),{day:'numeric',month:'short',year:'numeric'}); }; label=dl(a)+' – '+dl(day(t1)); v='C'+f1.replace(/-/g,'')+'-'+t1.replace(/-/g,''); }
      else if(v!=='all'){ var y=+v.slice(0,4), mo=+v.slice(5,7)-1; a=new Date(y,mo,1).getTime(); b=new Date(y,mo+1,1).getTime(); label=new Date(y,mo,1).toLocaleDateString((window.FTM_LOCALE||undefined),{month:'long',year:'numeric'}); }
      var rows=E.filter(function(e){return e.t>=a&&e.t<b;}), before=E.filter(function(e){return e.t<a;});
      var open=before.length?before[before.length-1].after:all.start, close=rows.length?rows[rows.length-1].after:open;
      var rdl=function(t){ return new Date(t).toLocaleDateString((window.FTM_LOCALE||undefined),{day:'numeric',month:'short',year:'numeric'}); };
      var rFrom=isFinite(a)?a:(E.length?E[0].t:Date.now()), rTo=isFinite(b)?Math.min(b-1,Date.now()):Date.now(), range=rdl(rFrom)+' \u2013 '+rdl(rTo);
      var dep=0,wd=0,res=0,adjT=0,nT=0,nW=0,pRes={},pKeys=[]; rows.forEach(function(e,ix){ if(e.k==='in')dep+=e.amt; else if(e.k==='out')wd+=-e.amt; else if(e.k==='adj') adjT+=e.amt; else { res+=e.amt; var pk=e.pos||('#'+ix); if(pRes[pk]===undefined){ pRes[pk]={v:0,c:false}; pKeys.push(pk); } pRes[pk].v+=e.amt; if(e.k==='trade') pRes[pk].c=true; } });
      pKeys.forEach(function(pk){ if(!pRes[pk].c) return; nT++; if(pRes[pk].v>0.004) nW++; });
      var va=(F.viewedAccount&&F.viewedAccount())||{}, cur=(F.data&&F.data.account&&F.data.account.currency)||'';
      var M=function(n){ return money(n,2); }, S=function(n){ return (n>0?'+':(n<0?'-':''))+money(Math.abs(n),2); };
      var fd=function(t){ return new Date(t).toLocaleString((window.FTM_LOCALE||undefined),{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}); };
      var det=function(e){ if(e.k==='adj'){ var T=String(e.type||''); return tr(/^DIVIDEND/.test(T)?'Dividend':(T==='TAX'?'Tax':(T==='CREDIT'?'Credit':(/^COMMISSION/.test(T)?'Commission':(T==='INTEREST'?'Interest':'Adjustment'))))); } if(e.k==='in') return tr('Deposited'); if(e.k==='out') return tr('Withdrawn'); if(e.k==='fee') return tr('Commission')+(e.sym?' · '+e.sym:''); return (e.sym||'')+' · '+(e.side==='SELL'?tr('Sell'):tr('Buy'))+(e.lots!=null?' · '+e.lots.toFixed(2):'')+(e.lab?' · '+tr(e.lab):''); };
      var ref='FTM-'+String(va.accountId||va.number||'').replace(/[^A-Za-z0-9]/g,'').slice(0,8).toUpperCase()+'-'+(v==='all'?'ALL':v.replace('-',''))+'-'+rows.length;
      var dir=document.documentElement.getAttribute('dir')||'ltr', lang=document.documentElement.getAttribute('lang')||'en';
      var css='@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;font-family:Inter,"Segoe UI",Arial,sans-serif;color:#0B1440;font-size:11.5px;-webkit-print-color-adjust:exact;print-color-adjust:exact}'+
        '.hd{background:#0B1440;color:#fff;border-radius:14px;padding:20px 24px;display:flex;justify-content:space-between;align-items:center;gap:16px}.lg{display:flex;align-items:center;gap:10px;font-weight:800;font-size:22px;letter-spacing:-.02em}.lg img{width:36px;height:36px;border-radius:9px}'+
        '.hd h1{margin:0;font-size:18px;color:#E3B62F;font-weight:800}.hd p{margin:4px 0 0;color:rgba(255,255,255,.75);font-size:11px}.meta{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0}'+
        '.meta div{border:1px solid #e3e6f0;border-radius:10px;padding:9px 12px}.meta span,.sum span{display:block;font-size:9.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#6b7393}.meta b{display:block;margin-top:3px;font-size:12px}'+
        '.sum{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:0;border:1px solid #e3e6f0;border-radius:12px;overflow:hidden;margin-bottom:18px}.sum div{padding:12px;border-inline-end:1px solid #e3e6f0}.sum div:last-child{border:0;background:#fbf6e4}.sum b{display:block;margin-top:4px;font-size:14px;font-variant-numeric:tabular-nums}'+
        'table{width:100%;border-collapse:collapse}th{text-align:start;font-size:9.5px;letter-spacing:.06em;text-transform:uppercase;color:#6b7393;border-bottom:2px solid #0B1440;padding:7px 6px}td{padding:7px 6px;border-bottom:1px solid #eceef5;font-variant-numeric:tabular-nums}tr{break-inside:avoid}'+
        '.pf{border:1px solid #e3e6f0;border-radius:12px;padding:14px 14px 10px;margin-bottom:18px;break-inside:avoid}.pf-k{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:10px}.pf-k span{display:block;font-size:9.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#6b7393}.pf-k b{display:block;margin-top:3px;font-size:15px;font-variant-numeric:tabular-nums}.pf-k small{display:block;font-size:10px;color:#6b7393}.pf-c{display:block;width:100%;height:auto}.pf-n{margin:6px 0 0;font-size:10px;color:#6b7393}.pf-n i{display:inline-block;vertical-align:middle;margin:0 4px 0 8px}.pf-n i:first-child{margin-left:0}.pf-n .ln{width:16px;height:2px;background:#0B1440}.pf-n .dt{width:8px;height:8px;border-radius:50%}.pf-n .dt.in{background:#15803d}.pf-n .dt.out{background:#c81e2b}'+
        '.lg .lg-m{width:38px;height:38px;flex:none;display:block}.fl{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid #e3e6f0;border-radius:12px;overflow:hidden;margin:-8px 0 18px}.fl div{padding:10px 12px;border-inline-end:1px solid #e3e6f0}.fl div:last-child{border:0}.fl span{display:block;font-size:9.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#6b7393}.fl b{display:block;margin-top:3px;font-size:13px;font-variant-numeric:tabular-nums}.sh .shd{font-weight:600;color:#6b7393;font-size:11.5px;margin-left:6px}.sh{font-size:13px;margin:6px 0 8px;color:#0B1440}.bm{margin-bottom:18px}.bm tr.tt td{font-weight:800;border-top:2px solid #0B1440}.n{text-align:end;white-space:nowrap}.up{color:#15803d}.dn{color:#c81e2b}.ft{margin-top:18px;padding-top:10px;border-top:2px solid #D4AF37;display:flex;justify-content:space-between;gap:12px;color:#6b7393;font-size:10px}.motto{display:none}@media print{@page{margin:14mm 14mm 18mm}.motto{display:block;position:fixed;left:-14mm;right:-14mm;bottom:-18mm;height:10mm;line-height:10mm;background:#0b1640;color:#D4AF37;text-align:center;font-weight:700;font-size:10pt}}';
      var h='<!doctype html><html lang="'+esc(lang)+'" dir="'+esc(dir)+'"><head><meta charset="utf-8"><title>'+esc(tr('Account statement')+' · '+label)+'</title><style>'+css+'</style></head><body>'+
        '<div class="hd"><div class="lg"><svg class="lg-m" width="38" height="38" viewBox="0 0 38 38" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="38" height="38" rx="10" fill="#1F3A93"/><path d="M4 18 10 11l4 4 6-8" transform="translate(7,7)" fill="none" stroke="#D4AF37" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>FTM</div><div style="text-align:end"><h1>'+esc(tr('Account statement'))+'</h1></div></div>'+
        '<div class="meta"><div><span>'+esc(tr('Client'))+'</span><b>'+esc((F.session&&(F.session.name||F.session.email))||'\u2014')+'</b></div><div><span>'+esc(tr('Client ID'))+'</span><b>'+esc(F._cid||'\u2014')+'</b></div><div><span>'+esc(tr('Account'))+'</span><b>'+esc((va.name||'')+' '+(va.number||''))+'</b></div><div><span>'+esc(tr('Currency'))+'</span><b>'+esc(cur)+'</b></div><div><span>'+esc(tr('Generated'))+'</span><b>'+esc(fd(Date.now()))+'</b></div><div><span>'+esc(tr('Reference'))+'</span><b>'+esc(ref)+'</b></div></div>'+
        '<div class="sum"><div><span>'+esc(tr('Opening balance'))+'</span><b>'+M(open)+'</b></div><div><span>'+esc(tr('Deposits'))+'</span><b class="up">'+S(dep)+'</b></div><div><span>'+esc(tr('Withdrawals'))+'</span><b class="dn">'+S(-wd)+'</b></div><div><span>'+esc(tr('Trading result'))+'</span><b class="'+(res>0?'up':(res<0?'dn':''))+'">'+S(res)+'</b></div>'+(Math.abs(adjT)>=0.005?'<div><span>'+esc(tr('Dividends, tax & adjustments'))+'</span><b class="'+(adjT>0?'up':'dn')+'">'+S(adjT)+'</b></div>':'')+'<div><span>'+esc(tr('Closing balance'))+'</span><b>'+M(close)+'</b></div></div>'+
        (function(){ var fl=+va.floating||0, eq=va.equity!=null?+va.equity:null, n=+va.openPositions||0; if(!(rTo>=Date.now()-864e5)||(Math.abs(fl)<0.005&&!n)) return '';
          return '<div class="fl"><div><span>'+esc(tr('Open trades now'))+'</span><b>'+n+'</b></div><div><span>'+esc(tr('Floating'))+'</span><b class="'+(fl>0?'up':(fl<0?'dn':''))+'">'+S(fl)+'</b></div><div><span>'+esc(tr('Equity'))+'</span><b>'+(eq!=null?M(eq):'\u2014')+'</b></div></div>'; })()+
        (function(){
          var t0=isFinite(a)?a:(E.length?E[0].t:Date.now()), t1=isFinite(b)?Math.min(b,Date.now()):Date.now(); if(t1<=t0) t1=t0+864e5;
          var P=[[t0,open]]; rows.forEach(function(e){ P.push([e.t,e.after]); }); P.push([t1,close]);
          if(Math.abs(open)<0.005&&rows.length){ t0=rows[0].t; P=P.slice(1); if(t1<=t0) t1=t0+864e5; }
          var vals=P.map(function(x){ return x[1]; }), lo=Math.min.apply(null,vals), hi=Math.max.apply(null,vals);
          var hiP=P.reduce(function(m,x){ return x[1]>m[1]?x:m; },P[0]), loP=P.reduce(function(m,x){ return x[1]<m[1]?x:m; },P[0]);
          var pad=(hi-lo)*0.08||Math.max(1,Math.abs(hi)*0.02), y0=lo-pad, y1=hi+pad, W=700, H=210, L=72, R=12, T=12, B=26;
          var X=function(t){ return L+(W-L-R)*(t-t0)/(t1-t0); }, Y=function(v){ return T+(H-T-B)*(y1-v)/(y1-y0); };
          var d='M'+X(P[0][0]).toFixed(1)+' '+Y(P[0][1]).toFixed(1); for(var i=1;i<P.length;i++){ d+=' H'+X(P[i][0]).toFixed(1)+' V'+Y(P[i][1]).toFixed(1); }
          var area=d+' V'+(H-B)+' H'+X(t0).toFixed(1)+' Z', grid='', g=4;
          for(var k=0;k<=g;k++){ var v=y0+(y1-y0)*k/g, yy=Y(v).toFixed(1); grid+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+yy+'" y2="'+yy+'" stroke="#eceef5"/><text x="'+(L-8)+'" y="'+(+yy+4)+'" text-anchor="end" font-size="10" fill="#6b7393">'+esc(money(v,0))+'</text>'; }
          var dl=function(t){ return new Date(t).toLocaleDateString((window.FTM_LOCALE||undefined),{day:'numeric',month:'short',year:'numeric'}); };
          var xl='<text x="'+L+'" y="'+(H-6)+'" font-size="10" fill="#6b7393">'+esc(dl(t0))+'</text><text x="'+(W-R)+'" y="'+(H-6)+'" text-anchor="end" font-size="10" fill="#6b7393">'+esc(dl(t1))+'</text>'+(t1-t0>20*864e5?'<text x="'+((L+W-R)/2)+'" y="'+(H-6)+'" text-anchor="middle" font-size="10" fill="#6b7393">'+esc(dl((t0+t1)/2))+'</text>':'');
          var dots=rows.filter(function(e){ return e.k==='in'||e.k==='out'; }).map(function(e){ return '<circle cx="'+X(e.t).toFixed(1)+'" cy="'+Y(e.after).toFixed(1)+'" r="4" fill="'+(e.k==='in'?'#15803d':'#c81e2b')+'" stroke="#fff" stroke-width="1.5"/>'; }).join('');
          var m=F.metrics?F.metrics():null, sg=(m&&m.seg)?m.seg(isFinite(a)?a:null,isFinite(b)?b:null):null, pc=sg?sg.pct:null;
          var hasF=rows.some(function(e){ return e.k==='in'||e.k==='out'; });
          return '<h2 class="sh">'+esc(tr('Performance'))+' <span class="shd">'+esc(range)+'</span></h2><div class="pf"><div class="pf-k"><div><span>'+esc(tr('Return'))+'</span><b class="'+(pc>0?'up':(pc<0?'dn':''))+'">'+(pc==null?'—':(pc>0?'+':(pc<0?'-':''))+Math.abs(pc).toFixed(2)+'%')+'</b></div><div><span>'+esc(tr('Highest balance'))+'</span><b>'+M(hiP[1])+'</b><small>'+esc(dl(hiP[0]))+'</small></div><div><span>'+esc(tr('Lowest balance'))+'</span><b>'+M(loP[1])+'</b><small>'+esc(dl(loP[0]))+'</small></div></div>'+
            '<svg class="pf-c" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+esc(tr('Account balance'))+'"><defs><linearGradient id="stG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D4AF37" stop-opacity=".28"/><stop offset="1" stop-color="#D4AF37" stop-opacity="0"/></linearGradient></defs>'+grid+(function(){ var cx=(L+W-R)/2, cy=(T+H-B)/2, sz=64; return '<g class="pf-wm" opacity=".08" transform="translate('+(cx-sz-34).toFixed(1)+','+(cy-sz/2).toFixed(1)+')"><rect width="'+sz+'" height="'+sz+'" rx="16" fill="#0B1440"/><path d="M4 17l5-5 4 3 7-8" transform="translate(8,8) scale(2)" fill="none" stroke="#D4AF37" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><text x="'+(sz+12)+'" y="'+(sz/2+16)+'" font-size="46" font-weight="800" letter-spacing="-1.5" fill="#0B1440" font-family="Inter,Segoe UI,Arial,sans-serif">FTM</text></g>'; })()+'<path d="'+area+'" fill="url(#stG)"/><path d="'+d+'" fill="none" stroke="#0B1440" stroke-width="2" stroke-linejoin="round"/>'+dots+xl+'</svg>'+
            '<p class="pf-n"><i class="ln"></i>'+esc(tr('Account balance'))+(hasF?' <i class="dt in"></i>'+esc(tr('Deposit'))+' <i class="dt out"></i>'+esc(tr('Withdrawal')):'')+' · '+esc(tr('Time-weighted: deposits and withdrawals never count as profit or loss.'))+'</p></div>';
        })()+
        (function(){ var by={}, ks=[]; rows.forEach(function(e){ if(e.k!=='trade'&&e.k!=='fee') return; var k=e.sym||'—'; if(!by[k]){ by[k]={n:0,amt:0}; ks.push(k); } by[k].amt+=e.amt; if(e.k==='trade') by[k].n++; });
          if(!ks.length) return ''; ks.sort(function(x,y){ return by[y].amt-by[x].amt; }); var tot=ks.reduce(function(a,k){return a+by[k].amt;},0);
          return '<h2 class="sh">'+esc(tr('By market'))+'</h2><table class="bm"><thead><tr><th>'+esc(tr('Market'))+'</th><th class="n">'+esc(tr('Trades'))+'</th><th class="n">'+esc(tr('Amount'))+'</th></tr></thead><tbody>'+
            ks.map(function(k){ var x=by[k]; return '<tr><td>'+esc(k)+'</td><td class="n">'+x.n+'</td><td class="n '+(x.amt>0?'up':(x.amt<0?'dn':''))+'">'+S(x.amt)+'</td></tr>'; }).join('')+
            '<tr class="tt"><td>'+esc(tr('Trading result'))+'</td><td class="n">'+nT+'</td><td class="n '+(tot>0?'up':(tot<0?'dn':''))+'">'+S(tot)+'</td></tr></tbody></table><h2 class="sh">'+esc(tr('Account activity'))+'</h2>'; })()+
        '<table><thead><tr><th>'+esc(tr('Date'))+'</th><th>'+esc(tr('Details'))+'</th><th class="n">'+esc(tr('Amount'))+'</th><th class="n">'+esc(tr('Running balance'))+'</th></tr></thead><tbody>'+
        rows.map(function(e){ return '<tr><td>'+esc(fd(e.t))+'</td><td>'+esc(det(e))+'</td><td class="n '+(e.amt>0?'up':(e.amt<0?'dn':''))+'">'+S(e.amt)+'</td><td class="n">'+M(e.after)+'</td></tr>'; }).join('')+
        '</tbody></table><div class="motto">Invest today, secure tomorrow.</div><div class="ft"><span>'+esc(tr('Figures come straight from the FTM engine.'))+'</span><span>'+esc(tr('Trades'))+': '+nT+' · '+esc(tr('Win rate'))+': '+(nT?(nW/nT*100).toFixed(2):'0.00')+'%</span></div></body></html>';
      F._stFile='FTM-statement-'+(v==='all'?'all-time':(v.charAt(0)==='Y'?v.slice(1):(v.charAt(0)==='C'?v.slice(1,9)+'-to-'+v.slice(10):v)))+'.pdf';
      return h;
    }
    F.statementHtml=build;
    function printIt(html){
      var fr=document.getElementById('stFrame'); if(fr) fr.remove();
      fr=document.createElement('iframe'); fr.id='stFrame'; fr.setAttribute('aria-hidden','true'); fr.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      document.body.appendChild(fr);
      var doc=fr.contentWindow.document; doc.open(); doc.write(html); doc.close();
      setTimeout(function(){ try{ fr.contentWindow.focus(); fr.contentWindow.print(); }catch(e){} },400);
    }
    function save(blob,name){ F.saveFile(blob,name); }
    F.statementPdf=function(){
      var html=build(), name=F._stFile||'FTM-statement.pdf';
      return new Promise(function(res,rej){
        var fr=document.createElement('iframe'); fr.setAttribute('aria-hidden','true'); fr.style.cssText='position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0';
        document.body.appendChild(fr);
        var w=fr.contentWindow, doc=w.document; doc.open(); doc.write(html.replace('</body>','<script src="/vendor/html2pdf.bundle.min.js"><\/script></body>')); doc.close();
        var tries=0;
        (function wait(){
          if(w.html2pdf){
            var el=doc.body; el.style.width='730px'; el.style.margin='0';
            w.html2pdf().set(w.JSON.parse('{"margin":[8,8,16,8],"image":{"type":"jpeg","quality":0.96},"html2canvas":{"scale":2,"useCORS":true,"backgroundColor":"#ffffff"},"jsPDF":{"unit":"mm","format":"a4","orientation":"portrait"},"pagebreak":{"mode":["css","legacy"],"avoid":"tr"}}')).from(el).toPdf().get('pdf').then(function(pdf){ var n=pdf.internal.getNumberOfPages(); for(var i=1;i<=n;i++){ pdf.setPage(i); var W=pdf.internal.pageSize.getWidth(), H=pdf.internal.pageSize.getHeight(); pdf.setFillColor(11,22,64); pdf.rect(0,H-10,W,10,'F'); pdf.setTextColor(212,175,55); pdf.setFont('helvetica','bold'); pdf.setFontSize(10); pdf.text('Invest today, secure tomorrow.',W/2,H-3.8,{align:'center'}); } }).outputPdf('blob')
              .then(function(b){ fr.remove(); res({blob:b,name:name}); }).catch(function(e){ fr.remove(); rej(e); });
            return;
          }
          if(++tries>80){ fr.remove(); rej(new Error('pdf lib')); return; }
          setTimeout(wait,100);
        })();
      });
    };
    btn.addEventListener('click',function(){
      if(btn.classList.contains('is-busy')) return;
      btn.classList.add('is-busy'); btn.setAttribute('aria-busy','true');
      var done=function(){ btn.classList.remove('is-busy'); btn.removeAttribute('aria-busy'); };
      F.statementPdf().then(function(r){ save(r.blob,r.name); done(); }).catch(function(){ done(); printIt(build()); });
    });
    F._stFill=fill;
  })();
  (function(){
    function fmt(id){ var h=String(id||'').replace(/[^0-9a-fA-F]/g,'').toUpperCase(); return h.length>=10?('FTM-'+h.slice(0,4)+'-'+h.slice(4,10)):null; }
    function cidOf(tok){ try{ var p=JSON.parse(atob(String(tok).split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))); return fmt(p.sub); }catch(e){ return null; } }
    function show(){
      var c=F._cid||'';
      [['appCidW','appCid'],['sbCidW','sbCid'],['acCidW','acCid']].forEach(function(p){ var w=$(p[0]), b=$(p[1]); if(w) w.hidden=!c; if(b) b.textContent=c; });
    }
    F.loadCid=function(){
      var em=F.session&&F.session.email;
      if(!em){ F._cid=null; F._cidFor=null; show(); return; }
      if(F._cidFor===em && F._cid){ show(); return; }
      if(!F.auth||!F.auth.getAccessToken||F._cidBusy) return;
      F._cidBusy=true;
      var fromEngine=(F.remote&&F.remote.ready&&F.remote.ready()&&F.remote.fetchMe) ? F.remote.fetchMe().then(function(j){ if(j&&j.customer_public_id) F.publicId=F.publicId||j.customer_public_id; if(j&&typeof j.client_id==='string'&&/^FTM-[0-9A-Z-]{6,20}$/.test(j.client_id)) return j.client_id; if(j&&j.customer_public_id) return fmt(j.customer_public_id); return null; }).catch(function(){ return null; }) : Promise.resolve(null);
      fromEngine
        .then(function(c){ if(c){ F._cid=c; F._cidFor=em; } show(); }).catch(function(){}).then(function(){ F._cidBusy=false; });
    };
    document.addEventListener('click',function(e){ var b=e.target.closest&&e.target.closest('.cid-copy'); if(!b||!F._cid) return; try{ navigator.clipboard.writeText(F._cid); b.classList.add('is-ok'); setTimeout(function(){ b.classList.remove('is-ok'); },1400); }catch(x){} });
  })();
  (function pkInit(){
    var P=window.FTM&&window.FTM.pk, T=$('pkToast'); if(!T && document.readyState==='loading'){ document.addEventListener('DOMContentLoaded',pkInit); return; } if(!P||!T) return;
    var msg=$('pkToastMsg'), yes=$('pkYes'), no=$('pkNo'), offB=$('pkOff'), offered=false;
    function show(m,mode){ if(mode==='offer'){ yes.disabled=true; P.prepRegister().then(function(){ yes.disabled=false; },function(){ yes.disabled=false; }); } msg.textContent=tr(m); yes.hidden=mode!=='offer'; no.hidden=false; no.textContent=tr(mode==='offer'?'Not now':'Close'); offB.hidden=mode!=='on'; T.hidden=false; requestAnimationFrame(function(){ T.classList.add('in'); }); }
    function hide(){ T.classList.remove('in'); setTimeout(function(){ T.hidden=true; },250); }
    no.addEventListener('click',function(){ if(!yes.hidden){ try{ localStorage.setItem('ftm_pk_no',String(Date.now())); }catch(e){} } hide(); });
    yes.addEventListener('click',function(){ yes.disabled=true; P.register().then(function(){ yes.disabled=false; show('Face ID login is on for this device.','done'); setTimeout(hide,3500); menu(); }).catch(function(e){ yes.disabled=false; if(e&&e.name==='NotAllowedError'){ show('Face ID was cancelled. Tap Turn on to try again.','offer'); return; } show('Face ID could not be turned on. Please try again.','offer'); }); });
    offB.addEventListener('click',function(){ offB.disabled=true; P.off().then(function(){ offB.disabled=false; show('Face ID login is off.','done'); setTimeout(hide,3000); menu(); }).catch(function(){ offB.disabled=false; hide(); }); });
    function menu(){ var any=P.anySupport(); document.querySelectorAll('.um-pk').forEach(function(b){ b.hidden=!any; b.classList.toggle('is-on',P.isOn()); }); }
    document.addEventListener('click',function(e){ var b=e.target.closest&&e.target.closest('.um-pk'); if(!b) return; if(P.isOn()){ show('Face ID login is on for this device.','on'); return; }
      P.supported().then(function(ok){ if(ok){ show('Log in faster next time with Face ID or your fingerprint.','offer'); return; }
        var ua=navigator.userAgent||'', ios=/iPhone|iPad/.test(ua), andr=/Android/.test(ua), inApp=/FBAN|FBAV|Instagram|WhatsApp|Line\/|GSA\/|wv\)/.test(ua);
        show(inApp?'Face ID does not work inside this app. Open ftmwealthnation.com in your phone\'s browser (Safari or Chrome), log in, and turn it on there.':(ios?'Turn on Face ID for your iPhone first (Settings, Face ID & Passcode), then open ftmwealthnation.com in Safari.':(andr?'Turn on fingerprint or face unlock in your phone settings first, then open ftmwealthnation.com in Chrome.':'This computer has no fingerprint or face login. Use Face ID on your phone instead.')),'done');
        try{ fetch('/api/v1/client-log',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ev:'pk_unsupported',reason:inApp?'in_app':(ios?'ios':(andr?'android':'desktop'))})}); }catch(x){} }); });
    var warm=null;
    F.pkOffer=function(){
      menu();
      if(!warm && F.session && F.session.email && !P.isOn()){ P.supported().then(function(ok){ if(!ok||warm) return; P.prepRegister().catch(function(){}); warm=setInterval(function(){ if(F.session&&F.session.email&&!P.isOn()) P.prepRegister().catch(function(){}); else { clearInterval(warm); warm=null; } },100000); }); }
      if(offered || !(F.session&&F.session.email)) return; offered=true;
      var no0=0; try{ no0=+localStorage.getItem('ftm_pk_no')||0; }catch(e){}
      if(P.isOn() || Date.now()-no0<30*864e5) return;
      P.supported().then(function(ok){ if(!ok) return; setTimeout(function(){ if(F.session&&F.session.email&&!P.isOn()) show('Log in faster next time with Face ID or your fingerprint.','offer'); },2500); });
    };
  })();
  var orig=F.render; F.render=function(){ var r=orig.apply(this,arguments); try{ pnl(); riskCard(); liveStrip(); factsheet(); activity(); if(F._stFill) F._stFill(); if(F.loadCid) F.loadCid(); if(F.pkOffer) F.pkOffer(); }catch(e){} return r; };
  try{ pnl(); activity(); if(F._stFill) F._stFill(); }catch(e){}
})();
