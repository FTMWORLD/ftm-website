// FTM's permanent record (owner 14 December 2026: "There should be records of basically everything. Everything. Every
// single thing." and "the board, let's say a board retires or is changed, records of all that should always remain").
// Every visit, everything members do, everything staff do and every change goes into records/<day>.json, which is
// never trimmed and never deleted; the console reads it by day and by hour. A visit names nobody: its key is a salted
// hash of the address and browser that changes every day. Run: node .github/tests/records.js
const path=require('path'), Module=require('module'); let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{
  process.env.SUPABASE_SERVICE_ROLE_KEY='k'; process.env.SUPABASE_URL='https://x.supabase.co';
  const files={}, now=new Date().toISOString();
  const users={tokS:{id:'s1',email:'ftmwebnation@gmail.com',email_confirmed_at:now,created_at:now}};
  const byId=id=>Object.values(users).find(u=>u.id===id);
  const fake={createClient:()=>({
    auth:{getUser:async t=>({data:{user:users[t]||null}}),resetPasswordForEmail:async()=>({data:{},error:null}),admin:{getUserById:async id=>({data:{user:byId(id)}}),updateUserById:async()=>({}),listUsers:async()=>({data:{users:Object.values(users)}}),generateLink:async()=>({data:{properties:{action_link:'https://x/link'}}}),inviteUserByEmail:async()=>({data:{user:null}}),signOut:async()=>({})}},
    from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null})}),range:async()=>({data:[]})})}),
    storage:{getBucket:async()=>({error:null}),createBucket:async()=>({}),from:()=>({
      download:async p=>files[p]?{data:{text:async()=>files[p]}}:{error:{message:'nf'}},
      upload:async(p,b)=>{ files[p]=b.toString(); return {error:null}; },
      remove:async()=>({}),
      list:async pre=>({data:Object.keys(files).filter(k=>k.indexOf(pre+'/')===0).map(k=>({name:k.slice(pre.length+1)}))})})}})};
  const orig=Module._load; Module._load=function(r,...a){ if(r==='@supabase/supabase-js') return fake; return orig.call(this,r,...a); };

  const Rec=require(path.join(__dirname,'../../api/_lib/record.js'));
  const admin=fake.createClient();
  const day=Rec.dayOf(), before=Rec.dayOf(Date.now()-864e5);

  // 1. nothing is ever lost: two separate adds both stay, each day in its own file
  await Rec.add(admin,{kind:'staff',who:'a@ftm',what:'one'});
  await Rec.add(admin,{kind:'staff',who:'a@ftm',what:'two'});
  await Rec.add(admin,{at:before+'T10:00:00.000Z',kind:'change',who:'a@ftm',what:'board_seats',was:'CFO: open',now:'CFO: taken'});
  const today=JSON.parse(files['records/'+day+'.json']||'{"items":[]}'), yday=JSON.parse(files['records/'+before+'.json']||'{"items":[]}');
  ok(today.items.length===2&&today.items[0].what==='one'&&today.items[1].what==='two','two entries are added one after the other, neither overwrites the other');
  ok(yday.items.length===1&&yday.items[0].was==='CFO: open'&&yday.items[0].now==='CFO: taken','an entry is filed on the day it happened, with what it was and what it is now');

  // 2. the record is not the old 500-line log: it keeps everything
  const many=[]; for(let i=0;i<600;i++) many.push({kind:'visit',who:'v'+(i%40),what:'visit',target:'Home'});
  await Rec.add(admin,many);
  const all=JSON.parse(files['records/'+day+'.json']).items;
  ok(all.length===602,'600 more entries are all kept (the record is never trimmed): '+all.length);

  // 3. a visit names nobody, and cannot be followed from one day to the next
  const k1=Rec.visitorKey('1.2.3.4','Mozilla',day), k2=Rec.visitorKey('1.2.3.4','Mozilla',day), k3=Rec.visitorKey('1.2.3.4','Mozilla',before), k4=Rec.visitorKey('9.9.9.9','Mozilla',day);
  ok(k1===k2&&k1!==k3&&k1!==k4&&!/1\.2\.3\.4/.test(k1),'the visitor key is the same all day, different tomorrow, different for someone else, and is not the address');

  // 4. what happened, by day, by hour and by kind
  const s=Rec.summary(all.concat(yday.items));
  ok(s.days.length===2&&s.kinds.visit===600&&s.kinds.staff===2&&s.kinds.change===1&&s.visitors===40,
     'the record counts the days, the kinds and how many different people visited '+JSON.stringify({days:s.days.length,kinds:s.kinds,visitors:s.visitors}));
  ok(s.hours.length===24&&s.hours.reduce((a,b)=>a+b,0)===603,'every hour of the day is counted');
  ok(s.people.length&&s.people[0].who==='a@ftm','it says who did the most, and visits are not counted as people');

  // 5. a visit from the website: country, device and where it came from, and no address anywhere
  for(const k of Object.keys(files)) delete files[k];
  const Track=require(path.join(__dirname,'../../api/v1/track.js'));
  const hit=(headers,body)=>new Promise(res=>{ const r={s:0,setHeader(){},status(c){this.s=c;return this;},json(j){res([this.s,j]);},end(){res([this.s,null]);}}; Track({method:'POST',headers,body},r); });
  await hit({'user-agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari','x-forwarded-for':'41.58.1.9','x-vercel-ip-country':'ng'},{p:'/',r:'https://www.instagram.com/',n:1,t:42,l:'en-GB'});
  const v=JSON.parse(files['records/'+Rec.dayOf()+'.json']).items[0];
  ok(v&&v.kind==='visit'&&v.from.country==='NG'&&v.from.device==='phone'&&v.from.source==='instagram'&&v.target==='Home',
     'a visit records the page, the country, the device and where it came from '+JSON.stringify(v&&v.from));
  ok(v&&!/41\.58\.1\.9/.test(JSON.stringify(v))&&!/Safari/.test(JSON.stringify(v)),'the visit record holds neither the address nor the browser');
  const n1=JSON.parse(files['records/'+Rec.dayOf()+'.json']).items.length;
  await hit({'user-agent':'Googlebot/2.1 (+http://www.google.com/bot.html)','x-forwarded-for':'66.249.1.1'},{p:'/',n:1});
  ok(JSON.parse(files['records/'+Rec.dayOf()+'.json']).items.length===n1,'a robot is not recorded as a visitor');
  await hit({'user-agent':'Mozilla/5.0 (Macintosh)','x-forwarded-for':'8.8.8.8'},{p:'/performance.html',s:'ig',n:3,t:120});
  const v3=JSON.parse(files['records/'+Rec.dayOf()+'.json']).items.slice(-1)[0];
  ok(v3.target==='Trust engine'&&v3.from.device==='computer'&&v3.from.source==='ig'&&/page 3 of the visit/.test(v3.detail),
     'a later page of the same visit is recorded with where the person came from '+v3.detail);

  // 6. the console reads the record: a period, one kind, and a search
  const SH=require(path.join(__dirname,'../../api/v1/staff.js'));
  const sc=(tok,body)=>new Promise(res=>{ const r={s:0,setHeader(){},status(c){this.s=c;return this;},json(j){res([this.s,j]);},end(){res([this.s,null]);}}; SH({method:'POST',headers:{authorization:'Bearer '+tok},body},r); });
  await Rec.add(admin,[{kind:'staff',who:'ftmwebnation@gmail.com',what:'team_add',target:'new@x.com',detail:'added as staff'},
                       {kind:'member',who:'tanaya@x.com',role:'member',what:'connect_account',target:'7712',detail:'risk profile growth'}]);
  let r=await sc('tokS',{op:'rec',from:'all',to:Rec.dayOf()});
  ok(r[0]===200&&r[1].items.length===4&&r[1].summary.kinds.visit===2&&r[1].summary.kinds.member===1&&r[1].summary.kinds.staff===1,'the console reads everything in the period '+(r[1].items||[]).length);
  ok(r[1].items[0].what==='connect_account','the newest entry is first');
  r=await sc('tokS',{op:'rec',from:'all',to:Rec.dayOf(),kind:'member'});
  ok(r[1].items.length===1&&r[1].items[0].who==='tanaya@x.com','it can show one kind only');
  r=await sc('tokS',{op:'rec',from:'all',to:Rec.dayOf(),q:'7712'});
  ok(r[1].items.length===1&&r[1].items[0].target==='7712','it can be searched');
  r=await sc('tokS',{op:'rec',from:Rec.dayOf(Date.now()+864e5),to:Rec.dayOf(Date.now()+864e5)});
  ok(r[1].items.length===0&&r[1].summary.total===0,'a period with nothing in it reads as nothing');
  r=await sc('tokX',{op:'rec'});
  ok(r[0]===403,'someone who is not staff cannot read the record');

  // 7. a staff action and a change are both written to the record by the console itself
  for(const k of Object.keys(files)) delete files[k];
  r=await sc('tokS',{op:'team_add',email:'colleague@x.com',role:'staff',name:'A Colleague'});
  const after=JSON.parse(files['records/'+Rec.dayOf()+'.json']||'{"items":[]}').items;
  ok(r[0]===200&&after.some(x=>x.kind==='staff'&&x.what==='team_add'&&x.who==='ftmwebnation@gmail.com'&&x.role==='owner'),
     'adding a staff member is written to the permanent record, not only to the old log');
  const B=require(path.join(__dirname,'../../api/_lib/board.js'));
  const seats=(await B.seats(admin)).map(x=>Object.assign({},x));
  seats[0]=Object.assign({},seats[0],{name:'Someone New'});
  r=await sc('tokS',{op:'seats_save',seats});
  const ch=JSON.parse(files['records/'+Rec.dayOf()+'.json']).items.filter(x=>x.kind==='change');
  ok(r[0]===200&&ch.length===1&&/Someone New/.test(ch[0].now)&&ch[0].was!==ch[0].now,
     'a board seat that changes is kept for good, with what it was and what it is now '+JSON.stringify(ch[0]&&{was:ch[0].was,now:ch[0].now}).slice(0,160));

  Module._load=orig;
  console.log(fails?'FAILED: '+fails:'RECORDS OK'); process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
