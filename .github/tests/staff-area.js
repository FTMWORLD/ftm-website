// FTM staff area: only staff logins (confirmed email) see it and can use it; customers never see it.
// Server part runs api/v1/community.js with mocked Supabase and mail; browser part checks laptop and phone. Run: node .github/tests/staff-area.js (site on :8765)
const path=require('path'), Module=require('module'); let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const BASE=process.argv[2]||'http://localhost:8765';
(async()=>{
  process.env.SUPABASE_SERVICE_ROLE_KEY='k'; process.env.SUPABASE_URL='https://x.supabase.co';
  const files={}, mails=[], linked=[], now=new Date().toISOString();
  const users={tokS:{id:'s1',email:'ftmwebnation@gmail.com',email_confirmed_at:now,created_at:now,last_sign_in_at:now},tokU:{id:'s2',email:'support@ftmwealthnation.com',created_at:now},
    tokC:{id:'c1',email:'tanaya@x.com',email_confirmed_at:now,created_at:now,user_metadata:{full_name:'Tanaya Rao'}},tokD:{id:'c2',email:'marine@x.com',email_confirmed_at:now,created_at:now},tokH:{id:'h1',email:'helper@x.com',email_confirmed_at:now,created_at:now,last_sign_in_at:now}};
  const byId=id=>Object.values(users).find(u=>u.id===id);
  const prof={s1:['auto'],c1:['auto'],c2:['auto']};
  const engine={callEngine:async(path,o)=>{ if(o&&o.method==='POST'&&/\/customer\/accounts$/.test(path)){ linked.push(Object.assign({who:o.authSubject},o.body)); return o.body&&o.body.password==='wrong'?{ok:false,status:400,body:{error:'LOGIN_FAILED',message:'The password was refused by the server.'}}:{ok:true,status:200,body:{account:{id:'acc-new',account_number:o.body.account_number}}}; } if(o&&o.method==='PUT'&&/\/customer\/prop\//.test(path)) return {ok:false,status:404,body:{error:'NOT_FOUND'}}; if(/\/customer\/accounts$/.test(path)) return {ok:true,status:200,body:{ok:true,accounts:o.authSubject==='c1'?[{account_id:'a1',account_number:'2022',name:'DERIV',currency:'USD',balance:'500',equity:'512.5',floating_profit:'12.5',open_positions:1,display_status:'ACTIVE',is_trading:true,risk_tier:'GROWTH',trade_mode:'REAL'},{account_id:'a2',account_number:'4701',name:'DERIV',currency:'USD',balance:'500',equity:'500',display_status:'ACTION_REQUIRED',status_reason:'LOGIN_FAILED',status_text:'Check your password'},{account_id:'f7a',view_only:true,preview:true,display_status:'PAUSED'}]:[]}};
    if(/billing\/status$/.test(path)) return {ok:true,status:200,body:{status:o.authSubject==='s1'?'EXEMPT':'ACTIVE',period_end:new Date(Date.now()+5*864e5).toISOString()}};
    if(/customer\/me$/.test(path)) return {ok:true,status:200,body:{client_id:'FTM-'+o.authSubject.toUpperCase()+'-000000'}};
    if(/\/stats$/.test(path)) return {ok:true,status:200,body:{stats:{growth_pct:2.5,win_rate:60,history:[1,2]}}};
    return {ok:true,status:200,body:{}}; }};
  const fake={createClient:()=>({auth:{getUser:async t=>({data:{user:users[t]||null}}),admin:{getUserById:async id=>({data:{user:byId(id)}}),updateUserById:async(id,o)=>{ Object.assign(byId(id),o); return {data:{},error:null}; },listUsers:async()=>({data:{users:Object.values(users)}})}},
    from:()=>({select:()=>({eq:(c,id)=>({maybeSingle:async()=>({data:{products:prof[id]||[]}})}),range:async()=>({data:Object.keys(prof).map(id=>({id,products:prof[id]}))})}),upsert:async o=>{ prof[o.id]=o.products; return {}; }}),
    storage:{getBucket:async()=>({error:null}),createBucket:async()=>({}),from:()=>({download:async p=>files[p]?{data:{text:async()=>files[p]}}:{error:{message:'nf'}},upload:async(p,b)=>{ files[p]=b.toString(); return {error:null}; },remove:async()=>({}),list:async()=>({data:[]})})}})};
  const orig=Module._load; Module._load=function(r,...a){ if(r==='@supabase/supabase-js') return fake; if(r==='web-push') return {setVapidDetails(){},sendNotification:async()=>({})}; if(/_lib\/engineClient$/.test(r)) return engine; return orig.call(this,r,...a); };
  const Mail=require(path.join(__dirname,'../../api/_lib/mail.js')); Mail.sendMail=async m=>{ mails.push(m); return 'test'; };
  const H=require(path.join(__dirname,'../../api/v1/community.js'));
  const call=(tok,body)=>new Promise(res=>{ const r={s:0,setHeader(){},status(c){this.s=c;return this;},json(j){res([this.s,j]);},end(){res([this.s,null]);}}; H({method:'POST',headers:{authorization:'Bearer '+tok},body:Object.assign({action:'staff'},body)},r); });
  let r=await call('tokC',{op:'check'}); ok(r[0]===403,'a customer is refused by the server (no staff area)');
  r=await call('tokU',{op:'check'}); ok(r[0]===403,'a staff address whose email is not confirmed is refused');
  r=await call('tokS',{op:'check'}); ok(r[0]===200&&r[1].staff,'the FTM mailbox login is staff');
  r=await call('tokC',{op:'email',template:'custom',emails:['marine@x.com'],subject:'x',title:'x',text:'x'}); ok(r[0]===403&&mails.length===0,'a customer cannot send emails');
  r=await call('tokC',{op:'post',text:'fake FTM news'}); ok(r[0]===403,'a customer cannot post as FTM');
  r=await call('tokS',{op:'overview'}); ok(r[0]===200&&r[1].logins===5&&r[1].new_24h===5,'overview shows logins and new sign-ups');
  r=await call('tokS',{op:'email',template:'copying_resumed',emails:'tanaya@x.com\nnobody@x.com',account:'2022'});
  ok(r[1].results[0].status==='sent'&&r[1].results[1].status==='no FTM account'&&/Hello Tanaya/.test(mails[0].html)&&/maintenance/.test(mails[0].html)&&/account 2022/.test(mails[0].html)&&/Invest today, secure tomorrow\./.test(mails[0].html),'copying-resumed email in the FTM design; unknown addresses are reported');
  r=await call('tokS',{op:'email',template:'copying_resumed',emails:['tanaya@x.com'],account:'2022'}); ok(r[1].results[0].status==='already sent in the last 12 hours'&&mails.length===1,'no double email to the same account');
  r=await call('tokS',{op:'email',template:'custom',emails:['marine@x.com'],subject:'New markets',title:'Two new markets',text:'Hello world.\n\nSecond <b>paragraph</b>.',button:'Open FTM',link:'https://www.ftmwealthnation.com/'});
  const m=mails[1]||{}; ok(r[1].results[0].status==='sent'&&m.subject==='New markets'&&/Two new markets/.test(m.html)&&!/<b>paragraph/.test(m.html)&&/Second/.test(m.html)&&/Open FTM/.test(m.html)&&/#0b1640/.test(m.html),'own message: FTM design, text escaped, button');
  r=await call('tokS',{op:'email',template:'custom',emails:['marine@x.com'],subject:'x',title:'y',text:'z',button:'Click',link:'https://evil.example/'}); ok(!/evil\.example/.test(mails[2].html),'buttons only link to the FTM website');
  r=await call('tokS',{op:'post',text:'Service update: everything is restored.',pin:true}); const P=JSON.parse(files['posts.json']).posts; ok(r[0]===200&&P.length===1&&P[0].ftm&&P[0].pin,'post appears as an official, pinned FTM post');
  const SH=require(path.join(__dirname,'../../api/v1/staff.js'));
  const sc0=(tok,body)=>new Promise(res=>{ const r={s:0,setHeader(){},status(c){this.s=c;return this;},json(j){res([this.s,j]);},end(){res([this.s,null]);}}; SH({method:'POST',headers:{authorization:'Bearer '+tok},body},r); });
  // the dangerous moment: a console change asks for the emailed code once (api/_lib/step2.js)
  const sc=async(tok,body)=>{ let r=await sc0(tok,body); if(r[1]&&r[1].error==='CODE_SENT'){ const c=/code: (\d{6})/.exec(mails.pop().subject)[1]; r=await sc0(tok,Object.assign({},body,{code:c})); } return r; };
  r=await sc('tokC',{op:'dashboard'}); ok(r[0]===403,'staff console: customers are refused');
  r=await sc('tokS',{op:'dashboard',force:true}); const d=r[1]||{};
  users.tokH.created_at=now;
  ok(r[0]===200&&d.stats.paying===3&&d.stats.accounts===2&&d.stats.trading===1&&d.money.USD&&d.money.USD.equity===1012.5,'board: paying customers, connected accounts (master preview left out), money under copy '+JSON.stringify(d.stats&&{p:d.stats.paying,a:d.stats.accounts}));
  ok(d.days.length===30&&d.days[29].signups===5,'board: sign-ups per day for 30 days');
  { const fe=(d.free||[]).map(x=>x.email); ok(Array.isArray(d.free)&&fe.length===d.stats.free&&!fe.includes('tanaya@x.com')&&(d.free||[]).every(x=>x.email&&'joined' in x&&'last' in x),'board: the free accounts list (every login without a plan, with email, name, joined, last login) '+fe.join(',')); }
  ok(!(d.problems||[]).some(x=>x.kind==='billing'),'billing EXEMPT (FTM house accounts) is not a problem');
  const kinds=(d.problems||[]).map(x=>x.kind).sort().join(',');
  ok(/account/.test(kinds)&&/renewal/.test(kinds)&&(d.problems||[]).some(x=>x.kind==='account'&&/4701/.test(x.title)),'problems: account needing attention and plans ending soon are found ('+kinds+')');
  r=await sc('tokS',{op:'lookup',q:'4701'}); ok(r[0]===200&&r[1].customer.email==='tanaya@x.com'&&r[1].customer.client_id==='FTM-C1-000000','lookup by account number');
  r=await sc('tokS',{op:'lookup',q:'FTM-C1-000000'}); ok(r[0]===200&&r[1].customer.email==='tanaya@x.com','lookup by client ID');
  r=await sc('tokS',{op:'lookup',q:'TANAYA@x.com'}); const c=r[1].customer; ok(r[0]===200&&c.accounts.length===3&&c.billing.status==='ACTIVE'&&c.name==='Tanaya Rao','lookup by email: accounts, billing, name');
  r=await sc('tokS',{op:'account_stats',uid:'c1',account_id:'a1'}); ok(r[0]===200&&r[1].stats.growth_pct===2.5&&!('history' in r[1].stats),'full statistics of one account');
  r=await sc('tokS',{op:'act',uid:'c1',do:'signout_all'}); ok(r[0]===200&&users.tokC.app_metadata&&users.tokC.app_metadata.ftm_revoked_at,'sign out every device');
  r=await sc('tokS',{op:'act',uid:'c2',do:'email',subject:'Hi',title:'Hello',text:'Body'}); ok(r[0]===200&&mails[mails.length-1].to==='marine@x.com','email one customer');
  r=await sc('tokS',{op:'broadcast',segment:'paying',channel:'email',dry:true}); ok(r[1].count===3,'group count: paying customers');
  const before=mails.length; r=await sc('tokS',{op:'broadcast',segment:'paying',channel:'email',subject:'News',title:'Big news',text:'Hello all'}); ok(r[1].left===0&&mails.length-before===3,'group email sent to every paying customer');
  r=await sc('tokS',{op:'broadcast',segment:'paying',channel:'email',subject:'News',title:'Big news',text:'Hello all',id:r[1].id}); ok(mails.length-before===3,'resuming a finished group send sends nothing twice');
  // team and roles
  r=await sc('tokH',{op:'dashboard'}); ok(r[0]===403,'team: someone not on the team is refused');
  r=await sc('tokS',{op:'team_add',email:'helper@x.com',role:'support',name:'Ada'}); ok(r[0]===200&&/support/.test(r[1].message)&&/staff console/.test(mails[mails.length-1].subject),'team: the owner adds a support member, who gets an email');
  r=await call('tokH',{op:'check'}); ok(r[0]===200&&r[1].role==='support','team: the new member is recognised as support');
  r=await sc('tokH',{op:'board_get'}); ok(r[0]===403,'Shares: support staff cannot read the shareholders');
  r=await sc('tokH',{op:'fin_get'}); ok(r[0]===200,'Finance: support staff can view it');
  r=await sc('tokH',{op:'fin_save',items:[]}); ok(r[0]===403,'Finance: only owners (or someone given the right) can change it');
  r=await sc('tokH',{op:'aff_master',code:'X'}); ok(r[0]===403,'Affiliates: only owners (or someone given the right) can make a master affiliate');
  r=await sc('tokH',{op:'team_add',email:'x@y.com',role:'support'}); ok(r[0]===403,'Team: support cannot add members');
  r=await sc('tokS',{op:'team_perms',email:'helper@x.com',perms:['finance','bogus']}); ok(r[0]===200,'Team: the owner gives a member the finance right');
  r=await sc('tokH',{op:'fin_save',items:[]}); ok(r[0]===200,'Finance: with the right given, they can change it');
  r=await sc('tokS',{op:'team_perms',email:'helper@x.com',perms:[]}); ok(r[0]===200,'Team: the owner takes the right back');
  /* FTM prop onboarding (owner 31 December 2026: a member paid in USDT and the console had nowhere to see it, link the
     bought account to them, or tell them). The link is made in the engine AS the member; the website keeps the login
     number, never the password; the member is emailed; and only finance may do it. */
  { const Prop=require(path.join(__dirname,'../../api/_lib/prop.js')), ADM=fake.createClient();
    const doc=await Prop.get(ADM); doc.orders=[{id:'ord000001',email:'tanaya@x.com',size:'100',style:'grow',fee:1000,cur:'EUR',at:now,paid:'confirmed',paidAt:now,stage:'paid',via:'usdt',ref:'crypto_x1'},
      {id:'ord000002',email:'marine@x.com',size:'50',style:'bal',fee:500,cur:'EUR',at:now,paid:'await',stage:'paid',via:'transfer',payer:'A Member',country:'NG'}];
    await Prop.save(ADM,doc,'test');
    r=await sc('tokS',{op:'prop_list'}); ok(r[0]===200&&r[1].orders.length===2&&r[1].needs&&r[1].needs.toConfirm===1&&r[1].needs.toLink===1&&r[1].canLink===true&&Array.isArray(r[1].sizes)&&r[1].sizes.some(z=>z.k==='50'),
      'FTM prop: the list says what waits for a person (one payment to confirm, one paid account to link) and the sizes FTM sells, 50,000 among them');
    r=await sc('tokH',{op:'prop_link',id:'ord000001',server:'Firm-Server02',login:'7772222',password:'secret-1',kind:'prop'}); ok(r[0]===403,'FTM prop: support staff cannot link an account');
    r=await sc('tokS',{op:'prop_stage',id:'ord000001',stage:'live'}); ok(r[0]===400&&r[1].error==='LINK_FIRST','FTM prop: nobody can call an account "trading" by hand; live comes from the link alone');
    r=await sc('tokS',{op:'prop_link',id:'ord000001',server:'Firm-Server02',login:'77x',password:'secret-1'}); ok(r[0]===400&&r[1].error==='LOGIN_NEEDED','FTM prop: the login is digits, and a wrong one has its own reason');
    r=await sc('tokS',{op:'prop_link',id:'ord000001',server:'Firm-Server02',login:'7772222',password:'wrong',kind:'prop'}); ok(r[0]===502&&r[1].error==='ENGINE_REFUSED'&&r[1].code==='LOGIN_FAILED'&&/password/.test(r[1].message),
      'FTM prop: when the engine refuses the credentials the console is told why, and nothing is written');
    let d2=await Prop.get(ADM); ok(d2.orders[0].stage==='paid'&&!d2.orders[0].account,'FTM prop: a refused link leaves the order as it was');
    const m0=mails.length;
    r=await sc('tokS',{op:'prop_link',id:'ord000001',server:'Firm-Server02',login:'7772222',password:'secret-1',kind:'prop',style:'grow'});
    ok(r[0]===200&&r[1].ok&&r[1].account.number==='7772222'&&r[1].account.kind==='prop'&&/not yet/.test(r[1].engineProp),'FTM prop: the owner links the bought account; the engine\'s prop service not being built is said, not hidden ('+JSON.stringify(r[1]).slice(0,120)+')');
    const L=linked[linked.length-1]; ok(L&&L.who==='c1'&&L.account_number==='7772222'&&L.broker_server==='Firm-Server02'&&L.password==='secret-1'&&L.risk_tier==='GROWTH','FTM prop: the engine was asked to connect the account AS the member, with the password and the risk tier');
    d2=await Prop.get(ADM); const o1=d2.orders.find(x=>x.id==='ord000001');
    ok(o1.stage==='live'&&o1.account==='7772222'&&o1.accountId==='acc-new'&&o1.kind==='prop'&&o1.linkedBy==='ftmwebnation@gmail.com'&&!JSON.stringify(d2).includes('secret-1'),'FTM prop: the order is live with the login number, the engine id, the kind and who linked it; the password is nowhere in the record');
    const lm=mails.slice(m0).find(m=>m.to==='tanaya@x.com'); ok(lm&&/100,000 account is trading/.test(lm.subject)&&/7772222/.test(lm.html)&&/open=prop/.test(lm.html),'FTM prop: the member is emailed that the account is trading, with a button to their prop page');
    r=await sc('tokS',{op:'prop_list'}); ok(r[0]===200&&r[1].needs.toLink===0&&r[1].needs.toConfirm===1,'FTM prop: after the link only the transfer still waits');
    /* a transfer confirmed by hand emails the member the same as the webhook does */
    const m1=mails.length; r=await sc('tokS',{op:'prop_paid',id:'ord000002',paid:'confirmed'}); const pm=mails.slice(m1).find(m=>m.to==='marine@x.com');
    ok(r[0]===200&&pm&&/50,000 account is on the way/.test(pm.subject),'FTM prop: confirming a transfer tells the member their account is on the way');
    /* a normal account linked for a member without an order: no prop row, a plain email */
    const m2=mails.length; r=await sc('tokS',{op:'prop_link',email:'tanaya@x.com',server:'DerivSVG-Server-02',login:'3033',password:'secret-2',kind:'normal',style:'bal'});
    d2=await Prop.get(ADM); const nm=mails.slice(m2).find(m=>m.to==='tanaya@x.com');
    ok(r[0]===200&&r[1].account.kind==='normal'&&d2.orders.length===2&&nm&&/3033 is connected/.test(nm.subject)&&linked[linked.length-1].risk_tier==='BALANCED','FTM prop: a normal account is connected as the member too, with no prop row and its own email');
    r=await sc('tokS',{op:'prop_link',email:'nobody@example.test',server:'Srv',login:'4044',password:'secret-3'}); ok(r[0]===404&&r[1].error==='MEMBER_NOT_FOUND','FTM prop: an account can only be linked to someone who has an FTM account '+JSON.stringify(r[1]));
    /* A crypto order the chain has not matched (owner 31 December 2026, the screenshot of a tab at zero while the coin
       was in the wallet): it is on the tab, counted as a payment to confirm, and a person confirms or refuses it. */
    { const U=require(path.join(__dirname,'../../api/_lib/usdt.js')); const ud=await U._load(ADM);
      ud.list.push({id:'abc123abc123',email:'kofi@x.com',name:'K Member',kind:'prop',prop:{size:'100',style:'grow'},eur:1000,list:1000,discount:0,rate:1.1,coin:'usdt',amount:'1100.07',usdt:'1100.07',at:now,status:'open',received:0,txs:[],lang:'en'});
      ud.unmatched=[{tx:'a'.repeat(64),coin:'usdt',amount:1100,at:now,from:'TXfrom'}]; await U._save(ADM,ud);
      r=await sc('tokS',{op:'prop_list'}); const cr=r[1].crypto||{};
      ok(r[0]===200&&cr.orders&&cr.orders.length===1&&cr.orders[0].id==='abc123abc123'&&cr.orders[0].status==='open'&&cr.unmatched.length===1&&r[1].needs.toConfirm===1&&r[1].sweep&&'ok' in r[1].sweep,
        'crypto on the prop tab: the open USDT order and the coin that arrived without an order are listed, the order counts as a payment to confirm, and the chain was read first '+JSON.stringify({n:r[1].needs,sw:r[1].sweep}).slice(0,160));
      r=await sc('tokH',{op:'crypto_paid',id:'abc123abc123'}); ok(r[0]===403,'crypto on the prop tab: support cannot confirm a payment');
      r=await sc('tokS',{op:'crypto_paid',id:'abc123abc123',tx:'zz'}); ok(r[0]===400&&r[1].error==='TX','crypto on the prop tab: a wrong transaction id has its own reason');
      const m3=mails.length; r=await sc('tokS',{op:'crypto_paid',id:'abc123abc123',note:'seen in the wallet'});
      const km=mails.slice(m3).find(m=>m.to==='kofi@x.com'); const ud2=await U._load(ADM); const uo=ud2.list.find(o=>o.id==='abc123abc123'); d2=await Prop.get(ADM); const po=d2.orders.find(o=>o.ref==='crypto_abc123abc123');
      ok(r[0]===200&&r[1].ok&&r[1].grant&&r[1].grant.granted&&uo.status==='paid'&&uo.byHand&&uo.byHand.by==='ftmwebnation@gmail.com'&&uo.byHand.note==='seen in the wallet',
        'crypto on the prop tab: confirmed by hand, under the name of who did it '+JSON.stringify(r[1]).slice(0,120));
      ok(po&&po.paid==='confirmed'&&po.stage==='paid'&&po.size==='100'&&po.style==='grow'&&po.via==='usdt'&&/by hand/.test(po.note),'crypto on the prop tab: the paid prop order is written once, ready to buy and link');
      ok(km&&/100,000 account is on the way/.test(km.subject),'crypto on the prop tab: the member is emailed that the account is on the way');
      r=await sc('tokS',{op:'crypto_paid',id:'abc123abc123'}); ok(r[0]===200&&r[1].already,'crypto on the prop tab: confirming twice writes nothing twice');
      r=await sc('tokS',{op:'prop_list'}); ok(r[1].crypto.orders.length===0&&r[1].needs.toConfirm===0&&r[1].orders.some(o=>o.ref==='crypto_abc123abc123'),'crypto on the prop tab: after the confirmation the order waits only for the account');
      ud2.list.push({id:'def456def456',email:'ama@x.com',name:'A Member',kind:'prop',prop:{size:'50',style:'bal'},eur:500,list:500,discount:0,rate:1.1,coin:'usdt',amount:'550.03',usdt:'550.03',at:now,status:'open',received:0,txs:[],lang:'en'}); await U._save(ADM,ud2);
      r=await sc('tokS',{op:'crypto_refuse',id:'def456def456'}); const ud3=await U._load(ADM); ok(r[0]===200&&ud3.list.find(o=>o.id==='def456def456').status==='refused','crypto on the prop tab: a refused order is closed under the name of who refused it');
      r=await sc('tokS',{op:'crypto_refuse',id:'abc123abc123'}); ok(r[0]===400&&r[1].error==='ALREADY_PAID','crypto on the prop tab: a paid order cannot be refused'); }
    await Prop.save(ADM,{orders:[],requests:[]},'test'); }
  // owner 3 Dec 2026: "See shares" is a right of its own; "Change shares" includes seeing
  r=await sc('tokS',{op:'team_perms',email:'helper@x.com',perms:['shares_view']}); ok(r[0]===200,'Team: the owner gives "See shares" only');
  r=await sc('tokH',{op:'board_get'}); ok(r[0]===200&&Array.isArray(r[1].holders),'Shares: with "See shares" they can read the shareholders');
  r=await sc('tokH',{op:'board_save',doc:{holders:[]}}); ok(r[0]===403,'Shares: with "See shares" only they cannot change anything');
  r=await sc('tokS',{op:'team_perms',email:'helper@x.com',perms:['shares']}); r=await sc('tokH',{op:'board_save',doc:{holders:[{name:'Ada',email:'ada@x.com',share:1}]}}); ok(r[0]===200,'Shares: with "Change shares" they can save');
  r=await sc('tokH',{op:'board_get'}); ok(r[0]===200&&r[1].holders.length===1&&'has_login' in r[1].holders[0],'Shares: each holder with an email says whether an FTM login exists for it');
  r=await sc('tokS',{op:'team_perms',email:'helper@x.com',perms:[]});
  r=await sc('tokH',{op:'dashboard'}); ok(r[0]===200&&r[1].payments===null,'support: sees the board but not payments');
  r=await sc('tokH',{op:'broadcast',segment:'paying',channel:'email',dry:true}); ok(r[0]===200,'support: can see and write group messages (owner 2 Dec)');
  r=await call('tokH',{op:'post',text:'x'}); ok(r[0]===403,'support: no FTM news posts');
  r=await sc('tokH',{op:'team'}); ok(r[0]===200,'support: can see the team (owner 2 Dec), not change it');
  r=await sc('tokS',{op:'team_add',email:'ftmwebnation@gmail.com',role:'support'}); ok(r[1].error==='FIXED_OWNER','team: the FTM mailbox owner can never be removed or demoted');
  r=await sc('tokS',{op:'team_role',email:'helper@x.com',role:'staff'}); r=await sc('tokH',{op:'broadcast',segment:'paying',channel:'email',dry:true}); ok(r[0]===200,'team: promoted to staff, group tools open');
  r=await sc('tokS',{op:'team'}); ok(r[1].members.some(m=>m.email==='ftmwebnation@gmail.com'&&m.fixed)&&r[1].members.some(m=>m.email==='helper@x.com'&&m.role==='staff'&&m.name==='Ada'),'team: list shows permanent owner and members');
  /* Owner 18 December 2026: "I tried to set my salary again, and my job title and everything. But when I click
     set, even after putting the code from the email, it doesn't show anything ... nothing works." The FTM owner
     has no stored row at all - the Team list draws him from the owners list - so every save on his own row
     answered NOT_FOUND and the page said nothing. A seat is made the moment one is needed. */
  r=await sc('tokS',{op:'team_pay',email:'ftmwebnation@gmail.com',amount:1234,cur:'EUR',cycle:'month'});
  ok(r[0]===200&&/1234 EUR a month/.test(r[1].message||''),'team: the FTM owner can set his own salary although he has no stored row '+JSON.stringify(r[1]));
  r=await sc('tokS',{op:'team_job',email:'ftmwebnation@gmail.com',title:'Chief executive',kind:'employee',status:'active',started:'2026-10-05'});
  ok(r[0]===200,'team: and his job title and start date save too '+JSON.stringify(r[1]));
  r=await sc('tokS',{op:'team'});
  { const m0=(r[1].members||[]).filter(m=>m.email==='ftmwebnation@gmail.com')[0]||{};
    ok(m0.salary&&+m0.salary.amount===1234&&m0.job&&m0.job.title==='Chief executive','team: the salary and the contract are on his row afterwards '+JSON.stringify({s:m0.salary,j:m0.job&&m0.job.title})); }
  r=await sc('tokS',{op:'payout_list'});
  { const row=((r[1]||{}).staff||[]).filter(x=>x.email==='ftmwebnation@gmail.com')[0]||{};
    ok(r[0]===200&&row.due>0&&row.owed>0&&Array.isArray(row.paid)&&row.cur==='EUR','Finance: the pay FTM still owes its own people is counted for the money-out record '+JSON.stringify({due:row.due,owed:row.owed})); }
  r=await sc('tokS',{op:'team_paid',email:'ftmwebnation@gmail.com',amount:1234,cur:'EUR',date:new Date().toISOString().slice(0,10),note:'Paid from Finance'});
  ok(r[0]===200&&/Paid 1234 EUR/.test(r[1].message||''),'Finance: marking the salary paid is recorded on his row '+JSON.stringify(r[1]));
  r=await sc('tokS',{op:'payout_list'});
  { const row=((r[1]||{}).staff||[]).filter(x=>x.email==='ftmwebnation@gmail.com')[0]||{};
    ok(row.paidTotal===1234&&row.paid.length===1&&row.paid[0].note==='Paid from Finance','Finance: and the payment stays in the record of what FTM has paid '+JSON.stringify({t:row.paidTotal,n:(row.paid||[]).length})); }
  r=await sc('tokS',{op:'team_pay',email:'ftmwebnation@gmail.com',amount:'',cur:'EUR'});
  r=await sc('tokS',{op:'team_remove',email:'helper@x.com'}); ok(r[0]===200&&users.tokH.app_metadata&&users.tokH.app_metadata.ftm_revoked_at,'team: removing a member signs them out');
  r=await call('tokH',{op:'check'}); ok(r[0]===403,'team: a removed member has no access');
  // upgrade-to-2,000 email
  r=await sc('tokS',{op:'dashboard',force:true}); ok((r[1].problems||[]).some(x=>x.kind==='small'&&/2022/.test(x.title)&&x.fix==='email_topup'),'problems: an account below 2,000 is listed with the upgrade email as its fix');
  r=await sc('tokS',{op:'broadcast',segment:'small',channel:'email',dry:true}); ok(r[1].count===1,'group "an account below 2,000" counts the right customers');
  let mb=mails.length; r=await sc('tokS',{op:'broadcast',segment:'small',channel:'email',template:'topup2000'}); const tm=mails[mails.length-1]||{};
  ok(r[1].sent===1&&mails.length-mb===1&&/why we recommend 2,000/.test(tm.subject)&&/Account <b>2022<\/b>: <b>500\.00 USD/.test(tm.html)&&/about 4 in 10/.test(tm.html)&&/5 to 10 times the risk/.test(tm.html)&&tm.html.length<9000&&/I have topped up/.test(tm.html)&&/Invest today, secure tomorrow\./.test(tm.html)&&!/Deriv/i.test(tm.html),'upgrade email: FTM design, the customer\'s own account and balance, no broker named');
  mb=mails.length; r=await sc('tokS',{op:'broadcast',segment:'small',channel:'email',template:'topup2000'}); ok(r[1].skipped===1&&mails.length===mb,'the upgrade email is never sent twice within 30 days');
  r=await sc('tokS',{op:'act',uid:'c1',do:'email_topup'}); ok(/Already sent/.test(r[1].message),'one-customer send also respects the 30 days');
  r=await sc('tokS',{op:'act',uid:'c2',do:'email_topup'}); ok(r[1].error==='NO_ACCOUNT_BELOW_2000','no upgrade email for a customer without a small account');
  r=await sc('tokS',{op:'broadcast',segment:'paying',channel:'email',template:'topup2000'}); ok(r[1].error==='TOPUP_ONLY_FOR_SMALL','the upgrade email cannot go to the wrong group');
  r=await sc('tokS',{op:'log'}); ok(r[1].items.length>=3&&r[1].items[0].by==='ftmwebnation@gmail.com','every staff action is in the activity log');
  // browser
  let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
  const b=await pw.chromium.launch();
  const DASH={ok:true,at:new Date().toISOString(),crawl_ms:2100,stats:{customers:128,paying:41,investors:2,free:85,new_1d:3,new_7d:19,new_30d:60,active_1d:44,active_7d:90,paying_with_account:38,accounts:52,trading:47,open_positions:31,real:40,demo:12,community:57,online:6,posts_7d:14,conversion:32},
    days:Array.from({length:30},(_,i)=>({d:new Date(Date.now()-(29-i)*864e5).toISOString().slice(0,10),signups:i%5,logins:i%7})),money:{USD:{balance:1234567.89,equity:1240000.5,floating:5432.1,accounts:40},EUR:{balance:20000,equity:20100,floating:100,accounts:12}},
    by_status:{ACTIVE:47,ACTION_REQUIRED:3,PAUSED:2},by_tier:{GROWTH:30,BALANCED:15,CONSERVATIVE:7},by_broker:{DERIV:50,Exness:2},payments:{mtd:{EUR:12495},d30:{EUR:18990},d90:{EUR:40900},count30:9,plans:{Annual:12,'5 Years':4,Lifetime:2},recent:[{at:new Date().toISOString(),email:'tanaya@x.com',plan:'Annual',amount:499,currency:'EUR'}]},
    free:[{uid:'f1',email:'freebie@x.com',name:'Free Person',joined:'2026-11-10T09:00:00Z',last:'2026-11-18T10:00:00Z',confirmed:true},{uid:'f2',email:'quiet@x.com',name:'',joined:'2026-11-01T09:00:00Z',last:null,confirmed:false}],
    accounts:[{email:'tanaya@x.com',uid:'c1',number:'2022',broker:'DERIV',mode:'REAL',currency:'USD',balance:500,equity:512.5,floating:12.5,open:1,status:'ACTIVE',tier:'GROWTH'},{email:'marine@x.com',uid:'c2',number:'4701',broker:'DERIV',mode:'REAL',currency:'USD',balance:500,equity:500,floating:0,open:0,status:'ACTION_REQUIRED',tier:'BALANCED'}],
    problems:[{sev:3,kind:'account',uid:'c2',email:'marine@x.com',title:'Account 4701: Check your password',detail:'LOGIN_FAILED',fix:'lookup'},{sev:2,kind:'no_account',uid:'c3',email:'new@x.com',title:'Paid, but no trading account connected',detail:'Customer since 2026-11-01',fix:'email_connect'}]};
  const CUST={ok:true,customer:{uid:'c1',email:'tanaya@x.com',name:'Tanaya Rao',created:'2026-10-01T00:00:00Z',last_login:new Date().toISOString(),confirmed:true,products:['auto'],client_id:'FTM-0DDE-4EC966',kyc:{country:'IN',full_name:'Tanaya Rao'},billing:{status:'ACTIVE',period_end:'2027-10-01T00:00:00Z'},
    accounts:[{id:'a1',number:'2022',broker:'DERIV',server:'DerivSVG-Server-02',mode:'REAL',currency:'USD',balance:500,equity:512.5,floating:12.5,open:1,status:'ACTIVE',tier:'GROWTH',validated:new Date().toISOString()}],leaderboard:{nickname:'Tanaya',opted_in:true},community:{nickname:'Tanaya',visible:true},company:{shares:{share:8.4,value:16800,price:{cur:'EUR',year:2026,price:2000},dividend:640,paid_out:240,invested:4000,since:'2026-02-01',serial:'FTM-S-0007',revPct:0.42,parts:[{name:'Public shareholders',own:8,slicePct:8,groupPct:4.5},{name:'Founding members',own:0.4,slicePct:80,groupPct:0.5}],rows:[{id:'h1',group:'public',share:8,name:'A Member'},{id:'h2',group:'early',lost:4000,name:'A Member'}],gate:{open:false,need:50000,have:12000,cur:'EUR',name:'income'}},seats:[{title:'Chief tester',unit:'one seat'}],team:{role:'staff',fixed:false,on_list:true,job:{kind:'employment',title:'Tester',started:'2026-03-01',months:10,ends:'2026-12-31',status:'running',notes:''},pay:{salary:{amount:1234,cur:'EUR',cycle:'month'},due:12340,paid:4000,owed:8340,cur:'EUR'}},earn:{status:'open',stars:12,possible:28,days:4,earned:40,paid:10,owed:30,since:'2026-12-01'},aff:{code:'TEST1',status:'approved',master:false,members:3,signups:11,earned:300,paid:100,ready:200,cur:'EUR'},prop:{orders:[{at:'2026-11-02T08:00:00Z',size:'25K',paid:'paid',stage:'running'}],requests:[]},payouts:{open:120,paid:40,refused:0,count:2,list:[{at:'2026-12-01T10:00:00Z',amount:120,cur:'EUR',network:'TRC20',state:'open'}]}},can:{owner:true,shares:true,finance:true,team:true,hr:true},push:{devices:2,prefs:{messages:true,trades:false}},devices:[{name:'Chrome on Windows',place:'Lagos, Nigeria',last:new Date().toISOString()}],signed_out_at:null,payments:[{at:'2026-10-01T00:00:00Z',amount:499,currency:'EUR',paid:'paid'}]}};
  const FinLib=require(path.join(__dirname,'../../api/_lib/finance.js'));
  // Owner 17 December 2026: a member asks for their money from the Portfolio; FTM pays it and marks it here.
  const PayLib=require(path.join(__dirname,'../../api/_lib/payout.js'));
  ok(Object.keys(PayLib.NETWORKS).every(k=>/USDT|Bitcoin/.test(PayLib.NETWORKS[k].name))
    &&PayLib.addressOk('TRC20','TJRyWwFs9wTFGZg3JbrVriFbNfCug5tDeC')&&!PayLib.addressOk('TRC20','0x1234')
    &&PayLib.addressOk('BTC','bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq')&&!PayLib.addressOk('BTC','TJRyWwFs9wTFGZg3JbrVriFbNfCug5tDeC'),
    'payouts: only Bitcoin and USDT, and a wallet must fit the network it is sent on');
  ok(PayLib.openOf(PayLib.clean({requests:[{id:'aaaaaa',email:'m@x.com',amount:40,state:'open'},{id:'bbbbbb',email:'m@x.com',amount:10,state:'paid'},{id:'cccccc',email:'o@x.com',amount:99,state:'open'}]}),'m@x.com')===40,
    'payouts: what a member has already asked for and not been paid is held back, and only their own rows');
  ok(FinLib.monthly(FinLib.clean({amount:120,cycle:'year',status:'active'}))===10&&FinLib.monthly(FinLib.clean({amount:10,cycle:'day',status:'planned'}))>300&&FinLib.monthly(FinLib.clean({amount:9,cycle:'month',status:'paused'}))===0&&FinLib.clean({amount:''}).amount===null&&FinLib.SEED.every(x=>FinLib.clean(x).name),'finance: a yearly bill counts 1/12 a month, paused costs count 0, unknown amounts stay empty, never guessed');
  { const sp=FinLib.SPLIT, tot=sp.reduce((n,x)=>n+x.pct,0), d=FinLib.splitOf(500);
    ok(tot===100&&sp.length===6&&d.savings===250&&d.principal===50&&d.public===25&&d.expenditure===150&&d.donations===5&&d.reserve===20,
      'Finance: every euro that enters FTM is divided 50 savings / 30 running / 10 principal / 5 public / 4 reserve / 1 donations ('+tot+' of 100)'); }
  /* Owner 20 December 2026: "I do not see in the finance things related to other form of money FTM has to pay.
     I only see this salary for staff. How about the end daily? How about people who have to pay for prop?"
     Figures only - no real name, no real amount: THIS REPOSITORY IS PUBLIC. */
  const OWES={ok:true,at:new Date().toISOString(),total:1717.5,payable:317.5,held:1400,paid:452.5,
    gates:FinLib.gates({revenue:2101,income:1859.64}),
    kinds:[{k:'shares',name:'Dividends on FTM shares',what:'Each shareholder\u2019s class share.',owed:1000,paid:200,people:2,waiting:2,gate:'dividends',where:'Shares'},
      {k:'pay',name:'Pay FTM owes its people',what:'The salary on each row in Team.',owed:400,paid:100,people:1,waiting:1,gate:'salaries',where:'Team'},
      {k:'earnday',name:'Earn daily',what:'What a member\u2019s stars earned.',owed:7.5,paid:2.5,people:3,waiting:2,gate:null,where:'Earn daily',pot:1},
      {k:'aff',name:'Affiliate commission',what:'Past its 30 holding days.',owed:310,paid:150,people:4,waiting:1,gate:null,where:'Affiliates'},
      {k:'prop',name:'FTM prop',what:'Asked out of a funded account.',owed:0,paid:null,people:1,waiting:0,gate:null,where:'Accounts'}],
    earn:{owed:7.5,paid:2.5,earned:10,people:3,active:2,waiting:2,stars:9,pot:1,
      rows:[{email:'a@example.test',name:'A Member',status:'active',stars:6,earned:7,paid:0,owed:7},
        {email:'b@example.test',name:'B Member',status:'active',stars:3,earned:3,paid:2.5,owed:0.5},
        {email:'c@example.test',name:'C Member',status:'paused',stars:0,earned:0,paid:0,owed:0}]},
    shares:{owed:1000,paid:200,earned:1200,people:2,waiting:2,unlinked:1,
      rows:[{email:'p1@example.test',name:'P One',pct:6,earned:900,paid:100,owed:800},
        {email:'u1@example.test',name:'U One',pct:1.4,earned:300,paid:100,owed:200}]},
    prop:{accounts:2,confirmed:1,claimed:1,refused:0,fees:1000,feesWaiting:2000,owed:0,asked:0,stops:1,done:0,people:2,
      rows:[{at:new Date().toISOString(),email:'m@example.test',size:'100',style:'bal',fee:1000,cur:'EUR',paid:'confirmed',stage:'buying'},
        {at:new Date().toISOString(),email:'n@example.test',size:'200',style:'grow',fee:2000,cur:'EUR',paid:'claimed',stage:'paid'}],
      requests:[{at:new Date().toISOString(),email:'m@example.test',kind:'stop',amount:null,cur:'EUR',state:'open',doneAt:null}]},
    asked:{count:1,amount:120.5,paid:40,paidCount:1}};
  let FINS, BRD, PAYS; const REVL=[{at:new Date().toISOString(),amount:199,currency:'EUR',plan:'Annual',via:'Stripe'},{at:new Date(Date.now()-40*864e5).toISOString(),amount:100,currency:'USD',plan:'Annual',via:'USDT'}]; const BoardLib=require(path.join(__dirname,'../../api/_lib/board.js'));
  for(const [label,vp,staff] of [['laptop customer',{width:1280,height:900},false],['laptop staff',{width:1280,height:900},true],['phone staff',{width:390,height:844},true],['small phone staff',{width:360,height:740},true],['phone support',{width:390,height:844},'support'],['phone customer',{width:390,height:844},false]]){
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); const sent=[];
    if(process.env.CPU){ const cdp=await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate',{rate:+process.env.CPU}); } BRD=BoardLib.clean({}); PAYS=[{id:'pay0001',email:'m@x.com',amount:120.5,cur:'EUR',network:'TRC20',address:'TJRyWwFs9wTFGZg3JbrVriFbNfCug5tDeC',at:new Date(Date.now()-3*36e5).toISOString(),state:'open',doneAt:null},{id:'pay0002',email:'o@x.com',amount:40,cur:'EUR',network:'BTC',address:'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',at:new Date(Date.now()-9*864e5).toISOString(),state:'paid',doneAt:new Date(Date.now()-8*864e5).toISOString()}]; FINS={items:FinLib.SEED.map(FinLib.clean),services:require(path.join(__dirname,'../../api/_lib/services.js')).LIST}; const tab=async t=>{ if(!(await p.isVisible('.stf-tabs [data-t="'+t+'"]'))) await p.click('#stfMenu'); await p.click('.stf-tabs [data-t="'+t+'"]'); }; const openAll=()=>p.evaluate(()=>document.querySelectorAll('.app-view[data-view="staff"] details').forEach(d=>d.open=true));
    const PROPL={ok:true,canLink:staff!=='support',sizes:[{k:'50',size:50000,fee:500},{k:'100',size:100000,fee:1000},{k:'200',size:200000,fee:2000}],needs:{toConfirm:1,toLink:1,asks:0,total:2},
      orders:[{id:'ord000001',email:'m@example.test',size:'100',style:'grow',fee:1000,cur:'EUR',at:now,paid:'confirmed',stage:'paid',via:'usdt',ref:'crypto_x1'},
        {id:'ord000002',email:'n@example.test',size:'50',style:'bal',fee:500,cur:'EUR',at:now,paid:'await',stage:'paid',via:'transfer',payer:'A Member',country:'NG'},
        {id:'ord000003',email:'o@example.test',size:'200',style:'grow',fee:2000,cur:'EUR',at:now,paid:'confirmed',stage:'live',via:'stripe',account:'7772222',kind:'prop',linkedAt:now,engineProp:'ok'}],requests:[],
      crypto:{orders:[{id:'abc123abc123',email:'k@example.test',name:'K Member',kind:'prop',prop:{size:'100',style:'grow'},eur:1000,coin:'usdt',label:'USDT',network:'TRON (TRC-20)',amount:'1100.07',received:0,status:'open',at:now}],
        unmatched:[{tx:'b'.repeat(64),coin:'usdt',amount:1100,at:now}],last:{at:now,open:1,matched:0,log:[]}},sweep:{ok:true,open:1,matched:0,error:null,log:[]}};
    PROPL.needs={toConfirm:2,toLink:1,asks:0,total:3};
    p.on('dialog',d=>d.accept());
    await p.route('**/api/v1/**',async rt=>{ const u=new URL(rt.request().url()), pd=rt.request().postData()||'';
      const J=(st,o)=>rt.fulfill({status:st,contentType:'application/json',body:JSON.stringify(o)});
      if(u.pathname==='/api/v1/community'&&/"action":"staff"/.test(pd)){ const o=JSON.parse(pd); sent.push('c:'+o.op); if(!staff) return J(403,{ok:false,error:'STAFF_ONLY'});
        return J(200,{check:{ok:true,staff:true,role:staff==='support'?'support':'owner'},email:{ok:true,results:[{email:'tanaya@x.com',status:'sent'}]},post:{ok:true,posted:'p1'}}[o.op]); }
      if(u.pathname==='/api/v1/staff'){ const o=JSON.parse(pd); sent.push('s:'+o.op+(o.do?':'+o.do:'')); if(!staff) return J(403,{ok:false,error:'STAFF_ONLY'});
        if(o.op==='dashboard') return J(200,DASH); if(o.op==='lookup') return J(200,CUST); if(o.op==='account_stats') return J(200,{ok:true,stats:{growth_pct:2.5,win_rate:60}}); if(o.op==='export_trades') return J(200,{ok:true,account:{number:'2022',currency:'EUR'},rows:[{position:'p1',open_time:'2026-11-02T08:00:00Z',close_time:'2026-11-02T09:00:00Z',symbol:'XAUUSD',side:'BUY',volume:0.01,open_price:'2650.1',close_price:'2655.3',net_profit:5.2,balance_at_open:500,balance_after_close:505.2,comment:'FTM, 3.7'}]});
        if(o.op==='seats_get') return J(200,{ok:true,seats:BoardLib.clean({seats:BoardLib.SEATS}).seats}); if(o.op==='seats_save') return J(200,{ok:true,seats:o.seats}); if(o.op==='board_get') return J(200,Object.assign({ok:true,updated:null,departments:BoardLib.departments(BRD.holders,FinLib.SPLIT),shareholders:BoardLib.shareholders(BRD.holders)},BRD)); if(o.op==='board_save'){ BRD=BoardLib.clean(o.doc); return J(200,Object.assign({ok:true,updated:new Date().toISOString(),by:'ftmwebnation@gmail.com'},BRD)); } if(o.op==='fin_get') return J(200,Object.assign({ok:true,updated:null},FINS)); if(o.op==='fin_rev') return J(200,{ok:true,split:FinLib.SPLIT,at:new Date().toISOString(),list:REVL}); if(o.op==='fin_save'){ FINS.items=o.items.map(FinLib.clean); return J(200,Object.assign({ok:true,updated:new Date().toISOString(),by:'ftmwebnation@gmail.com'},FINS)); } if(o.op==='prop_list') return J(200,PROPL); if(o.op==='crypto_paid'){ sent.push('cpaid:'+o.id+':'+(o.tx?'tx':'hand')+(o.note?':'+o.note:'')); PROPL.crypto.orders=[]; PROPL.needs.toConfirm=1; return J(200,{ok:true,order:{id:o.id,status:'paid',amount:'1100.07',label:'USDT',received:1100.07},grant:{granted:true}}); } if(o.op==='prop_link'){ sent.push('link:'+o.login+':'+o.kind); return J(200,{ok:true,order:{email:'m@example.test'},account:{id:'acc-new',number:o.login,kind:o.kind},engineProp:'not yet: NOT_FOUND',email:'sent'}); } if(o.op==='payout_list') return J(200,{ok:true,rows:PAYS,networks:{TRC20:{name:'USDT \u00b7 TRON (TRC-20)',coin:'USDT'},BTC:{name:'Bitcoin',coin:'BTC'}},waiting:PAYS.filter(x=>x.state==='open').length,waitingEur:PAYS.filter(x=>x.state==='open').reduce((a,x)=>a+x.amount,0),owes:OWES}); if(o.op==='payout_state'){ const i=PAYS.findIndex(x=>x.id===o.id); if(i>=0){ PAYS[i]=Object.assign({},PAYS[i],{state:o.state,doneAt:new Date().toISOString()}); } return J(200,{ok:true,message:'EUR '+PAYS[i].amount.toFixed(2)+' marked '+o.state+'.'}); } if(o.op==='act') return J(200,{ok:true,message:'Done for test.'}); if(o.op==='broadcast') return J(200,o.dry?{ok:true,count:41}:{ok:true,id:'abc123',total:41,sent:41,failed:0,left:0}); if(o.op==='team') return J(200,{ok:true,me:'ftmwebnation@gmail.com',members:[{email:'ftmwebnation@gmail.com',role:'owner',fixed:true,has_login:true,confirmed:true},{email:'ada@x.com',name:'Ada',role:'support',has_login:false}]}); if(o.op==='team_add') return J(200,{ok:true,message:o.email+' was added as '+o.role+'.'}); if(o.op==='log') return J(200,{ok:true,items:[{at:new Date().toISOString(),by:'ftmwebnation@gmail.com',op:'signout_all',target:'tanaya@x.com',detail:'Signed out'}]});
        if(o.op==='rec'){ const Rc=require(path.join(__dirname,'../../api/_lib/record.js'));
          const old=!!o.to&&o.to<new Date().toISOString().slice(0,10); // a period that ended before today (last year) holds nothing
          const items=old?[]:[{at:new Date().toISOString(),kind:'staff',who:'ftmwebnation@gmail.com',role:'owner',what:'signout_all',target:'tanaya@x.com',detail:'Signed out'},
            {at:new Date().toISOString(),kind:'change',who:'ftmwebnation@gmail.com',role:'owner',what:'board_seats',target:'The executive board',was:'CFO: open',now:'CFO: a new one',detail:'1 seat changed'},
            {at:new Date().toISOString(),kind:'visit',who:'abc123def456',role:'visitor',what:'visit',target:'Home',detail:'first page of the visit · 40 s · from instagram',from:{country:'NG',device:'phone',source:'instagram'}},
            {at:new Date().toISOString(),kind:'member',who:'tanaya@x.com',role:'member',what:'login',target:'Safari on iPhone',detail:'from Lagos, Nigeria'}];
          return J(200,{ok:true,from:o.from==='all'?'2026-12-14':o.from,to:o.to,total:items.length,summary:Rc.summary(items),items:items.slice().reverse()}); } }
      if(u.pathname==='/api/v1/status') return J(200,{ok:true,services:[{name:'Supabase',ok:true,ms:120,detail:null},{name:'Emails',ok:false,ms:300,detail:'mailbox not set'}]});
      if(u.pathname==='/api/v1/fx') return J(200,{ok:true,base:'USD',rates:{USD:1,EUR:0.9}});
      if(/\/customer\/accounts$/.test(u.pathname)) return J(200,{ok:true,accounts:[]});
      if(u.pathname==='/api/v1/staff') return J(404,{ok:false,error:'UNKNOWN_OP_IN_TEST'});
      return J(404,{ok:false}); });
    await p.goto(BASE+'/'); await p.waitForTimeout(800);
    await p.evaluate(()=>{const F=window.FTM;F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve('tok'),signOut:()=>Promise.resolve()});F.session={email:'someone@x.com',products:['auto'],name:'T'};});
    await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))).catch(()=>{}); await p.waitForTimeout(3500);
    const has=await p.evaluate(()=>!!document.querySelector('#appView .nav-staff')&&!!document.querySelector('.app-view[data-view="staff"]'));
    if(!staff){ ok(!has&&sent.join()==='c:check','['+label+'] customers do not see the staff area'); await p.close(); continue; }
    ok(has,'['+label+'] staff see "FTM staff" in the menu');
    await p.click('#appView .nav-staff'); await p.waitForTimeout(900);
    if(staff==='support'){ const sv=await p.evaluate(()=>({team:!document.querySelector('.stf-tabs [data-t="team"]')||!document.querySelector('.stf-tabs [data-t="services"]')||!!document.querySelector('.stf-tabs [data-t="finance"]')||!!document.querySelector('.stf-tabs [data-t="shareholders"]')||!document.querySelector('.stf-tabs [data-t="jobs"]')||!document.querySelector('[data-p="messages"] #ltTitle'),cards:document.querySelectorAll('[data-p="messages"] .app-card').length,badge:document.querySelector('.stf-badge').innerText}));
      ok(!sv.team&&sv.cards>=2&&/Support/i.test(sv.badge),'['+label+'] support: sees every section except Shares, and can write messages and letters '+JSON.stringify(sv));
      await tab('services'); await p.waitForTimeout(600); const ro=await p.evaluate(()=>{ const q=document.querySelector('[data-p="services"]'), b=q.querySelector('#finAdd'); return {note:!!q.querySelector('.stf-ronote'), add:!!b&&b.offsetParent!==null, forms:[...q.querySelectorAll('.stf-fin-f')].filter(f=>f.offsetParent!==null).length}; });
      ok(ro.note&&!ro.add&&ro.forms===0,'['+label+'] support: Finance is view only '+JSON.stringify(ro)); ok(!errs.length,'['+label+'] no script errors '+errs.join(' | ')); await p.close(); continue; }
    await tab('team'); await p.waitForTimeout(500);
    ok(await p.evaluate(()=>document.querySelectorAll('.stf-team tbody tr').length===2&&/permanent/.test(document.querySelector('.stf-team').innerText)&&!!document.querySelector('.stf-team select')),'['+label+'] Team: members listed, the FTM owner is permanent, roles can be changed');
    await p.fill('#stfTE','new@x.com'); await p.selectOption('#stfTR','staff'); await p.click('#stfTAdd'); await p.waitForTimeout(500); ok(/new@x.com was added as staff/.test(await p.textContent('#stfTOut')),'['+label+'] Team: add a staff member');
    ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'['+label+'] Team: no sideways scroll');
    await tab('services'); await p.waitForTimeout(500);
    { const f=await p.evaluate(()=>{ const q=document.querySelector('[data-p="services"]'); return {tiles:q.querySelectorAll('.stf-hero>div').length, folds:[...q.querySelectorAll('.stf-fold>summary .stf-ft')].map(x=>x.textContent), rows:q.querySelectorAll('.stf-finr').length, miss:q.querySelectorAll('.stf-fin-miss').length, groups:[...q.querySelectorAll('.stf-fin-g')].map(x=>x.firstChild.nextSibling?x.childNodes[1].textContent:'' ).join('|'), over:document.documentElement.scrollWidth>innerWidth+1, hero:q.querySelector('.stf-hero').innerText.replace(/\s+/g,' '), list:q.innerText.replace(/\s+/g,' '), all:q.textContent.replace(/\s+/g,' ')}; });
      ok(f.tiles===4&&f.folds.length>=4&&/^Subscriptions/.test(f.folds[0])&&/Advertising/.test(f.folds.join())&&/Salaries/.test(f.folds.join())&&f.rows===20&&f.miss===0&&/Subscribe and earn \(Earn daily\)/.test(f.all)&&/Mandatory per month.*€\d+ – €\d+/i.test(f.hero)&&/Contabo.{0,140}€33 – €150/i.test(f.list)&&/Mandatory\|Important\|Optional/.test(f.groups)&&!f.over,'['+label+'] Finance: mandatory and total per month as ranges (now to when FTM grows), yearly, subscriptions by priority, advertising, salaries; every cost has an amount '+JSON.stringify({tiles:f.tiles,rows:f.rows,miss:f.miss,hero:f.hero})); }
    { const sv=await p.evaluate(()=>{ const q=document.querySelector('[data-p="services"]'), fs=[...q.querySelectorAll('.stf-fold>summary .stf-ft')].map(x=>x.textContent), rows=[...q.querySelectorAll('.stf-svc')]; return {label:document.querySelector('.stf-tabs [data-t="services"]').textContent.trim(), fs, n:rows.length, keys:rows.filter(r=>/\S/.test((r.querySelector('dd:last-of-type')||{}).textContent||'')).length, firstPaid:fs.indexOf('Services we pay for'), free:fs.indexOf('Services that cost nothing'), secret:/sk_live|re_[A-Za-z0-9]{20}|eyJhbGci/.test(q.innerHTML)}; });
      const LIST=require(path.join(__dirname,'../../api/_lib/services.js')).LIST;
      ok(/^Services$/.test(sv.label)&&sv.n===LIST.length&&sv.keys===LIST.length&&sv.firstPaid>-1&&sv.free>sv.firstPaid&&!sv.secret&&LIST.every(x=>x.name&&x.use&&x.plan&&x.cost&&x.key&&['critical','important','optional'].includes(x.level))&&LIST.filter(x=>!x.planned).findIndex(x=>!x.paid)>LIST.filter(x=>x.paid&&!x.planned).length-1&&LIST.length>=40,'['+label+'] Finance and services: every service listed (paid first, then free) with use, importance, plan, cost and where its key or login lives, no key values '+JSON.stringify({label:sv.label,n:sv.n,keys:sv.keys})); }
    await tab('shareholders'); await p.waitForTimeout(400);
    { await p.click('[data-shadd="holders"]'); await p.waitForTimeout(200); const f='[data-new="holders"] '; await p.fill(f+'[data-k="name"]','Ada Test'); await p.fill(f+'[data-k="email"]','ada@example.com'); await p.fill(f+'[data-k="birthday"]','1990-12-24'); await p.fill(f+'[data-k="share"]','25'); await p.fill(f+'[data-k="role"]','Founder'); await p.fill(f+'[data-k="since"]','2021-09');
      await p.click(f+'[data-sh="save"]'); await p.waitForTimeout(500);
      await p.evaluate(()=>{ document.querySelector('[data-shadd="investments"]').closest('details').open=true; }); await p.click('[data-shadd="investments"]'); await p.waitForTimeout(200); const g='[data-new="investments"] '; await p.fill(g+'[data-k="date"]','2023-01'); await p.fill(g+'[data-k="amount"]','850'); await p.click(g+'[data-sh="save"]'); await p.waitForTimeout(500);
      const sh=await p.evaluate(()=>{ const q=document.querySelector('[data-p="shareholders"]'); return {label:document.querySelector('.stf-tabs [data-t="shareholders"]').textContent.trim(), rows:q.querySelectorAll('.stf-shr').length, hero:q.querySelector('.shb').innerText.replace(/\s+/g,' '), bar:[...q.querySelectorAll('.shb-bar i')].map(i=>i.style.width), t:q.innerText.replace(/\s+/g,' '), folds:[...q.querySelectorAll('.stf-fold>summary .stf-ft')].map(x=>x.textContent), over:document.documentElement.scrollWidth>innerWidth+1}; });
      ok(sh.label==='Shares'&&/Principal 25% 1 person/i.test(sh.hero)&&/Not sold 75%/i.test(sh.hero)&&sh.bar.length===2&&/€850/.test(sh.hero)&&sh.folds.some(x=>/^Investments 2023/.test(x))&&sh.folds.some(x=>/^Public shareholders/.test(x))&&sh.folds.some(x=>/^Events/.test(x))&&/Ada Test/.test(sh.t)&&BRD.holders[0].birthday==='1990-12-24'&&BRD.investments[0].holder===BRD.holders[0].id&&!sh.over,'['+label+'] Shares: add a principal shareholder and an investment; summary, holders, investments by year, payouts, price, rules and events '+JSON.stringify({label:sh.label,hero:sh.hero,bar:sh.bar})); 
      { const who=await p.evaluate(()=>{ const r=document.querySelector('[data-p="shareholders"] .stf-shr2 .sh2-n small'); return r?r.textContent.trim():''; });
        ok(who==='2021, €850','['+label+'] Shares: under the name stands the year they joined FTM and how much they invested, nothing else (owner 8 Dec 2026) '+JSON.stringify(who)); }
      await p.evaluate(()=>{ document.querySelector('[data-shadd="investments"]').closest('details').open=true; }); await p.click('[data-shadd="investments"]'); await p.waitForTimeout(200); await p.fill(g+'[data-k="date"]',new Date().toISOString().slice(0,7)); await p.fill(g+'[data-k="amount"]','1000'); await p.selectOption(g+'[data-k="cur"]','USD'); await p.click(g+'[data-sh="save"]'); await p.waitForTimeout(500);
      const fs=await p.evaluate(()=>{ const q=document.querySelector('[data-p="shareholders"]'); return [...q.querySelectorAll('.shb-fig b, .stf-tiles b')].filter(b=>b.offsetParent).map(b=>{ const sp=b.querySelector('span'), cb=getComputedStyle(b), cs=sp&&getComputedStyle(sp); return {t:b.textContent.trim(), mixed:!!sp, same:!sp||(cs.fontSize===cb.fontSize&&cs.color===cb.color&&cs.textTransform===cb.textTransform)}; }); });
      ok(fs.some(x=>x.mixed)&&fs.every(x=>x.same),'['+label+'] Shares: a total of several currencies (shown in EUR, breakdown on hover) looks like every other figure, never small and grey (owner 4 Dec 2026) '+JSON.stringify(fs)); }
    { await tab('services'); await p.waitForTimeout(400); await openAll(); await p.waitForTimeout(2200);
      const fx=await p.evaluate(()=>{ const q=document.querySelector('[data-p="services"]'); return {cut:[...q.querySelectorAll('.stf-hero b')].filter(b=>b.offsetParent&&b.scrollWidth>b.clientWidth+1).map(b=>b.textContent), off:[...q.querySelectorAll('.stf-fin-p')].filter(x=>x.offsetParent&&x.getBoundingClientRect().right>innerWidth+1).map(x=>x.textContent.slice(0,40))}; });
      ok(!fx.cut.length&&!fx.off.length,'['+label+'] Finance: figures shrink to fit (never "€3,236 – €…") and prices stay on screen (4 Dec 2026) '+JSON.stringify(fx));
      await tab('accounts'); await p.waitForTimeout(800);
      const tx=await p.evaluate(()=>[...document.querySelectorAll('.app-view[data-view="staff"] table')].filter(t=>t.offsetParent).map(t=>{ const card=t.closest('.app-card'), c=card.getBoundingClientRect(), r=t.getBoundingClientRect(); let sc=null; for(let a=t.parentElement;a&&a!==card;a=a.parentElement){ if(/(auto|scroll)/.test(getComputedStyle(a).overflowX)){ sc=a; break; } } return {fits:r.right<=c.right+1, scroll:!!sc&&sc.scrollWidth>=t.offsetWidth}; }));
      ok(tx.length&&tx.every(x=>x.fits||x.scroll),'['+label+'] Accounts: every table column can be reached (the table fits or scrolls sideways, never cut off by the card) '+JSON.stringify(tx)); }
    await tab('services'); await p.waitForTimeout(300);
    await p.click('#finAdd'); await p.waitForTimeout(200); await p.fill('#finNew [data-k="name"]','Test tool'); await p.fill('#finNew [data-k="amount"]','15'); await p.click('#finNew [data-fin="save"]'); await p.waitForTimeout(500);
    await tab('jobs'); await p.waitForTimeout(300);
    { const jb=await p.evaluate(()=>{ const q=document.querySelector('[data-p="jobs"]'); return {groups:[...q.querySelectorAll('.stf-fold>summary .stf-ft')].map(x=>x.textContent), jobs:q.querySelectorAll('.stf-job').length, open:q.querySelector('.stf-fold').open, tp:!!q.querySelector('a[href*="trustpilot.com/evaluate"]'), honest:/no fake reviews/.test(q.innerText), over:document.documentElement.scrollWidth>innerWidth+1}; });
      ok(jb.groups.length>=5&&/Anyone/.test(jb.groups[0])&&jb.open&&jb.jobs>=20&&jb.tp&&jb.honest&&!jb.over,'['+label+'] Jobs: what to do by position, "Anyone on the team" open first, links to our pages and Trustpilot, honesty rules '+JSON.stringify(jb)); }
    ok(sent.includes('s:fin_save')&&await p.evaluate(()=>/Test tool/.test(document.querySelector('[data-p="services"]').innerText)&&/Saved/.test(document.getElementById('finOut').textContent)),'['+label+'] Finance: add a cost and it is saved');
    // FTM Finance, the board view (owner 14 Dec 2026): revenue of the period, divided by the fixed split
    await tab('finance'); await p.waitForTimeout(900);
    { const bf=await p.evaluate(()=>{ const q=document.querySelector('[data-p="finance"]');
        const rows=[...q.querySelectorAll('.stf-sp')].map(r=>({n:r.querySelector('.stf-spn b').textContent, v:r.querySelector('.stf-spv b').textContent, p:r.querySelector('.stf-spv small').textContent}));
        return {hero:[...q.querySelectorAll('.stf-hero>div')].map(d=>d.innerText.replace(/\s+/g,' ')), rows, ring:q.querySelectorAll('.stf-spring i').length,
          bars:q.querySelectorAll('.stf-sbars>div').length, tips:q.querySelectorAll('[data-tip]').length, pd:!!q.querySelector('select.pd-sel[data-pd="sfinb"]'),
          costs:!q.querySelector('.stf-finr'), over:[...q.querySelectorAll('b')].filter(x=>x.offsetParent&&x.scrollWidth>x.clientWidth+1).length}; });
      const pcts=bf.rows.map(r=>parseInt(r.p,10)), tot=pcts.reduce((n,x)=>n+x,0);
      ok(bf.rows.length===6&&tot===100&&/Savings/.test(bf.rows[0].n)&&/50%/.test(bf.rows[0].p),'['+label+'] Finance: every euro is divided by the fixed rule, and the shares make 100 '+JSON.stringify(pcts));
      ok(bf.hero.length===4&&/Money in/i.test(bf.hero[0])&&/€/.test(bf.hero[0]),'['+label+'] Finance: the board sees the money that came in '+JSON.stringify(bf.hero[0]));
      ok(bf.pd&&bf.ring===6&&bf.bars>=1&&bf.tips>=7,'['+label+'] Finance: period drop-down, the split ring, the months and hover details '+JSON.stringify(bf));
      ok(bf.costs,'['+label+'] Finance holds the board figures only; the cost list lives in Services');
      ok(!bf.over&&await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'['+label+'] Finance: no figure is cut off and nothing scrolls sideways'); }
    /* Owner 20 December 2026: "I do not see in the finance things related to other form of money FTM has to pay.
       I only see this salary for staff. How about the end daily? How about people who have to pay for prop? I told
       you we should have a record of everything in the staff." Finance now carries every kind in one ledger, and
       the FTM prop record in both directions. */
    { await openAll(); await p.waitForTimeout(250);
      const ow=await p.evaluate(()=>{ const q=document.querySelector('[data-p="finance"]');
        const card=[...q.querySelectorAll('.app-card.stf-card')].filter(c=>/What FTM has to pay/i.test((c.querySelector('h3')||{}).textContent||''))[0];
        const prop=[...q.querySelectorAll('.app-card.stf-card')].filter(c=>/^FTM prop$/i.test(((c.querySelector('h3')||{}).textContent||'').trim()))[0];
        if(!card) return {card:false};
        const tiles=[...card.querySelectorAll('.stf-tiles>div')].map(d=>d.innerText.replace(/\s+/g,' '));
        const first=card.querySelector('.app-scroll table tbody');
        const kinds=first?[...first.querySelectorAll('tr')].map(r=>(r.querySelector('b')||{}).textContent||''):[];
        const folds=[...card.querySelectorAll('summary')].map(x=>x.textContent.replace(/\s+/g,' ').trim());
        const txt=card.innerText.replace(/\s+/g,' ');
        return {card:true, tiles, kinds, folds, txt,
          people:/a@example\.test/.test(txt)&&/p1@example\.test/.test(txt),
          prop:!!prop, propTxt:prop?prop.innerText.replace(/\s+/g,' '):'',
          over:[...card.querySelectorAll('b')].filter(x=>x.offsetParent&&x.scrollWidth>x.clientWidth+1).length};
      });
      ok(ow.card&&ow.kinds.length===5&&/Earn daily/.test(ow.kinds.join('|'))&&/Affiliate/.test(ow.kinds.join('|'))&&/prop/i.test(ow.kinds.join('|')),
        '['+label+'] Finance: every form of money FTM has to pay is listed, not only the salary '+JSON.stringify(ow.kinds));
      ok(ow.tiles.length===4&&/Owed right now/i.test(ow.tiles[0])&&/1,717/.test(ow.tiles[0])&&/Held until FTM grows/i.test(ow.tiles[2]),
        '['+label+'] Finance: it adds up what is owed, what is payable and what the rule is holding '+JSON.stringify(ow.tiles));
      ok(ow.people&&ow.folds.some(x=>/Earn daily, member by member/.test(x))&&ow.folds.some(x=>/Dividends, shareholder by shareholder/.test(x)),
        '['+label+'] Finance: Earn daily and the dividends open to the person behind every euro '+JSON.stringify(ow.folds));
      ok(/already asked for/i.test(ow.txt)&&/120/.test(ow.txt),
        '['+label+'] Finance: a member\u2019s request is named as a slice of these kinds, never money on top');
      ok(ow.prop&&/Members paid FTM/i.test(ow.propTxt)&&/Asked to take out/i.test(ow.propTxt)&&/1,000/.test(ow.propTxt),
        '['+label+'] Finance: FTM prop shows what members paid in and what they asked to take out '+ow.propTxt.slice(0,110));
      ok(!ow.over,'['+label+'] Finance: no figure in the ledger is cut off'); }
    // Owner 17 December 2026: the money members ask for is seen and settled here, nowhere else.
    { const pv=await p.evaluate(()=>{ const q=document.querySelector('[data-p="finance"]');
        const cards=[...q.querySelectorAll('.app-card.stf-card')].filter(c=>/asked for/i.test((c.querySelector('h3')||{}).textContent||''));
        const c=cards[0]; if(!c) return {card:false};
        return {card:true, tiles:[...c.querySelectorAll('.stf-tiles>div')].map(d=>d.innerText.replace(/\s+/g,' ')),
          mail:/m@x\.com/.test(c.innerText), net:/USDT|Bitcoin/.test(c.innerText), pay:!!c.querySelector('[data-pay="paid"]'),
          refuse:!!c.querySelector('[data-pay="refused"]')}; });
      ok(pv.card&&pv.mail&&pv.net&&pv.pay&&pv.refuse&&/120/.test((pv.tiles||[]).join(' ')),'['+label+'] Finance: what members asked for, with the wallet, and buttons to pay or refuse '+JSON.stringify(pv));
      if(pv.card&&pv.pay){ await p.click('[data-p="finance"] [data-pay="paid"]'); await p.waitForTimeout(1200);
        const after=await p.evaluate(()=>{ const q=document.querySelector('[data-p="finance"]'); return {out:(q.querySelector('#bfPayOut')||{}).textContent||'', open:q.querySelectorAll('[data-pay="paid"]').length}; });
        ok(/marked paid/i.test(after.out)&&after.open===0&&PAYS[0].state==='paid','['+label+'] Finance: marking it paid is recorded and nobody is left waiting '+JSON.stringify(after)); } }
    await tab('board'); await p.waitForTimeout(300);
    const wide=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
    const v=await p.evaluate(()=>{ const s=document.querySelector('.app-view[data-view="staff"]'); const hero=[...s.querySelectorAll('[data-p="board"] .stf-hero>div')].map(d=>d.innerText.replace(/\s+/g,' ')); const over=[...s.querySelectorAll('[data-p="board"] .stf-hero b')].filter(b=>b.scrollWidth>b.clientWidth+2).length; return {shown:!s.hidden, hero, over, cols:s.querySelectorAll('.stf-col[data-tip]').length, tiles:s.querySelectorAll('[data-p="board"] .stf-tiles:not(.stf-t3)>div').length, pb:!(s.querySelector('.stf-dot[data-dot="problems"]')||{hidden:true}).hidden, band:s.querySelectorAll('[data-p="board"] .stf-alert').length, bars:s.querySelectorAll('.stf-bar').length}; });
    ok(v.shown&&v.hero.length===4&&/41/.test(v.hero[0])&&/EUR 1,136,100\.45/.test(v.hero[1])&&/12,495/.test(v.hero[2])&&v.cols===30&&v.tiles===16&&v.pb===true&&v.band===0&&v.bars>=8&&v.over===0,'['+label+'] Board: headline figures (money under copy in EUR), 30-day chart with hover, breakdowns, figures fit '+JSON.stringify(v));
    ok(await wide(),'['+label+'] Board: no sideways scroll');
    { const red=await p.evaluate(()=>{ const n=document.querySelector('#appView .app-nav-item[data-view="staff"]'), d=document.querySelector('.stf-dot[data-dot="problems"]');
        return {menu:!!n&&n.classList.contains('has-alert'), menuDot:n?getComputedStyle(n,'::after').backgroundColor:'', tab:d?getComputedStyle(d).backgroundColor:'',
          side:(function(){ if(!d) return 0; const b=d.closest('button'), sp=b.querySelector('span'); return Math.round(d.getBoundingClientRect().left-sp.getBoundingClientRect().right); })(),
          candle:(function(){ const i=document.querySelector('.gro-bars .stf-col i')||document.querySelector('.stf-col i'); return i?getComputedStyle(i).backgroundImage:''; })()}; });
      ok(red.menu&&/229, *50, *62/.test(red.menuDot),'['+label+'] a red point sits on the gold FTM staff item in the menu '+JSON.stringify(red.menuDot));
      ok(/229, *50, *62/.test(red.tab)&&red.side>=0,'['+label+'] and a red point beside the name of the section that needs attention '+JSON.stringify(red));
      ok(/22, *163, *74|52, *208, *127/.test(red.candle),'['+label+'] the growth candles are green '+red.candle); }
    ok(await p.evaluate(()=>{ const b=document.querySelector('.stf-tabs button.on'), sp=b&&b.querySelector('span'); return !!sp&&getComputedStyle(sp).color==='rgb(255, 255, 255)'; }),'['+label+'] the chosen section\'s name is white on navy, easy to read');
    /* FTM prop (owner 31 December 2026): its own section, a red point while a paid account waits, the orders that need a
       person on top with their button, and the link form that sends the account to the engine. */
    await tab('prop'); await p.waitForTimeout(500);
    { const pv=await p.evaluate(()=>{ const q=document.querySelector('[data-p="prop"]'), d=document.querySelector('.stf-dot[data-dot="prop"]');
        const cards=[...q.querySelectorAll('.app-card.stf-card h3')].map(h=>h.textContent.trim()); const todo=[...q.querySelectorAll('.app-card.stf-card')].find(c=>/^Needs a person/.test(((c.querySelector('h3')||{}).textContent||'').trim()));
        return {dot:d&&!d.hidden&&getComputedStyle(d).backgroundColor, cards, tiles:[...q.querySelectorAll('.stf-tiles>div')].map(t=>t.innerText.replace(/\s+/g,' ')),
          todoRows:todo?todo.querySelectorAll('tbody tr').length:0, todoTxt:todo?todo.innerText:'', links:q.querySelectorAll('[data-proplink]').length, money:q.querySelectorAll('[data-propset="confirmed"]').length,
          live:/7772222/.test(q.innerText)&&/Trading/.test(q.innerText), form:!!q.querySelector('form.stf-linkform [data-lf="login"]'), chain:((q.querySelector('#propChain')||{}).innerText||''), chk:!!q.querySelector('[data-cchk]'),
          unm:((([...q.querySelectorAll('details.stf-fold')].find(d=>/without an order/.test(d.innerText)))||{}).innerText||''), cpaid:q.querySelectorAll('[data-cpaid]').length, cattach:q.querySelectorAll('[data-cattach]').length, sizes:[...q.querySelectorAll('form.stf-linkform [data-lf="size"] option')].map(o=>o.textContent),
          wide:document.documentElement.scrollWidth<=innerWidth+1}; });
      ok(/229, *50, *62/.test(pv.dot||''),'['+label+'] FTM prop: a red point on the section while a payment or a paid account waits');
      ok(pv.cards[0]==='Needs a person at FTM'&&pv.todoRows===3&&/50,000/.test(pv.todoTxt)&&/USDT/.test(pv.todoTxt)&&/Waiting on the chain/.test(pv.todoTxt)&&/1100\.07 USDT expected/.test(pv.todoTxt),'['+label+'] FTM prop: the orders that need a person are on top, the crypto order still waiting on the chain among them '+JSON.stringify(pv.cards));
      ok(/Chain check/.test(pv.chain)&&/1 open/.test(pv.chain)&&!!pv.chk,'['+label+'] FTM prop: the tab says when the chain was last read and offers to read it now '+pv.chain);
      ok(/without an order/.test(pv.unm)&&/1100 USDT/.test(pv.unm),'['+label+'] FTM prop: a coin that arrived without an order is listed with an Attach button '+pv.unm.slice(0,80));
      ok(pv.tiles.length===4&&/2 payments to confirm/.test(pv.tiles[0])&&/1 paid, waiting/.test(pv.tiles[1])&&/1 accounts trading/.test(pv.tiles[2]),'['+label+'] FTM prop: the four figures '+JSON.stringify(pv.tiles));
      ok(pv.live,'['+label+'] FTM prop: the linked account is listed as trading with its login number');
      if(staff==='support') ok(pv.links===0&&pv.money===0&&!pv.form&&pv.cpaid===0&&pv.cattach===0,'['+label+'] FTM prop: support sees everything and can change nothing');
      else { ok(pv.links===1&&pv.money===1&&pv.cpaid===1&&pv.cattach===1&&pv.form&&pv.sizes.length===3&&pv.sizes[0]==='50,000','['+label+'] FTM prop: Link the account on the paid order, Money is in on the transfer and on the crypto order, Attach on the stray coin, the form with the three sizes');
        await p.click('[data-cpaid="abc123abc123"]'); await p.waitForTimeout(250);
        { const v=await p.evaluate(()=>{ const f=document.querySelector('form.stf-cform[data-cid="abc123abc123"]'); if(!f) return null; const r=f.getBoundingClientRect(); return {inTable:!!f.closest('.app-scroll'),onScreen:r.left>=0&&r.right<=innerWidth+1&&r.width<=innerWidth,top:r.top,bottom:r.bottom,vh:innerHeight}; });
          ok(v&&!v.inTable&&v.onScreen&&v.bottom>0&&v.top<v.vh,'['+label+'] FTM prop: what Money is in opens is on the screen, outside the sideways-scrolling table, and the page moved to it '+JSON.stringify(v)); }
        ok(await p.evaluate(()=>!!document.querySelector('form.stf-cform[data-cid="abc123abc123"] [data-cf="tx"]')),'['+label+'] FTM prop: Money is in on a crypto order opens the confirmation under it (transaction id optional)');
        await p.fill('form.stf-cform [data-cf="tx"]','zz'); await p.click('form.stf-cform button[type="submit"]'); await p.waitForTimeout(200);
        ok(await p.evaluate(()=>/64 characters/.test((document.querySelector('form.stf-cform [data-cout]')||{}).textContent||''))&&!sent.some(x=>/^cpaid:/.test(x)),'['+label+'] FTM prop: a half transaction id is refused on the page');
        await p.fill('form.stf-cform [data-cf="tx"]',''); await p.fill('form.stf-cform [data-cf="note"]','seen in the wallet'); await p.click('form.stf-cform button[type="submit"]');
        await p.waitForFunction(()=>/Payment confirmed by hand/.test((document.querySelector('#propOut')||{}).textContent||''),null,{timeout:4000}).catch(()=>{});
        ok(sent.includes('cpaid:abc123abc123:hand:seen in the wallet')&&await p.evaluate(()=>/Payment confirmed by hand/.test((document.querySelector('#propOut')||{}).textContent||'')&&document.querySelectorAll('[data-crow]').length===0),'['+label+'] FTM prop: confirmed by hand with the note, the page says the member is emailed and the row is gone');
        await p.click('[data-proplink="ord000001"]'); await p.waitForTimeout(250);
        const f=await p.evaluate(()=>{ const r=document.querySelector('.stf-open form'); return r?{id:r.dataset.linkid, member:(r.querySelector('input[disabled]')||{}).value, focus:document.activeElement&&document.activeElement.dataset.lf}:null; });
        ok(f&&f.id==='ord000001'&&f.member==='m@example.test','['+label+'] FTM prop: Link the account opens the form under that order, member filled in '+JSON.stringify(f));
        await p.fill('.stf-open [data-lf="login"]','77x'); await p.fill('.stf-open [data-lf="server"]','Firm-Server02'); await p.fill('.stf-open [data-lf="password"]','secret-1');
        await p.click('.stf-open button[type="submit"]'); await p.waitForTimeout(200);
        ok(await p.evaluate(()=>/digits only/.test((document.querySelector('.stf-open [data-lout]')||{}).textContent||''))&&!sent.some(x=>/^link:/.test(x)),'['+label+'] FTM prop: a wrong login is refused on the page before anything is sent');
        await p.fill('.stf-open [data-lf="login"]','7772222'); await p.click('.stf-open button[type="submit"]');
        // 1 Jan 2027: under CI load the answer and the redraw took longer than 4 s on the phone sizes; wait for the panel's own words, up to 10 s
        await p.waitForFunction(()=>/Linked\. Account 7772222/.test((document.querySelector('[data-p="prop"]')||{}).innerText||''),null,{timeout:10000}).catch(()=>{});
        ok(sent.includes('link:7772222:prop')&&await p.evaluate(()=>{ const o=document.querySelector('#propOut'); return !!o&&/Linked\. Account 7772222/.test(o.textContent)&&/prop service answered/.test(o.textContent)&&parseFloat(getComputedStyle(o).fontSize)>=12; }),'['+label+'] FTM prop: the link is sent as a prop account and the page says what the engine answered, in a readable size (2 Jan 2027: the account number made the fit-to-width shrinker print the sentence at 8.5 px) '+JSON.stringify(sent.filter(x=>/^link/.test(x)))+' '+JSON.stringify(await p.evaluate(()=>((document.querySelector('[data-p="prop"] [data-lout]')||document.querySelector('#propOut')||{}).textContent||'').slice(0,160)))); }
      ok(pv.wide,'['+label+'] FTM prop: no sideways scroll'); }
    await tab('problems'); await p.waitForTimeout(300);
    ok(await p.evaluate(()=>document.querySelectorAll('.stf-pb').length===2&&/Email: connect your account/.test(document.querySelector('.stf-pbs').innerText)),'['+label+'] Problems: each problem with its fix button');
    await p.click('.stf-pb button[data-f="tpl:connect"]'); await p.waitForTimeout(400); ok(sent.includes('s:act:email'),'['+label+'] a problem is fixed with one click (email sent)');
    await tab('accounts'); await p.waitForTimeout(300);
    await p.fill('#stfAF','4701'); await p.waitForTimeout(200); ok(await p.evaluate(()=>document.querySelectorAll('.stf-acc tbody tr').length===1),'['+label+'] Accounts: search filters the list');
    { const fr=await p.evaluate(()=>{ const c=document.querySelector('.stf-free'); return c?{h:c.querySelector('h3').textContent, rows:[...c.querySelectorAll('tbody tr')].map(r=>r.innerText.replace(/\s+/g,' '))}:null; });
      ok(fr&&/No subscriptions\s*2 of 2/.test(fr.h)&&/freebie@x\.com/.test(fr.rows[0])&&/Free Person/.test(fr.rows[0])&&/quiet@x\.com Email not confirmed/.test(fr.rows[1]),'['+label+'] Accounts: members without a plan are listed under the connected accounts with email, name, joined and last login '+JSON.stringify(fr));
      await p.fill('#stfFF','quiet'); await p.waitForTimeout(200); ok(await p.evaluate(()=>document.querySelectorAll('.stf-free tbody tr').length===1),'['+label+'] Members without a plan: search filters the list'); await p.fill('#stfFF',''); await p.waitForTimeout(150); }
    await p.click('.stf-acc tbody tr'); await p.waitForTimeout(500);
    await openAll();
    const cv=await p.evaluate(()=>{ const c=document.querySelector('.stf-cust'); return c?{t:c.innerText.slice(0,2000),acts:c.querySelectorAll('[data-a="act"]').length}:null; });
    ok(cv&&/FTM-0DDE-4EC966/.test(cv.t)&&/Chrome on Windows/.test(cv.t)&&/DerivSVG-Server-02/.test(cv.t)&&cv.acts>=8,'['+label+'] clicking an account opens the customer: login, plan, payments, accounts, devices, fixes');
    ok(await wide(),'['+label+'] Customer view: no sideways scroll');
    /* Owner, 17 December 2026: "any of the accounts I click ... every single detail about that account should be
       able to be seen ... And I should be able to make the person anything I want." The page is one of the places
       the owner opens on his phone, so the cards must hold their figures AND stay inside their boxes there. */
    await openAll(); await p.waitForTimeout(250);
    const co=await p.evaluate(()=>{ const c=document.querySelector('.stf-cust'); if(!c) return null;
      const t=c.innerText.replace(/[\u2060\u200b]/g,'').replace(/\u2011/g,'-'), ttl=[...c.querySelectorAll('.stf-ttl h3,.stf-ft')].map(h=>h.textContent.trim());
      const over=[...c.querySelectorAll('*')].filter(e=>{ const r=e.getBoundingClientRect(); if(r.width<1) return false;
        for(let a=e.parentElement;a&&a!==c;a=a.parentElement){ const ca=getComputedStyle(a); if(ca.overflowX!=='visible'&&ca.overflowX!=='auto'&&ca.overflowX!=='scroll'){ const ra=a.getBoundingClientRect(); return r.right>ra.right+2||r.left<ra.left-2; } } return false; })
        .map(e=>(e.className&&typeof e.className==='string'?e.className:e.tagName)+' "'+e.textContent.trim().slice(0,24)+'"');
      return { ttl, over, forms:c.querySelectorAll('.stf-make').length, shset:c.querySelectorAll('[data-a="shset"]').length, txt:t, dbg:c.className+'|h3:'+c.querySelectorAll('h3').length+'|cards:'+c.querySelectorAll('.stf-card').length };
    });
    const WANT=['Shares in FTM','Seat on the board','Work for FTM','Subscribe and earn','FTM affiliate','FTM prop','Money taken out'];
    ok(co&&WANT.every(w=>co.ttl.indexOf(w)>=0),'['+label+'] the account page carries every part of FTM this person is in ('+(co?co.ttl.join(' · ')+' · '+co.dbg:'no page')+')');
    ok(co&&/8\.4%/.test(co.txt)&&/8% of FTM/.test(co.txt)&&/0\.4% of FTM/.test(co.txt),'['+label+'] the share adds up on the page: 8% of FTM plus 0.4% of FTM makes 8.4%');
    ok(co&&/2026-12-31/.test(co.txt)&&/Tester/.test(co.txt),'['+label+'] the contract and the date it ends are on the page');
    ok(co&&co.forms>0&&co.shset>0,'['+label+'] an owner can make this person a shareholder from the page ('+(co?co.forms:0)+' forms)');
    ok(co&&co.over.length===0,'['+label+'] nothing on the account page hangs out of its box ('+(co?co.over.slice(0,3).join(' | '):'')+')');
    await p.click('.stf-cust [data-a="astats"]'); await p.waitForTimeout(400); ok(/growth pct/i.test(await p.evaluate(()=>document.querySelector('.stf-astats').innerText)),'['+label+'] full account statistics open');
    { const [dl]=await Promise.all([p.waitForEvent('download',{timeout:8000}).catch(()=>null),p.click('.stf-cust [data-a="xtrades"]')]); let txt=''; if(dl){ const fp=await dl.path(); txt=require('fs').readFileSync(fp,'utf8'); }
      ok(dl&&/^ftm-trades-2022-\d{4}-\d\d-\d\d\.csv$/.test(dl.suggestedFilename())&&/^position,open_time,close_time,symbol,side,volume,open_price,close_price,sl,tp,comment,magic/.test(txt)&&/"FTM, 3\.7"/.test(txt)&&/,500,505\.2,/.test(txt),'['+label+'] Export trades downloads a CSV with every closed position and the balance at open '+(dl?dl.suggestedFilename():'no download')); }
    await p.click('.stf-cust [data-do="signout_all"]'); await p.waitForTimeout(400); ok(/Done for test/.test(await p.textContent('#stfActOut')),'['+label+'] fix buttons work (sign out every device)');
    await tab('messages'); await p.waitForTimeout(500); await openAll(); ok(/41 customers/.test(await p.textContent('#stfCount')),'['+label+'] Messages: group size shown before sending');
    await p.selectOption('#stfBT','maint'); await p.click('#stfBGo'); await p.waitForTimeout(500); ok(/Done\. 41 sent/.test(await p.textContent('#stfBOut')),'['+label+'] group email sent with progress');
    await p.fill('#stfTo','tanaya@x.com'); await p.click('#stfSend'); await p.waitForTimeout(400); ok(/tanaya@x.com.*sent/.test(await p.textContent('#stfMailOut')),'['+label+'] listed customers email');
    await p.click('#stfFill'); ok(/everything is restored/i.test(await p.inputValue('#stfPost'))&&!/Deriv/i.test(await p.inputValue('#stfPost')),'['+label+'] maintenance update fills in (no broker named)');
    await p.click('#stfPostBtn'); await p.waitForTimeout(400); ok(/Posted/.test(await p.textContent('#stfPostOut')),'['+label+'] Post publishes on FTM news');
    ok(await wide(),'['+label+'] Messages: no sideways scroll');
    await tab('health'); await p.waitForTimeout(500); ok(await p.evaluate(()=>document.querySelectorAll('.stf-hl>div').length===2&&!!document.querySelector('.stf-hl .bad')),'['+label+'] Health: every service with problems in red');
    await tab('activity'); await p.waitForTimeout(800);
    { const A=await p.evaluate(()=>{ const q=document.querySelector('[data-p="activity"]');
        return {txt:q.innerText, hero:q.querySelectorAll('.stf-hero>div').length, days:q.querySelectorAll('.stf-sbars>div').length, hrs:q.querySelectorAll('.stf-hrs>div').length,
                kinds:!!q.querySelector('#recK'), q:!!q.querySelector('#recQ'), rows:q.querySelectorAll('.stf-tbl tbody tr').length}; });
      ok(/signout all/.test(A.txt)&&A.rows===4,'['+label+'] Activity: every kind of entry is listed '+A.rows);
      ok(A.hero===4&&A.days>=1&&A.hrs===24,'['+label+'] Activity: visitors, members, staff and changes, by day and by hour '+JSON.stringify(A));
      ok(A.kinds&&A.q,'['+label+'] Activity: the record can be filtered and searched');
      ok(/was:/.test(A.txt)&&/CFO/.test(A.txt),'['+label+'] Activity: a change shows what it was and what it is now'); }
    if(process.env.SHOT_DIR){ for(const t of (process.env.SHOT_TABS||'board,customers').split(',')){ await tab(t); await p.waitForTimeout(300); const h=await p.evaluate(()=>{ const sc=document.querySelector('.app-view[data-view="staff"] .stf-main'); return Math.min(6000,Math.ceil(sc.getBoundingClientRect().height)+200); }); await p.setViewportSize({width:vp.width,height:h}); await p.waitForTimeout(300); await p.screenshot({path:path.join(process.env.SHOT_DIR,'staff-'+label.replace(/ /g,'_')+'-'+t+'.png')}); await p.setViewportSize(vp); } }
    // owner 2 Dec 2026: every staff figure has the period drop-down (board, finance, shares, activity, affiliates)
    { const now=Date.now()-60e3, ly=new Date(new Date().getFullYear()-1,5,15).getTime();
      DASH.ev={users:[[now,now,'ig','f'],[now,now,'tt','f'],[now,0,'direct','p'],[ly,ly,'direct','p'],[ly,now,'yt','f']],posts:[now,now,ly]};
      DASH.payments.list=[{at:new Date(now).toISOString(),amount:100,currency:'EUR',plan:'Annual',email:'a@x.com'},{at:new Date(now).toISOString(),amount:200,currency:'EUR',plan:'Lifetime',email:'b@x.com'},{at:new Date(ly).toISOString(),amount:50,currency:'EUR',plan:'Annual',email:'c@x.com'}];
      await tab('board'); await p.waitForTimeout(200); await p.click('[data-p="board"] [data-a="refresh"]'); await p.waitForTimeout(700);
      const sel=await p.evaluate(()=>['ssig','sfig','spay'].map(k=>{ const s=document.querySelector('[data-p="board"] select.pd-sel[data-pd="'+k+'"]'); return s?s.options.length:0; }));
      ok(sel.every(n=>n===8),'['+label+'] Board: sign-ups, company figures and payments each have the period drop-down '+JSON.stringify(sel));
      const setPd=async(k,v)=>{ await p.evaluate(([k,v])=>{ const s=document.querySelector('select.pd-sel[data-pd="'+k+'"]'); s.value=v; s.dispatchEvent(new Event('change',{bubbles:true})); },[k,v]); await p.waitForTimeout(300); };
      const rd=()=>p.evaluate(()=>{ const q=document.querySelector('[data-p="board"]'), t=[...q.querySelectorAll('.gro-figs>div')].filter(d=>/New in this period/.test(d.textContent))[0]||document.createElement('div'); return {first:(t.querySelector('b')||{}).textContent,label:(t.querySelector('span')||{}).textContent,hero:q.querySelectorAll('.stf-hero>div')[2].innerText.replace(/\s+/g,' '),pay:((([...q.querySelectorAll('.stf-card')].find(c=>/^Payments/.test((c.querySelector('.stf-ttl h3')||{}).textContent||''))||q).querySelector('.stf-t3 b'))||{}).textContent,cols:q.querySelectorAll('.stf-col').length}; });
      await setPd('sfig','month'); await setPd('spay','month'); await setPd('ssig','month'); const m=await rd();
      await setPd('sfig','lyear'); await setPd('spay','lyear'); await setPd('ssig','lyear'); const y=await rd();
      ok(m.label==='New in this period'&&m.first==='+3'&&y.first==='+2'&&/300/.test(m.pay)&&/50\.00/.test(y.pay)&&/last year/i.test(y.hero)&&/50\.00/.test(y.hero)&&m.cols>=1&&y.cols>=50,'['+label+'] Board: figures follow their period (this month '+JSON.stringify(m)+', last year '+JSON.stringify(y)+')');
      for(const k of ['sfig','spay','ssig']) await setPd(k,k==='sfig'?'all':'month');
      if(process.env.SHOT_DIR){ const vs=p.viewportSize(); await p.setViewportSize({width:vs.width,height:3800}); await p.waitForTimeout(400); await p.locator('[data-p="board"]').screenshot({path:process.env.SHOT_DIR+'/stf-pd-'+label.replace(/ /g,'_')+'.png'}).catch(()=>{}); await p.setViewportSize(vs); }
      ok(await wide(),'['+label+'] Board with periods: no sideways scroll');
      await tab('services'); await p.waitForTimeout(400); ok(await p.evaluate(()=>{ const s=document.querySelector('[data-p="services"] select.pd-sel[data-pd="sfin"]'); return !!s&&s.options.length===8&&/Paid in this period/.test(document.querySelector('[data-p="services"]').innerText); }),'['+label+'] Services: "Paid in this period" with the period drop-down');
      await tab('shareholders'); await p.waitForTimeout(400); ok(await p.evaluate(()=>!!document.querySelector('[data-p="shareholders"] select.pd-sel[data-pd="sshare"]')),'['+label+'] Shares: period drop-down');
      // owner 9 Dec 2026: "I was trying to add something to 2025 but it doesn't add" — the month is a month field, a wrong one is refused in words, and the year section appears
      { const F='[data-p="shareholders"] [data-new="investments"] ';
        await p.evaluate(()=>{ document.querySelector('[data-p="shareholders"] [data-shadd="investments"]').closest('details').open=true; });
        await p.click('[data-p="shareholders"] [data-shadd="investments"]'); await p.waitForTimeout(200);
        ok(await p.getAttribute(F+'[data-k="date"]','type')==='month','['+label+'] Shares: an investment is dated by month, not by day');
        await p.click(F+'[data-sh="save"]'); await p.waitForTimeout(300);
        ok(await p.evaluate(f=>{ const e=document.querySelector(f+'[data-err]'); return !!e&&!e.hidden&&/month/i.test(e.textContent); },F),'['+label+'] Shares: saving without a month says so instead of saving nothing');
        await p.fill(F+'[data-k="date"]','2025-03'); await p.click(F+'[data-sh="save"]'); await p.waitForTimeout(300);
        ok(await p.evaluate(f=>{ const e=document.querySelector(f+'[data-err]'); return !!e&&!e.hidden&&/amount/i.test(e.textContent); },F),'['+label+'] Shares: saving without an amount says so');
        await p.fill(F+'[data-k="amount"]','1200'); await p.click(F+'[data-sh="save"]'); await p.waitForTimeout(700);
        ok(/Investments 2025/.test(await p.evaluate(()=>document.querySelector('[data-p="shareholders"]').innerText)),'['+label+'] Shares: a 2025 investment adds and gets its own year section');
        ok(!/without a month/.test(await p.evaluate(()=>document.querySelector('[data-p="shareholders"]').innerText)),'['+label+'] Shares: nothing was saved without a month'); }
      await tab('activity'); await p.waitForTimeout(500); await setPd('sact','lyear'); ok(/Nothing in this period yet/.test(await p.evaluate(()=>document.querySelector('[data-p="activity"]').innerText)),'['+label+'] Activity follows its period'); await setPd('sact','all'); delete DASH.ev; delete DASH.payments.list; }
    ok(!errs.length,'['+label+'] no script errors '+errs.join(' | '));
    await p.close();
  }
  /* Owner 18 December 2026: "After I put the code, it does not show me any message that says, okay, salary set
     or anything. Everything just disappears from the screen." The list redraws itself after every save, so the
     confirmation has to be written into the list that comes back, not into the one it replaces. */
  { const stf=require('fs').readFileSync(path.join(__dirname,'../../ftm-staff.js'),'utf8');
    ok(/function teamList\(msg,bad\)/.test(stf),'Team: the list can carry a message back with it');
    ok(/if\(msg\)\{ var fo=box\.querySelector\('#stfTLOut'\)/.test(stf),'Team: and writes it into the list it has just drawn');
    const saves=(stf.match(/teamList\('\u2713 '\+esc\(x\.message\)\)/g)||[]).length;
    ok(saves>=4,'Team: every save says so afterwards, salary and payment included ('+saves+')');
    ok(!/flash\(o,'\u2713 '\+esc\(x\.message\)\); teamList\(\)/.test(stf),'Team: no confirmation is written where the redraw would wipe it'); }
  await b.close();
  console.log(fails?'FAILED: '+fails:'STAFF AREA OK'); process.exit(fails?1:0);
})();
