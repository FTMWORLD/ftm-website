// Community service: two members find each other, follow, message, block; rules for names, links and free accounts. Run: node .github/tests/community-api.js
const Module=require('module'); const orig=Module._load;
const files={}, users={'tokA':{id:'00000000-0000-4000-8000-00000000000a'},'tokB':{id:'00000000-0000-4000-8000-00000000000b'},'tokF':{id:'00000000-0000-4000-8000-00000000000f'},'tokS':{id:'00000000-0000-4000-8000-0000000000ff',email:'team@ftmwealthnation.com',email_confirmed_at:'2026-01-01T00:00:00Z'},'tokO':{id:'00000000-0000-4000-8000-0000000000ee',email:'ftmwebnation@gmail.com',email_confirmed_at:'2026-01-01T00:00:00Z'}};
const paid={'00000000-0000-4000-8000-00000000000a':['auto'],'00000000-0000-4000-8000-00000000000b':['auto']};
const fake={createClient:()=>({auth:{getUser:async t=>({data:{user:users[t]||null}})},
  from:()=>({select:()=>({eq:(c,id)=>({maybeSingle:async()=>({data:{products:paid[id]||[]}})})})}),
  storage:{getBucket:async()=>({error:null}),createBucket:async()=>({}),from:()=>({download:async p=>files[p]?{data:{text:async()=>files[p].toString(),arrayBuffer:async()=>{ const b=Buffer.isBuffer(files[p])?files[p]:Buffer.from(files[p]); return b.buffer.slice(b.byteOffset,b.byteOffset+b.length); }}}:{error:{message:'nf'}},upload:async(p,b)=>{files[p]=/\.jpg$/.test(p)?Buffer.from(b):b.toString();return {};}})}})};
