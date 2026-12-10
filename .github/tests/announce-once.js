// One-off announcements to every member (owner 10 Dec 2026, after the outage: "send them the emails yourself").
// The whole risk of sending mail to everybody is sending it TWICE, so that is what this test is about: once per
// confirmed account, resumable, and never a second copy after a crash, a timeout or a second cron hop.
// Run: node .github/tests/announce-once.js
const path=require('path'), fs=require('fs'), os=require('os');
let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };

const store={}; let sends=[], failNext=0;
const PP=require.resolve('../../api/_lib/push'), NP=require.resolve('../../api/_lib/notices');
require.cache[PP]={ id:PP, filename:PP, loaded:true, exports:{
  read: async (a,k,d)=> (k in store? JSON.parse(JSON.stringify(store[k])) : d),
  write: async (a,k,o)=>{ store[k]=JSON.parse(JSON.stringify(o)); }, midOf: u=>u }};
require.cache[NP]={ id:NP, filename:NP, loaded:true, exports:{
  custom: async (a,u,o)=>{ if(failNext>0){ failNext--; return { via:null }; } sends.push(u.email+'|'+o.subject); return { via:'resend' }; } }};
const A=require('../../api/_lib/announce');

const USERS=[]; for(let i=0;i<7;i++) USERS.push({ id:'u'+i, email:'m'+i+'@x.com', email_confirmed_at:'2026-01-01', user_metadata:{} });
USERS.push({ id:'u9', email:'never@x.com', email_confirmed_at:null, user_metadata:{} });
const admin={ auth:{ admin:{ listUsers: async()=>({ data:{ users:USERS } }) } } };

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ann-'));
const put=(f,o)=>fs.writeFileSync(path.join(dir,f), JSON.stringify(o));
put('a.json', { id:'test-1', subject:'S1', title:'T1', text:'Body one' });
put('half.json', { id:'test-2', subject:'S2', title:'T2' });           // no text: not ready
put('broken.json', '{ not json');

(async()=>{
  ok(A.queued(dir).length===1 && A.queued(dir)[0].id==='test-1', 'only a complete announcement is ever picked up (a half-written or broken file is skipped)');

  let r=await A.send(admin, { dir, deadline: Date.now()+20000 });
  ok(sends.length===7, 'first run emails every confirmed account ('+sends.length+')');
  ok(!sends.some(s=>s.startsWith('never@')), 'an account that never confirmed its address is not emailed');
  ok(r.more===false, 'the run reports it has finished');
  ok(store[A.keyOf('test-1')].finished===true && store[A.keyOf('test-1')].sent===7, 'the state says done, 7 sent');

  sends=[]; r=await A.send(admin, { dir, deadline: Date.now()+20000 });
  ok(sends.length===0, 'a second run sends NOTHING: nobody gets it twice');

  // a run that is cut off by its deadline, then resumed, as the cron hops do
  delete store[A.keyOf('test-1')]; delete store[A.keyOf('test-1').replace('.json','-lock.json')]; sends=[];
  let t=1000; const clock=()=>{ t+=10; return t; };   // 10 ms per step, so the deadline below lands after 3 sends
  r=await A.send(admin, { dir, now: clock, deadline: 1040 });
  const first=sends.length;
  ok(first>0 && first<7, 'a deadline stops the run part way ('+first+' of 7)');
  ok(r.more===true, 'it asks to be continued');
  ok(store[A.keyOf('test-1')].done.length===first, 'exactly the accounts already emailed are recorded, no more');
  r=await A.send(admin, { dir, deadline: Date.now()+20000, chain:true });
  ok(sends.length===7, 'resuming finishes the rest and the total is still 7, not more ('+sends.length+')');
  ok(new Set(sends).size===7, 'every one of the 7 got exactly one copy');
  ok(store[A.keyOf('test-1')].finished===true, 'now it is marked done');

  // a send that fails is counted, and still never retried into a second copy for the others
  delete store[A.keyOf('test-1')]; delete store[A.keyOf('test-1').replace('.json','-lock.json')]; sends=[]; failNext=2;
  r=await A.send(admin, { dir, deadline: Date.now()+20000 });
  const S=store[A.keyOf('test-1')];
  ok(S.sent===5 && S.failed===2, 'a failed send is counted as failed, not as sent ('+S.sent+' sent, '+S.failed+' failed)');
  ok(S.done.length===7 && S.finished===true, 'a failed address is not hammered again on the next run');

  // the lock stops two cron hops overlapping
  delete store[A.keyOf('test-1')]; sends=[];
  await require('../../api/_lib/push').write(admin, A.keyOf('test-1').replace('.json','-lock.json'), { until: Date.now()+60000 });
  r=await A.send(admin, { dir, deadline: Date.now()+20000 });
  ok(sends.length===0 && /already being sent/.test(r.log.join(' ')), 'while one run holds the lock, another does not start sending as well');

  // the real announcement that goes out today
  const live=A.queued(); const o=live.find(x=>x.id==='2026-12-10-outage');
  ok(!!o, 'the 10 Dec outage announcement is queued');
  ok(/6\.29%/.test(o.text), 'it gives the real figure for the day');
  ok(/not the strategy/i.test(o.text), 'it says plainly the loss was not the strategy');
  ok(/end of each week/i.test(o.text), 'it tells members reports are weekly now');
  ok(!/free/i.test(o.text) && !/trader/i.test(o.text), 'it never says "free" and never calls members traders');
  ok(!/5\.0|v5/.test(o.text), "it never shows FTM MACHINE's version number");
  ok(o.link.indexOf('https://www.ftmwealthnation.com')===0, 'the button points at our own site');

  fs.rmSync(dir,{recursive:true,force:true});
  console.log(fails? ('\n'+fails+' failed') : '\nANNOUNCE ONCE OK');
  process.exit(fails?1:0);
})().catch(e=>{ console.error(e); process.exit(1); });
