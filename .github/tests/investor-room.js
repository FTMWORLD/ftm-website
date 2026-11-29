// Investor page + private data room (owner brief 29 Nov 2026). Server part runs api/v1/investor.js with mocked Supabase,
// mail and engine; browser part checks /investors and /dataroom on laptop and phone. Run: node .github/tests/investor-room.js (site on :8765)
const path=require('path'), Module=require('module'), crypto=require('crypto'); let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const BASE=process.argv[2]||'http://localhost:8765';
(async()=>{
  process.env.SUPABASE_SERVICE_ROLE_KEY='k'; process.env.SUPABASE_URL='https://x.supabase.co'; process.env.CRON_SECRET='cs';
  const files={}, mails=[];
  const users=[{id:'u1',email:'ftmwebnation@gmail.com',email_confirmed_at:'x'}];
  const store={download:async p=>files[p]!=null?{data:{text:async()=>Buffer.from(files[p]).toString(),arrayBuffer:async()=>{ const b=Buffer.from(files[p]); return b.buffer.slice(b.byteOffset,b.byteOffset+b.length); }}}:{error:{message:'nf'}},
    upload:async(p,b,o)=>{ if(o&&o.upsert===false&&files[p]!=null) return {error:{message:'exists'}}; files[p]=Buffer.from(b); return {error:null}; },
    createSignedUploadUrl:async p=>({data:{signedUrl:'https://x.supabase.co/storage/v1/object/upload/sign/dataroom/'+p+'?token=t'}}),
    createSignedUrl:async(p,s)=>({data:{signedUrl:'https://x.supabase.co/signed/'+p+'?e='+s}}),
    list:async(dir,o)=>({data:Object.keys(files).filter(k=>k.startsWith(dir+'/')&&k.slice(dir.length+1)===o.search).map(k=>({name:o.search,metadata:{size:files[k].length,mimetype:/\.pdf$/.test(k)?'application/pdf':'text/plain'}}))})};
  const fake={createClient:()=>({auth:{admin:{listUsers:async()=>({data:{users}})}},storage:{getBucket:async()=>({error:null}),createBucket:async()=>({}),from:()=>store}})};
  const closed=[{closeTime:Date.parse('2026-11-24T10:00:00Z'),pl:40},{closeTime:Date.parse('2026-11-26T10:00:00Z'),pl:-10},{closeTime:Date.parse('2026-11-10T10:00:00Z'),pl:99}];
  const hist={accounts:async u=>({raw:[{account_number:'2022',open_positions:2}],mapped:[{accountId:'a1',number:'2022',currency:'USD'}]}),
    load:async()=>({es:{maxDDPct:7.5,flows:[{t:Date.parse('2026-11-25T00:00:00Z'),amt:500}]},closed,M:{balAt:()=>10530,equity:10550,floating:20,seg:(a,b)=>({pl:30,pct:a<Date.parse('2026-11-10')?3.2:0.3}),ddEq:{pct:8}}})};
  const orig=Module._load; Module._load=function(r,...a){ if(r==='@supabase/supabase-js') return fake; if(/_lib\/accountHistory$/.test(r)) return hist; return orig.call(this,r,...a); };
  const Mail=require(path.join(__dirname,'../../api/_lib/mail.js')); Mail.sendMail=async m=>{ mails.push(m); return 'test'; };
  const H=require(path.join(__dirname,'../../api/v1/investor.js')), X=H._t;
  const call=(body,tok,ip,method,q)=>new Promise(res=>{ const hd={}; const r={s:0,h:hd,setHeader(k,v){hd[k.toLowerCase()]=v;},status(c){this.s=c;return this;},json(j){res([this.s,j,hd]);},end(b){res([this.s,b,hd]);}};
    H({method:method||'POST',query:q||{},headers:Object.assign({'x-forwarded-for':ip||'1.1.1.1','user-agent':'test'},tok?{authorization:'Bearer '+tok}:{}),body},r); });
  const codeOf=m=>(m.subject.match(/(\d{6})/)||[])[1];
  const J=p=>JSON.parse(Buffer.from(files[p]).toString());

  // public request
  let r=await call({action:'request',name:'Ada'}); ok(r[0]===400&&r[1].error==='MISSING','an incomplete request is refused with the missing fields');
  const good={action:'request',name:'Ada Obi',email:'ada@fund.example',org:'Obi Capital',role:'Partner',focus:'Angel investor',ticket:'€10,000 to €50,000',geo:'Nigeria',reason:'We back fintech.',web:'linkedin.com/in/ada',consent:true,t0:Date.now()-60000,next:'call'};
  r=await call(Object.assign({},good,{consent:false})); ok(r[0]===400&&r[1].error==='CONSENT','privacy consent is required');
  r=await call(Object.assign({},good,{website2:'spam'})); ok(r[0]===200&&!files['meta/requests.json'],'the spam trap answers OK but stores nothing');
  r=await call(Object.assign({},good,{t0:Date.now()})); ok(r[0]===200&&!files['meta/requests.json'],'a form sent faster than a person can type is ignored');
  r=await call(good); const reqs=J('meta/requests.json').list; ok(r[0]===200&&reqs.length===1&&reqs[0].email==='ada@fund.example'&&reqs[0].web==='https://linkedin.com/in/ada'&&reqs[0].consent_at,'a valid request is stored with consent time');
  const rc=mails.find(m=>m.to==='ada@fund.example'), nt=mails.find(m=>/New investor request/.test(m.subject));
  ok(rc&&/received your request/.test(rc.html)&&!/dataroom/.test(rc.html)&&!rc.attachments&&/Invest today, secure tomorrow\./.test(rc.html),'the investor gets a receipt only: no data room, no attachments, FTM footer');
  ok(nt&&/ftmwebnation@gmail\.com/.test(nt.to)&&/Obi Capital/.test(nt.html)&&/dataroom#requests/.test(nt.html),'the owner is told about the request with a link to review it');
  await call(Object.assign({},good,{email:'b@x.example'}),null,'9.9.9.9'); await call(Object.assign({},good,{email:'c@x.example'}),null,'9.9.9.9'); await call(Object.assign({},good,{email:'d@x.example'}),null,'9.9.9.9'); await call(Object.assign({},good,{email:'e@x.example'}),null,'9.9.9.9'); await call(Object.assign({},good,{email:'f@x.example'}),null,'9.9.9.9');
  r=await call(Object.assign({},good,{email:'g@x.example'}),null,'9.9.9.9'); ok(r[0]===429,'more than 5 requests a day from one connection are refused');
  r=await call({action:'visit',src:'li'}); ok(J('meta/stats.json').visits[new Date().toISOString().slice(0,10)]===1&&J('meta/stats.json').src.li===1,'page visits are counted without personal data');

  // login
  const n0=mails.length; r=await call({action:'login_start',email:'stranger@x.example'}); ok(r[0]===200&&r[1].sent&&mails.length===n0,'an email without access gets the same answer and no code (no way to probe who has access)');
  r=await call({action:'me'}); ok(r[0]===401,'nothing is readable without logging in');
  r=await call({action:'me'},'forged.token'); ok(r[0]===401,'a forged token is refused');
  r=await call({action:'login_start',email:'ftmwebnation@gmail.com'}); let code=codeOf(mails[mails.length-1]); ok(code&&/data room code/.test(mails[mails.length-1].subject),'the owner gets a one-time code by email');
  r=await call({action:'login_verify',email:'ftmwebnation@gmail.com',code:'000000'===code?'111111':'000000'}); ok(r[0]===401,'a wrong code is refused');
  r=await call({action:'login_verify',email:'ftmwebnation@gmail.com',code}); let adm=r[1].token; ok(r[0]===200&&r[1].role==='admin'&&r[1].needs_mfa_setup,'the owner logs in and is told to set up an authenticator app');
  r=await call({action:'login_verify',email:'ftmwebnation@gmail.com',code}); ok(r[0]===401,'a code works only once');
  r=await call({action:'overview'},adm); ok(r[0]===403&&r[1].error==='MFA_REQUIRED','admin tools stay closed until the authenticator app is on');
  r=await call({action:'mfa_enroll'},adm); const sec=r[1].secret; ok(r[0]===200&&sec&&/^otpauth:\/\/totp\//.test(r[1].uri)&&/<svg/.test(r[1].svg||''),'authenticator setup gives a key and a QR code');
  const totp=X.totpAt(X.unb32(sec),Math.floor(Date.now()/30000));
  r=await call({action:'mfa_confirm',code:'123456'===totp?'654321':'123456'},adm); ok(r[0]===401,'a wrong authenticator code does not switch it on');
  r=await call({action:'mfa_confirm',code:totp},adm); adm=r[1].token; ok(r[0]===200&&adm,'authenticator app switched on');
  r=await call({action:'overview'},adm); ok(r[0]===200&&r[1].requests.length===6&&r[1].analytics.visits_7d===1&&r[1].checklist['01'].length>3,'the control centre shows requests, visits and what each folder still needs');
  await call({action:'login_start',email:'ftmwebnation@gmail.com'}); code=codeOf(mails[mails.length-1]);
  r=await call({action:'login_verify',email:'ftmwebnation@gmail.com',code}); ok(r[1].need_totp&&!r[1].token,'after setup, the email code alone is not enough');
  r=await call({action:'login_verify',email:'ftmwebnation@gmail.com',code,totp:X.totpAt(X.unb32(sec),Math.floor(Date.now()/30000))}); ok(r[0]===200&&r[1].mfa&&r[1].token,'email code + authenticator code logs in');

  // lockout
  await call({action:'login_start',email:'ftmwebnation@gmail.com'});
  for(let i=0;i<5;i++) r=await call({action:'login_verify',email:'ftmwebnation@gmail.com',code:'999999'});
  r=await call({action:'login_verify',email:'ftmwebnation@gmail.com',code:'999999'}); ok(r[0]===429&&r[1].error==='LOCKED','five wrong codes lock the login for 15 minutes');
  const ak=Object.keys(files).find(k=>/^meta\/auth\//.test(k)&&J(k).lock); const A=J(ak); A.lock=0; A.tries=0; files[ak]=Buffer.from(JSON.stringify(A));

  // approve -> investor
  r=await call({action:'decide',id:reqs[0].id,decision:'approve',folders:['00','03'],expires:'2099-01-01',stage:'intro_call'},adm);
  ok(r[0]===200&&J('meta/grants.json').list[0].email==='ada@fund.example'&&mails.some(m=>m.to==='ada@fund.example'&&/Your access to the FTM data room/.test(m.subject)),'approving a request creates a named access and emails the login link');
  await call({action:'login_start',email:'ada@fund.example'}); code=codeOf(mails[mails.length-1]); r=await call({action:'login_verify',email:'ada@fund.example',code}); const inv=r[1].token;
  ok(r[0]===200&&r[1].role==='investor'&&!r[1].needs_mfa_setup,'the investor logs in with an email code');
  r=await call({action:'overview'},inv); ok(r[0]===403,'an investor cannot open the control centre');
  r=await call({action:'grant',email:'x@x.example',folders:['01']},inv); ok(r[0]===403,'an investor cannot give access');

  // uploads (never overwritten) + permissions
  const up=async(folder,fn,content,extra)=>{ const u=await call(Object.assign({action:'upload_url',folder,filename:fn,title:fn.replace(/\..+$/,''),date:'2026-11-29'},extra||{}),adm); files[u[1].path]=Buffer.from(content); const d=await call({action:'upload_done',path:u[1].path},adm); return [u[1],d[1]]; };
  const { PDFDocument }=require('pdf-lib'); const pd=await PDFDocument.create(); pd.addPage([300,300]); const pdf=Buffer.from(await pd.save());
  const [u1,d1]=await up('00','Teaser.pdf',pdf,{req:'One-page investor teaser'}); ok(X.NAME_RE.test(u1.name)&&u1.name==='2026-11-29_Teaser_v1.pdf'&&d1.ok,'files are named YYYY-MM-DD_Document_Name_vN');
  const [u2,d2]=await up('01','CAC_certificate.pdf',pdf); ok(d2.ok,'a company document is uploaded to folder 01');
  const u3=(await up('00','Teaser.pdf',pdf,{id:d1.id}))[0]; ok(u3.name==='2026-11-29_Teaser_v2.pdf'&&files[u1.path]&&files[u3.path],'a new upload becomes version 2; the original is kept');
  r=await call({action:'me'},inv); const ids=r[1].files.map(f=>f.id);
  ok(ids.indexOf(d1.id)!==-1&&ids.indexOf(d2.id)===-1&&r[1].folders.find(f=>f.id==='01').open===false,'the investor sees folder 00 and not folder 01 (deny by default)');
  r=await call({action:'file',id:d2.id},inv); ok(r[0]===403,'opening a document outside the investor\'s folders is refused');
  r=await call({action:'file',id:d1.id},inv); ok(r[0]===200&&r[2]['content-type']==='application/pdf'&&r[2]['x-watermarked']==='1'&&Buffer.isBuffer(r[1])&&r[1].length>pdf.length,'a PDF is served with the investor\'s watermark');
  const mk=await PDFDocument.load(r[1]); ok(mk.getPageCount()===1,'the watermarked PDF still opens');
  await up('03','Statement.txt','x'); const lg=J('meta/log/'+new Date().toISOString().slice(0,7)+'.json').ev;
  ok(['request','login','login_fail','view','denied','upload','grant_created','mfa_on'].every(e=>lg.some(x=>x.ev===e)),'logins, views, refusals, uploads and permission changes are all logged');
  r=await call({action:'overview'},adm); ok(r[1].viewed['ada@fund.example']&&r[1].viewed['ada@fund.example'][d1.id].n===1&&r[1].checklist['00'].find(x=>x.item==='One-page investor teaser').done,'the control centre shows which investor viewed which document, and ticks the checklist');
  r=await call({action:'grant',email:'ada@fund.example',name:'Ada Obi',folders:['00','01','03'],expires:'2099-01-01',stage:'diligence'},adm);
  r=await call({action:'me'},inv); ok(r[1].files.every(f=>f.id!==d2.id),'sensitive files (folder 01) stay hidden until the investor is marked for them');
  await call({action:'grant',email:'ada@fund.example',name:'Ada Obi',folders:['00','01','03'],expires:'2099-01-01',stage:'diligence',sensitive:true},adm);
  r=await call({action:'me'},inv); ok(r[1].files.some(f=>f.id===d2.id),'marking the investor for sensitive files opens them');

  // weekly live evidence
  r=await call({action:'register',id:'LA-01',owner_type:'FTM company account',broker:'B',server:'S',account_type:'Real',currency:'USD',live_start:'2026-11-04',login_email:'ftmwebnation@gmail.com',account_number:'2022',permission:'Company account'},adm);
  r=await call({},null,null,'GET',{cron:'weekly'}); ok(r[0]===401,'the weekly job cannot be started by a stranger');
  const cronCall=()=>new Promise(res=>{ const rr={setHeader(){},status(c){this.s=c;return this;},json(j){res([this.s,j]);}}; H({method:'GET',query:{cron:'weekly'},headers:{authorization:'Bearer cs'}},rr); });
  r=await cronCall(); const sn=J('meta/snapshots.json').list[0];
  ok(r[0]===200&&r[1].results[0].ok&&sn.status==='draft'&&sn.figures.ending_balance===10530&&sn.figures.max_drawdown_pct===7.5&&sn.figures.deposits===500&&sn.figures.net_return_pct===0.3,'the weekly job prepares a draft snapshot from the engine: balance, drawdown, deposits shown separately');
  ok(Object.keys(files).some(k=>/^backup\/\d{4}-\d{2}-\d{2}\/grants\.json$/.test(k)),'the weekly job backs up the data-room records');
  r=await call({action:'me'},inv); ok(r[1].files.every(f=>f.id!==sn.file),'investors cannot see a snapshot before it is reconciled');
  const st=J('meta/index.json').files.find(f=>f.title==='Statement'); r=await call({action:'snapshot_review',key:sn.key,source:st.id,reviewer:'Gospel C. Ubaka',date:'2026-11-29'},adm);
  const OVD=(await call({action:'overview'},adm))[1], MED=(await call({action:'me'},inv))[1];
  r=await call({action:'me'},inv); ok(r[1].files.some(f=>f.id===sn.file&&f.v===2),'after reconciliation the snapshot (new version, original kept) is visible');
  ok(J('meta/snapshots.json').list[0].reviewed.by==='Gospel C. Ubaka','who reconciled the snapshot, and when, is recorded');
  r=await cronCall(); ok(J('meta/snapshots.json').list[0].status==='approved','a reconciled snapshot is never replaced by a later run');

  // revoke + expiry
  await call({action:'grant',email:'ada@fund.example',name:'Ada Obi',folders:['00'],expires:'2099-01-01',status:'revoked'},adm);
  r=await call({action:'me'},inv); ok(r[0]===401,'revoking access stops an open session at once');
  await call({action:'grant',email:'old@x.example',name:'Old',folders:['00'],expires:'2020-01-01'},adm); const m0=mails.length;
  await call({action:'login_start',email:'old@x.example'}); ok(mails.length===m0,'expired access gets no login code');
  const p=X.unsign(adm); const t2=X.sign(Object.assign({},p,{exp:Date.now()-1000})); r=await call({action:'me'},t2); ok(r[0]===401,'an expired session is refused');
  r=await call({action:'me'},adm); ok(r[2]['x-robots-tag']==='noindex, nofollow'&&r[2]['cache-control']==='no-store','answers are never indexed or cached');
  r=await call({action:'decide',id:reqs[0].id,decision:'delete'},adm); ok(!J('meta/requests.json').list.some(x=>x.id===reqs[0].id),'a request\'s personal data can be deleted');

  // files
  const fs=require('fs'), vj=JSON.parse(fs.readFileSync(path.join(__dirname,'../../vercel.json'),'utf8'));
  ok(vj.rewrites.some(x=>x.source==='/investors')&&vj.rewrites.some(x=>x.source==='/dataroom')&&vj.headers.some(h=>h.source==='/dataroom(.*)'&&h.headers.some(x=>x.key==='X-Robots-Tag'))&&vj.crons.some(c=>/investor\?cron=weekly/.test(c.path)),'routes, noindex header and the weekly job are configured');
  const ih=fs.readFileSync(path.join(__dirname,'../../investors.html'),'utf8'), dh=fs.readFileSync(path.join(__dirname,'../../dataroom.html'),'utf8');
  ok(!/50,000 customers|12,400|billion|million monthly|guarantee|licensed by|regulated by|98,644|54–176/i.test(ih),'the investor page has no placeholder figures, return figures or licence claims');
  ok(/€50,000/.test(ih)&&/10% newly issued Class B shares/.test(ih)&&/4 November 2026/.test(ih)&&/€499/.test(ih)&&/1 January 2028/.test(ih)&&/Gospel C\. Ubaka/.test(ih),'the investor page carries the approved facts');
  ok(!/<!--|\/\*[^*]|\s\/\/\s/.test(ih.replace(/https?:\/\//g,''))&&!/<!--/.test(dh),'no developer comments on the public pages');
  ok(/noindex/.test(dh)&&/noindex/.test(ih),'both pages stay out of search engines (investor page until legal approval)');

  // browser
  let chromium; try{ chromium=require('playwright').chromium; }catch(e){ console.log('SKIP   browser part (no playwright)'); return; }
  const br=await chromium.launch();
  for(const vp of [{w:1366,h:860,n:'laptop'},{w:390,h:844,n:'phone'},{w:320,h:640,n:'small phone'}]){
    const pg=await br.newPage({viewport:{width:vp.w,height:vp.h}}); const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
    let sent=null; await pg.route('**/api/v1/investor',rt=>{ const b=JSON.parse(rt.request().postData()||'{}'); if(b.action==='request') sent=b; rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,id:'RTEST'})}); });
    await pg.goto(BASE+'/investors.html?src=li'); await pg.waitForTimeout(400);
    const ov=await pg.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth); ok(ov<=1,vp.n+': investor page has no sideways scroll');
    await pg.click('#fSend'); ok(await pg.locator('.fld.bad').count()>=7,vp.n+': missing fields are highlighted');
    await pg.fill('#fName','Ada Obi'); await pg.fill('#fEmail','ada@fund.example'); await pg.fill('#fOrg','Obi Capital'); await pg.fill('#fRole','Partner'); await pg.selectOption('#fFocus','Angel investor'); await pg.selectOption('#fTicket',{index:2}); await pg.fill('#fGeo','Nigeria'); await pg.fill('#fReason','Fintech');
    await pg.click('#fSend'); ok(/privacy notice/.test(await pg.textContent('#fMsg')),vp.n+': privacy consent is asked for');
    await pg.check('#fConsent'); await pg.waitForTimeout(3600); await pg.click('#fSend'); await pg.waitForTimeout(400);
    ok(sent&&sent.email==='ada@fund.example'&&sent.consent===true&&sent.src==='li'&&await pg.isVisible('.done'),vp.n+': the request is sent and the thank-you shows');
    const pd2=await br.newPage({viewport:{width:vp.w,height:vp.h}}); pd2.on('pageerror',e=>errs.push(e.message)); await pd2.goto(BASE+'/dataroom.html'); await pd2.waitForTimeout(300);
    ok(await pd2.isVisible('#lEmail')&&!(await pd2.isVisible('#vAdmin'))&&!(await pd2.isVisible('#vRoom')),vp.n+': data room opens on the login, nothing else');
    const ov2=await pd2.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth); ok(ov2<=1,vp.n+': data room login has no sideways scroll');
    ok(!errs.length,vp.n+': no script errors'+(errs.length?' ('+errs[0]+')':''));
    for(const who of ['admin','investor']){
      const pa=await br.newPage({viewport:{width:vp.w,height:vp.h}}); const e2=[]; pa.on('pageerror',e=>e2.push(e.message));
      await pa.addInitScript(()=>{ try{ sessionStorage.setItem('ftmDR','tok'); }catch(e){} });
      await pa.route('**/api/v1/investor',rt=>{ const b=JSON.parse(rt.request().postData()||'{}'); const body=b.action==='me'?(who==='admin'?{ok:true,email:'ftmwebnation@gmail.com',role:'admin',mfa:true,folders:OVD.folders,files:[]}:MED):b.action==='overview'?OVD:{ok:true}; rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)}); });
      await pa.goto(BASE+'/dataroom.html'); await pa.waitForTimeout(400);
      if(who==='admin'){ const tabs=['overview','requests','investors','documents','evidence','followups','activity']; let all=true;
        for(const t of tabs){ await pa.click('#aTabs button[data-t="'+t+'"]'); await pa.waitForTimeout(80); const w=await pa.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth); const txt=await pa.textContent('#aBody'); if(w>1||txt.length<20) { all=false; console.log('   tab '+t+' overflow '+w); } }
        ok(all,vp.n+': every control-centre tab renders without sideways scroll'); if(vp.n==='laptop') await pa.screenshot({path:process.env.SHOTS?process.env.SHOTS+'/admin-'+vp.n+'.png':'/dev/null',fullPage:true}).catch(()=>{}); }
      else { ok(await pa.isVisible('#vRoom')&&(await pa.locator('.folder.locked').count())>=5&&/Welcome, Ada/.test(await pa.textContent('#rHello')),vp.n+': the investor sees their folders, locked ones closed'); const w=await pa.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth); ok(w<=1,vp.n+': investor room has no sideways scroll'); }
      ok(!e2.length,vp.n+' '+who+': no script errors'+(e2.length?' ('+e2[0]+')':'')); await pa.close();
    }
    await pg.close(); await pd2.close();
  }
  await br.close();
})().then(()=>{ console.log(fails?'\n'+fails+' BROKEN':'\nall OK'); process.exit(fails?1:0); }).catch(e=>{ console.error(e); process.exit(1); });