Module._load=function(r,...a){ if(r==='@supabase/supabase-js') return fake; return orig.call(this,r,...a); };
process.env.SUPABASE_SERVICE_ROLE_KEY='x';
const h=require(require('path').join(__dirname,'../../api/v1/community.js'));
if(h._sched) h._sched().length=0; // the real video schedule (data/community-schedule.json) must not publish FTM posts into this test's feed once its times have passed
const call=(tok,body)=>new Promise(res=>{ const r={s:0,status(c){this.s=c;return this;},json(j){res([this.s,j]);},end(){res([this.s,null]);}}; h({method:'POST',headers:{authorization:'Bearer '+tok},body},r); });
let fails=0; const ok=(c,m)=>{ console.log((c?'OK   ':'FAIL ')+m); if(!c) fails++; };
(async()=>{
  let r=await call('tokA',{action:'me'}); ok(/^member_[0-9a-f]{4}$/.test(r[1].profile.nickname)&&r[1].profile.visible===true,'a new subscriber is visible in the community by default (auto nickname '+r[1].profile.nickname+')');
  r=await call('tokF',{action:'me'}); ok(/^member_[0-9a-f]{4}$/.test(r[1].profile.nickname)&&r[1].profile.visible===true&&r[1].paid===false,'every member gets a community profile, paying or not (owner 17 Dec 2026)');
  r=await call('tokA',{action:'save',nickname:'Tanaya',bio:'Hi all',country:'de',visible:true}); ok(r[0]===200,'Tanaya saves her profile');
  r=await call('tokB',{action:'save',nickname:'tanaya',visible:true}); ok(r[0]===409&&r[1].error==='NICKNAME_TAKEN','nickname is unique (any case)');
  r=await call('tokB',{action:'save',nickname:'FTM-TRADES',visible:true}); ok(r[1].error==='NICKNAME_RESERVED','FTM names are reserved');
  r=await call('tokB',{action:'save',nickname:'Marine',bio:'selling signals here',visible:true}); ok(r[1].error==='NO_SELLING','no selling signals in a bio');
  r=await call('tokB',{action:'save',nickname:'Marine',bio:'visit www.x.com or call +49 151 2345 6789',visible:true}); ok(r[0]===200,'links and phone numbers are allowed in a bio (owner 21 Nov 2026)');
  r=await call('tokB',{action:'save',nickname:'Marine',bio:'Gold fan',visible:true}); ok(r[0]===200,'Marine saves her profile');
  const named=(L,n2)=>(L||[]).filter(x=>x.nickname===n2)[0];
  r=await call('tokA',{action:'members'}); ok(!!named(r[1].members,'Marine'),'Tanaya sees Marine in Discover');
  const mB=named(r[1].members,'Marine').mid; r=await call('tokB',{action:'members'}); const mA=named(r[1].members,'Tanaya').mid; ok(!!mA,'Marine sees Tanaya');
  ok(!/0000/.test(mA),'members are addressed by an opaque id, never the login id');
  r=await call('tokA',{action:'follow',mid:mB}); r=await call('tokB',{action:'members'}); ok(named(r[1].members,'Tanaya').followers===0,'follower count: Tanaya has none');
  r=await call('tokA',{action:'members'}); ok(named(r[1].members,'Marine').following===true&&named(r[1].members,'Marine').followers===1,'Tanaya follows Marine (1 follower)');
  r=await call('tokA',{action:'send',mid:mB,text:'Hello Marine!'}); ok(r[0]===200,'Tanaya messages Marine');
  r=await call('tokA',{action:'send',mid:mB,text:'paid signals, write me'}); ok(r[1].error==='NO_SELLING','no selling signals in messages');
  r=await call('tokB',{action:'threads'}); ok(r[1].threads.length===1&&r[1].threads[0].unread&&r[1].threads[0].last==='Hello Marine!','Marine sees the new message as unread');
  r=await call('tokB',{action:'messages',mid:mA}); ok(r[1].messages.length===1&&r[1].messages[0].from==='them','Marine opens the conversation');
  r=await call('tokB',{action:'threads'}); ok(!r[1].threads[0].unread,'opening marks it read');
  { const idx=JSON.parse(files['index.json'].toString()); const kB=Object.keys(idx.members).find(k=>idx.members[k].nickname==='Marine'); delete idx.members[kB].vis_set; idx.members[kB].visible=false; files['index.json']=Buffer.from(JSON.stringify(idx)); }
  r=await call('tokB',{action:'me'}); ok(r[1].profile.visible===true,'an older profile left hidden by the old default becomes visible');
  r=await call('tokB',{action:'save',nickname:'Marine',bio:'Gold fan',visible:false}); r=await call('tokB',{action:'me'}); ok(r[1].profile.visible===false,'a member who switches it off stays hidden');
  r=await call('tokB',{action:'save',nickname:'Marine',bio:'Gold fan',visible:true});
  r=await call('tokB',{action:'send',mid:mA,text:'Hi Tanaya'}); r=await call('tokA',{action:'messages',mid:mB});
  ok(!!r[1].seen_at,'Tanaya sees that Marine has read her message (Seen)'); ok(r[1].messages.map(x=>x.from).join()==='me,them','Tanaya sees the reply in order');
  { const t0=r[1].messages[1].t, mine=r[1].messages[0].t;
    r=await call('tokA',{action:'send',mid:mB,text:'😀📈 great 🚀'}); ok(r[0]===200&&r[1].message.text==='😀📈 great 🚀','emojis are sent and kept exactly');
    r=await call('tokA',{action:'react',mid:mB,t:t0,e:'❤️'}); ok(r[0]===200&&r[1].message.reactions.me==='❤️','Tanaya reacts with a heart');
    r=await call('tokB',{action:'messages',mid:mA}); ok(r[1].messages.find(x=>x.t===t0).reactions.them==='❤️','Marine sees the heart on her message');
    r=await call('tokA',{action:'react',mid:mB,t:t0,e:'<b>'}); ok(r[1].error==='INVALID','only the offered reactions are accepted');
    // 30 Dec 2026: the page sends the state it wants (set:1), so a second tap after a refresh can never turn it off behind the member's back
    r=await call('tokA',{action:'react',mid:mB,t:t0,e:'❤️',set:1}); ok(r[1].message.reactions.me==='❤️','a repeated set keeps the reaction (no toggle)');
    r=await call('tokA',{action:'react',mid:mB,t:t0,e:'',set:1}); ok(!(r[1].message.reactions||{}).me,'an empty set removes it');
    r=await call('tokA',{action:'react',mid:mB,t:t0,e:'❤️',set:1}); ok(r[1].message.reactions.me==='❤️','and it can be set again');
    r=await call('tokB',{action:'send',mid:mA,text:'Thanks!',reply:mine}); ok(r[1].message.reply&&r[1].message.reply.from==='them'&&/Hello Marine/.test(r[1].message.reply.text),'Marine replies to a specific message (quoted)');
    // The "typing…" signal is deliberately short-lived: it is only true for 7 s after the last
    // keystroke, so a bubble never lingers after someone has walked away. Asserting it across two HTTP
    // calls therefore races a stalled machine, and the suite never retries a real FAIL - rightly. So the
    // gap is measured instead of assumed: a slow attempt is tried again, and a failure says how long the
    // two calls actually took, which separates a broken signal from a stalled runner (26 December 2026).
    { let ty=false, gap=0;
      for (let i=0;i<3 && !ty;i++){ const t=Date.now();
        await call('tokA',{action:'typing',mid:mB});
        r=await call('tokB',{action:'messages',mid:mA});
        gap=Date.now()-t; ty=r[1].typing===true; }
      ok(ty,'Marine sees "typing…" while Tanaya writes'+(ty?'':' — the two calls took '+gap+' ms and the signal lives 7000 ms')); }
    r=await call('tokA',{action:'unsend',mid:mB,t:t0}); ok(r[1].error==='NOT_YOURS','nobody can remove someone else\'s message');
    r=await call('tokB',{action:'unsend',mid:mA,t:t0}); ok(r[0]===200&&r[1].message.removed,'Marine removes her own message');
    r=await call('tokA',{action:'messages',mid:mB}); const rm=r[1].messages.find(x=>x.t===t0); ok(rm.removed&&rm.text===''&&!rm.reactions,'the removed message is gone for both');
    r=await call('tokA',{action:'profile',mid:mB}); ok(r[0]===200&&r[1].member.nickname==='Marine'&&'followers' in r[1].member,'tapping Marine in the chat opens her profile'); }
  { // 9 Dec 2026: a message's t is its identity for reply, react and unsend. Messages sent in the same millisecond
    // used to share one t, so the wrong one was found -- on a fast machine this removed someone else's message.
    const ts=[]; for(let i=0;i<12;i++){ const q=await call('tokB',{action:'send',mid:mA,text:'burst '+i}); ts.push(q[1].message.t); }
    ok(new Set(ts).size===12,'twelve messages sent back to back all get their own id ('+new Set(ts).size+' of 12)');
    let r2=await call('tokB',{action:'unsend',mid:mA,t:ts[5]}); ok(r2[0]===200&&r2[1].message.removed,'the sender removes exactly one of them');
    r2=await call('tokA',{action:'messages',mid:mB}); const left=r2[1].messages.filter(x=>/^burst /.test(x.text)).map(x=>x.text);
    ok(left.length===11&&left.indexOf('burst 5')===-1,'only that one is gone, the other eleven are untouched ('+left.length+' left)');
    r2=await call('tokA',{action:'unsend',mid:mB,t:ts[6]}); ok(r2[1].error==='NOT_YOURS','and the other person still cannot remove any of them'); }
  { // social feed
    const jpg='data:image/jpeg;base64,'+Buffer.from([0xFF,0xD8,0xFF,0xE0,1,2,3,4,0xFF,0xD9]).toString('base64');
    r=await call('tokA',{action:'post',text:'Gold closed strong today 📈',image:jpg}); ok(r[0]===200&&r[1].post.img&&r[1].post.author.nickname==='Tanaya','Tanaya posts a photo with text');
    const pid=r[1].post.id;
    r=await call('tokA',{action:'post',text:'join my vip signals at www.x.com'}); ok(r[1].error==='NO_SELLING','no selling signals in posts');
    r=await call('tokB',{action:'feed'}); ok(r[1].posts.length===1&&r[1].posts[0].id===pid&&!r[1].posts[0].mine,'Marine sees Tanaya\'s post in the feed');
    r=await call('tokB',{action:'like',id:pid}); ok(r[1].post.likes===1&&r[1].post.liked,'Marine likes it');
    r=await call('tokB',{action:'comment',id:pid,text:'Nice one!'}); ok(r[1].post.comments.length===1&&r[1].post.comments[0].author.nickname==='Marine','Marine comments');
    r=await call('tokA',{action:'notifs'}); ok(r[1].items.length===2&&r[1].items.some(n=>n.kind==='like')&&r[1].items.some(n=>n.kind==='comment'&&/Nice one/.test(n.text))&&r[1].unread===2,'Tanaya gets notifications for the like and the comment');
    r=await call('tokA',{action:'notifs',read:true}); r=await call('tokA',{action:'notifs'}); ok(r[1].unread===0,'opening notifications marks them read');
    r=await call('tokB',{action:'delpost',id:pid}); ok(r[1].error==='NOT_YOURS','nobody can delete someone else\'s post');
    r=await call('tokS',{action:'post',text:'Welcome to the FTM Community! Gold session opens at 8:00.'}); ok(r[0]===200&&r[1].post.author.ftm&&r[1].post.author.nickname==='FTM','FTM staff post as FTM (no profile needed)');
    const fid=r[1].post.id; r=await call('tokS',{action:'pin',id:fid}); ok(r[1].post.pinned,'FTM pins its post');
    r=await call('tokA',{action:'pin',id:pid}); ok(r[1].error==='NOT_YOURS','only FTM can pin');
    r=await call('tokB',{action:'feed'}); ok(r[1].posts[0].id===fid&&r[1].posts[0].pinned,'the pinned FTM post is first for everyone');
    r=await call('tokB',{action:'notifs'}); ok(r[1].items.some(n=>n.kind==='ftm'),'members are notified of FTM posts');
    r=await call('tokB',{action:'feed',scope:'ftm'}); ok(r[1].posts.length===1&&r[1].posts[0].author.ftm,'filter: FTM posts only');
    /* Owner 17 December 2026: "customers from Nigeria are unable to comment on the community posts or post on FTM
       community" and "when they like and also choose something from the polls ... it disappears, so it doesn't save".
       Both were one rule: only a paying member could write, so a free member's like, vote, comment and post were all
       refused - the page had already drawn them, so they vanished at the next read. FTM Community is for members now. */
    r=await call('tokF',{action:'post',text:'My first month with FTM'}); ok(r[0]===200&&r[1].post.text==='My first month with FTM','a member who pays for nothing can post');
    const ffid=r[1].post.id;
    r=await call('tokF',{action:'comment',id:fid,text:'Thank you FTM'}); ok(r[0]===200&&r[1].post.comments.some(c=>c.text==='Thank you FTM'),'and can comment on an FTM post');
    r=await call('tokF',{action:'like',id:fid}); ok(r[0]===200&&r[1].post.liked,'and can like it');
    r=await call('tokF',{action:'feed',scope:'ftm'}); ok(r[1].posts.some(x=>x.id===fid&&x.liked&&x.likes>=1),'the like is still there when the feed is read again');
    r=await call('tokF',{action:'delpost',id:ffid}); ok(r[0]===200,'and can remove their own post again');
    r=await call('tokA',{action:'delpost',id:pid}); r=await call('tokB',{action:'feed',scope:'all'}); ok(!r[1].posts.some(p=>p.id===pid),'Tanaya deletes her own post');
    r=await call('tokA',{action:'post',text:'Which market next? #gold #FTM',images:[jpg,jpg,jpg],poll:{options:['Gold','Bitcoin','US Tech 100']}}); ok(r[0]===200&&r[1].post.imgs.length===3&&r[1].post.poll.options.length===3&&r[1].post.tags.join()==='gold,ftm','a post with 3 photos, a poll and hashtags');
    const p2=r[1].post.id;
    r=await call('tokB',{action:'vote',id:p2,i:1}); ok(r[1].post.poll.total===1&&r[1].post.poll.mine===1,'Marine votes Bitcoin');
    r=await call('tokB',{action:'vote',id:p2,i:0}); ok(r[1].post.poll.options[0].votes===1&&r[1].post.poll.options[1].votes===0,'changing the vote moves it (one vote per person)');
    r=await call('tokB',{action:'feed',scope:'#gold'}); ok(r[1].posts.length===1&&r[1].posts[0].id===p2,'tapping #gold shows posts with that tag');
    r=await call('tokB',{action:'trending'}); ok(r[1].tags.indexOf('gold')!==-1,'#gold is trending');
    r=await call('tokB',{action:'bookmark',id:p2}); ok(r[1].saved===true,'Marine saves the post');
    r=await call('tokB',{action:'feed',scope:'saved'}); ok(r[1].posts.length===1&&r[1].posts[0].saved,'Saved shows it');
    r=await call('tokA',{action:'edit',id:p2,text:'Which market next? #gold'}); ok(r[1].post.edited&&r[1].post.tags.join()==='gold','Tanaya edits her post (marked edited)');
    r=await call('tokB',{action:'edit',id:p2,text:'hacked'}); ok(r[1].error==='NOT_YOURS','nobody can edit someone else\'s post');
    r=await call('tokB',{action:'comment',id:p2,text:'Gold for sure'}); const cid=r[1].post.comments[0].id;
    r=await call('tokA',{action:'clike',id:p2,cid}); ok(r[1].post.comments[0].likes===1&&r[1].post.comments[0].liked,'comments can be liked');
    r=await call('tokB',{action:'members'}); ok(r[1].members.find(m=>m.nickname==='Tanaya').posts>=1,'members show how many posts they have');
    const pub=await new Promise(res=>{ const rs={s:200,h:{},setHeader(k,v){this.h[k]=v;},status(c){this.s=c;return this;},end(b){res([this.s,this.h,b]);},json(j){res([this.s,{},j]);}}; h({method:'GET',query:{postjson:p2},headers:{}},rs); });
    ok(pub[0]===200&&pub[2].post.author==='Tanaya'&&pub[2].post.imgs.length===3&&!JSON.stringify(pub[2]).match(/0000/),'a shared post opens publicly (nickname only, no private data)');
    const sh=await new Promise(res=>{ const rs={s:200,h:{},setHeader(k,v){this.h[k]=v;},status(c){this.s=c;return this;},end(b){res([this.s,this.h,b]);},json(j){res([this.s,{},j]);}}; h({method:'GET',query:{share:p2},headers:{}},rs); });
    ok(sh[0]===200&&/og:image" content="https:\/\/[^"]*postimg=/.test(sh[2])&&/og:title" content="Tanaya · FTM Community"/.test(sh[2]),'the share link has a preview image and title for WhatsApp, Facebook and others'); }
  r=await call('tokF',{action:'save',nickname:'FreeUser',visible:true}); r=await call('tokF',{action:'members'}); ok(r[1].members.length===2,'a free member can browse');
  r=await call('tokB',{action:'send',mid:mA,text:'see www.x.com or call +49 151 2345 6789'}); ok(r[0]===200,'members can send links and phone numbers (owner 21 Nov 2026)');
  r=await call('tokF',{action:'send',mid:mA,text:'hey'}); ok(r[0]===403&&r[1].error==='READ_ONLY','a free member cannot send messages');
  r=await call('tokB',{action:'block',mid:mA}); r=await call('tokA',{action:'members'}); ok(!r[1].members.some(m=>m.nickname==='Marine'),'after Marine blocks Tanaya, they no longer see each other');
  r=await call('tokA',{action:'send',mid:mB,text:'still there?'}); ok(r[0]===404,'and Tanaya cannot message her');
  { const jpg='data:image/jpeg;base64,'+Buffer.from([0xFF,0xD8,0xFF,0xE0,1,2,3,4,0xFF,0xD9]).toString('base64');
    r=await call('tokB',{action:'avatar',image:jpg}); ok(r[0]===200&&r[1].av,'Marine uploads a profile picture');
    r=await call('tokB',{action:'avatar',image:'data:image/png;base64,AAAA'}); ok(r[1].error==='IMAGE_INVALID','only real JPEG pictures are accepted');
    const mB2=(await call('tokF',{action:'members'}))[1].members.find(m=>m.nickname==='Marine'); ok(mB2&&mB2.av,'other members see that Marine has a picture');
    const g=await new Promise(res=>{ const rs={s:200,h:{},setHeader(k,v){this.h[k]=v;},status(c){this.s=c;return this;},end(b){res([this.s,this.h,b]);},json(j){res([this.s,{},j]);}}; h({method:'GET',query:{avatar:mB2.mid},headers:{}},rs); });
    ok(g[0]===200&&g[1]['Content-Type']==='image/jpeg'&&g[2]&&g[2][0]===0xFF,'the picture is served as an image'); }
  r=await call('tokF',{action:'members'}); ok(r[1].members.every(m=>m.seen),'members show when they were last active');
  r=await call('tokA',{action:'save',nickname:'Tanaya',visible:false}); r=await call('tokF',{action:'members'}); ok(!r[1].members.some(m=>m.nickname==='Tanaya'),'a hidden profile disappears from Discover');
  // the owner chooses: comment and post as their own profile (default) or as FTM; other staff always post as FTM
  r=await call('tokO',{action:'me'}); ok(r[0]===200&&r[1].profile.nickname,'the owner always has a personal Community profile ('+r[1].profile.nickname+')');
  await call('tokO',{action:'save',nickname:'Gmarine',visible:true});
  r=await call('tokO',{action:'feed'}); ok(r[1].owner===true,'the feed tells the owner they can switch'); { const tp=r[1].posts[0].id;
    r=await call('tokS',{action:'feed'}); ok(r[1].owner===false,'other staff cannot switch');
    r=await call('tokO',{action:'comment',id:tp,text:'what a day !!'}); let c=r[1].post.comments.slice(-1)[0]; ok(!c.author.ftm&&c.author.nickname==='Gmarine','owner comment without a choice shows their own profile ('+c.author.nickname+')');
    r=await call('tokO',{action:'comment',id:tp,text:'Thank you all',as:'ftm'}); c=r[1].post.comments.slice(-1)[0]; ok(c.author.ftm&&c.author.nickname==='FTM','owner comment "as FTM" shows FTM');
    r=await call('tokO',{action:'comment',id:tp,text:'Me again',as:'me'}); c=r[1].post.comments.slice(-1)[0]; ok(!c.author.ftm&&c.author.nickname==='Gmarine','owner comment "as me" shows Gmarine'); }
  r=await call('tokO',{action:'post',text:'Morning from Gmarine',as:'me'}); ok(r[0]===200&&!r[1].post.author.ftm&&r[1].post.author.nickname==='Gmarine','owner post as their own profile');
  r=await call('tokO',{action:'post',text:'FTM update',as:'ftm'}); ok(r[0]===200&&r[1].post.author.ftm,'owner post as FTM');
  r=await call('tokS',{action:'post',text:'Staff note',as:'me'}); ok(r[0]===200&&r[1].post.author.ftm,'other staff still post as FTM even if they ask otherwise');
  r=await call('tokO',{action:'post',text:'Our site https://www.ftmwealthnation.com and WhatsApp +49 151 2345 6789',as:'me'}); ok(r[0]===200,'links and phone numbers are allowed in posts (owner 21 Nov 2026)');
  r=await call('bad',{action:'me'}); ok(r[0]===401,'no login, no access');
  console.log(fails?'FAILED: '+fails:'COMMUNITY OK'); process.exit(fails?1:0);
})();
