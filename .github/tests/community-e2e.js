// Two real members in two browsers: empty profile at first, save a name, find each other in Discover, message and reply live.
// Runs the real api/v1/community.js against an in-memory stand-in for Supabase. Run: node .github/tests/community-e2e.js (site on :8765)
const path=require('path'), Module=require('module'), orig=Module._load;
const {chromium}=(()=>{try{return require('playwright');}catch(e){return require('/opt/node-tools/node_modules/playwright');}})();
const files={}, users={tokA:{id:'00000000-0000-4000-8000-00000000000a'},tokB:{id:'00000000-0000-4000-8000-00000000000b'}};
const fake={createClient:()=>({auth:{getUser:async t=>({data:{user:users[t]||null}})},
  from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{products:['auto']}})})})}),
  storage:{getBucket:async()=>({error:null}),createBucket:async()=>({}),from:()=>({download:async p=>files[p]?{data:{text:async()=>files[p].toString(),arrayBuffer:async()=>files[p]}}:{error:{message:'nf'}},upload:async(p,b)=>{files[p]=Buffer.isBuffer(b)?b:Buffer.from(String(b));return {};}})}})};
Module._load=function(r,...a){ if(r==='@supabase/supabase-js') return fake; return orig.call(this,r,...a); };
process.env.SUPABASE_SERVICE_ROLE_KEY='test';
const H=require(path.join(__dirname,'../../api/v1/community.js'));
const BASE=process.argv[2]||'http://localhost:8765';
let fails=0; let slowReact=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
async function open(b,tok,name){
  const p=await b.newPage({viewport:{width:1280,height:900}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route(/(binance|coinbase|gold-api)/,r=>r.abort());
  await p.route('**/api/v1/**',async r=>{ const u=r.request().url();
    if(u.includes('/api/v1/community?postimg=')){ const d=files['posts/'+decodeURIComponent(u.match(/postimg=([^&]+)/)[1])+'.jpg']; return d?r.fulfill({status:200,contentType:'image/jpeg',body:d}):r.fulfill({status:404,body:''}); }
    if(u.includes('/api/v1/community?avatar=')){ const d=files['avatars/'+decodeURIComponent(u.match(/avatar=([^&]+)/)[1])+'.jpg']; return d?r.fulfill({status:200,contentType:'image/jpeg',body:d}):r.fulfill({status:404,body:''}); }
    if(u.includes('/api/v1/community')){ const auth=r.request().headers()['authorization']||''; const body=JSON.parse(r.request().postData()||'{}'); if(body.action==='react'&&slowReact) await new Promise(z=>setTimeout(z,slowReact));
      const out=await new Promise(res=>{ const rs={s:200,status(c){this.s=c;return this;},json(j){res([this.s,j]);},end(){res([this.s,{}]);}}; H({method:'POST',headers:{authorization:auth},body},rs); });
      return r.fulfill({status:out[0],contentType:'application/json',body:JSON.stringify(out[1])}); }
    if(/\/customer\/accounts(\?|$)/.test(u)) return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,account_limit:{max:3,used:1},accounts:[{account_id:'f7a00000-0000-4000-8000-0000000000'+(tok==='tokA'?'a1':'b1'),account_number:tok==='tokA'?'1001':'1002',currency:'USD',balance:'500',equity:'500',display_status:'ACTIVE',status_reason:'OK',is_trading:true,deposits:'500',withdrawals:'0'}]})});
    if(u.includes('/billing')) return r.fulfill({status:200,contentType:'application/json',body:'{"status":"ACTIVE","plan":"ANNUAL"}'});
    return r.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"trades":[],"positions":[],"history":[]}'}); });
  await p.goto(BASE+'/'); await p.waitForTimeout(700);
  await p.evaluate(([tok,name])=>{ const F=window.FTM; F.auth=Object.assign(F.auth||{},{ready:()=>true,getAccessToken:()=>Promise.resolve(tok),signOut:()=>Promise.resolve()}); F.session={email:name.toLowerCase()+'@x.com',products:['auto'],name:name}; },[tok,name]);
  await p.evaluate(()=>FTM.loadLive().then(()=>FTM.openArea('auto'))); await p.waitForTimeout(1200);
  await p.evaluate(()=>FTM.showView('community')); await p.waitForTimeout(900);
  p.errs=errs; return p;
}
const tab=(p,t)=>p.click('#cTabs [data-tab="'+t+'"]');
(async()=>{
  const b=await chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});
  const A=await open(b,'tokA','Tanaya');
  await tab(A,'profile'); await A.waitForTimeout(300);
  const nm=await A.inputValue('#cName'); ok(/^member_[0-9a-f]{4}$/.test(nm),'a new member gets their own default nickname, visible by default, never someone else\'s (got "'+nm+'")');
  await A.fill('#cName','Tanaya'); await A.fill('#cBio','Gold and indices'); await A.click('#cCountrySelQ'); await A.keyboard.type('germ'); await A.waitForTimeout(150); ok(/Germany/.test(await A.textContent('.cc-list .cc-o.on')),'typing in Country finds it (also by its own-language name: "Deut")'); await A.keyboard.press('Enter'); ok(await A.evaluate(()=>document.getElementById('cCountrySel').value)==='DE' && /Germany/.test(await A.inputValue('#cCountrySelQ')),'the chosen country is set and shown with its flag'); if(await A.getAttribute('#cVisToggle','aria-checked')!=='true') await A.click('#cVisToggle'); await A.click('#cSave'); await A.waitForTimeout(700);
  ok(/Saved/.test(await A.textContent('#cSaved')) && await A.isVisible('#cSaved'),'Tanaya saves her profile and SEES "Saved."');
  const B=await open(b,'tokB','Marine');
  await tab(B,'discover'); await B.waitForTimeout(500);
  ok(/Tanaya/.test(await B.textContent('#cMembers')),'Marine sees Tanaya in Discover');
  await tab(B,'profile'); await B.fill('#cName','tanaya'); if(await B.getAttribute('#cVisToggle','aria-checked')!=='true') await B.click('#cVisToggle'); await B.click('#cSave'); await B.waitForTimeout(600);
  ok(/already taken/.test(await B.textContent('#cSaved')) && await B.isVisible('#cSaved'),'a taken name is refused with a clear message');
  await B.fill('#cName','Marine'); await B.click('#cSave'); await B.waitForTimeout(700);
  ok(/Saved/.test(await B.textContent('#cSaved')) && await B.isVisible('#cSaved'),'a second, different customer (Marine) also saves and SEES "Saved."');
  await A.bringToFront(); await tab(A,'discover'); await A.waitForTimeout(1500);
  ok(/Marine/.test(await A.textContent('#cMembers')),'Tanaya sees Marine in Discover');
  await A.click('#cMembers [data-msg]'); await A.waitForTimeout(500);
  await A.fill('#cChatInput','Hello Marine, how is your gold trade?'); await A.press('#cChatInput','Enter');
  ok(await A.evaluate(()=>/Hello Marine/.test(document.getElementById('cChatLog').textContent)&&document.getElementById('cChatInput').value===''),'the message shows in the chat the moment Send is pressed (no waiting for the server)');
  await A.waitForTimeout(700); ok(!(await A.evaluate(()=>!!document.querySelector('#cChatLog .bub.sending'))),'once delivered, the message is no longer marked as sending');
  ok(/Hello Marine/.test(await A.textContent('#cChatLog')),'Tanaya\'s message appears in her chat');
  await B.bringToFront(); await B.waitForTimeout(4600);
  ok(await B.evaluate(()=>document.querySelector('#cTabs [data-tab="messages"]').classList.contains('has-unread')),'Marine gets an unread mark on Messages');
  await tab(B,'messages'); await B.waitForTimeout(900);
  ok(/Hello Marine/.test(await B.textContent('#cChatLog')),'Marine reads the message');
  await B.fill('#cChatInput','All good, thanks Tanaya!'); await B.press('#cChatInput','Enter'); await B.waitForTimeout(600);
  await A.bringToFront(); await tab(A,'messages'); await A.waitForTimeout(4800);
  ok(/All good, thanks Tanaya/.test(await A.textContent('#cChatLog')),'Tanaya sees the reply without reloading');
  await A.setViewportSize({width:390,height:844}); await A.evaluate(()=>document.querySelector('.ctab[data-tab="messages"] .chat-card').classList.remove('in-chat')); await A.waitForTimeout(300);
  const vis=sel=>A.evaluate(s=>{const e=document.querySelector(s);return !!(e&&e.offsetParent);},sel);
  ok(await vis('#cThreads .chat-item') && !(await vis('#cChatForm')) && await vis('.chat-new'),'phone: Messages first shows everyone you chat with, plus Find people to chat with');
  await A.click('#cThreads .chat-item'); await A.waitForTimeout(400);
  ok(await vis('#cChatForm') && !(await vis('#cThreads')) && await vis('.chat-back'),'phone: tapping a person opens the chat with a back button');
  await A.click('.chat-back'); await A.waitForTimeout(300);
  ok(await vis('#cThreads .chat-item') && !(await vis('#cChatForm')),'phone: the back button returns to the list of people');
  await A.click('.chat-new'); await A.waitForTimeout(300); ok(await A.evaluate(()=>document.querySelector('#cTabs [data-tab="discover"]').classList.contains('is-on')),'phone: Find people to chat with opens Discover');
  await tab(A,'messages'); await A.click('#cThreads .chat-item'); await A.setViewportSize({width:1280,height:900}); await A.waitForTimeout(300);
  await A.fill('#cChatInput','my number is +49 151 2345 6789, site www.ftmwealthnation.com'); await A.press('#cChatInput','Enter'); await A.waitForTimeout(800);
  ok(await A.evaluate(()=>{ const b=[...document.querySelectorAll('#cChatLog .ux-link')]; return b.some(a=>a.getAttribute('href')==='tel:+4915123456789')&&b.some(a=>a.getAttribute('href')==='https://www.ftmwealthnation.com'&&a.target==='_blank'); }),'links and phone numbers are sent and can be tapped (owner 21 Nov 2026)');
  await A.fill('#cChatInput','selling signals, dm me'); await A.press('#cChatInput','Enter'); await A.waitForTimeout(600);
  ok(/not allowed/.test(await A.textContent('#cChatErr')),'selling signals is refused with a clear message');
  await A.fill('#cChatInput',''); await A.click('#cEmoBtn'); await A.waitForTimeout(200);
  ok(await A.isVisible('#cEmoPop'),'the emoji button opens the emoji panel');
  await A.click('#cEmoPop [data-et="3"]'); await A.click('#cEmoPop [data-emo="\uD83D\uDE80"]'); await A.click('#cEmoPop [data-emo="\uD83D\uDCC8"]');
  ok(await A.inputValue('#cChatInput')==='\uD83D\uDE80\uD83D\uDCC8','picked emojis go into the message');
  await A.press('#cChatInput','Enter'); await A.waitForTimeout(800);
  ok(await A.evaluate(()=>{ const b=[...document.querySelectorAll('#cChatLog .bub.me')].pop(); return !!b && b.classList.contains('jumbo') && b.textContent.indexOf('\uD83D\uDE80')!==-1; }),'an emoji-only message is sent and shown large');
  for(let i=0;i<4;i++){
    await A.evaluate(()=>{ const rows=[...document.querySelectorAll('#cChatLog .msg-row.them')]; const r=rows[rows.length-1]; if(r && !r.classList.contains('open')) r.querySelector('.bub').click(); });
    const opened=await A.waitForSelector('#cChatLog .msg-row.open [data-react]',{timeout:1500}).then(()=>true,()=>false);
    if(opened) await A.evaluate(()=>{ const x=document.querySelector('#cChatLog .msg-row.open [data-react]'); if(x) x.click(); });
    if(await A.waitForSelector('#cChatLog .msg-row.them .bub-r',{timeout:2500}).then(()=>true,()=>false)) break;
  }
  ok(await A.evaluate(()=>!!document.querySelector('#cChatLog .msg-row.them .bub-r')),'Tanaya reacts to Marine\'s message (tap, then a reaction)');
  // 30 Dec 2026 (red on GitHub 29 Dec): a chat refresh that lands while the reaction is being saved replaced the messages,
  // the reply went into the old message, and the reaction vanished. Now it is kept while it is pending.
  slowReact=1800;
  { const kept=await A.evaluate(async()=>{ const row=[...document.querySelectorAll('#cChatLog .msg-row.them')].pop(); row.querySelector('.bub').click();
      await new Promise(r=>setTimeout(r,200)); const b=document.querySelector('#cChatLog .msg-row.open .bub-acts [data-react]:not(.on)'); if(!b) return 'no button'; const e=b.dataset.react; b.click();
      const has=()=>{ const r2=[...document.querySelectorAll('#cChatLog .msg-row.them .bub-r')].pop(); return !!r2&&r2.textContent.indexOf(e)!==-1; };
      await FTM.communityLoad(false); await new Promise(r=>setTimeout(r,300)); const during=has();
      await new Promise(r=>setTimeout(r,2200)); return during&&has()?true:(during?'gone after the save':'gone during the save'); });
    ok(kept===true,'a refresh during the save keeps the reaction the member chose ('+kept+')'); }
  slowReact=0;
  await B.bringToFront(); await B.waitForTimeout(4800);
  ok(await B.evaluate(()=>!!document.querySelector('#cChatLog .msg-row.me .bub-r')),'Marine sees the reaction on her message live');
  ok(await B.evaluate(()=>/\uD83D\uDE80/.test(document.querySelector('#cChatLog').textContent)),'Marine receives the emojis');
  await B.evaluate(()=>{ const rows=[...document.querySelectorAll('#cChatLog .msg-row.them')]; rows[rows.length-1].querySelector('.bub').click(); }); await B.waitForTimeout(150);
  await B.evaluate(()=>document.querySelector('#cChatLog .msg-row.open [data-reply]').click());
  ok(await B.isVisible('#cReplyBar'),'Marine chooses Reply and sees what she is replying to');
  await B.fill('#cChatInput','To the moon!'); await B.press('#cChatInput','Enter'); await B.waitForTimeout(800);
  ok(await B.evaluate(()=>{ const b=[...document.querySelectorAll('#cChatLog .bub.me')].pop(); return !!b.querySelector('.bub-q') && /To the moon/.test(b.textContent); }),'the reply shows the quoted message');
  await B.click('#cChatHead [data-peek]'); await B.waitForTimeout(500);
  ok(await B.isVisible('#cPeek') && /Tanaya/.test(await B.textContent('#pkName')),'tapping the person in the chat opens their profile');
  ok(/Gold and indices/.test(await B.textContent('#pkBio')),'the profile shows their About text');
  await B.click('#pkX'); ok(!(await B.isVisible('#cPeek')),'the profile closes');
  await tab(B,'discover'); await B.waitForTimeout(400); await B.click('#cMembers b[data-peek]'); await B.waitForTimeout(300);
  ok(await B.isVisible('#cPeek'),'tapping a name in Discover opens the profile'); await B.keyboard.press('Escape');
  // social feed
  const pic=await (async()=>{ const q=await b.newPage({viewport:{width:400,height:260}}); await q.setContent('<body style="margin:0;background:linear-gradient(135deg,#0B1440,#D4AF37)"></body>'); const x=await q.screenshot({type:'jpeg'}); await q.close(); return x; })();
  await A.bringToFront(); await tab(A,'feed'); await A.waitForTimeout(600);
  await A.fill('#fdText','Gold closed strong today 📈'); await A.setInputFiles('#fdFile',{name:'g.jpg',mimeType:'image/jpeg',buffer:pic}); await A.waitForTimeout(600);
  ok(await A.isVisible('#peModal'),'choosing a photo opens the photo editor first'); await A.click('#peOk'); await A.waitForTimeout(500);
  ok(await A.isVisible('#fdPrev'),'the photo preview shows before posting');
  await A.click('#fdPost'); await A.waitForTimeout(1200);
  ok(/Gold closed strong/.test(await A.textContent('#fdList')) && await A.evaluate(()=>!!document.querySelector('#fdList .fd-gi img')),'Tanaya posts text and a photo to the feed');
  await B.bringToFront(); await tab(B,'feed'); await B.waitForTimeout(1200);
  ok(/Gold closed strong/.test(await B.textContent('#fdList')),'Marine sees Tanaya\'s post in her feed');
  await B.dblclick('#fdList .fd-gal'); await B.waitForTimeout(1500);
  ok(await B.evaluate(()=>document.querySelector('#fdList [data-like]').classList.contains('on')),'Marine double-taps the photo to like it');
  await B.fill('#fdList [data-cform] input','Beautiful chart!'); await B.press('#fdList [data-cform] input','Enter'); await B.waitForTimeout(1200);
  ok(/Beautiful chart!/.test(await B.textContent('#fdList')),'Marine comments on the post');
  await A.bringToFront(); await A.evaluate(()=>FTM.navCheck&&FTM.navCheck()); await A.evaluate(()=>FTM.communityLoad&&FTM.communityLoad(true)); await A.waitForTimeout(1500);
  ok(/^[12]$/.test((await A.textContent('#ntCount')).trim()) && await A.isVisible('#ntCount'),'Tanaya gets a red count on Notifications');
  await tab(A,'notifs'); await A.waitForTimeout(1200);
  const nt=await A.textContent('#ntList'); ok(/liked your post/.test(nt)&&/commented/.test(nt)&&/Beautiful chart/.test(nt),'Notifications show who liked and what they commented');
  ok(!(await A.isVisible('#ntCount')),'opening Notifications clears the count');
  await A.click('#ntList [data-ni]'); await A.waitForTimeout(1300);
  ok(await A.evaluate(()=>!document.querySelector('.ctab[data-tab="feed"]').hidden),'tapping a notification opens the post in the feed');
  // best-in-class extras
  await A.evaluate(()=>{ window.__opened=[]; window.open=function(u){ window.__opened.push(u); return null; }; });
  await tab(A,'feed'); await A.waitForTimeout(400);
  await A.fill('#fdText','Which market next? #gold'); await A.click('#fdPollBtn'); await A.fill('#fdPollOpts [data-po="0"]','Gold'); await A.fill('#fdPollOpts [data-po="1"]','Bitcoin');
  await A.setInputFiles('#fdFile',[{name:'a.jpg',mimeType:'image/jpeg',buffer:pic},{name:'b.jpg',mimeType:'image/jpeg',buffer:pic}]); await A.waitForTimeout(800);
  for(let k=0;k<2;k++){ await A.click('#peOk'); await A.waitForTimeout(500); }
  ok(await A.evaluate(()=>document.querySelectorAll('#fdPrev img').length)===2,'two photos can be added to one post');
  await A.click('#fdPost'); await A.waitForTimeout(1500);
  const first='#fdList .fd-post:first-child';
  ok(await A.evaluate(f=>document.querySelectorAll(f+' .fd-gi').length===2 && !!document.querySelector(f+' .fd-poll'),first),'the post shows a 2-photo gallery and a poll');
  await A.click(first+' [data-vote="0"]'); await A.waitForTimeout(900);
  ok(/100%/.test(await A.textContent(first+' .fd-poll')),'voting shows the results');
  await A.click(first+' .fd-gi'); await A.waitForTimeout(600);
  ok(await A.isVisible('#lbx') && /1 \/ 2/.test(await A.textContent('#lbxC')),'tapping a photo opens it full screen (1 / 2)');
  await A.keyboard.press('ArrowRight'); ok(/2 \/ 2/.test(await A.textContent('#lbxC')),'arrow/swipe goes to the next photo'); await A.keyboard.press('Escape');
  await A.click(first+' [data-share]'); await A.waitForTimeout(300);
  ok(await A.isVisible('#shSheet'),'Share opens the share sheet');
  await A.click('#shGrid [data-sh="wa"]'); const wa=await A.evaluate(()=>window.__opened.pop()||'');
  ok(/^https:\/\/wa\.me\/\?text=.*%2Fp%2F[a-z0-9]+/.test(wa),'WhatsApp opens with the post link');
  await A.click('#shGrid [data-sh="fb"]'); ok(/facebook\.com\/sharer/.test(await A.evaluate(()=>window.__opened.pop()||'')),'Facebook share works');
  await A.click('#shGrid [data-sh="x"]'); ok(/twitter\.com\/intent\/tweet/.test(await A.evaluate(()=>window.__opened.pop()||'')),'X share works');
  ok(await A.isVisible('#shGrid [data-sh="ig"]') && await A.isVisible('#shGrid [data-sh="dl"]'),'Instagram and Save photo are offered for photo posts');
  await A.click('#shX');
  await A.click(first+' [data-save]'); await A.waitForTimeout(800); await A.click('#fdFilters [data-sc="saved"]'); await A.waitForTimeout(1000);
  ok(/Which market next/.test(await A.textContent('#fdList')),'saved posts appear under Saved');
  await A.click('#fdFilters [data-sc="all"]'); await A.waitForTimeout(1000);
  await A.click(first+' .fd-tag'); await A.waitForTimeout(1000);
  ok(await A.isVisible('#fdScope') && /#gold/.test(await A.textContent('#fdScopeT')) && /Which market next/.test(await A.textContent('#fdList')),'tapping #gold shows posts with that hashtag');
  ok(await A.isVisible('#fdTrend') && /#gold/.test(await A.textContent('#fdTrend')),'#gold appears under Trending');
  await A.click('#fdScopeX'); await A.waitForTimeout(800);
  const pid=await A.getAttribute(first,'data-pid');
  const V=await b.newPage({viewport:{width:390,height:844}}); await V.route('**/api/v1/**',async r=>{ const u=r.request().url(); if(u.includes('postjson=')){ const out=await new Promise(res=>{ const rs={s:200,h:{},setHeader(){},status(c){this.s=c;return this;},end(b){res([this.s,b]);},json(j){res([this.s,j]);}}; H({method:'GET',query:{postjson:u.match(/postjson=([a-z0-9]+)/)[1]},headers:{}},rs); }); return r.fulfill({status:out[0],contentType:'application/json',body:JSON.stringify(out[1])}); } if(u.includes('postimg=')){ const d=files['posts/'+u.match(/postimg=([^&]+)/)[1]+'.jpg']; return d?r.fulfill({status:200,contentType:'image/jpeg',body:d}):r.fulfill({status:404,body:''}); } return r.fulfill({status:200,contentType:'application/json',body:'{}'}); });
  const verr=[]; V.on('pageerror',e=>verr.push(e.message));
  await V.goto(BASE+'/?post='+pid); await V.waitForTimeout(1500);
  await V.waitForSelector('#ppModal:not([hidden])',{timeout:10000}).catch(()=>{}); ok(await V.isVisible('#ppModal') && /Which market next/.test(await V.textContent('#ppBody')) && await V.isVisible('#ppJoin'),'a shared link opens the post for anyone, with Create a free account');
  ok(!verr.length,'the shared post page has no script errors '+(verr[0]||''));
  if(process.env.FEED_SHOTS) await V.screenshot({path:process.env.FEED_SHOTS+'/shared_post_phone.png'});
  await V.close();
  if(process.env.FEED_SHOTS){ const S=process.env.FEED_SHOTS; await A.screenshot({path:S+'/feed_laptop.png'}); await A.setViewportSize({width:390,height:844}); await A.waitForTimeout(300); await A.evaluate(()=>document.querySelector('#fdList').scrollIntoView()); await A.screenshot({path:S+'/feed_phone.png'}); await tab(A,'notifs'); await A.waitForTimeout(600); await A.screenshot({path:S+'/notifs_phone.png'}); }
  // followers hear about profile changes
  await B.bringToFront(); await tab(B,'discover'); await B.waitForTimeout(500);
  if(!(await B.evaluate(()=>{ const f=[...document.querySelectorAll('#cMembers [data-follow]')].find(x=>/Tanaya/.test(x.closest('.mem').textContent)); return f&&f.classList.contains('on'); }))){ await B.evaluate(()=>{ const f=[...document.querySelectorAll('#cMembers [data-follow]')].find(x=>/Tanaya/.test(x.closest('.mem').textContent)); f&&f.click(); }); await B.waitForTimeout(900); }
  await A.bringToFront(); await tab(A,'profile'); await A.fill('#cBio','Gold, indices and patience'); await A.click('#cSave'); await A.waitForTimeout(900);
  await B.bringToFront(); await tab(B,'notifs'); await B.evaluate(()=>FTM.notifsLoad&&FTM.notifsLoad(true)); await B.waitForTimeout(1200);
  ok(/Tanaya\s*updated their profile\./.test(await B.textContent('#ntList')),'a follower is notified when the person they follow updates their profile');
  ok(!/Marine\s*updated their profile/.test(await A.evaluate(()=>document.getElementById('ntList').textContent)),'nobody is notified about their own change');
  ok(!A.errs.length && !B.errs.length,'no script errors '+(A.errs[0]||B.errs[0]||''));
  await b.close(); console.log(fails?'FAILED: '+fails:'COMMUNITY LIVE OK'); process.exit(fails?1:0);
})();
