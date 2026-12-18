// One page per account in FTM staff (owner 17 December 2026): every detail of a person, and only an owner may
// change what they are. Runs api/v1/staff.js with a mocked Supabase and mailbox. Run: node .github/tests/person-page.js
const path=require('path'), Module=require('module'); let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{
  process.env.SUPABASE_SERVICE_ROLE_KEY='k'; process.env.SUPABASE_URL='https://x.supabase.co';
  const files={}, mails=[], now=new Date().toISOString();
  const users={tokO:{id:'o1',email:'ftmwebnation@gmail.com',email_confirmed_at:now,created_at:now,last_sign_in_at:now},
    tokS:{id:'s1',email:'helper@ftmwealthnation.com',email_confirmed_at:now,created_at:now,last_sign_in_at:now},
    tokM:{id:'m1',email:'member@x.com',email_confirmed_at:now,created_at:now,user_metadata:{full_name:'E Member'}},
    tokN:{id:'m2',email:'second@x.com',email_confirmed_at:now,created_at:now}};
  const byId=id=>Object.values(users).find(u=>u.id===id);
  const prof={m1:['auto']};
  const engine={callEngine:async p=>({ok:true,status:200,body:/accounts$/.test(p)?{ok:true,accounts:[]}:{}})};
  const fake={createClient:()=>({auth:{getUser:async t=>({data:{user:users[t]||null}}),admin:{getUserById:async id=>({data:{user:byId(id)}}),updateUserById:async(id,o)=>{ Object.assign(byId(id),o); return {data:{},error:null}; },listUsers:async()=>({data:{users:Object.values(users)}}),generateLink:async()=>({data:{properties:{action_link:'https://www.ftmwealthnation.com/#x'}},error:null})}},
    from:()=>({select:()=>({eq:(c,id)=>({maybeSingle:async()=>({data:{products:prof[id]||[]}})}),range:async()=>({data:Object.keys(prof).map(id=>({id,products:prof[id]}))})}),upsert:async o=>{ prof[o.id]=o.products; return {}; }}),
    storage:{getBucket:async()=>({error:null}),createBucket:async()=>({}),from:()=>({download:async p=>files[p]?{data:{text:async()=>files[p]}}:{error:{message:'nf'}},upload:async(p,b)=>{ files[p]=b.toString(); return {error:null}; },remove:async()=>({}),list:async()=>({data:[]})})}})};
  const orig=Module._load; Module._load=function(r,...a){ if(r==='@supabase/supabase-js') return fake; if(r==='web-push') return {setVapidDetails(){},sendNotification:async()=>({})}; if(/_lib\/engineClient$/.test(r)) return engine; return orig.call(this,r,...a); };
  const Mail=require(path.join(__dirname,'../../api/_lib/mail.js')); Mail.sendMail=async m=>{ mails.push(m); return 'test'; };
  const Board=require(path.join(__dirname,'../../api/_lib/board.js'));
  const Fin=require(path.join(__dirname,'../../api/_lib/finance.js'));
  const SH=require(path.join(__dirname,'../../api/v1/staff.js'));
  const raw=(tok,body)=>new Promise(res=>{ const r={s:0,setHeader(){},status(c){this.s=c;return this;},json(j){res([this.s,j]);},end(){res([this.s,null]);}}; SH({method:'POST',headers:{authorization:'Bearer '+tok},body},r); });
  const sc=async(tok,body)=>{ let r=await raw(tok,body); if(r[1]&&r[1].error==='CODE_SENT'){ const c=/code: (\d{6})/.exec(mails.pop().subject)[1]; r=await raw(tok,Object.assign({},body,{code:c})); } return r; };

  // Only an owner changes what a person is; everyone on staff reads it.
  let r=await sc('tokS',{op:'person_shares',email:'member@x.com',group:'public',share:8});
  ok(r[0]===403&&r[1].error==='OWNERS_ONLY','only an owner can make somebody a shareholder');
  r=await sc('tokO',{op:'person_shares',email:'not-an-email',group:'public',share:8});
  ok(r[0]===400&&r[1].error==='EMAIL_INVALID','a login without a usable address is refused');
  r=await sc('tokO',{op:'person_shares',email:'member@x.com',group:'public'});
  ok(r[0]===400&&r[1].error==='SHARE_NEEDED','a public share must carry its percentage');
  r=await sc('tokO',{op:'person_shares',email:'member@x.com',group:'early'});
  ok(r[0]===400&&r[1].error==='AMOUNT_NEEDED','a founding member must carry what they put in');

  // The founding members divide a tenth of the public shares by what each of them put in.
  r=await sc('tokO',{op:'person_shares',email:'member@x.com',group:'early',lost:4000,lostCur:'EUR',since:'2024-03',role:'Early support'});
  ok(r[0]===200&&r[1].company&&r[1].company.shares,'an owner makes a person a founding member');
  r=await sc('tokO',{op:'person_shares',email:'second@x.com',group:'early',lost:1000,lostCur:'EUR'});
  ok(r[0]===200,'a second founding member is added');
  const doc=await Board.get(fake.createClient());
  const pot=Board.groupPctOf('early',Fin.SPLIT);
  const h1=doc.holders.filter(h=>h.email==='member@x.com')[0], h2=doc.holders.filter(h=>h.email==='second@x.com')[0];
  const p1=Board.pctOfFtm(doc.holders,h1,Fin.SPLIT), p2=Board.pctOfFtm(doc.holders,h2,Fin.SPLIT);
  ok(Board.sliceOf(doc.holders,h1)===80&&Board.sliceOf(doc.holders,h2)===20,
    'each founding member gets the part of the pot they put in ('+Board.sliceOf(doc.holders,h1)+'% and '+Board.sliceOf(doc.holders,h2)+'%)');
  ok(Math.round((p1+p2)*100)/100===Math.round(pot*100)/100,
    'the founding members always come to the whole pot together ('+p1+' + '+p2+' = '+pot+'% of FTM)');
  ok(h1.share===null&&+h1.lost===4000,'a founding member carries no typed percentage, only what they put in');

  // What the console shows is what the member reads on their own page.
  r=await sc('tokO',{op:'lookup',q:'member@x.com'});
  let co=r[1].customer.company;
  ok(r[0]===200&&co.shares.share===p1&&co.shares.parts.length===1&&co.shares.parts[0].group==='early',
    'the account page shows the share the board rule works out, never a typed one ('+co.shares.share+'%)');
  ok(r[1].customer.can&&r[1].customer.can.owner===true,'the owner is told they may change this person');
  r=await sc('tokS',{op:'lookup',q:'member@x.com'});
  ok(r[0]===200&&r[1].customer.can.owner===false&&r[1].customer.company.shares.share===p1,
    'a member of staff reads every figure but is not offered the controls');

  // A person in two groups is counted in both.
  r=await sc('tokO',{op:'person_shares',email:'member@x.com',group:'public',share:8});
  r=await sc('tokO',{op:'lookup',q:'member@x.com'}); co=r[1].customer.company;
  ok(co.shares.parts.length===2&&co.shares.share===Math.round((p1+8)*100)/100,
    'a founding member who is also a public shareholder is counted in both ('+co.shares.share+'%)');
  ok(co.shares.revPct===Board.revPctOf(co.shares.parts),'their part of every euro FTM takes in is the same formula the Portfolio uses');

  // Work for FTM: the role, the job and the pay all save from the same page.
  r=await sc('tokO',{op:'team_add',email:'member@x.com',role:'support'});
  ok(r[0]===200,'an owner makes a person staff from their page');
  r=await sc('tokO',{op:'team_job',email:'member@x.com',title:'Chief tester',kind:'contractor',started:'2026-01-01',months:12,status:'active'});
  ok(r[0]===200,'the job saves');
  r=await sc('tokO',{op:'team_pay',email:'member@x.com',amount:1234,cur:'EUR',cycle:'month'});
  ok(r[0]===200,'what FTM pays saves');
  r=await sc('tokO',{op:'lookup',q:'member@x.com'}); co=r[1].customer.company;
  ok(co.team&&co.team.job&&co.team.job.title==='Chief tester'&&co.team.job.ends==='2026-12-31','the page shows the contract and when it ends');
  ok(co.team.pay&&co.team.pay.salary&&co.team.pay.salary.amount===1234&&co.team.pay.owed>0,'the page shows the salary, what was paid and what FTM still owes');

  // Taking somebody off the list leaves the record behind.
  r=await sc('tokO',{op:'person_shares',email:'second@x.com',remove:1});
  ok(r[0]===200&&!(await Board.get(fake.createClient())).holders.some(h=>h.email==='second@x.com'),'an owner can take a person off the shareholders');
  r=await sc('tokO',{op:'person_shares',email:'nobody@x.com',remove:1});
  ok(r[0]===404&&r[1].error==='NOT_A_SHAREHOLDER','taking a non-shareholder off says so instead of failing silently');
  const recs=Object.keys(files).filter(k=>/^records\//.test(k)).map(k=>JSON.parse(files[k])).reduce((a,x)=>a.concat(x.items||x||[]),[]);
  ok(recs.some(x=>x.what==='shareholders'&&x.target==='member@x.com'&&x.was&&x.now),'every change stays in the permanent record with what was there before');

  // The page itself: the cards every member of staff reads, and the forms only an owner is shown.
  const js=require('fs').readFileSync(path.join(__dirname,'../../ftm-staff.js'),'utf8');
  ok(/companyCards\(c\)/.test(js)&&['Shares in FTM','Work for FTM','Subscribe and earn','FTM affiliate','FTM prop','Money taken out'].every(t=>js.indexOf('<h3>'+t+'</h3>')!==-1),
    'the account page carries every part of what a person is inside FTM');
  ok(/function makeCards\(c\)\{\s*if\(!\(c\.can&&c\.can\.owner\)\) return '';/.test(js),'the controls are drawn for an owner alone');
  console.log(fails?('PERSON PAGE: '+fails+' broken'):'PERSON PAGE OK');
  process.exit(fails?1:0);
})().catch(e=>{ console.log('BROKEN '+e.stack); process.exit(1); });
