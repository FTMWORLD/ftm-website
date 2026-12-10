// Every FTM email greets the person by name: the name on the account, else the name in Know Your Customer, else the name in the email address.
// The engine is asked at most once a month per person. Run: node .github/tests/greet-name.js
const path=require('path');
const Engine=require(path.join(__dirname,'../../api/_lib/engineClient.js'));
let engineCalls=0, kyc=null;
Engine.callEngine=async()=>{ engineCalls++; return kyc?{ok:true,body:{profile:{full_name:kyc}}}:{ok:true,body:{profile:{}}}; };
const P=require(path.join(__dirname,'../../api/_lib/person.js'));
const Tpl=require(path.join(__dirname,'../../api/_lib/passwordEmail.js'));
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const saved=[]; const admin={auth:{admin:{updateUserById:async(id,o)=>{ saved.push(o.user_metadata); return {}; }}}};
const user=(o)=>Object.assign({id:'u1',email:'someone@example.com'},o);

(async()=>{
  // 1. the name on the account
  ok(await P.nameFor(admin,user({user_metadata:{full_name:'GOSPEL OKEKE'}}))==='GOSPEL OKEKE','the name on the account is used');
  ok(P.first('GOSPEL OKEKE')==='Gospel','the greeting uses the first name, tidied: '+P.first('GOSPEL OKEKE'));
  ok(engineCalls===0,'an account that has a name never asks the engine');

  // 2. Know Your Customer
  kyc='Kenny Boateng'; engineCalls=0; saved.length=0;
  const k=await P.nameFor(admin,user({id:'u2',user_metadata:{}}));
  ok(k==='Kenny Boateng','the Know Your Customer name is used when the account has none ('+k+')');
  ok(engineCalls===1,'the engine is asked once');
  ok(saved.length===1&&saved[0].greet_name==='Kenny Boateng','the name is kept on the account for next time');

  // 3. the name in the email address
  kyc=null; engineCalls=0; saved.length=0;
  ok(await P.nameFor(admin,user({id:'u3',email:'gospel@gmail.com',user_metadata:{}}))==='Gospel','the name in the address is used as a last resort');
  const cases=[['kenny.boateng@x.io','Kenny'],['chidi.okeke99@x.io','Chidi'],['MARY@x.io','Mary'],
    ['famouzthefirst@gmail.com',''],['info@x.io',''],['trading@x.io',''],['jd@x.io',''],['trader2024@x.io',''],['no-reply@x.io','']];
  const bad=cases.filter(([e,want])=>P.fromEmail(e)!==want).map(([e,want])=>e+' gave "'+P.fromEmail(e)+'", wanted "'+want+'"');
  ok(!bad.length,cases.length+' email addresses read correctly (a guess only when it really looks like a name) '+bad.join(', '));

  // 4. one engine call a month, not one per email
  kyc=null; engineCalls=0;
  const old=user({id:'u4',user_metadata:{greet_checked:new Date().toISOString()}});
  await P.nameFor(admin,old); await P.nameFor(admin,old);
  ok(engineCalls===0,'a person we looked up this month is not looked up again ('+engineCalls+' calls)');

  // 5. every script
  ok(P.first('王伟')==='王伟'&&P.first('Ольга Иванова')==='Ольга'&&P.first('محمد علي')==='محمد','names in other alphabets are kept as written');
  ok(P.first('jean-luc picard')==='Jean-Luc','double first names stay whole');

  // 6. the templates
  const shown=[['notice',{name:'GOSPEL OKEKE',title:'A message from FTM',text:'All is well.'}],
    ['login',{name:'kenny boateng',code:'123456'}],['reset',{name:'Ada Maria',link:'https://www.ftmwealthnation.com/'}],
    ['copying_resumed',{name:'Gospel Okeke',account:'12345'}],['free',{name:'MARY JANE',link:'https://www.ftmwealthnation.com/'}]];
  for(const [kind,o] of shown){ const h=Tpl.html(kind,o), want='Hello '+P.first(o.name)+','; ok(h.indexOf(want)!==-1,'the '+kind+' email says "'+want+'"'); }
  const none=Tpl.html('notice',{name:'',title:'t',text:'x'});
  ok(none.indexOf('Hello,')!==-1,'without a name the email still greets politely');

  console.log(fails?'FAILED: '+fails:'GREET NAME OK'); process.exit(fails?1:0);
})();
